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

export interface BulkActionItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'slate' | 'success' | 'warning' | 'danger' | 'primary';
  disabled?: boolean;
  onClick: () => void;
}

export interface SegmentedTabItem {
  key: string;
  label: string;
  active: boolean;
  onClick: () => void;
}

export interface DataTableProps<T> {
  title?: string;
  subtitle?: string;
  statPills?: StatPill[];
  primaryAction?: {
    label: string;
    onClick: () => void;
  };
  segmentedTabs?: SegmentedTabItem[];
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
  bulkActions?: BulkActionItem[];
  bulkActionLabel?: string | ((count: number) => string);
  bulkActionLoading?: boolean;
  onClearSelection?: () => void;
  onExport?: () => void;
  extraHeaderActions?: React.ReactNode;
  activityPanel?: React.ReactNode;
  hasActiveActivityFilter?: boolean;
  inlineHeaderSubtitle?: boolean;
  statPillsPosition?: 'right' | 'below';
}

export function DataTable<T>({
  title,
  subtitle,
  statPills = [],
  primaryAction,
  segmentedTabs = [],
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
  bulkActions = [],
  bulkActionLabel,
  bulkActionLoading = false,
  onClearSelection,
  onExport,
  extraHeaderActions,
  activityPanel,
  hasActiveActivityFilter = false,
  inlineHeaderSubtitle = false,
  statPillsPosition = 'right',
}: DataTableProps<T>) {
  const [showFilters, setShowFilters] = useState<boolean>(true);
  const [showActivityPanel, setShowActivityPanel] = useState<boolean>(false);
  const [showColumnsMenu, setShowColumnsMenu] = useState<boolean>(false);
  const [hiddenColumnKeys, setHiddenColumnKeys] = useState<string[]>([]);
  const columnsMenuRef = useRef<HTMLDivElement>(null);
  const headerCheckboxRef = useRef<HTMLInputElement>(null);

  const visibleColumns = columns.filter((col) => !hiddenColumnKeys.includes(col.key));
  const visibleRowIds = data.map((row, idx) =>
    getRowId ? getRowId(row) : (row as any).id || String(idx)
  );
  const selectedIdSet = new Set(selectedIds);
  const allSelected =
    visibleRowIds.length > 0 && visibleRowIds.every((id) => selectedIdSet.has(id));
  const someSelected =
    visibleRowIds.some((id) => selectedIdSet.has(id)) && !allSelected;
  const isFilterable = visibleColumns.some((c) => c.filterable);
  const activeFilterCount = Object.values(columnFilters).filter((v) => v && v.trim() !== '').length;

  useEffect(() => {
    if (headerCheckboxRef.current) {
      headerCheckboxRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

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

  const getBulkToneClass = (tone: BulkActionItem['tone'] = 'default') => {
    switch (tone) {
      case 'slate':
        return 'border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-800';
      case 'success':
        return 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100';
      case 'warning':
        return 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100';
      case 'danger':
        return 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100';
      case 'primary':
        return 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100';
      default:
        return 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
    }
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

  const renderStatPills = () =>
    statPills.map((pill, idx) => {
      const Tag = pill.onClick ? 'button' : 'div';
      return (
        <Tag
          key={idx}
          type={pill.onClick ? 'button' : undefined}
          onClick={pill.onClick}
          className={`inline-flex h-8.5 items-center space-x-1.5 px-3 py-1.5 rounded-lg border text-[11.5px] font-bold shadow-2xs transition-all ${getPillStyle(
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
          <span className="text-[12px] font-extrabold ml-0.5 tabular-nums">{pill.count}</span>
        </Tag>
      );
    });

  return (
    <div className="space-y-3">
      {/* 1. Top Page Header Bar (Matching /sales/b2c onefincorp ERP style) */}
      {title && (
        <div className="space-y-2.5 px-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className={
                inlineHeaderSubtitle
                  ? 'flex flex-wrap items-baseline gap-2.5'
                  : 'space-y-0.5'
              }
            >
              <h1 className="text-[22px] font-bold text-slate-900 tracking-tight leading-snug">
                {title}
              </h1>
              {subtitle && (
                <p className="text-[12.5px] text-slate-500 font-normal leading-relaxed">{subtitle}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 ml-auto">
              {statPillsPosition === 'right' && renderStatPills()}

              {extraHeaderActions}

              {primaryAction && (
                <button
                  type="button"
                  onClick={primaryAction.onClick}
                  className="inline-flex h-8.5 items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white text-[12px] font-bold shadow-xs transition-all duration-150 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>{primaryAction.label.replace(/^\+\s*/, '')}</span>
                </button>
              )}
            </div>
          </div>

          {statPillsPosition === 'below' && statPills.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {renderStatPills()}
            </div>
          )}
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_2px_12px_rgba(15,23,42,0.05)] overflow-hidden min-h-[calc(100vh-8.5rem)] flex flex-col">
      {/* 2. Action Toolbar Section */}
      <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/75 flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Segmented Tabs, Total Pill, Search Input, Activity, Filters */}
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          {segmentedTabs.length > 0 && (
            <div className="flex h-8 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
              {segmentedTabs.map((tab, idx) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={tab.onClick}
                  className={`px-3 text-[11px] font-bold transition-colors cursor-pointer ${
                    idx < segmentedTabs.length - 1 ? 'border-r border-slate-200' : ''
                  } ${
                    tab.active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {totalCountText && (
            <div className="inline-flex h-8 items-center space-x-1.5 px-2.5 rounded-lg bg-blue-50/60 text-blue-700 text-[11px] font-bold border border-blue-100 shrink-0">
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>{totalCountText}</span>
            </div>
          )}

          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-8 w-full pl-9 pr-8 bg-white border border-slate-200 rounded-lg text-[12px] font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-200 focus:border-slate-400 transition-all"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                title="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowActivityPanel((prev) => !prev)}
            className={`inline-flex h-8 items-center space-x-1.5 px-2.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
              showActivityPanel || hasActiveActivityFilter
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'text-slate-700 bg-white border-slate-200 shadow-2xs hover:bg-slate-50'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Activity</span>
            {hasActiveActivityFilter && (
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            className={`inline-flex h-8 items-center space-x-1.5 px-2.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
              showFilters || activeFilterCount > 0
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'bg-white border-slate-200 text-slate-700 shadow-2xs hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
          </button>

          {(activeFilterCount > 0 || searchValue) && onClearFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex h-8 items-center space-x-1 px-2.5 rounded-lg text-[11px] font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5 text-slate-400" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>

        {/* Right: Export, Columns */}
        <div className="flex items-center space-x-2 relative" ref={columnsMenuRef}>
          {onExport && (
            <button
              type="button"
              onClick={onExport}
              className="inline-flex h-8 items-center space-x-1.5 px-2.5 rounded-lg text-[11px] font-bold text-slate-700 bg-white border border-slate-200 shadow-2xs hover:bg-slate-50 transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowColumnsMenu((prev) => !prev)}
            className={`inline-flex h-8 items-center space-x-1.5 px-2.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
              showColumnsMenu || hiddenColumnKeys.length > 0
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'text-slate-700 bg-white border-slate-200 shadow-2xs hover:bg-slate-50'
            }`}
          >
            <Columns3 className="w-3.5 h-3.5" />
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

      {/* 2c. Bulk Selection Action Bar (shown when checkboxes are selected) */}
      {selectedIds.length > 0 && (bulkActions.length > 0 || onClearSelection) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2">
          <span className="rounded-md bg-[#0F172A] px-2.5 py-1 text-[12px] font-bold text-white tabular-nums">
            {selectedIds.length}{' '}
            {typeof bulkActionLabel === 'function'
              ? bulkActionLabel(selectedIds.length)
              : bulkActionLabel || 'selected'}
          </span>

          {bulkActions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {bulkActions.map((action) => {
                const isDisabled = bulkActionLoading || action.disabled;
                return (
                  <button
                    key={action.key}
                    type="button"
                    onClick={action.onClick}
                    disabled={isDisabled}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12px] font-semibold transition-all cursor-pointer disabled:cursor-not-allowed ${
                      isDisabled
                        ? 'border-slate-200 bg-slate-50 text-slate-400 opacity-60'
                        : getBulkToneClass(action.tone)
                    }`}
                  >
                    {action.icon && (
                      <span className="flex h-3.5 w-3.5 items-center justify-center">
                        {action.icon}
                      </span>
                    )}
                    <span>{action.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {onClearSelection && (
            <button
              type="button"
              onClick={onClearSelection}
              disabled={bulkActionLoading}
              className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-[12px] font-semibold text-slate-600 transition-all hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      )}

      {/* 3. Data Table */}
      <div className="flex-1 overflow-x-auto bg-white">
        <table className="w-full text-left border-collapse border-spacing-0 text-[12.5px]">
          {/* Header Row */}
          <thead>
            <tr className="bg-[#F8FAFC] text-[#475569] font-semibold text-[11px] tracking-wide">
              {onSelectAll && (
                <th className="py-2.5 px-3 w-11 text-center border-b border-r border-[#E2E8F0]">
                  <input
                    ref={headerCheckboxRef}
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) => onSelectAll(e.target.checked)}
                    aria-label="Select all visible records"
                    className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 cursor-pointer"
                  />
                </th>
              )}
              {visibleColumns.map((col, idx) => (
                <th
                  key={col.key}
                  className={`py-3 px-4 border-b border-r border-[#E2E8F0] whitespace-nowrap ${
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
                      <td
                        className="py-2.5 px-3 text-center border-b border-r border-[#E2E8F0]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => onSelectRow(rowId, e.target.checked)}
                          aria-label={`Select row ${rowId}`}
                          className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 cursor-pointer"
                        />
                      </td>
                    )}
                    {visibleColumns.map((col, colIdx) => (
                      <td
                        key={col.key}
                        className={`py-3 px-4 border-b border-r border-[#E2E8F0] ${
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
        <div className="mt-auto border-t border-[#E2E8F0] px-4 py-3 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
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
    </div>
  );
}
