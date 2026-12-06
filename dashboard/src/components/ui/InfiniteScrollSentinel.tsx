import { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { formatNumber } from '@/lib/format';

interface InfiniteScrollSentinelProps {
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore: () => void;
  totalLoaded: number;
  totalCount?: number;
}

export function InfiniteScrollSentinel({
  hasNextPage = false,
  isFetchingNextPage = false,
  onLoadMore,
  totalLoaded,
  totalCount,
}: InfiniteScrollSentinelProps) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!hasNextPage || isFetchingNextPage) return;
    if (typeof IntersectionObserver === 'undefined') return;
    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMore();
        }
      },
      { rootMargin: '180px' },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, onLoadMore]);

  if (totalLoaded === 0 && !hasNextPage) {
    return null;
  }

  return (
    <div
      ref={sentinelRef}
      className="px-5 py-3 border-t border-outline-subtle flex items-center justify-between gap-3"
    >
      <span className="font-body text-body-sm text-on-surface-subtle tabular-nums">
        {totalCount !== undefined
          ? `تم عرض ${formatNumber(totalLoaded)} من ${formatNumber(totalCount)}`
          : `تم عرض ${formatNumber(totalLoaded)} عنصر`}
      </span>

      {isFetchingNextPage ? (
        <span className="inline-flex items-center gap-2 font-body text-body-sm text-primary">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          جاري تحميل المزيد...
        </span>
      ) : hasNextPage ? (
        <button
          type="button"
          onClick={onLoadMore}
          className="font-label text-label-md text-primary hover:underline cursor-pointer"
        >
          تحميل المزيد
        </button>
      ) : null}
    </div>
  );
}
