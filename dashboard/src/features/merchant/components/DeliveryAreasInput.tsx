import { useState, type KeyboardEvent } from 'react';
import { MapPin, Plus, X } from 'lucide-react';
import { Button, Input } from '@/components/ui';

interface DeliveryAreasInputProps {
  value: string[];
  onChange: (next: string[]) => void;
  error?: string;
}

export function DeliveryAreasInput({ value, onChange, error }: DeliveryAreasInputProps) {
  const [draft, setDraft] = useState('');

  const handleAdd = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (!value.includes(trimmed)) {
      onChange([...value, trimmed]);
    }
    setDraft('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  const handleRemove = (area: string) => {
    onChange(value.filter((item) => item !== area));
  };

  return (
    <div className="flex flex-col gap-2.5 p-4 rounded-lg border border-outline-subtle bg-surface">
      <div className="flex flex-col gap-0.5">
        <label className="font-headline text-title-sm text-on-surface flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-primary" aria-hidden="true" />
          <span>مناطق البيع والتوصيل المتاحة</span>
        </label>
        <p className="font-body text-body-sm text-on-surface-subtle">
          أضف الأحياء أو المناطق التي يخدمها متجرك ليختار العميل منطقته منها عند التسجيل أو تعديل
          العنوان.
        </p>
      </div>

      <div className="flex items-start gap-2">
        <div className="flex-1">
          <Input
            placeholder="مثال: سموحة، المعادي، مدينة نصر..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            error={error}
          />
        </div>
        <Button type="button" variant="outline" onClick={handleAdd} disabled={!draft.trim()}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>إضافة منطقة</span>
        </Button>
      </div>

      {value.length > 0 ? (
        <div className="flex flex-wrap gap-2 pt-1">
          {value.map((area) => (
            <span
              key={area}
              className="inline-flex items-center gap-1.5 rounded-full bg-surface-container border border-outline-subtle px-3 py-1 font-title text-label-md text-on-surface"
            >
              <span>{area}</span>
              <button
                type="button"
                aria-label={`حذف منطقة ${area}`}
                onClick={() => handleRemove(area)}
                className="text-on-surface-subtle hover:text-error transition-colors"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="font-body text-body-sm text-on-surface-muted">
          لم يتم تحديد مناطق بعد (سيكتب العميل اسم منطقته يدوياً عند ترك القائمة فارغة).
        </p>
      )}
    </div>
  );
}
