import React, { useState } from 'react';
import { Sidebar } from './Sidebar';
import { Menu, Dumbbell } from 'lucide-react';

export interface MainLayoutProps {
  children: React.ReactNode;
  activeItem?: string;
  onNavigate?: (item: string) => void;
}

export const MainLayout: React.FC<MainLayoutProps> = ({
  children,
  activeItem,
  onNavigate,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-[#303943] flex">
      {/* Sidebar */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeItem={activeItem}
        onNavigate={(item) => {
          setSidebarOpen(false);
          if (onNavigate) onNavigate(item);
        }}
      />

      {/* Main Viewport Container */}
      <div className="flex-1 flex flex-col lg:pl-[276px] min-w-0 pr-0 lg:pr-3 py-3.5">
        <div className="w-full max-w-[1680px] mx-auto px-3 sm:px-5 lg:px-6 flex-1 flex flex-col">
          {/* Mobile-only Header to open navigation drawer */}
          <div className="lg:hidden flex items-center justify-between mb-4 px-1 py-1">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2.5 rounded-2xl text-[#303943] bg-white border border-slate-200 shadow-xs hover:bg-slate-50 transition-colors"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center space-x-2.5">
              <div className="p-2 bg-[#DCECF7] text-[#346CB0] rounded-xl">
                <Dumbbell className="w-4 h-4" />
              </div>
              <span className="font-bold text-sm text-[#303943]">IronPulse Gym</span>
            </div>
          </div>

          <main className="flex-1 space-y-5 pb-6">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
};
