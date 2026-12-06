import { apiRequest } from '@/lib/api';
import type {
  ActiveCart,
  ApiResponse,
  CategoryItem,
  CustomerDetail,
  CustomerItem,
  MerchantOverviewData,
  OrderStatus,
  OrderSummary,
  PaginationMeta,
  PaymentStatus,
  ProductInventorySummary,
  ProductItem,
  StaffMember,
  TenantConfig,
  UserStatus,
} from '@/types/api';
import type {
  CategoryFormValues,
  CreateStaffFormValues,
  OnboardingFormValues,
  ProductFormValues,
  SettingsFormValues,
  UpdateStaffFormValues,
} from '../schemas/merchantSchemas';

function cleanSocialLinks(links?: OnboardingFormValues['social_links']) {
  if (!links) return undefined;
  const cleaned: Record<string, string | null> = {};
  for (const [key, val] of Object.entries(links)) {
    cleaned[key] = val && val.trim() !== '' ? val.trim() : null;
  }
  return cleaned;
}

function buildQuery(params: Record<string, string | number | boolean | undefined>) {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '' && value !== 'all') {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export async function submitOnboardingApi(
  values: OnboardingFormValues,
  logoFile?: File | null,
): Promise<TenantConfig> {
  const socialLinks = cleanSocialLinks(values.social_links);

  if (logoFile) {
    const fd = new FormData();
    fd.append('app_name', values.app_name);
    if (values.app_name_en) fd.append('app_name_en', values.app_name_en);
    fd.append('primary_color', values.primary_color);
    fd.append('secondary_color', values.secondary_color);
    fd.append('accent_color', values.accent_color);
    fd.append('phone', values.phone);
    if (values.whatsapp) fd.append('whatsapp', values.whatsapp);
    fd.append('email', values.email);
    fd.append('address', values.address);
    if (socialLinks) {
      for (const [key, val] of Object.entries(socialLinks)) {
        if (val) fd.append(`social_links[${key}]`, val);
      }
    }
    fd.append('logo', logoFile);

    const res = await apiRequest<ApiResponse<TenantConfig>>('/merchant/onboarding', {
      method: 'POST',
      body: fd,
    });
    return res.data;
  }

  const res = await apiRequest<ApiResponse<TenantConfig>>('/merchant/onboarding', {
    method: 'POST',
    body: {
      app_name: values.app_name,
      app_name_en: values.app_name_en || null,
      primary_color: values.primary_color,
      secondary_color: values.secondary_color,
      accent_color: values.accent_color,
      phone: values.phone,
      whatsapp: values.whatsapp || null,
      email: values.email,
      address: values.address,
      social_links: socialLinks ?? null,
    },
  });
  return res.data;
}

export async function fetchMerchantSettingsApi(): Promise<TenantConfig> {
  const res = await apiRequest<ApiResponse<TenantConfig>>('/merchant/settings');
  return res.data;
}

export async function updateMerchantSettingsApi(values: SettingsFormValues): Promise<TenantConfig> {
  const res = await apiRequest<ApiResponse<TenantConfig>>('/merchant/settings', {
    method: 'PATCH',
    body: {
      app_name: values.app_name,
      app_name_en: values.app_name_en || null,
      primary_color: values.primary_color,
      secondary_color: values.secondary_color,
      accent_color: values.accent_color,
      phone: values.phone,
      whatsapp: values.whatsapp || null,
      email: values.email,
      address: values.address,
      delivery_area: values.delivery_area || null,
      description: values.description || null,
      currency: values.currency,
      delivery_fee: values.delivery_fee,
      free_delivery_threshold: values.free_delivery_threshold,
      opening_time: values.opening_time || null,
      closing_time: values.closing_time || null,
      social_links: cleanSocialLinks(values.social_links) ?? null,
    },
  });
  return res.data;
}

export async function uploadMerchantLogoApi(logoFile: File): Promise<TenantConfig> {
  const fd = new FormData();
  fd.append('logo', logoFile);
  const res = await apiRequest<ApiResponse<TenantConfig>>('/merchant/settings/logo', {
    method: 'POST',
    body: fd,
  });
  return res.data;
}

export async function fetchMerchantOverviewApi(): Promise<MerchantOverviewData> {
  const res = await apiRequest<ApiResponse<MerchantOverviewData>>('/merchant/overview');
  return res.data;
}

export async function fetchCategoriesApi(params?: {
  search?: string;
  flat?: boolean;
}): Promise<CategoryItem[]> {
  const qs = buildQuery({
    search: params?.search,
    flat: params?.flat ? 1 : undefined,
  });
  const res = await apiRequest<ApiResponse<CategoryItem[]>>(`/merchant/categories${qs}`);
  return res.data;
}

export async function createCategoryApi(
  values: CategoryFormValues,
  imageFile?: File | null,
): Promise<CategoryItem> {
  if (imageFile) {
    const fd = new FormData();
    if (values.parent_id !== null) fd.append('parent_id', String(values.parent_id));
    fd.append('name', values.name);
    if (values.name_en) fd.append('name_en', values.name_en);
    if (values.description) fd.append('description', values.description);
    fd.append('sort_order', String(values.sort_order));
    fd.append('is_active', values.is_active ? '1' : '0');
    fd.append('image', imageFile);

    const res = await apiRequest<ApiResponse<CategoryItem>>('/merchant/categories', {
      method: 'POST',
      body: fd,
    });
    return res.data;
  }

  const res = await apiRequest<ApiResponse<CategoryItem>>('/merchant/categories', {
    method: 'POST',
    body: {
      parent_id: values.parent_id,
      name: values.name,
      name_en: values.name_en || null,
      description: values.description || null,
      sort_order: values.sort_order,
      is_active: values.is_active,
    },
  });
  return res.data;
}

export async function updateCategoryApi(
  categoryId: number,
  values: CategoryFormValues,
  imageFile?: File | null,
): Promise<CategoryItem> {
  if (imageFile) {
    // PHP does not populate $_FILES on PATCH multipart requests; tunnel via _method=PATCH
    const fd = new FormData();
    fd.append('_method', 'PATCH');
    if (values.parent_id !== null) fd.append('parent_id', String(values.parent_id));
    fd.append('name', values.name);
    if (values.name_en) fd.append('name_en', values.name_en);
    if (values.description) fd.append('description', values.description);
    fd.append('sort_order', String(values.sort_order));
    fd.append('is_active', values.is_active ? '1' : '0');
    fd.append('image', imageFile);

    const res = await apiRequest<ApiResponse<CategoryItem>>(`/merchant/categories/${categoryId}`, {
      method: 'POST',
      body: fd,
    });
    return res.data;
  }

  const res = await apiRequest<ApiResponse<CategoryItem>>(`/merchant/categories/${categoryId}`, {
    method: 'PATCH',
    body: {
      parent_id: values.parent_id,
      name: values.name,
      name_en: values.name_en || null,
      description: values.description || null,
      sort_order: values.sort_order,
      is_active: values.is_active,
    },
  });
  return res.data;
}

export async function deleteCategoryApi(categoryId: number): Promise<void> {
  await apiRequest<void>(`/merchant/categories/${categoryId}`, { method: 'DELETE' });
}

export async function reorderCategoriesApi(
  items: Array<{ id: number; sort_order: number; parent_id?: number | null }>,
): Promise<void> {
  await apiRequest<{ message: string }>('/merchant/categories/reorder', {
    method: 'PATCH',
    body: { items },
  });
}

export interface ProductsListMeta extends PaginationMeta {
  summary: ProductInventorySummary;
}

export async function fetchProductsApi(params?: {
  page?: number;
  per_page?: number;
  search?: string;
  category_id?: number | string;
  status?: string;
  stock?: string;
}): Promise<ApiResponse<ProductItem[], ProductsListMeta>> {
  const qs = buildQuery({
    page: params?.page,
    per_page: params?.per_page ?? 15,
    search: params?.search,
    category_id: params?.category_id,
    status: params?.status,
    stock: params?.stock,
  });
  return apiRequest<ApiResponse<ProductItem[], ProductsListMeta>>(`/merchant/products${qs}`);
}

export async function fetchProductDetailApi(productId: number): Promise<ProductItem> {
  const res = await apiRequest<ApiResponse<ProductItem>>(`/merchant/products/${productId}`);
  return res.data;
}

function normalizeProductPayload(values: ProductFormValues) {
  return {
    category_id: values.category_id,
    name: values.name,
    name_en: values.name_en || null,
    sku: values.sku || null,
    barcode: values.barcode || null,
    description: values.description || null,
    price: values.price,
    compare_at_price: values.compare_at_price,
    stock_quantity: values.stock_quantity,
    low_stock_threshold: values.low_stock_threshold,
    unit_label: values.unit_label,
    status: values.status,
    is_featured: values.is_featured,
    variants: values.variants.map((v) => ({
      ...(v.id ? { id: v.id } : {}),
      label: v.label,
      label_en: v.label_en || null,
      sku: v.sku || null,
      price: v.price,
      compare_at_price: v.compare_at_price,
      stock_quantity: v.stock_quantity,
      is_default: v.is_default,
      is_active: v.is_active,
    })),
  };
}

export async function createProductApi(values: ProductFormValues): Promise<ProductItem> {
  const res = await apiRequest<ApiResponse<ProductItem>>('/merchant/products', {
    method: 'POST',
    body: normalizeProductPayload(values),
  });
  return res.data;
}

export async function updateProductApi(
  productId: number,
  values: ProductFormValues,
): Promise<ProductItem> {
  const res = await apiRequest<ApiResponse<ProductItem>>(`/merchant/products/${productId}`, {
    method: 'PATCH',
    body: normalizeProductPayload(values),
  });
  return res.data;
}

export async function deleteProductApi(productId: number): Promise<void> {
  await apiRequest<void>(`/merchant/products/${productId}`, { method: 'DELETE' });
}

export async function uploadProductMediaApi(
  productId: number,
  files: File[],
): Promise<ProductItem> {
  const fd = new FormData();
  for (const file of files) {
    fd.append('images[]', file);
  }
  const res = await apiRequest<ApiResponse<ProductItem>>(`/merchant/products/${productId}/media`, {
    method: 'POST',
    body: fd,
  });
  return res.data;
}

export async function deleteProductMediaApi(productId: number, mediaId: number): Promise<void> {
  await apiRequest<void>(`/merchant/products/${productId}/media/${mediaId}`, {
    method: 'DELETE',
  });
}

export async function fetchCustomersApi(params?: {
  page?: number;
  per_page?: number;
  search?: string;
  status?: string;
}): Promise<ApiResponse<CustomerItem[], PaginationMeta>> {
  const qs = buildQuery({
    page: params?.page,
    per_page: params?.per_page ?? 15,
    search: params?.search,
    status: params?.status,
  });
  return apiRequest<ApiResponse<CustomerItem[], PaginationMeta>>(`/merchant/customers${qs}`);
}

export async function fetchCustomerDetailApi(customerId: number): Promise<CustomerDetail> {
  const res = await apiRequest<ApiResponse<CustomerDetail>>(`/merchant/customers/${customerId}`);
  return res.data;
}

export async function updateCustomerStatusApi(
  customerId: number,
  status: UserStatus,
): Promise<CustomerItem> {
  const res = await apiRequest<ApiResponse<CustomerItem>>(
    `/merchant/customers/${customerId}/status`,
    {
      method: 'PATCH',
      body: { status },
    },
  );
  return res.data;
}

export async function fetchStaffApi(): Promise<StaffMember[]> {
  const res = await apiRequest<ApiResponse<StaffMember[]>>('/merchant/staff');
  return res.data;
}

export async function createStaffApi(values: CreateStaffFormValues): Promise<StaffMember> {
  const res = await apiRequest<ApiResponse<StaffMember>>('/merchant/staff', {
    method: 'POST',
    body: {
      name: values.name,
      email: values.email,
      phone: values.phone || null,
      password: values.password,
    },
  });
  return res.data;
}

export async function updateStaffApi(
  staffId: number,
  values: UpdateStaffFormValues,
): Promise<StaffMember> {
  const res = await apiRequest<ApiResponse<StaffMember>>(`/merchant/staff/${staffId}`, {
    method: 'PATCH',
    body: {
      name: values.name,
      phone: values.phone || null,
      status: values.status,
    },
  });
  return res.data;
}

export async function deleteStaffApi(staffId: number): Promise<void> {
  await apiRequest<void>(`/merchant/staff/${staffId}`, { method: 'DELETE' });
}

export interface OrdersListMeta extends PaginationMeta {
  counts: {
    all: number;
    pending: number;
    confirmed: number;
    preparing: number;
    out_for_delivery: number;
    delivered: number;
    cancelled: number;
  };
}

export async function fetchMerchantOrdersApi(params?: {
  page?: number;
  per_page?: number;
  status?: string;
  payment_status?: string;
  search?: string;
}): Promise<ApiResponse<OrderSummary[], OrdersListMeta>> {
  const qs = buildQuery({
    page: params?.page,
    per_page: params?.per_page ?? 15,
    status: params?.status,
    payment_status: params?.payment_status,
    search: params?.search,
  });
  return apiRequest<ApiResponse<OrderSummary[], OrdersListMeta>>(`/merchant/orders${qs}`);
}

export async function fetchMerchantOrderDetailApi(orderId: number): Promise<OrderSummary> {
  const res = await apiRequest<ApiResponse<OrderSummary>>(`/merchant/orders/${orderId}`);
  return res.data;
}

export async function updateOrderStatusApi(
  orderId: number,
  payload: {
    status: OrderStatus;
    payment_status?: PaymentStatus;
    note?: string | null;
    cancellation_reason?: string | null;
  },
): Promise<OrderSummary> {
  const res = await apiRequest<ApiResponse<OrderSummary>>(`/merchant/orders/${orderId}/status`, {
    method: 'PATCH',
    body: {
      status: payload.status,
      ...(payload.payment_status ? { payment_status: payload.payment_status } : {}),
      ...(payload.note ? { note: payload.note } : {}),
      ...(payload.cancellation_reason ? { cancellation_reason: payload.cancellation_reason } : {}),
    },
  });
  return res.data;
}

export async function fetchMerchantActiveCartsApi(params?: {
  page?: number;
  per_page?: number;
}): Promise<ApiResponse<ActiveCart[], PaginationMeta>> {
  const qs = buildQuery({
    page: params?.page,
    per_page: params?.per_page ?? 15,
  });
  return apiRequest<ApiResponse<ActiveCart[], PaginationMeta>>(`/merchant/active-carts${qs}`);
}

export async function fetchMerchantActiveCartDetailApi(cartId: number): Promise<ActiveCart> {
  const res = await apiRequest<ApiResponse<ActiveCart>>(`/merchant/active-carts/${cartId}`);
  return res.data;
}
