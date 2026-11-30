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
    <div className="min-h-screen bg-gradient-to-br from-[#CDE9ED]/35 via-[#DCECF7]/30 to-[#E9E3F7]/35 text-[#303943] flex">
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
      <div className="flex-1 flex flex-col lg:pl-72 min-w-0 pr-0 lg:pr-4 py-4">
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8">
          {/* Mobile-only Header to open navigation drawer */}
          <div className="lg:hidden flex items-center justify-between mb-5 px-1 py-1">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2.5 rounded-2xl text-[#303943] bg-white/80 border border-slate-200/60 shadow-glass-sm hover:bg-white transition-colors"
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

          <main className="space-y-6 pb-12">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
};
