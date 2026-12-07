import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Dumbbell,
  LogOut,
  X,
  Users,
  CreditCard,
  Tag,
  RotateCcw,
  Wallet,
  Receipt,
  Clock,
  FileText,
  Undo2,
  PlusCircle,
  UserCog,
  UserPlus,
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeItem?: string;
  userName?: string;
  userRole?: string;
  onNavigate?: (item: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  userName = 'System Owner',
  userRole = 'Owner',
}) => {
  const location = useLocation();
  const isDashboardActive = location.pathname === '/' || location.pathname === '/dashboard';
  const isMembersActive = location.pathname.startsWith('/members') && !location.pathname.startsWith('/memberships');
  const isPlansActive =
    (location.pathname === '/memberships' ||
      location.pathname.startsWith('/memberships/plans') ||
      location.pathname === '/memberships/new' ||
      location.pathname === '/memberships/master' ||
      location.pathname === '/memberships/enroll') &&
    !location.pathname.startsWith('/memberships/schemes') &&
    !location.pathname.startsWith('/memberships/renewals');
  const isSchemesActive = location.pathname.startsWith('/memberships/schemes');
  const isRenewalsActive = location.pathname.startsWith('/memberships/renewals');
  const isPaymentDashActive = location.pathname === '/payments';
  const isCollectPaymentActive = location.pathname.startsWith('/payments/collect');
  const isPaymentRecordsActive = location.pathname.startsWith('/payments/records');
  const isPendingPaymentsActive = location.pathname.startsWith('/payments/pending');
  const isInvoicesActive = location.pathname.startsWith('/payments/invoices');
  const isRefundsActive = location.pathname.startsWith('/payments/refunds');
  const isStaffDirectoryActive =
    location.pathname === '/staff' ||
    (location.pathname.startsWith('/staff/') && !location.pathname.startsWith('/staff/add'));
  const isAddStaffActive = location.pathname.startsWith('/staff/add');

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-[#303943]/20 backdrop-blur-sm z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-white/90 backdrop-blur-xl border border-white/70 shadow-glass flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0 lg:my-3 lg:ml-3 lg:rounded-3xl ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Gym Brand Header */}
        <div className="h-20 flex items-center justify-between px-6 border-b border-slate-100/80">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-[#DCECF7] text-[#346CB0] rounded-2xl shadow-sm">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-[#303943] tracking-tight leading-none">
                IronPulse Gym
              </h1>
              <span className="text-[11px] text-[#84909D] font-medium">Management System</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#84909D] hover:text-[#303943] hover:bg-slate-100 lg:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean, Simple Navigation (Under Membership Management) */}
        <nav className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
          <div>
            <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#AAB4BE]">
              MAIN
            </span>
            <div className="mt-2 space-y-1">
              <NavLink
                to="/dashboard"
                onClick={onClose}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all duration-150 ${
                  isDashboardActive
                    ? 'bg-[#EBF3FB] text-[#303943] shadow-glass-sm'
                    : 'text-[#84909D] hover:text-[#303943] hover:bg-white/60'
                }`}
              >
                <LayoutDashboard className="w-4 h-4 text-[#346CB0]" />
                <span>Dashboard</span>
              </NavLink>
            </div>
          </div>

          <div>
            <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#AAB4BE]">
              MEMBERSHIP MANAGEMENT
            </span>
            <div className="mt-2 space-y-1">
              <NavLink
                to="/members"
                onClick={onClose}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all duration-150 ${
                  isMembersActive
                    ? 'bg-[#EBF3FB] text-[#303943] shadow-glass-sm'
                    : 'text-[#84909D] hover:text-[#303943] hover:bg-white/60'
                }`}
              >
                <Users className="w-4 h-4 text-[#346CB0]" />
                <span>Members</span>
              </NavLink>

              <NavLink
                to="/memberships"
                onClick={onClose}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all duration-150 ${
                  isPlansActive
                    ? 'bg-[#EBF3FB] text-[#303943] shadow-glass-sm'
                    : 'text-[#84909D] hover:text-[#303943] hover:bg-white/60'
                }`}
              >
                <CreditCard className="w-4 h-4 text-[#346CB0]" />
                <span>Membership Plans</span>
              </NavLink>

              <NavLink
                to="/memberships/schemes"
                onClick={onClose}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all duration-150 ${
                  isSchemesActive
                    ? 'bg-[#EBF3FB] text-[#303943] shadow-glass-sm'
                    : 'text-[#84909D] hover:text-[#303943] hover:bg-white/60'
                }`}
              >
                <Tag className="w-4 h-4 text-[#346CB0]" />
                <span>Schemes & Offers</span>
              </NavLink>

              <NavLink
                to="/memberships/renewals"
                onClick={onClose}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all duration-150 ${
                  isRenewalsActive
                    ? 'bg-[#EBF3FB] text-[#303943] shadow-glass-sm'
                    : 'text-[#84909D] hover:text-[#303943] hover:bg-white/60'
                }`}
              >
                <RotateCcw className="w-4 h-4 text-[#346CB0]" />
                <span>Renewals</span>
              </NavLink>
            </div>
          </div>

          <div>
            <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#AAB4BE]">
              PAYMENT &amp; BILLING
            </span>
            <div className="mt-2 space-y-1">
              <NavLink
                to="/payments"
                onClick={onClose}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all duration-150 ${
                  isPaymentDashActive
                    ? 'bg-[#EBF3FB] text-[#303943] shadow-glass-sm'
                    : 'text-[#84909D] hover:text-[#303943] hover:bg-white/60'
                }`}
              >
                <Wallet className="w-4 h-4 text-[#346CB0]" />
                <span>Payment Dashboard</span>
              </NavLink>

              <NavLink
                to="/payments/collect"
                onClick={onClose}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all duration-150 ${
                  isCollectPaymentActive
                    ? 'bg-[#EBF3FB] text-[#303943] shadow-glass-sm'
                    : 'text-[#84909D] hover:text-[#303943] hover:bg-white/60'
                }`}
              >
                <PlusCircle className="w-4 h-4 text-emerald-600" />
                <span>Collect Payment</span>
              </NavLink>

              <NavLink
                to="/payments/records"
                onClick={onClose}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all duration-150 ${
                  isPaymentRecordsActive
                    ? 'bg-[#EBF3FB] text-[#303943] shadow-glass-sm'
                    : 'text-[#84909D] hover:text-[#303943] hover:bg-white/60'
                }`}
              >
                <Receipt className="w-4 h-4 text-[#346CB0]" />
                <span>Payment Records</span>
              </NavLink>

              <NavLink
                to="/payments/pending"
                onClick={onClose}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all duration-150 ${
                  isPendingPaymentsActive
                    ? 'bg-[#EBF3FB] text-[#303943] shadow-glass-sm'
                    : 'text-[#84909D] hover:text-[#303943] hover:bg-white/60'
                }`}
              >
                <Clock className="w-4 h-4 text-amber-600" />
                <span>Pending Payments</span>
              </NavLink>

              <NavLink
                to="/payments/invoices"
                onClick={onClose}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all duration-150 ${
                  isInvoicesActive
                    ? 'bg-[#EBF3FB] text-[#303943] shadow-glass-sm'
                    : 'text-[#84909D] hover:text-[#303943] hover:bg-white/60'
                }`}
              >
                <FileText className="w-4 h-4 text-[#346CB0]" />
                <span>Invoices &amp; Receipts</span>
              </NavLink>

              <NavLink
                to="/payments/refunds"
                onClick={onClose}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all duration-150 ${
                  isRefundsActive
                    ? 'bg-[#EBF3FB] text-[#303943] shadow-glass-sm'
                    : 'text-[#84909D] hover:text-[#303943] hover:bg-white/60'
                }`}
              >
                <Undo2 className="w-4 h-4 text-rose-600" />
                <span>Refund Management</span>
              </NavLink>
            </div>
          </div>

          <div>
            <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#AAB4BE]">
              OPERATIONS &amp; STAFF
            </span>
            <div className="mt-2 space-y-1">
              <NavLink
                to="/staff"
                onClick={onClose}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all duration-150 ${
                  isStaffDirectoryActive
                    ? 'bg-[#EBF3FB] text-[#303943] shadow-glass-sm'
                    : 'text-[#84909D] hover:text-[#303943] hover:bg-white/60'
                }`}
              >
                <UserCog className="w-4 h-4 text-[#346CB0]" />
                <span>Staff Directory</span>
              </NavLink>

              <NavLink
                to="/staff/add"
                onClick={onClose}
                className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all duration-150 ${
                  isAddStaffActive
                    ? 'bg-[#EBF3FB] text-[#303943] shadow-glass-sm'
                    : 'text-[#84909D] hover:text-[#303943] hover:bg-white/60'
                }`}
              >
                <UserPlus className="w-4 h-4 text-[#346CB0]" />
                <span>Add Staff</span>
              </NavLink>
            </div>
          </div>
        </nav>

        {/* User profile & Logout at bottom */}
        <div className="p-4 border-t border-slate-100/80 bg-white/40 rounded-b-3xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#E9E3F7] text-[#644EA6] font-bold text-xs flex items-center justify-center shrink-0">
                {userName.charAt(0)}
              </div>
              <div className="truncate">
                <p className="text-xs font-bold text-[#303943] truncate">{userName}</p>
                <p className="text-[10px] font-medium text-[#84909D]">{userRole}</p>
              </div>
            </div>
            <button
              title="Sign Out"
              className="p-1.5 rounded-xl text-[#84909D] hover:text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
