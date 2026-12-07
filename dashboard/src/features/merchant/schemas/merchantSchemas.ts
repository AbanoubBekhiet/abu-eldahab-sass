import { z } from 'zod';

const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;

const optionalUrl = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || /^https?:\/\/.+/i.test(val),
    'يرجى إدخال رابط صحيح يبدأ بـ http:// أو https://',
  )
  .optional()
  .or(z.literal(''));

export const onboardingSchema = z.object({
  app_name: z
    .string()
    .trim()
    .min(2, 'اسم التطبيق مطلوب (حرفان على الأقل)')
    .max(120, 'الحد الأقصى 120 حرف'),
  primary_color: z.string().regex(hexColorRegex, 'صيغة اللون الأساسي يجب أن تكون #RRGGBB'),
  secondary_color: z.string().regex(hexColorRegex, 'صيغة اللون الثانوي يجب أن تكون #RRGGBB'),
  accent_color: z.string().regex(hexColorRegex, 'صيغة لون التمييز يجب أن تكون #RRGGBB'),
  phone: z.string().trim().min(6, 'رقم الهاتف مطلوب').max(30, 'رقم الهاتف طويل جداً'),
  whatsapp: z.string().trim().max(30, 'رقم الواتساب طويل جداً').optional().or(z.literal('')),
  email: z.string().trim().email('يرجى إدخال بريد إلكتروني صحيح').max(191),
  address: z.string().trim().min(5, 'عنوان المتجر مطلوب').max(500, 'العنوان طويل جداً'),
  delivery_areas: z.array(z.string().trim().min(1).max(120)).max(100).optional(),
  social_links: z
    .object({
      facebook: optionalUrl,
      instagram: optionalUrl,
      tiktok: optionalUrl,
    })
    .optional(),
});

export type OnboardingFormValues = z.infer<typeof onboardingSchema>;

export const settingsSchema = onboardingSchema.extend({
  delivery_area: z.string().trim().max(255, 'نطاق التوصيل طويل جداً').optional().or(z.literal('')),
  description: z.string().trim().max(2000, 'الوصف طويل جداً').optional().or(z.literal('')),
  delivery_fee: z.number().min(0, 'رسوم التوصيل لا يمكن أن تكون سالبة').max(10000),
  free_delivery_threshold: z
    .number()
    .min(0, 'حد التوصيل المجاني لا يمكن أن يكون سالباً')
    .max(100000)
    .nullable(),
  opening_time: z
    .string()
    .trim()
    .refine((val) => val === '' || /^\d{2}:\d{2}$/.test(val), 'صيغة الوقت غير صحيحة (HH:MM)')
    .optional()
    .or(z.literal('')),
  closing_time: z
    .string()
    .trim()
    .refine((val) => val === '' || /^\d{2}:\d{2}$/.test(val), 'صيغة الوقت غير صحيحة (HH:MM)')
    .optional()
    .or(z.literal('')),
});

export type SettingsFormValues = z.infer<typeof settingsSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(2, 'اسم القسم مطلوب').max(150),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  sort_order: z.number().int().min(0, 'الترتيب يجب أن يكون 0 أو أكثر').max(100000),
  is_active: z.boolean(),
});

export type CategoryFormValues = z.infer<typeof categorySchema>;

export const productVariantSchema = z.object({
  id: z.number().int().positive().optional(),
  label: z.string().trim().min(1, 'اسم المتغير مطلوب').max(100),
  price: z.number().min(0, 'السعر يجب أن يكون 0 أو أكثر'),
  stock_quantity: z.number().int().min(0, 'المخزون يجب أن يكون 0 أو أكثر'),
  is_default: z.boolean(),
  is_active: z.boolean(),
});

export const productSchema = z
  .object({
    category_id: z.number().int().min(1, 'يرجى اختيار القسم'),
    name: z.string().trim().min(2, 'اسم المنتج مطلوب').max(200),
    description: z.string().trim().max(5000).optional().or(z.literal('')),
    price: z.number().min(0, 'السعر يجب أن يكون 0 أو أكثر').max(9999999),
    has_offer: z.boolean(),
    offer_price: z.number().min(0, 'سعر العرض غير صالح').max(9999999).nullable(),
    offer_ends_at: z.string().nullable(),
    stock_quantity: z.number().int().min(0, 'المخزون يجب أن يكون 0 أو أكثر').max(1000000),
    low_stock_threshold: z.number().int().min(0).max(100000),
    unit_label: z.string().trim().min(1, 'وحدة البيع مطلوبة').max(40),
    status: z.enum(['draft', 'active', 'out_of_stock', 'archived']),
    is_featured: z.boolean(),
    variants: z.array(productVariantSchema),
  })
  .superRefine((data, ctx) => {
    if (!data.has_offer) return;
    if (data.offer_price === null || Number.isNaN(data.offer_price)) {
      ctx.addIssue({
        code: 'custom',
        path: ['offer_price'],
        message: 'أدخل سعر العرض',
      });
    } else if (data.offer_price >= data.price) {
      ctx.addIssue({
        code: 'custom',
        path: ['offer_price'],
        message: 'سعر العرض يجب أن يكون أقل من السعر الأصلي',
      });
    }
    if (!data.offer_ends_at || !data.offer_ends_at.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['offer_ends_at'],
        message: 'حدد وقت انتهاء العرض',
      });
    }
  });

export type ProductFormValues = z.infer<typeof productSchema>;

export const createStaffSchema = z.object({
  name: z.string().trim().min(2, 'الاسم مطلوب').max(120),
  email: z.string().trim().email('البريد الإلكتروني غير صحيح').max(191),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  password: z.string().min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل').max(100),
});

export type CreateStaffFormValues = z.infer<typeof createStaffSchema>;

export const updateStaffSchema = z.object({
  name: z.string().trim().min(2, 'الاسم مطلوب').max(120),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  status: z.enum(['active', 'suspended']),
});

export type UpdateStaffFormValues = z.infer<typeof updateStaffSchema>;
