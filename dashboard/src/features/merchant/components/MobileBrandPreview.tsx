import { useRef } from 'react';
import { CloudUpload, MessageCircle, Phone, ShoppingBag, Store } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { pickContrastText } from '@/lib/theme';

interface MobileBrandPreviewProps {
  appName: string;
  phone?: string;
  whatsapp?: string;
  deliveryArea?: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  logoUrl: string | null;
  isUploadingLogo?: boolean;
  onSelectLogoFile: (file: File) => void;
}

export function MobileBrandPreview({
  appName,
  phone,
  whatsapp,
  deliveryArea,
  primaryColor,
  secondaryColor,
  accentColor,
  logoUrl,
  isUploadingLogo = false,
  onSelectLogoFile,
}: MobileBrandPreviewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const safePrimary = /^#[0-9A-Fa-f]{6}$/.test(primaryColor) ? primaryColor : '#1B365D';
  const safeSecondary = /^#[0-9A-Fa-f]{6}$/.test(secondaryColor) ? secondaryColor : '#005A9C';
  const safeAccent = /^#[0-9A-Fa-f]{6}$/.test(accentColor) ? accentColor : '#60C1E5';
  const onPrimary = pickContrastText(safePrimary);
  const onSecondary = pickContrastText(safeSecondary);

  return (
    <Card className="p-6 flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-headline text-title-lg text-on-surface">
          أيقونة التطبيق ومعاينة المتجر
        </h2>
        <p className="font-body text-body-sm text-on-surface-subtle">
          هكذا يظهر اسم متجرك وألوانه لعملائك داخل تطبيق الهاتف.
        </p>
      </div>

      {/* Live Mobile Frame Preview (reflects runtime merchant hex tokens) */}
      <div className="p-4 rounded-xl bg-surface border border-outline-subtle flex flex-col gap-4">
        <div
          className="rounded-lg p-4 flex items-center justify-between gap-3 transition-colors"
          style={{ backgroundColor: safePrimary, color: onPrimary }}
        >
          <div className="flex items-center gap-3 min-w-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={appName || 'شعار المتجر'}
                className="w-12 h-12 rounded-xl object-cover bg-surface-card border border-outline-subtle shrink-0"
              />
            ) : (
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: safeSecondary, color: onSecondary }}
              >
                <Store className="w-6 h-6" aria-hidden="true" />
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-title-md truncate">{appName || 'اسم متجرك'}</span>
              <span className="font-body text-body-sm opacity-90 truncate">
                {deliveryArea || 'نطاق التوصيل يظهر هنا'}
              </span>
            </div>
          </div>
          <span
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
            style={{ backgroundColor: safeAccent, color: pickContrastText(safeAccent) }}
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
          </span>
        </div>

        {/* Sample Mobile Content Strip */}
        <div className="flex items-center justify-between gap-2">
          <span
            className="px-3 py-1 rounded-full font-label text-label-sm"
            style={{ backgroundColor: safeSecondary, color: onSecondary }}
          >
            الأكثر طلباً
          </span>
          <div className="flex items-center gap-2 font-body text-body-sm text-on-surface-subtle tabular-nums">
            {phone ? (
              <span className="inline-flex items-center gap-1" dir="ltr">
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                {phone}
              </span>
            ) : null}
            {whatsapp ? (
              <span className="inline-flex items-center gap-1">
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                واتساب
              </span>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          className="w-full py-2.5 rounded-md font-label text-label-md text-center"
          style={{ backgroundColor: safePrimary, color: onPrimary }}
        >
          تصفح المنتجات الآن
        </button>
      </div>

      {/* Stitch-styled Logo Upload Box */}
      <div className="p-5 rounded-lg border-2 border-dashed border-outline bg-ice-surface flex flex-col items-center text-center gap-2">
        {logoUrl ? (
          <img
            src={logoUrl}
            alt={appName || 'شعار التطبيق'}
            className="w-20 h-20 rounded-xl object-cover bg-surface-card border border-outline-subtle shadow-sm"
          />
        ) : (
          <CloudUpload className="w-7 h-7 text-primary" aria-hidden="true" />
        )}
        <span className="font-label text-label-md text-on-ice-surface">
          رفع أيقونة وشعار التطبيق
        </span>
        <span className="font-body text-body-sm text-on-ice-surface">
          512 × 512 بكسل • PNG أو JPG أو WebP (بحد أقصى 5 ميجا)
        </span>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          aria-label="اختيار ملف شعار التطبيق"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onSelectLogoFile(file);
              e.target.value = '';
            }
          }}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          isLoading={isUploadingLogo}
          className="mt-1"
          onClick={() => fileInputRef.current?.click()}
        >
          {logoUrl ? 'تغيير الشعار' : 'اختيار ملف'}
        </Button>
      </div>
    </Card>
  );
}
