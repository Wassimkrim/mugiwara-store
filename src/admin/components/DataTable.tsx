import React from 'react';
import { Plus, Search } from 'lucide-react';

export interface DataTableColumn<T> {
  key: string;
  label: string;
  render: (row: T) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T extends { id: string }> {
  rows: T[];
  columns: DataTableColumn<T>[];
  renderMobileCard: (row: T) => React.ReactNode;
  search?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  emptyText?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  toolbarExtra?: React.ReactNode;
}

export default function DataTable<T extends { id: string }>({
  rows,
  columns,
  renderMobileCard,
  search,
  onSearchChange,
  searchPlaceholder = 'بحث...',
  emptyText = 'لا توجد عناصر لعرضها حالياً',
  emptyActionLabel = 'إضافة',
  onEmptyAction,
  toolbarExtra,
}: DataTableProps<T>) {
  return (
    <div dir="rtl" className="space-y-3">
      {(onSearchChange || toolbarExtra) && (
        <div className="flex flex-wrap items-center gap-2.5">
          {onSearchChange && (
            <div className="relative flex-1 min-w-[210px]">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search || ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-white pr-9 pl-3 py-2 font-arabic text-sm"
              />
            </div>
          )}
          {toolbarExtra}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-3">
          <p className="font-arabic text-sm text-slate-500">{emptyText}</p>
          {onEmptyAction && (
            <button
              type="button"
              onClick={onEmptyAction}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-4 py-2 font-arabic text-xs text-white shadow-xs cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{emptyActionLabel}</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto rounded-2xl bg-white border border-slate-200 shadow-xs">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 text-slate-600 font-arabic text-xs">
                <tr>
                  {columns.map((c) => (
                    <th key={c.key} className={`p-3 font-bold ${c.className || ''}`}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    {columns.map((c) => (
                      <td key={c.key} className={`p-3 ${c.className || ''}`}>
                        {c.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile stacked cards */}
          <div className="md:hidden space-y-2.5">
            {rows.map((row) => (
              <div
                key={row.id}
                className="rounded-2xl bg-white border border-slate-200 p-3 shadow-xs"
              >
                {renderMobileCard(row)}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
