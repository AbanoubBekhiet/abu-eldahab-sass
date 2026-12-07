import { z } from 'zod';

export const storeSlugSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2, 'أدخل رمز المتجر (حرفين على الأقل).')
    .max(60, 'رمز المتجر طويل جداً.')
    .regex(/^[a-zA-Z0-9_-]+$/, 'يسمح فقط بالأحرف الإنجليزية والأرقام والشرطة.'),
});

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'أدخل رقم الهاتف أو البريد الإلكتروني.'),
  password: z
    .string()
    .min(6, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.'),
});

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'الاسم يجب أن لا يقل عن حرفين.')
      .max(100, 'الاسم طويل جداً.'),
    phone: z
      .string()
      .trim()
      .min(8, 'أدخل رقم هاتف صحيح.')
      .max(30, 'رقم الهاتف غير صالح.'),
    email: z
      .string()
      .trim()
      .email('البريد الإلكتروني غير صالح.')
      .optional()
      .or(z.literal('')),
    password: z
      .string()
      .min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'),
    password_confirmation: z
      .string()
      .min(8, 'تأكيد كلمة المرور مطلوب.'),
    area: z
      .string()
      .trim()
      .min(2, 'أدخل المنطقة أو الحي.')
      .max(120, 'اسم المنطقة طويل جداً.'),
    street: z
      .string()
      .trim()
      .min(3, 'أدخل العنوان بالتفصيل.')
      .max(255, 'تفاصيل العنوان طويلة جداً.'),
    landmark: z.string().trim().max(255).optional().or(z.literal('')),
    latitude: z.number().nullable(),
    longitude: z.number().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.password_confirmation) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'كلمتا المرور غير متطابقتين.',
        path: ['password_confirmation'],
      });
    }
    if (data.latitude === null || data.longitude === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'يرجى تحديد موقعك على الخريطة.',
        path: ['latitude'],
      });
    }
  });

export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'الاسم يجب أن لا يقل عن حرفين.')
    .max(100, 'الاسم طويل جداً.'),
  phone: z
    .string()
    .trim()
    .min(8, 'أدخل رقم هاتف صحيح.')
    .max(30, 'رقم الهاتف غير صالح.'),
  email: z
    .string()
    .trim()
    .email('البريد الإلكتروني غير صالح.')
    .optional()
    .or(z.literal('')),
});

export const addressSchema = z
  .object({
    area: z
      .string()
      .trim()
      .min(2, 'اختر المنطقة أو أدخلها.')
      .max(120, 'اسم المنطقة طويل جداً.'),
    street: z
      .string()
      .trim()
      .min(3, 'أدخل العنوان بالتفصيل.')
      .max(255, 'تفاصيل العنوان طويلة جداً.'),
    landmark: z.string().trim().max(255).optional().or(z.literal('')),
    delivery_notes: z.string().trim().max(500).optional().or(z.literal('')),
    latitude: z.number().nullable(),
    longitude: z.number().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.latitude === null || data.longitude === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'يرجى تحديد موقعك على الخريطة.',
        path: ['latitude'],
      });
    }
  });

export const checkoutSchema = z
  .object({
    address_id: z.number().nullable().optional(),
    area: z.string().trim().optional(),
    street: z.string().trim().optional(),
    city: z.string().trim().optional(),
    label: z.string().trim().optional(),
    delivery_slot: z.enum(['instant', 'scheduled']),
    scheduled_at: z.string().trim().optional(),
    payment_method: z.literal('cod'),
    notes: z.string().trim().max(500, 'الملاحظات طويلة جداً.').optional(),
  })
  .superRefine((val, ctx) => {
    if (!val.address_id) {
      if (!val.area || val.area.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'اختر عنوان توصيل محفوظ أو أدخل المنطقة.',
          path: ['area'],
        });
      }
      if (!val.street || val.street.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'أدخل تفاصيل الشارع للتوصيل.',
          path: ['street'],
        });
      }
    }
    if (val.delivery_slot === 'scheduled' && !val.scheduled_at?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'حدد موعد التوصيل المجدول.',
        path: ['scheduled_at'],
      });
    }
  });

export type StoreSlugValues = z.infer<typeof storeSlugSchema>;
export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type ProfileValues = z.infer<typeof profileSchema>;
export type AddressValues = z.infer<typeof addressSchema>;
export type CheckoutValues = z.infer<typeof checkoutSchema>;
