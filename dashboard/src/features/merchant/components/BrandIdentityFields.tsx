import type { FieldErrors, UseFormRegister, UseFormSetValue, UseFormWatch } from 'react-hook-form';
import { Input } from '@/components/ui';
import { BRAND_COLOR_PRESETS } from '../constants/brandPresets';

interface ColorPickerFieldProps {
  label: string;
  value: string;
  error?: string;
  onChange: (hex: string) => void;
}

function ColorPickerField({ label, value, error, onChange }: ColorPickerFieldProps) {
  const safeColor = /^#[0-9A-Fa-f]{6}$/.test(value) ? value : '#1B365D';

  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      <span className="font-label text-label-md text-on-surface">{label}</span>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={label}
          value={safeColor}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="w-11 h-10 p-1 rounded-md bg-surface border border-outline-subtle cursor-pointer shrink-0"
        />
        <input
          type="text"
          dir="ltr"
          value={value}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          placeholder="#1B365D"
          className="w-full min-w-0 bg-surface border border-outline-subtle rounded-md px-3 py-2 font-body text-body-md text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
        />
      </div>
      {error ? (
        <span role="alert" className="font-body text-body-sm text-error">
          {error}
        </span>
      ) : null}
    </div>
  );
}

interface SharedBrandFieldsProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  register: UseFormRegister<any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  watch: UseFormWatch<any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  setValue: UseFormSetValue<any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  errors: FieldErrors<any>;
}

export function BrandColorsSection({ watch, setValue, errors }: SharedBrandFieldsProps) {
  const primaryColor = String(watch('primary_color') ?? '#1B365D');
  const secondaryColor = String(watch('secondary_color') ?? '#005A9C');
  const accentColor = String(watch('accent_color') ?? '#60C1E5');

  return (
    <div className="flex flex-col gap-4 pt-4 border-t border-outline-subtle">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="font-headline text-title-md text-on-surface">ألوان العلامة التجارية</h3>
          <p className="font-body text-body-sm text-on-surface-subtle">
            تُطبّق هذه الألوان تلقائياً على تطبيق الهاتف الخاص بمتجرك.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {BRAND_COLOR_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => {
                setValue('primary_color', preset.primary, {
                  shouldDirty: true,
                  shouldValidate: true,
                });
                setValue('secondary_color', preset.secondary, {
                  shouldDirty: true,
                  shouldValidate: true,
                });
                setValue('accent_color', preset.accent, {
                  shouldDirty: true,
                  shouldValidate: true,
                });
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-surface border border-outline-subtle hover:border-primary font-label text-label-sm text-on-surface cursor-pointer"
            >
              <span
                className="w-3.5 h-3.5 rounded-full border border-outline-subtle"
                style={{ backgroundColor: preset.primary }}
                aria-hidden="true"
              />
              <span>{preset.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <ColorPickerField
          label="اللون الأساسي"
          value={primaryColor}
          error={errors.primary_color?.message as string | undefined}
          onChange={(hex) =>
            setValue('primary_color', hex, { shouldDirty: true, shouldValidate: true })
          }
        />
        <ColorPickerField
          label="اللون الثانوي"
          value={secondaryColor}
          error={errors.secondary_color?.message as string | undefined}
          onChange={(hex) =>
            setValue('secondary_color', hex, { shouldDirty: true, shouldValidate: true })
          }
        />
        <ColorPickerField
          label="لون التمييز"
          value={accentColor}
          error={errors.accent_color?.message as string | undefined}
          onChange={(hex) =>
            setValue('accent_color', hex, { shouldDirty: true, shouldValidate: true })
          }
        />
      </div>
    </div>
  );
}

export function SocialLinksSection({
  register,
  errors,
}: Pick<SharedBrandFieldsProps, 'register' | 'errors'>) {
  const socialErrors = errors.social_links as Record<string, { message?: string }> | undefined;

  return (
    <div className="flex flex-col gap-4 pt-4 border-t border-outline-subtle">
      <h3 className="font-headline text-title-md text-on-surface">روابط التواصل الاجتماعي</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input
          label="فيسبوك (Facebook)"
          type="url"
          dir="ltr"
          className="text-start"
          placeholder="https://facebook.com/yourstore"
          error={socialErrors?.facebook?.message}
          {...register('social_links.facebook')}
        />
        <Input
          label="إنستغرام (Instagram)"
          type="url"
          dir="ltr"
          className="text-start"
          placeholder="https://instagram.com/yourstore"
          error={socialErrors?.instagram?.message}
          {...register('social_links.instagram')}
        />
        <Input
          label="تيك توك (TikTok)"
          type="url"
          dir="ltr"
          className="text-start"
          placeholder="https://tiktok.com/@yourstore"
          error={socialErrors?.tiktok?.message}
          {...register('social_links.tiktok')}
        />
        <Input
          label="منصة إكس (X)"
          type="url"
          dir="ltr"
          className="text-start"
          placeholder="https://x.com/yourstore"
          error={socialErrors?.x?.message}
          {...register('social_links.x')}
        />
        <Input
          label="الموقع الإلكتروني"
          type="url"
          dir="ltr"
          className="text-start md:col-span-2"
          placeholder="https://yourstore.com"
          error={socialErrors?.website?.message}
          {...register('social_links.website')}
        />
      </div>
    </div>
  );
}
