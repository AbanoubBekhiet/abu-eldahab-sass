import type { ProductItem, ProductVariantItem } from '@/types/storefront';

export function isProductOfferActive(
  product: Pick<ProductItem, 'price' | 'offer_price' | 'offer_ends_at'> | null | undefined,
): boolean {
  if (!product || product.offer_price === null || !product.offer_ends_at) {
    return false;
  }
  if (product.offer_price >= product.price) {
    return false;
  }
  const endsMs = new Date(product.offer_ends_at).getTime();
  return Number.isFinite(endsMs) && endsMs > Date.now();
}

export function resolveProductDisplayPricing(
  product: Pick<ProductItem, 'price' | 'offer_price' | 'offer_ends_at'>,
  variant: Pick<ProductVariantItem, 'price' | 'is_default'> | null = null,
): { activePrice: number; regularPrice: number | null; hasActiveOffer: boolean } {
  const basePrice = variant ? Number(variant.price) : Number(product.price);
  const canApplyOffer = isProductOfferActive(product) && (!variant || variant.is_default);

  if (canApplyOffer && product.offer_price !== null) {
    return {
      activePrice: Number(product.offer_price),
      regularPrice: basePrice,
      hasActiveOffer: true,
    };
  }

  return {
    activePrice: basePrice,
    regularPrice: null,
    hasActiveOffer: false,
  };
}

export function formatOfferDateInput(dateInput: Date | string): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function addHoursToOfferInput(hours: number): string {
  return formatOfferDateInput(new Date(Date.now() + hours * 60 * 60 * 1000));
}

export function parseOfferDateInputToIso(raw: string): string | null {
  const normalized = raw.trim().replace(' ', 'T');
  if (!normalized) return null;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}
