import { useState, type ReactNode } from 'react';
import {
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
  type CellData,
  type ColumnDef,
  type RowData,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowUpDown } from 'lucide-react';
import { EmptyState, ErrorState, TableSkeleton } from './StateViews';

const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
});

export type DataTableColumnDef<
  TData extends RowData,
  TValue extends CellData = CellData,
> = ColumnDef<typeof dataTableFeatures, TData, TValue>;

export interface DataTableProps<TData extends RowData> {
  data: TData[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<typeof dataTableFeatures, TData, any>[];
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  emptyTitle?: string;
  emptySubtitle?: string;
  emptyAction?: ReactNode;
  enableSorting?: boolean;
}

export function DataTable<TData extends RowData>({
  data,
  columns,
  isLoading = false,
  isError = false,
  onRetry,
  emptyTitle,
  emptySubtitle,
  emptyAction,
  enableSorting = false,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useTable({
    features: dataTableFeatures,
    data,
    columns,
    enableSorting,
    state: { sorting },
    onSortingChange: setSorting,
  });

  if (isLoading) {
    return <TableSkeleton rows={6} />;
  }

  if (isError) {
    return <ErrorState onRetry={onRetry} />;
  }

  if (data.length === 0) {
    return <EmptyState title={emptyTitle} subtitle={emptySubtitle} action={emptyAction} />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-start border-collapse">
        <thead>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id} className="bg-surface border-b border-outline-subtle">
              {headerGroup.headers.map((header) => {
                const canSort = header.column.getCanSort();
                return (
                  <th
                    key={header.id}
                    className="py-3 px-4 font-label text-label-md text-on-surface-muted whitespace-nowrap text-start"
                  >
                    {header.isPlaceholder ? null : canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1.5 hover:text-primary transition-colors duration-state-change cursor-pointer"
                      >
                        <table.FlexRender header={header} />
                        <ArrowUpDown className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
                      </button>
                    ) : (
                      <table.FlexRender header={header} />
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody className="divide-y divide-outline-subtle">
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className="hover:bg-surface transition-colors duration-state-change">
              {row.getAllCells().map((cell) => (
                <td key={cell.id} className="py-3 px-4">
                  <table.FlexRender cell={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
