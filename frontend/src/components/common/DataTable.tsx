import React, { useState } from 'react';
import {
  Search,
  Download,
  Activity,
  Filter,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Columns,
  FileText,
} from 'lucide-react';

export interface ColumnDef<T> {
  key: string;
  label: string;
  sortable?: boolean;
  filterable?: boolean;
  filterPlaceholder?: string;
  width?: string;
  render?: (row: T, index: number) => React.ReactNode;
}

export interface StatPill {
  label: string;
  count: number | string;
  color?: 'blue' | 'green' | 'amber' | 'rose' | 'sky';
}

export interface DataTableProps<T> {
  title?: string;
  subtitle?: string;
  statPills?: StatPill[];
  primaryAction?: {
    label: string;
    onClick: () => void;
  };
  totalCountText?: string;
  columns: ColumnDef<T>[];
  data: T[];
  isLoading?: boolean;
  emptyMessage?: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  columnFilters?: Record<string, string>;
  onColumnFilterChange?: (key: string, value: string) => void;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    onLimitChange: (limit: number) => void;
  };
  selectedIds?: string[];
  onSelectAll?: (checked: boolean) => void;
  onSelectRow?: (id: string, checked: boolean) => void;
  getRowId?: (row: T) => string;
  onExport?: () => void;
  extraHeaderActions?: React.ReactNode;
}

