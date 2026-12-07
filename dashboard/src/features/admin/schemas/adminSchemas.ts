import { z } from 'zod';

const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;

export const createTenantSchema = z.object({
  app_name: z.string().trim().min(2, 'اسم المتجر مطلوب (حرفان على الأقل)').max(120),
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
  support_email: z.string().trim().email('بريد الدعم الفني غير صحيح').max(191),
  support_phone: z.string().trim().max(30).optional().or(z.literal('')),
  maintenance_mode: z.boolean(),
});

export type PlatformSettingsFormValues = z.infer<typeof platformSettingsSchema>;
