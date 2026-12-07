import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="p-5 flex flex-col gap-3" aria-busy="true" aria-label="جاري التحميل">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-12 rounded-md bg-surface-subtle animate-pulse border border-outline-subtle"
        />
      ))}
    </div>
  );
}

export function CardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-1 md:grid-cols-3 gap-5"
      aria-busy="true"
      aria-label="جاري تحميل البطاقات"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-36 rounded-lg bg-surface-card border border-outline-subtle p-5 animate-pulse flex flex-col justify-between"
        >
          <div className="h-4 w-28 rounded bg-surface-subtle" />
          <div className="h-8 w-36 rounded bg-surface-subtle" />
          <div className="h-3 w-24 rounded bg-surface-subtle" />
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <CardSkeleton count={3} />
      <div className="bg-surface-card border border-outline-subtle rounded-lg">
        <TableSkeleton rows={6} />
      </div>
    </div>
  );
}

export function EmptyState({
  title = 'لا توجد بيانات بعد',
  subtitle = 'ستظهر العناصر هنا بمجرد إضافتها أو وصول بيانات جديدة.',
  action,
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="py-12 px-5 flex flex-col items-center justify-center text-center gap-3">
      <span className="w-12 h-12 rounded-full bg-ice-surface text-primary flex items-center justify-center">
        <Inbox className="w-6 h-6" aria-hidden="true" />
      </span>
      <h3 className="font-headline text-title-md text-on-surface">{title}</h3>
      <p className="font-body text-body-md text-on-surface-subtle max-w-sm">{subtitle}</p>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = 'تعذر تحميل البيانات',
  message = 'حدث خطأ أثناء الاتصال بالخادم. يرجى المحاولة مرة أخرى.',
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="bg-surface-card border border-outline-subtle rounded-lg p-8 flex flex-col items-center text-center gap-4 shadow-card"
    >
      <span className="w-12 h-12 rounded-full bg-error-container text-on-error-container flex items-center justify-center">
        <AlertTriangle className="w-6 h-6" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <h3 className="font-headline text-title-md text-on-surface">{title}</h3>
        <p className="font-body text-body-md text-on-surface-muted max-w-md">{message}</p>
      </div>
      {onRetry ? (
        <Button variant="ice" onClick={onRetry}>
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          <span>إعادة المحاولة</span>
        </Button>
      ) : null}
    </div>
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Dashboard ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-surface flex items-center justify-center p-6">
          <div className="max-w-md w-full flex flex-col gap-3">
            <ErrorState
              title="حدث خطأ غير متوقع"
              message="واجه النظام مشكلة مؤقتة في عرض هذه الصفحة، ولن تتأثر بياناتك. يمكنك المحاولة مرة أخرى."
              onRetry={() => this.setState({ hasError: false })}
            />
            <div className="flex justify-center">
              <Button
                variant="outline"
                onClick={() => {
                  this.setState({ hasError: false });
                  window.location.assign('/');
                }}
              >
                العودة إلى الرئيسية
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
