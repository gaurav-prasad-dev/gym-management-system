import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Download,
  Activity,
  SlidersHorizontal,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Columns3,
  FileText,
  Check,
  X,
} from 'lucide-react';

export interface ColumnDef<T> {
  key: string;
  label: string;
  headerIcon?: React.ReactNode;
  sortable?: boolean;
  filterable?: boolean;
  filterPlaceholder?: string;
  filterOptions?: Array<{ label: string; value: string }>;
  width?: string;
  hideable?: boolean;
  render?: (row: T, index: number) => React.ReactNode;
}

export interface StatPill {
  label: string;
  count: number | string;
  color?: 'blue' | 'green' | 'amber' | 'rose' | 'sky';
  icon?: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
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
  onClearFilters?: () => void;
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
  activityPanel?: React.ReactNode;
  hasActiveActivityFilter?: boolean;
  inlineHeaderSubtitle?: boolean;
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
  onClearFilters,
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
  activityPanel,
  hasActiveActivityFilter = false,
  inlineHeaderSubtitle = false,
}: DataTableProps<T>) {
  const [showFilters, setShowFilters] = useState<boolean>(true);
  const [showActivityPanel, setShowActivityPanel] = useState<boolean>(false);
  const [showColumnsMenu, setShowColumnsMenu] = useState<boolean>(false);
  const [hiddenColumnKeys, setHiddenColumnKeys] = useState<string[]>([]);
  const columnsMenuRef = useRef<HTMLDivElement>(null);

  const visibleColumns = columns.filter((col) => !hiddenColumnKeys.includes(col.key));
  const allSelected = data.length > 0 && selectedIds.length === data.length;
  const isFilterable = visibleColumns.some((c) => c.filterable);
  const activeFilterCount = Object.values(columnFilters).filter((v) => v && v.trim() !== '').length;

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (columnsMenuRef.current && !columnsMenuRef.current.contains(e.target as Node)) {
        setShowColumnsMenu(false);
      }
    };
    if (showColumnsMenu) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showColumnsMenu]);

  const toggleColumnVisibility = (key: string) => {
    setHiddenColumnKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const getPillStyle = (color?: string, active?: boolean) => {
    const activeRing = active ? 'ring-2 ring-offset-1 ring-[#0F172A]/25 font-semibold' : '';
    switch (color) {
      case 'green':
        return `bg-[#ECFDF5] text-[#15803D] border-[#BBF7D0] ${activeRing}`;
      case 'amber':
        return `bg-[#FFFBEB] text-[#B45309] border-[#FDE68A] ${activeRing}`;
      case 'rose':
        return `bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3] ${activeRing}`;
      case 'sky':
        return `bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE] ${activeRing}`;
      default:
        return `bg-[#EEF4FF] text-[#2563EB] border-[#DBEAFE] ${activeRing}`;
    }
  };

  const getPageNumbers = () => {
    const total = Math.max(1, pagination?.totalPages || 1);
    const current = pagination?.page || 1;
    if (total <= 5) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const start = Math.max(1, Math.min(current - 2, total - 4));
    return Array.from({ length: 5 }, (_, i) => start + i);
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-[0_2px_12px_rgba(15,23,42,0.04)] overflow-hidden">
      {/* 1. Top Header Section (Matching onefincorp ERP style) */}
      {title && (
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white">
          <div
            className={
              inlineHeaderSubtitle
                ? 'flex flex-col sm:flex-row sm:items-baseline sm:gap-3'
                : 'space-y-0.5'
            }
          >
            <h1 className="text-xl sm:text-[22px] font-bold text-[#0F172A] tracking-tight leading-snug">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-[#64748B] font-normal leading-relaxed">{subtitle}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {statPills.map((pill, idx) => {
              const Tag = pill.onClick ? 'button' : 'div';
              return (
                <Tag
                  key={idx}
                  type={pill.onClick ? 'button' : undefined}
                  onClick={pill.onClick}
                  className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${getPillStyle(
                    pill.color,
                    pill.active
                  )} ${pill.onClick ? 'cursor-pointer hover:opacity-90 active:scale-[0.98]' : ''}`}
                >
                  {pill.icon ? (
                    <span className="shrink-0 flex items-center">{pill.icon}</span>
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                  )}
                  <span>{pill.label}</span>
                  <span className="font-bold ml-0.5 tabular-nums">{pill.count}</span>
                </Tag>
              );
            })}

            {primaryAction && (
              <button
                type="button"
                onClick={primaryAction.onClick}
                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] active:scale-[0.98] text-white text-xs font-semibold shadow-sm transition-all duration-150 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{primaryAction.label.replace(/^\+\s*/, '')}</span>
              </button>
            )}

            {extraHeaderActions}
          </div>
        </div>
      )}

      {/* 2. Action Toolbar Section */}
      <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Total Pill, Search Input, Activity, Filters */}
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          {totalCountText && (
            <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#EEF4FF] text-[#2563EB] text-xs font-semibold border border-[#DBEAFE]">
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>{totalCountText}</span>
            </div>
          )}

          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 focus:border-[#2563EB] transition-all"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowActivityPanel((prev) => !prev)}
            className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
              showActivityPanel || hasActiveActivityFilter
                ? 'bg-[#EEF4FF] border-[#93C5FD] text-[#2563EB]'
                : 'text-[#334155] bg-white border-[#E2E8F0] hover:bg-slate-50'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Activity</span>
            {hasActiveActivityFilter && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
              showFilters
                ? 'bg-[#EEF4FF] border-[#93C5FD] text-[#2563EB]'
                : 'bg-white border-[#E2E8F0] text-[#334155] hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#2563EB] text-white text-[10px] font-bold">
                {activeFilterCount}
              </span>
            )}
          </button>

          {activeFilterCount > 0 && onClearFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* Right: Export, Columns */}
        <div className="flex items-center space-x-2 relative" ref={columnsMenuRef}>
          {onExport && (
            <button
              type="button"
              onClick={onExport}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#334155] bg-white border border-[#E2E8F0] hover:bg-slate-50 transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#475569]" />
              <span>Export</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowColumnsMenu((prev) => !prev)}
            className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
              showColumnsMenu || hiddenColumnKeys.length > 0
                ? 'bg-[#EEF4FF] border-[#93C5FD] text-[#2563EB]'
                : 'text-[#334155] bg-white border-[#E2E8F0] hover:bg-slate-50'
            }`}
          >
            <Columns3 className="w-3.5 h-3.5 text-[#475569]" />
            <span>Columns</span>
          </button>

          {showColumnsMenu && (
            <div className="absolute right-0 top-full mt-2 w-56 rounded-xl bg-white border border-[#E2E8F0] shadow-lg z-30 p-2.5 space-y-1">
              <div className="flex items-center justify-between px-2 py-1 border-b border-slate-100 mb-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Visible Columns
                </span>
                {hiddenColumnKeys.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHiddenColumnKeys([])}
                    className="text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
              {columns
                .filter((col) => col.hideable !== false && col.key !== 'actions')
                .map((col) => {
                  const isVisible = !hiddenColumnKeys.includes(col.key);
                  return (
                    <button
                      key={col.key}
                      type="button"
                      onClick={() => toggleColumnVisibility(col.key)}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-[#334155] hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span className="truncate">{col.label}</span>
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center border ${
                          isVisible
                            ? 'bg-[#0F172A] border-[#0F172A] text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isVisible && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
            </div>
          )}
        </div>
      </div>

      {/* 2b. Expandable Activity Filter & Live Activity Panel */}
      {showActivityPanel && (
        <div className="px-4 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          {activityPanel ? (
            activityPanel
          ) : (
            <div className="flex items-center justify-between text-xs text-[#64748B]">
              <span>
                Showing {data.length} record(s) on page {pagination?.page ?? 1}.
              </span>
              <button
                type="button"
                onClick={() => setShowActivityPanel(false)}
                className="text-[#2563EB] font-medium hover:underline cursor-pointer"
              >
                Close
              </button>
            </div>
          )}
        </div>
      )}

      {/* 3. Data Table */}
      <div className="overflow-x-auto bg-white">
        <table className="w-full text-left border-collapse border-spacing-0 text-xs">
          {/* Header Row */}
          <thead>
            <tr className="bg-[#F8FAFC] text-[#475569] font-semibold text-[11px] tracking-wide">
              {onSelectAll && (
                <th className="py-2.5 px-3 w-11 text-center border-b border-r border-[#E2E8F0]">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) => onSelectAll(e.target.checked)}
                    className="rounded border-slate-300 text-[#2563EB] focus:ring-0 cursor-pointer"
                  />
                </th>
              )}
              {visibleColumns.map((col, idx) => (
                <th
                  key={col.key}
                  className={`py-2.5 px-3.5 border-b border-r border-[#E2E8F0] whitespace-nowrap ${
                    idx === visibleColumns.length - 1 ? 'border-r-0' : ''
                  } ${col.width ? col.width : ''} ${
                    col.sortable ? 'cursor-pointer hover:text-[#0F172A] select-none hover:bg-slate-100/70' : ''
                  } transition-colors`}
                  onClick={() => col.sortable && onSort && onSort(col.key)}
                >
                  <div className="inline-flex items-center space-x-1.5">
                    {col.headerIcon && (
                      <span className="text-[#64748B] flex items-center">{col.headerIcon}</span>
                    )}
                    <span>{col.label}</span>
                    {col.sortable && (
                      <ArrowUpDown
                        className={`w-3 h-3 transition-transform ${
                          sortBy === col.key
                            ? `text-[#2563EB] ${sortOrder === 'asc' ? 'rotate-180' : ''}`
                            : 'text-slate-300'
                        }`}
                      />
                    )}
                  </div>
                </th>
              ))}
            </tr>

            {/* Inline Column Filter Inputs Row */}
            {isFilterable && showFilters && onColumnFilterChange && (
              <tr className="bg-[#FAFBFD]">
                {onSelectAll && (
                  <th className="py-2 px-3 border-b border-r border-[#E2E8F0]" />
                )}
                {visibleColumns.map((col, idx) => (
                  <th
                    key={`filter-${col.key}`}
                    className={`py-2 px-2.5 border-b border-r border-[#E2E8F0] ${
                      idx === visibleColumns.length - 1 ? 'border-r-0' : ''
                    }`}
                  >
                    {col.filterable ? (
                      col.filterOptions ? (
                        <select
                          value={columnFilters[col.key] || ''}
                          onChange={(e) => onColumnFilterChange(col.key, e.target.value)}
                          className="w-full px-2 py-1 bg-white border border-[#E2E8F0] rounded-lg text-[11px] font-normal text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB]/20 transition-all cursor-pointer"
                        >
                          <option value="">{col.filterPlaceholder || 'All'}</option>
                          {col.filterOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={columnFilters[col.key] || ''}
                          onChange={(e) => onColumnFilterChange(col.key, e.target.value)}
                          placeholder={col.filterPlaceholder || col.label}
                          className="w-full px-2.5 py-1 bg-white border border-[#E2E8F0] rounded-lg text-[11px] font-normal text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB]/20 transition-all"
                        />
                      )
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
                  colSpan={visibleColumns.length + (onSelectAll ? 1 : 0)}
                  className="py-14 text-center text-[#64748B]"
                >
                  <div className="inline-flex items-center space-x-2">
                    <div className="w-5 h-5 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
                    <span className="font-medium text-xs">Loading records...</span>
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={visibleColumns.length + (onSelectAll ? 1 : 0)}
                  className="py-14 text-center text-[#64748B]"
                >
                  <p className="font-semibold text-sm text-[#0F172A]">{emptyMessage}</p>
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
                      <td className="py-2.5 px-3 text-center border-b border-r border-[#E2E8F0]">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => onSelectRow(rowId, e.target.checked)}
                          className="rounded border-slate-300 text-[#2563EB] focus:ring-0 cursor-pointer"
                        />
                      </td>
                    )}
                    {visibleColumns.map((col, colIdx) => (
                      <td
                        key={col.key}
                        className={`py-2.5 px-3.5 border-b border-r border-[#E2E8F0] ${
                          colIdx === visibleColumns.length - 1 ? 'border-r-0' : ''
                        } font-normal align-middle`}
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

      {/* 4. Pagination Footer */}
      {pagination && (
        <div className="border-t border-[#E2E8F0] px-4 py-3 bg-white flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-[11px] uppercase tracking-wider text-[#94A3B8]">
                ROWS
              </span>
              <select
                value={pagination.limit}
                onChange={(e) => pagination.onLimitChange(Number(e.target.value))}
                className="bg-white border border-[#E2E8F0] rounded-lg px-2 py-1 text-xs text-[#0F172A] font-semibold focus:outline-none focus:border-[#2563EB] cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>

            <span className="font-medium text-slate-500">
              {pagination.total > 0
                ? `${(pagination.page - 1) * pagination.limit + 1}–${Math.min(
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
              className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#334155] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center space-x-1 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>

            {getPageNumbers().map((pageNumber) => {
              const isActive = pagination.page === pageNumber;
              return (
                <button
                  key={pageNumber}
                  type="button"
                  onClick={() => pagination.onPageChange(pageNumber)}
                  className={`w-7 h-7 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#0F172A] text-white shadow-xs'
                      : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:bg-slate-50'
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
              className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#334155] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center space-x-1 transition-colors cursor-pointer"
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
