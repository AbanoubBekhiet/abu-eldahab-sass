import { z } from 'zod';

const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;

export const createTenantSchema = z.object({
  app_name: z.string().trim().min(2, 'اسم المتجر مطلوب (حرفان على الأقل)').max(120),
  app_name_en: z.string().trim().max(120).optional().or(z.literal('')),
  slug: z
    .string()
    .trim()
    .max(80)
    .refine(
      (val) => val === '' || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(val),
      'المعرّف (Slug) يجب أن يحتوي على حروف إنجليزية صغيرة وأرقام وشرطة فقط',
    )
    .optional()
    .or(z.literal('')),
  admin_name: z.string().trim().min(2, 'اسم صاحب المتجر مطلوب').max(120),
  admin_email: z.string().trim().email('البريد الإلكتروني غير صحيح').max(191),
  admin_phone: z.string().trim().max(30).optional().or(z.literal('')),
  admin_password: z.string().min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل').max(100),
  primary_color: z.string().regex(hexColorRegex, 'صيغة اللون #RRGGBB غير صحيحة'),
  secondary_color: z.string().regex(hexColorRegex, 'صيغة اللون #RRGGBB غير صحيحة'),
  accent_color: z.string().regex(hexColorRegex, 'صيغة اللون #RRGGBB غير صحيحة'),
});

export type CreateTenantFormValues = z.infer<typeof createTenantSchema>;

export const platformSettingsSchema = z.object({
  platform_name: z.string().trim().min(2, 'اسم المنصة مطلوب').max(120),
  support_email: z.string().trim().email('بريد الدعم الفني غير صحيح').max(191),
  support_phone: z.string().trim().max(30).optional().or(z.literal('')),
  default_currency: z.string().trim().min(1, 'العملة الافتراضية مطلوبة').max(8),
  maintenance_mode: z.boolean(),
});

export type PlatformSettingsFormValues = z.infer<typeof platformSettingsSchema>;
