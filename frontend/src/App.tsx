import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { MainLayout } from './components/layout/MainLayout';
import { MetricGrid } from './components/dashboard/MetricGrid';
import { QuickActions } from './components/dashboard/QuickActions';
import { AttendanceOverviewCard } from './components/dashboard/AttendanceOverviewCard';
import { RecentActivity } from './components/dashboard/RecentActivity';
import { MembersListPage } from './pages/members/MembersListPage';
import { AddMemberPage } from './pages/members/AddMemberPage';
import { MemberDetailPage } from './pages/members/MemberDetailPage';
import { EditMemberPage } from './pages/members/EditMemberPage';
import { MembershipsPage } from './pages/memberships/MembershipsPage';
import { MasterMembershipPage } from './pages/memberships/MasterMembershipPage';
import { SchemesPage } from './pages/memberships/SchemesPage';
import { RenewalsPage } from './pages/memberships/RenewalsPage';
import { AddMembershipPlanPage } from './pages/memberships/AddMembershipPlanPage';
import { EditMembershipPlanPage } from './pages/memberships/EditMembershipPlanPage';
import { AssignMembershipPage } from './pages/memberships/AssignMembershipPage';
import { PaymentDashboardPage } from './pages/payments/PaymentDashboardPage';
import { PaymentRecordsPage } from './pages/payments/PaymentRecordsPage';
import { CollectPaymentPage } from './pages/payments/CollectPaymentPage';
import { PendingPaymentsPage } from './pages/payments/PendingPaymentsPage';
import { InvoicesReceiptsPage } from './pages/payments/InvoicesReceiptsPage';
import { InvoiceDetailPage } from './pages/payments/InvoiceDetailPage';
import { RefundsPage } from './pages/payments/RefundsPage';
import { StaffDirectoryPage } from './pages/staff/StaffDirectoryPage';
import { AddStaffPage } from './pages/staff/AddStaffPage';
import { StaffDetailPage } from './pages/staff/StaffDetailPage';
import { EditStaffPage } from './pages/staff/EditStaffPage';
import { Calendar } from 'lucide-react';

function DashboardView() {
  const navigate = useNavigate();

  const todayFormatted = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="space-y-6">
      {/* Dashboard Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-1">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-[#303943] tracking-tight">
            Gym Management Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-[#84909D] mt-0.5">
            Operational Overview &bull; IronPulse Fitness Club
          </p>
        </div>

        {/* Date Pill */}
        <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-white/70 border border-slate-200/50 text-xs text-[#303943] font-semibold shadow-glass-sm self-start sm:self-auto">
          <Calendar className="w-3.5 h-3.5 text-[#346CB0]" />
          <span>{todayFormatted}</span>
        </div>
      </div>

      {/* 1. Quick Operational Shortcuts */}
      <QuickActions
        onRegisterMember={() => navigate('/members/add')}
        onManageMemberships={() => navigate('/memberships')}
        onRecordPayment={() => navigate('/payments/collect')}
      />

      {/* 2. Core Operational Metrics Cards */}
      <div>
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#84909D] mb-3">
          Key Operational Metrics
        </h2>
        <MetricGrid />
      </div>

      {/* 3. Weekly Attendance Trends & Recent Activity Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        <AttendanceOverviewCard />
        <RecentActivity />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <MainLayout>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardView />} />
          <Route path="/members" element={<MembersListPage />} />
          <Route path="/members/add" element={<AddMemberPage />} />
          <Route path="/members/:id" element={<MemberDetailPage />} />
          <Route path="/members/:id/edit" element={<EditMemberPage />} />
          <Route path="/memberships" element={<MembershipsPage />} />
          <Route path="/memberships/schemes" element={<SchemesPage />} />
          <Route path="/memberships/renewals" element={<RenewalsPage />} />
          <Route path="/memberships/new" element={<MasterMembershipPage />} />
          <Route path="/memberships/master" element={<MasterMembershipPage />} />
          <Route path="/memberships/enroll" element={<MasterMembershipPage />} />
          <Route path="/memberships/plans/new" element={<AddMembershipPlanPage />} />
          <Route path="/memberships/plans/:id/edit" element={<EditMembershipPlanPage />} />
          <Route path="/memberships/assign" element={<AssignMembershipPage />} />
          <Route path="/payments" element={<PaymentDashboardPage />} />
          <Route path="/payments/collect" element={<CollectPaymentPage />} />
          <Route path="/payments/records" element={<PaymentRecordsPage />} />
          <Route path="/payments/pending" element={<PendingPaymentsPage />} />
          <Route path="/payments/invoices" element={<InvoicesReceiptsPage />} />
          <Route path="/payments/invoices/:id" element={<InvoiceDetailPage />} />
          <Route path="/payments/refunds" element={<RefundsPage />} />
          <Route path="/staff" element={<StaffDirectoryPage />} />
          <Route path="/staff/add" element={<AddStaffPage />} />
          <Route path="/staff/:id" element={<StaffDetailPage />} />
          <Route path="/staff/:id/edit" element={<EditStaffPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </MainLayout>
    </BrowserRouter>
  );
}
