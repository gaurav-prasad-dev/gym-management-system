import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import {
  RotateCcw,
  Search,
  Calendar,
  Clock,
  Phone,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  Users,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

interface SubscriptionItem {
  id: string;
  membershipCode: string;
  planNameSnapshot: string;
  planPriceSnapshot: number;
  finalAmount: number;
  discountAmount: number;
  startDate: string;
  endDate: string;
  status: string;
  totalPaid: number;
  pendingAmount: number;
  isExpired: boolean;
  member: {
    id: string;
    memberCode: string;
    fullName: string;
    phone: string;
    city?: string | null;
    status: string;
  };
  plan?: {
    id: string;
    name: string;
    durationValue: number;
    durationUnit: string;
  } | null;
}

export const RenewalsPage: React.FC = () => {
  const navigate = useNavigate();

  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [timeframeFilter, setTimeframeFilter] = useState<'7' | '15' | '30' | 'expired' | 'all'>('7');

  const fetchSubscriptions = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/v1/memberships/subscriptions?limit=100');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setSubscriptions(json.data);
        }
      }
    } catch (err) {
      console.error('Failed to load subscriptions for renewals:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const now = new Date();
  now.setHours(0, 0, 0, 0);

  // Groupings & Calculations
  const expiringNext7Days = subscriptions.filter((s) => {
    const end = new Date(s.endDate);
    const diffDays = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 7 && s.status === 'active';
  });

  const expiringNext15Days = subscriptions.filter((s) => {
    const end = new Date(s.endDate);
    const diffDays = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 15 && s.status === 'active';
  });

  const expiringNext30Days = subscriptions.filter((s) => {
    const end = new Date(s.endDate);
    const diffDays = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 30 && s.status === 'active';
  });

  const expiredSubscriptions = subscriptions.filter((s) => {
    const end = new Date(s.endDate);
    return end < now || s.status === 'expired';
  });

  // Filtered List based on timeframe and search
  const filteredList = subscriptions.filter((s) => {
    const end = new Date(s.endDate);
    const diffDays = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    if (timeframeFilter === '7' && (diffDays < 0 || diffDays > 7 || s.status !== 'active')) {
      return false;
    }
    if (timeframeFilter === '15' && (diffDays < 0 || diffDays > 15 || s.status !== 'active')) {
      return false;
    }
    if (timeframeFilter === '30' && (diffDays < 0 || diffDays > 30 || s.status !== 'active')) {
      return false;
    }
    if (timeframeFilter === 'expired' && diffDays >= 0 && s.status !== 'expired') {
      return false;
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchName = s.member?.fullName?.toLowerCase().includes(q);
      const matchCode = s.member?.memberCode?.toLowerCase().includes(q);
      const matchPhone = s.member?.phone?.includes(q);
      const matchMemCode = s.membershipCode?.toLowerCase().includes(q);
      if (!matchName && !matchCode && !matchPhone && !matchMemCode) return false;
    }

    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Breadcrumbs
          items={[
            { label: 'Dashboard', to: '/dashboard' },
            { label: 'Memberships', to: '/memberships' },
            { label: 'Renewals & Expirations' },
          ]}
        />
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-2">
          <div>
            <div className="flex items-center space-x-2.5">
              <div className="p-2 bg-[#EBF3FB] text-[#346CB0] rounded-xl">
                <RotateCcw className="w-5 h-5" />
              </div>
              <h1 className="text-2xl font-bold text-[#303943] tracking-tight">
                Renewals & Expirations Tracker
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[#84909D] mt-1 ml-9">
              Identify subscriptions expiring soon, engage members for renewal, and avoid lapses
            </p>
          </div>

          <button
            onClick={() => navigate('/memberships/enroll')}
            className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-[#346CB0] hover:bg-[#2b5992] text-white text-xs font-bold transition-all shadow-glass self-start sm:self-auto"
          >
            <Sparkles className="w-4 h-4" />
            <span>Master Enrollment</span>
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setTimeframeFilter('7')}
          className={`p-4 rounded-2xl border cursor-pointer transition-all ${
            timeframeFilter === '7'
              ? 'bg-amber-50/80 border-amber-300 ring-2 ring-amber-400/20 shadow-xs'
              : 'bg-white/80 border-white/80 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
              Expiring in 7 Days
            </span>
            <span className="p-1.5 rounded-lg bg-amber-100 text-amber-800">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-bold text-[#303943] mt-2">{expiringNext7Days.length}</p>
          <p className="text-[11px] text-[#84909D] mt-0.5">High priority renewals</p>
        </div>

        <div
          onClick={() => setTimeframeFilter('15')}
          className={`p-4 rounded-2xl border cursor-pointer transition-all ${
            timeframeFilter === '15'
              ? 'bg-blue-50/80 border-blue-300 ring-2 ring-blue-400/20 shadow-xs'
              : 'bg-white/80 border-white/80 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#346CB0]">
              Expiring in 15 Days
            </span>
            <span className="p-1.5 rounded-lg bg-blue-100 text-[#346CB0]">
              <Calendar className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-bold text-[#303943] mt-2">{expiringNext15Days.length}</p>
          <p className="text-[11px] text-[#84909D] mt-0.5">Upcoming follow-ups</p>
        </div>

        <div
          onClick={() => setTimeframeFilter('30')}
          className={`p-4 rounded-2xl border cursor-pointer transition-all ${
            timeframeFilter === '30'
              ? 'bg-purple-50/80 border-purple-300 ring-2 ring-purple-400/20 shadow-xs'
              : 'bg-white/80 border-white/80 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700">
              Expiring in 30 Days
            </span>
            <span className="p-1.5 rounded-lg bg-purple-100 text-purple-800">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-bold text-[#303943] mt-2">{expiringNext30Days.length}</p>
          <p className="text-[11px] text-[#84909D] mt-0.5">Monthly pipeline</p>
        </div>

        <div
          onClick={() => setTimeframeFilter('expired')}
          className={`p-4 rounded-2xl border cursor-pointer transition-all ${
            timeframeFilter === 'expired'
              ? 'bg-rose-50/80 border-rose-300 ring-2 ring-rose-400/20 shadow-xs'
              : 'bg-white/80 border-white/80 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
              Lapsed / Expired
            </span>
            <span className="p-1.5 rounded-lg bg-rose-100 text-rose-800">
              <AlertCircle className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-bold text-[#303943] mt-2">{expiredSubscriptions.length}</p>
          <p className="text-[11px] text-[#84909D] mt-0.5">Needs win-back contact</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white/80 backdrop-blur-md p-3.5 rounded-2xl border border-white/80 shadow-glass-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search member name, phone, code or subscription ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-medium text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold text-[#84909D]">
          <button
            onClick={() => setTimeframeFilter('7')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              timeframeFilter === '7' ? 'bg-amber-100 text-amber-900 shadow-xs' : 'hover:text-[#303943]'
            }`}
          >
            Next 7 Days ({expiringNext7Days.length})
          </button>
          <button
            onClick={() => setTimeframeFilter('15')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              timeframeFilter === '15' ? 'bg-blue-100 text-blue-900 shadow-xs' : 'hover:text-[#303943]'
            }`}
          >
            Next 15 Days
          </button>
          <button
            onClick={() => setTimeframeFilter('30')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              timeframeFilter === '30' ? 'bg-purple-100 text-purple-900 shadow-xs' : 'hover:text-[#303943]'
            }`}
          >
            Next 30 Days
          </button>
          <button
            onClick={() => setTimeframeFilter('expired')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              timeframeFilter === 'expired' ? 'bg-rose-100 text-rose-900 shadow-xs' : 'hover:text-[#303943]'
            }`}
          >
            Expired ({expiredSubscriptions.length})
          </button>
          <button
            onClick={() => setTimeframeFilter('all')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              timeframeFilter === 'all' ? 'bg-white text-[#303943] shadow-xs' : 'hover:text-[#303943]'
            }`}
          >
            All Active
          </button>
        </div>
      </div>

      {/* Renewals Table */}
      <div className="bg-white/90 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-white/80 shadow-glass overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <h3 className="text-sm font-bold text-[#303943]">Subscriptions Needing Renewal</h3>
            <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#346CB0] font-mono text-[10px] font-bold">
              {filteredList.length} members
            </span>
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-xs text-[#84909D] flex flex-col items-center space-y-2">
            <div className="w-7 h-7 border-3 border-[#346CB0] border-t-transparent rounded-full animate-spin" />
            <span>Loading renewal records...</span>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="py-16 text-center text-xs text-[#84909D] space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <p className="font-bold text-sm text-[#303943]">No renewals pending in this period</p>
            <p className="text-slate-400">All member subscriptions are currently up to date.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 text-[#84909D] font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <th className="py-3 px-4 border-r border-slate-200">Member</th>
                  <th className="py-3 px-4 border-r border-slate-200">Current Plan</th>
                  <th className="py-3 px-4 border-r border-slate-200">Expiry Date</th>
                  <th className="py-3 px-4 border-r border-slate-200">Countdown</th>
                  <th className="py-3 px-4 border-r border-slate-200">Payment Status</th>
                  <th className="py-3 px-4 text-center">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-[#303943]">
                {filteredList.map((item) => {
                  const end = new Date(item.endDate);
                  const diffDays = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                  const isPast = diffDays < 0;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                      {/* Member Column */}
                      <td className="py-3 px-4 border-r border-slate-200/60">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 rounded-full bg-[#EBF3FB] text-[#346CB0] font-bold text-xs flex items-center justify-center shrink-0">
                            {item.member?.fullName?.charAt(0) || 'M'}
                          </div>
                          <div>
                            <p
                              onClick={() => navigate(`/members/${item.member?.id}`)}
                              className="font-bold text-[#303943] hover:text-[#346CB0] cursor-pointer hover:underline"
                            >
                              {item.member?.fullName}
                            </p>
                            <p className="text-[10px] text-[#84909D] font-mono">
                              {item.member?.memberCode} &bull; {item.member?.phone}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Plan Column */}
                      <td className="py-3 px-4 border-r border-slate-200/60">
                        <div>
                          <p className="font-bold text-[#303943]">{item.planNameSnapshot}</p>
                          <span className="font-mono text-[10px] text-slate-500">
                            ₹{Number(item.finalAmount).toLocaleString()}
                          </span>
                        </div>
                      </td>

                      {/* Expiry Date */}
                      <td className="py-3 px-4 border-r border-slate-200/60">
                        <span className="font-semibold text-slate-700">
                          {end.toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </td>

                      {/* Countdown Badge */}
                      <td className="py-3 px-4 border-r border-slate-200/60">
                        {isPast ? (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold">
                            <Clock className="w-3 h-3" />
                            <span>Expired {Math.abs(diffDays)}d ago</span>
                          </span>
                        ) : diffDays <= 7 ? (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                            <AlertCircle className="w-3 h-3 text-amber-600" />
                            <span>{diffDays === 0 ? 'Expires Today' : `${diffDays} days left`}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#346CB0] text-[10px] font-bold">
                            <span>{diffDays} days left</span>
                          </span>
                        )}
                      </td>

                      {/* Payment Status */}
                      <td className="py-3 px-4 border-r border-slate-200/60">
                        {item.pendingAmount > 0 ? (
                          <span className="text-[11px] font-bold text-amber-700">
                            Due: ₹{item.pendingAmount.toLocaleString()}
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold text-emerald-700 flex items-center space-x-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Fully Settled</span>
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center space-x-2">
                          <a
                            href={`tel:${item.member?.phone}`}
                            title="Call Member"
                            className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#346CB0]"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                          <a
                            href={`https://wa.me/${item.member?.phone?.replace(/[^0-9]/g, '')}`}
                            target="_blank"
                            rel="noreferrer"
                            title="WhatsApp Reminder"
                            className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </a>
                          {item.pendingAmount > 0 && (
                            <button
                              onClick={() =>
                                navigate(`/payments/collect?memberId=${item.member?.id}`)
                              }
                              className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold cursor-pointer"
                            >
                              <span>Pay Due</span>
                            </button>
                          )}
                          <button
                            onClick={() =>
                              navigate(
                                `/memberships/enroll?memberId=${item.member?.id}&planId=${item.plan?.id || ''}`
                              )
                            }
                            className="inline-flex items-center space-x-1 px-3 py-1.5 bg-[#346CB0] hover:bg-[#2b5992] text-white rounded-xl text-xs font-bold shadow-2xs"
                          >
                            <span>Renew</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};