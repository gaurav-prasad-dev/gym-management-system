import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  to?: string;
  badge?: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ items, className = '' }) => {
  return (
    <nav className={`flex items-center space-x-2 text-xs text-[#84909D] overflow-x-auto py-1 ${className || 'mb-4'}`}>
      <Link
        to="/dashboard"
        className="inline-flex items-center space-x-1.5 hover:text-[#346CB0] transition-colors font-medium shrink-0"
      >
        <Home className="w-3.5 h-3.5" />
        <span>Home</span>
      </Link>

      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={idx}>
            <ChevronRight className="w-3 h-3 text-slate-300 shrink-0" />
            {item.to && !isLast ? (
              <Link
                to={item.to}
                className="hover:text-[#346CB0] transition-colors font-medium shrink-0"
              >
                {item.label}
              </Link>
            ) : (
              <span className="font-semibold text-[#303943] shrink-0">
                {item.label}
              </span>
            )}

            {item.badge && (
              <span className="px-2 py-0.5 rounded-md bg-[#EBF3FB] text-[#346CB0] border border-blue-200/60 font-mono text-[11px] font-bold">
                {item.badge}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};