export function DataTable<T>({
  title,
  subtitle,
  statPills = [],
  primaryAction,
  totalCountText,
  columns,
  data,
  isLoading = false,
  emptyMessage = 'No records found',
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search records...',
  columnFilters = {},
  onColumnFilterChange,
  sortBy,
  sortOrder = 'desc',
  onSort,
  pagination,
  selectedIds = [],
  onSelectAll,
  onSelectRow,
  getRowId,
  onExport,
  extraHeaderActions,
}: DataTableProps<T>) {
  const [showFilters, setShowFilters] = useState<boolean>(true);
  const [showActivityModal, setShowActivityModal] = useState<boolean>(false);
  const [showColumnsModal, setShowColumnsModal] = useState<boolean>(false);
  const allSelected = data.length > 0 && selectedIds.length === data.length;
  const isFilterable = columns.some((c) => c.filterable);

  const getPillStyle = (color?: string) => {
    switch (color) {
      case 'green':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
      case 'amber':
        return 'bg-amber-50 text-amber-700 border-amber-200/80';
      case 'rose':
        return 'bg-rose-50 text-rose-700 border-rose-200/80';
      case 'sky':
        return 'bg-sky-50 text-sky-700 border-sky-200/80';
      default:
        return 'bg-[#EBF3FB] text-[#346CB0] border-blue-200/80';
    }
  };

  return (
    /* All three sections (Header, Search Toolbar, and Table) in the SAME BOX / CARD */
    <div className="bg-white/90 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-glass overflow-hidden">
      {/* 1. Top Header Section inside the Card */}
      {title && (
        <div className="p-4 sm:p-5 lg:p-6 border-b border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/60">
          <div>
            <h1 className="text-2xl sm:text-[26px] font-bold text-[#303943] tracking-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs sm:text-sm text-[#84909D] mt-1">{subtitle}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {statPills.map((pill, idx) => (
              <div
                key={idx}
                className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold shadow-2xs ${getPillStyle(
                  pill.color
                )}`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                <span>{pill.label}</span>
                <span className="font-bold ml-0.5">{pill.count}</span>
              </div>
            ))}

            {primaryAction && (
              <button
                type="button"
                onClick={primaryAction.onClick}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] active:scale-[0.98] text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all duration-150 cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>{primaryAction.label}</span>
              </button>
            )}

            {extraHeaderActions}
          </div>
        </div>
      )}

      {/* 2. Action Toolbar Section inside the SAME Card */}
      <div className="p-3 sm:p-4 border-b border-slate-200/80 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Total Members Pill, Search Input, Activity, Filters */}
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          {totalCountText && (
            <div className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-[#EBF3FB] text-[#346CB0] text-xs font-bold border border-blue-200/70 shadow-2xs">
              <FileText className="w-3.5 h-3.5" />
              <span>{totalCountText}</span>
            </div>
          )}

          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#84909D]" />
            <input
              type="text"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full pl-9 pr-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs text-[#303943] placeholder-[#AAB4BE] focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20 focus:border-[#346CB0] shadow-2xs transition-all"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowActivityModal(!showActivityModal)}
            className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold text-[#303943] bg-white border border-slate-200 hover:bg-slate-50 shadow-2xs hover:border-slate-300 transition-all cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5 text-[#346CB0]" />
            <span>Activity</span>
          </button>

          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className={`inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold border shadow-2xs transition-all cursor-pointer ${
              showFilters
                ? 'bg-[#EBF3FB] border-[#346CB0] text-[#346CB0]'
                : 'bg-white border-slate-200 text-[#303943] hover:bg-slate-50 hover:border-slate-300'
            }`}
          >
            <Filter className="w-3.5 h-3.5 text-[#346CB0]" />
            <span>Filters</span>
          </button>
        </div>

        {/* Right: Export, Columns */}
        <div className="flex items-center space-x-2">
          {onExport && (
            <button
              type="button"
              onClick={onExport}
              className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold text-[#303943] bg-white border border-slate-200 hover:bg-slate-50 shadow-2xs hover:border-slate-300 transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#346CB0]" />
              <span>Export</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowColumnsModal(!showColumnsModal)}
            className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold text-[#303943] bg-white border border-slate-200 hover:bg-slate-50 shadow-2xs hover:border-slate-300 transition-all cursor-pointer"
          >
            <Columns className="w-3.5 h-3.5 text-[#346CB0]" />
            <span>Columns</span>
          </button>
        </div>
      </div>

      {/* 3. The Data Table with Proper Grid Lines Between Columns and Rows */}
      <div className="overflow-x-auto bg-white">
        <table className="w-full text-left border-collapse border-spacing-0 text-xs">
          {/* Header Row */}
          <thead>
            <tr className="bg-[#F8FAFC] text-[#475569] font-bold uppercase tracking-wider text-[11px]">
              {onSelectAll && (
                <th className="py-3 px-3.5 w-12 text-center border-b border-r border-slate-200">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) => onSelectAll(e.target.checked)}
                    className="rounded text-[#346CB0] focus:ring-0 cursor-pointer"
                  />
                </th>
              )}
              {columns.map((col, idx) => (
                <th
                  key={col.key}
                  className={`py-3 px-3.5 border-b border-r border-slate-200 ${
                    idx === columns.length - 1 ? 'border-r-0' : ''
                  } ${col.width ? col.width : ''} ${
                    col.sortable ? 'cursor-pointer hover:text-[#0F172A] select-none hover:bg-slate-100/70' : ''
                  } transition-colors`}
                  onClick={() => col.sortable && onSort && onSort(col.key)}
                >
                  <div className="inline-flex items-center space-x-1.5">
                    <span>{col.label}</span>
                    {col.sortable && (
                      <ArrowUpDown
                        className={`w-3 h-3 transition-transform ${
                          sortBy === col.key
                            ? `text-[#346CB0] ${sortOrder === 'asc' ? 'rotate-180' : ''}`
                            : 'text-slate-300'
                        }`}
                      />
                    )}
                  </div>
                </th>
              ))}
            </tr>

            {/* Column Filter Inputs Row (Exact pattern from image.png) */}
            {isFilterable && showFilters && onColumnFilterChange && (
              <tr className="bg-slate-50/60">
                {onSelectAll && (
                  <th className="py-2 px-3 border-b border-r border-slate-200" />
                )}
                {columns.map((col, idx) => (
                  <th
                    key={`filter-${col.key}`}
                    className={`py-2 px-2.5 border-b border-r border-slate-200 ${
                      idx === columns.length - 1 ? 'border-r-0' : ''
                    }`}
                  >
                    {col.filterable ? (
                      <input
                        type="text"
                        value={columnFilters[col.key] || ''}
                        onChange={(e) => onColumnFilterChange(col.key, e.target.value)}
                        placeholder={col.filterPlaceholder || col.label}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-normal text-[#303943] placeholder-[#AAB4BE] focus:outline-none focus:border-[#346CB0] focus:ring-1 focus:ring-[#346CB0]/20 shadow-2xs transition-all"
                      />
                    ) : null}
                  </th>
                ))}
              </tr>
            )}
          </thead>

          {/* Table Body */}
          <tbody className="text-[#334155]">
            {isLoading ? (
              <tr>
                <td
                  colSpan={columns.length + (onSelectAll ? 1 : 0)}
                  className="py-14 text-center text-[#84909D]"
                >
                  <div className="inline-flex items-center space-x-2">
                    <div className="w-5 h-5 border-2 border-[#346CB0] border-t-transparent rounded-full animate-spin" />
                    <span className="font-medium text-xs">Loading records...</span>
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (onSelectAll ? 1 : 0)}
                  className="py-14 text-center text-[#84909D]"
                >
                  <p className="font-semibold text-sm">{emptyMessage}</p>
                  <p className="text-xs text-slate-400 mt-1">Try adjusting your search or filters.</p>
                </td>
              </tr>
            ) : (
              data.map((row, idx) => {
                const rowId = getRowId ? getRowId(row) : (row as any).id || String(idx);
                const isChecked = selectedIds.includes(rowId);

                return (
                  <tr
                    key={rowId}
                    className={`hover:bg-[#F8FAFC] transition-colors group ${
                      isChecked ? 'bg-blue-50/40' : ''
                    }`}
                  >
                    {onSelectRow && (
                      <td className="py-3 px-3.5 text-center border-b border-r border-slate-200">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => onSelectRow(rowId, e.target.checked)}
                          className="rounded text-[#346CB0] focus:ring-0 cursor-pointer"
                        />
                      </td>
                    )}
                    {columns.map((col, colIdx) => (
                      <td
                        key={col.key}
                        className={`py-3 px-3.5 border-b border-r border-slate-200 ${
                          colIdx === columns.length - 1 ? 'border-r-0' : ''
                        } font-medium align-middle`}
                      >
                        {col.render ? col.render(row, idx) : (row as any)[col.key] ?? '-'}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* 4. Pagination Footer inside the SAME Card */}
      {pagination && (
        <div className="border-t border-slate-200 px-4 py-3 bg-white flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2">
              <span className="font-bold text-[11px] uppercase tracking-wider text-[#94A3B8]">
                ROWS
              </span>
              <select
                value={pagination.limit}
                onChange={(e) => pagination.onLimitChange(Number(e.target.value))}
                className="bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-[#303943] font-semibold focus:outline-none focus:border-[#346CB0] cursor-pointer shadow-2xs"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>

            <span className="font-medium text-slate-500">
              {pagination.total > 0
                ? `${(pagination.page - 1) * pagination.limit + 1}-${Math.min(
                    pagination.page * pagination.limit,
                    pagination.total
                  )} of ${pagination.total} records`
                : '0 records'}
            </span>
          </div>

          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={() => pagination.onPageChange(pagination.page - 1)}
              disabled={pagination.page <= 1}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#303943] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center space-x-1 shadow-2xs transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>

            {Array.from({ length: Math.min(pagination.totalPages || 1, 5) }).map((_, i) => {
              const pageNumber = i + 1;
              const isActive = pagination.page === pageNumber;
              return (
                <button
                  key={pageNumber}
                  onClick={() => pagination.onPageChange(pageNumber)}
                  className={`w-8 h-8 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#0F172A] text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-[#64748B] hover:bg-slate-50'
                  }`}
                >
                  {pageNumber}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => pagination.onPageChange(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#303943] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center space-x-1 shadow-2xs transition-colors cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
