import React from 'react';
import { UploadCloud } from 'lucide-react';

interface BaseInputProps {
  label: string;
  required?: boolean;
  error?: string;
  className?: string;
  helpText?: string;
}

export interface TextInputProps
  extends BaseInputProps,
    React.InputHTMLAttributes<HTMLInputElement> {
  icon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const TextInput: React.FC<TextInputProps> = ({
  label,
  required,
  error,
  className = '',
  helpText,
  icon,
  rightIcon,
  ...props
}) => {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
        {label} {required && <span className="text-rose-500 font-bold ml-0.5">*</span>}
      </label>
      <div className="relative">
        {icon && (
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            {icon}
          </span>
        )}
        <input
          {...props}
          className={`w-full ${
            icon ? 'pl-10' : 'px-3.5'
          } ${
            rightIcon ? 'pr-10' : 'pr-3.5'
          } py-2.5 sm:py-2.5 bg-white hover:border-slate-300 focus:bg-white border rounded-xl text-xs sm:text-sm text-[#1E293B] font-medium placeholder:text-slate-400 placeholder:font-normal transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#346CB0]/15 shadow-2xs ${
            error
              ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
              : 'border-slate-200 focus:border-[#346CB0]'
          } ${
            props.disabled
              ? 'opacity-70 bg-slate-50 text-slate-500 font-mono border-slate-200 cursor-not-allowed'
              : ''
          }`}
        />
        {rightIcon && (
          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            {rightIcon}
          </span>
        )}
      </div>
      {error && <p className="text-[11px] text-rose-500 font-semibold mt-1">{error}</p>}
      {helpText && !error && (
        <p className="text-[11px] text-slate-400 font-normal">{helpText}</p>
      )}
    </div>
  );
};

export interface SelectInputProps
  extends BaseInputProps,
    React.SelectHTMLAttributes<HTMLSelectElement> {
  options: { label: string; value: string }[];
}

export const SelectInput: React.FC<SelectInputProps> = ({
  label,
  required,
  error,
  options,
  className = '',
  helpText,
  ...props
}) => {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
        {label} {required && <span className="text-rose-500 font-bold ml-0.5">*</span>}
      </label>
      <select
        {...props}
        className={`w-full px-3.5 py-2.5 bg-white hover:border-slate-300 focus:bg-white border rounded-xl text-xs sm:text-sm text-[#1E293B] font-medium transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#346CB0]/15 cursor-pointer shadow-2xs ${
          error
            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
            : 'border-slate-200 focus:border-[#346CB0]'
        } ${
          props.disabled
            ? 'opacity-70 bg-slate-50 text-slate-500 border-slate-200 cursor-not-allowed'
            : ''
        }`}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && <p className="text-[11px] text-rose-500 font-semibold mt-1">{error}</p>}
      {helpText && !error && (
        <p className="text-[11px] text-slate-400 font-normal">{helpText}</p>
      )}
    </div>
  );
};

export interface TextAreaInputProps
  extends BaseInputProps,
    React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

export const TextAreaInput: React.FC<TextAreaInputProps> = ({
  label,
  required,
  error,
  className = '',
  helpText,
  ...props
}) => {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
        {label} {required && <span className="text-rose-500 font-bold ml-0.5">*</span>}
      </label>
      <textarea
        rows={3}
        {...props}
        className={`w-full px-3.5 py-2.5 bg-white hover:border-slate-300 focus:bg-white border rounded-xl text-xs sm:text-sm text-[#1E293B] font-medium placeholder:text-slate-400 placeholder:font-normal transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#346CB0]/15 shadow-2xs resize-none ${
          error
            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
            : 'border-slate-200 focus:border-[#346CB0]'
        } ${
          props.disabled
            ? 'opacity-70 bg-slate-50 text-slate-500 border-slate-200 cursor-not-allowed'
            : ''
        }`}
      />
      {error && <p className="text-[11px] text-rose-500 font-semibold mt-1">{error}</p>}
      {helpText && !error && (
        <p className="text-[11px] text-slate-400 font-normal">{helpText}</p>
      )}
    </div>
  );
};

export interface DropzoneProps {
  label: string;
  title: string;
  subtitle?: string;
  onFileSelect?: (file: File) => void;
  className?: string;
}

export const FileUploadDropzone: React.FC<DropzoneProps> = ({
  label,
  title,
  subtitle = 'Click to browse • JPG, PNG (Max 5MB)',
  onFileSelect,
  className = '',
}) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = React.useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setFileName(file.name);
      if (onFileSelect) {
        onFileSelect(file);
      }
    }
  };

  return (
    <div className={`space-y-2 col-span-full ${className}`}>
      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
        {label}
      </label>
      <div
        onClick={() => fileInputRef.current?.click()}
        className="w-full border-2 border-dashed border-slate-300 hover:border-[#346CB0] rounded-2xl py-8 px-4 flex flex-col items-center justify-center cursor-pointer bg-slate-50/50 hover:bg-[#F4F9FD]/60 transition-all duration-150 group"
      >
        <div className="p-3.5 bg-white rounded-2xl text-[#346CB0] border border-slate-200/80 group-hover:scale-105 group-hover:border-[#346CB0]/40 transition-all mb-3 shadow-2xs">
          <UploadCloud className="w-6 h-6 stroke-[1.75]" />
        </div>
        <span className="text-xs sm:text-sm font-bold text-[#1E293B] group-hover:text-[#346CB0] transition-colors">
          {fileName ? `Selected: ${fileName}` : title}
        </span>
        <span className="text-[11px] text-slate-400 mt-1">{subtitle}</span>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png, image/jpeg"
          className="hidden"
          onChange={handleChange}
        />
      </div>
    </div>
  );
};
