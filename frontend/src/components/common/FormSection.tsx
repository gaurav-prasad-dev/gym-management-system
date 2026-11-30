import React from 'react';
import { RotateCcw } from 'lucide-react';

interface FormSectionProps {
  icon?: React.ReactNode;
  title: string;
  onReset?: () => void;
  children: React.ReactNode;
  className?: string;
}

export const FormSection: React.FC<FormSectionProps> = ({
  icon,
  title,
  onReset,
  children,
  className = '',
}) => {
  return (
    <div
      className={`bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-glass p-5 sm:p-7 space-y-6 ${className}`}
    >
      {/* Section Header (Matching image-1.png) */}
      <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
        <div className="flex items-center space-x-2.5">
          {icon && <span className="text-[#346CB0]">{icon}</span>}
          <h3 className="text-sm sm:text-base font-bold text-[#1E293B] tracking-tight">
            {title}
          </h3>
        </div>

        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#475569] hover:text-[#0F172A] bg-white border border-slate-200 hover:bg-slate-50 shadow-2xs hover:border-slate-300 transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#346CB0]" />
            <span>Reset Section</span>
          </button>
        )}
      </div>

      {/* Form Controls Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {children}
      </div>
    </div>
  );
};
