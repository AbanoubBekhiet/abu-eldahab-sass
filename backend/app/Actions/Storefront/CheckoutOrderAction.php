<?php

namespace App\Actions\Storefront;

use App\Enums\CartStatus;
use App\Enums\DeliverySlot;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Events\OrderCreated;
use App\Jobs\SendOrderNotificationJob;
use App\Models\Cart;
use App\Models\CustomerAddress;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CheckoutOrderAction
{
    /**
     * Atomically place an order from the customer's active cart, locking stock rows.
     *
     * @param  array<string, mixed>  $payload
     */
    public function execute(Tenant $tenant, User $customer, array $payload): Order
    {
        return DB::transaction(function () use ($tenant, $customer, $payload): Order {
            $cart = Cart::query()
                ->with(['items'])
                ->where('user_id', $customer->id)
                ->where('status', CartStatus::Active)
                ->lockForUpdate()
                ->first();

            if ($cart === null || $cart->items->isEmpty()) {
                throw ValidationException::withMessages([
                    'cart' => ['Your cart is empty.'],
                ]);
            }

            $addressSnapshot = $this->resolveAddress($customer, $payload);

            $subtotal = 0.0;
            $preparedLines = [];

            foreach ($cart->items as $cartItem) {
                $product = Product::query()
                    ->where('id', $cartItem->product_id)
                    ->lockForUpdate()
                    ->first();

                if ($product === null || $product->status !== ProductStatus::Active) {
                    throw ValidationException::withMessages([
                        'cart' => ['One or more products in your cart are no longer available.'],
                    ]);
                }

                $variant = null;
                if ($cartItem->product_variant_id !== null) {
                    $variant = ProductVariant::query()
                        ->where('id', $cartItem->product_variant_id)
                        ->where('product_id', $product->id)
                        ->lockForUpdate()
                        ->first();

                    if ($variant === null || ! $variant->is_active) {
                        throw ValidationException::withMessages([
                            'cart' => ["Selected variant for [{$product->name}] is no longer available."],
                        ]);
                    }
                }

                $availableStock = $variant !== null ? $variant->stock_quantity : $product->stock_quantity;
                if ($availableStock < $cartItem->quantity) {
                    throw ValidationException::withMessages([
                        'stock' => ["Insufficient stock for [{$product->name}]. Available: {$availableStock}."],
                    ]);
                }

                $unitPrice = (float) ($variant !== null ? $variant->price : $product->price);
                $lineTotal = round($unitPrice * $cartItem->quantity, 2);
                $subtotal += $lineTotal;

                // Decrement stock
                if ($variant !== null) {
                    $variant->decrement('stock_quantity', $cartItem->quantity);
                } else {
                    $product->decrement('stock_quantity', $cartItem->quantity);
                    if ($product->stock_quantity - $cartItem->quantity <= 0) {
                        $product->update(['status' => ProductStatus::OutOfStock]);
                    }
                }

                $preparedLines[] = [
                    'product_id' => $product->id,
                    'product_variant_id' => $variant?->id,
                    'product_name_snapshot' => $product->name,
                    'variant_label_snapshot' => $variant?->label,
                    'sku_snapshot' => ($variant !== null ? $variant->sku : null) ?? $product->sku,
                    'unit_price' => $unitPrice,
                    'quantity' => $cartItem->quantity,
                    'line_total' => $lineTotal,
                ];
            }

            $deliveryFee = (float) $tenant->delivery_fee;
            if ($tenant->free_delivery_threshold !== null && $subtotal >= (float) $tenant->free_delivery_threshold) {
                $deliveryFee = 0.0;
            }

            $total = round($subtotal + $deliveryFee, 2);
            $paymentMethod = PaymentMethod::from((string) $payload['payment_method']);
            $deliverySlot = DeliverySlot::from((string) $payload['delivery_slot']);

            $orderCount = Order::query()->count() + 1;
            $orderNumber = sprintf('ORD-%05d-%s', $orderCount, strtoupper(substr(bin2hex(random_bytes(2)), 0, 4)));

            $order = Order::query()->create([
                'user_id' => $customer->id,
                'order_number' => $orderNumber,
                'status' => OrderStatus::Pending,
                'payment_method' => $paymentMethod,
                'payment_status' => $paymentMethod === PaymentMethod::Cod ? PaymentStatus::Unpaid : PaymentStatus::Paid,
                'delivery_slot' => $deliverySlot,
                'scheduled_at' => $payload['scheduled_at'] ?? null,
                'subtotal' => round($subtotal, 2),
                'delivery_fee' => $deliveryFee,
                'discount_amount' => 0,
                'total' => $total,
                'shipping_address_snapshot' => $addressSnapshot,
                'customer_name_snapshot' => $customer->name,
                'customer_phone_snapshot' => $customer->phone,
                'notes' => $payload['notes'] ?? null,
                'placed_at' => now(),
            ]);

            foreach ($preparedLines as $line) {
                OrderItem::query()->create(array_merge($line, ['order_id' => $order->id]));
            }

            OrderStatusHistory::query()->create([
                'order_id' => $order->id,
                'from_status' => null,
                'to_status' => OrderStatus::Pending,
                'changed_by_user_id' => $customer->id,
                'note' => 'Order placed by customer',
            ]);

            $cart->update([
                'status' => CartStatus::Converted,
                'last_activity_at' => now(),
            ]);

            OrderCreated::dispatch($order);
            SendOrderNotificationJob::dispatch(
                orderId: $order->id,
                tenantId: $tenant->id,
                eventType: 'order_created',
                title: "طلب جديد {$order->order_number}",
                body: "تم استلام طلب جديد بقيمة {$order->total} {$tenant->currency} من {$customer->name}",
                recipientUserId: null,
            );

            return $order->load(['items', 'statusHistories.changedBy']);
        });
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function resolveAddress(User $customer, array $payload): array
    {
        if (! empty($payload['address_id'])) {
            $address = CustomerAddress::query()
                ->where('user_id', $customer->id)
                ->findOrFail($payload['address_id']);

            return [
                'label' => $address->label,
                'governorate' => $address->governorate,
                'city' => $address->city,
                'area' => $address->area,
                'street' => $address->street,
                'building' => $address->building,
                'floor' => $address->floor,
                'apartment' => $address->apartment,
                'landmark' => $address->landmark,
                'delivery_notes' => $address->delivery_notes,
            ];
        }

        /** @var array<string, mixed> $inline */
        $inline = $payload['shipping_address'];

        return $inline;
    }
}
