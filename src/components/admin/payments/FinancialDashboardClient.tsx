"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  Download,
  Filter,
  Plus,
  Receipt as ReceiptIcon,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { ReceiptViewModal, ReceiptData } from "./ReceiptViewModal";
import { RecordPaymentModal } from "./RecordPaymentModal";
import { ReconcilePaymentModal, ReconcilePaymentItem } from "./ReconcilePaymentModal";
import { RefundAuthorizationModal, RefundablePaymentItem } from "./RefundAuthorizationModal";
import { FeeStructureModal, FeeStructureItem } from "./FeeStructureModal";

export interface FinancialMetrics {
  dailyCollection: number;
  monthlyCollection: number;
  yearlyCollection: number;
  totalCollection: number;
  pendingAmount: number;
  refundedAmount: number;
  paymentMethodBreakdown: Record<string, { count: number; total: number }>;
  categoryBreakdown: Record<string, { count: number; total: number }>;
  monthlyTrend: Array<{ month: string; amount: number; count: number }>;
}

export interface PaymentRow {
  id: string;
  memberId: string;
  amount: number | string;
  currency: string;
  status: string;
  paymentMode: string;
  paymentGateway?: string | null;
  gatewayOrderId?: string | null;
  gatewayPaymentId?: string | null;
  referenceNumber?: string | null;
  paidAt?: string | null;
  createdAt: string;
  member: {
    id: string;
    fullName: string;
    membershipNumber: string;
    enrollmentNumber?: string | null;
    mobile?: string | null;
  };
  feeCategory: {
    id: string;
    code: string;
    name: string;
  };
  feeStructure?: {
    id: string;
    amount: number | string;
  } | null;
  receipt?: {
    id: string;
    receiptNumber: string;
    issuedAt: string;
  } | null;
  adjustments: Array<{
    id: string;
    type: string;
    amount: number | string;
    reason: string;
    createdAt: string;
  }>;
  recordedBy?: {
    id: string;
    fullName: string;
    email: string;
  } | null;
}

export interface OutstandingDueMember {
  id: string;
  fullName: string;
  membershipNumber: string;
  enrollmentNumber?: string | null;
  mobile?: string | null;
  status: string;
  category: { code: string; name: string };
  validUntil: string | null;
  daysOverdue: number;
  standardFee: number;
  latePenalty: number;
  totalDue: number;
}

export interface CategoryStructureItem {
  id: string;
  amount: number | string;
  membershipCategory?: { code: string; name: string } | null;
  effectiveFrom: string;
  effectiveUntil?: string | null;
  isActive?: boolean;
}

export interface CategoryWithStructures {
  id: string;
  code: string;
  name: string;
  structures?: CategoryStructureItem[];
}

interface FinancialDashboardProps {
  initialPayments: PaymentRow[];
  initialPagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  initialMetrics: FinancialMetrics;
  initialFeeCategories: CategoryWithStructures[];
  initialDues: {
    summary: {
      totalOverdueMembers: number;
      aggregateDuesAmount: number;
      activeFeeAmount: number;
    };
    members: OutstandingDueMember[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
  };
}

export function FinancialDashboardClient({
  initialPayments,
  initialPagination,
  initialMetrics,
  initialFeeCategories,
  initialDues,
}: FinancialDashboardProps) {
  const [activeTab, setActiveTab] = useState<"ledger" | "structures" | "dues" | "refunds">("ledger");

  // State for Ledger
  const [payments, setPayments] = useState<PaymentRow[]>(initialPayments);
  const [pagination, setPagination] = useState(initialPagination);
  const [metrics, setMetrics] = useState<FinancialMetrics>(initialMetrics);
  const [feeCategories, setFeeCategories] = useState<CategoryWithStructures[]>(initialFeeCategories);
  const [dues] = useState(initialDues);
  const [loading, setLoading] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [paymentModeFilter, setPaymentModeFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Modals state
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [preselectedDueMember, setPreselectedDueMember] = useState<{
    id: string;
    fullName: string;
    membershipNumber: string;
    enrollmentNumber?: string | null;
  } | null>(null);

  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptData | null>(null);
  const [selectedReconcilePayment, setSelectedReconcilePayment] = useState<ReconcilePaymentItem | null>(null);
  const [selectedRefundPayment, setSelectedRefundPayment] = useState<RefundablePaymentItem | null>(null);
  const [selectedFeeStructure, setSelectedFeeStructure] = useState<FeeStructureItem | null>(null);
  const [isFeeModalOpen, setIsFeeModalOpen] = useState(false);

  // Fetch / Refresh Ledger Payments
  const fetchPayments = async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pagination.pageSize.toString(),
      });
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (categoryFilter !== "ALL") params.set("feeCategory", categoryFilter);
      if (paymentModeFilter !== "ALL") params.set("paymentMode", paymentModeFilter);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);

      const res = await fetch(`/api/v1/admin/payments?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setPayments(data.data.payments);
        setPagination(data.meta.pagination);
        setMetrics(data.data.metrics);
      }
    } catch (err) {
      console.error("Failed to load payments:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPayments(1);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setStatusFilter("ALL");
    setCategoryFilter("ALL");
    setPaymentModeFilter("ALL");
    setStartDate("");
    setEndDate("");
    setTimeout(() => {
      fetch(`/api/v1/admin/payments?page=1&pageSize=${pagination.pageSize}`)
        .then((r) => r.json())
        .then((d) => {
          if (d.data) {
            setPayments(d.data.payments);
            setPagination(d.meta.pagination);
            setMetrics(d.data.metrics);
          }
        });
    }, 50);
  };

  const handleExportCSV = () => {
    const params = new URLSearchParams({ format: "csv" });
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (categoryFilter !== "ALL") params.set("feeCategory", categoryFilter);
    if (paymentModeFilter !== "ALL") params.set("paymentMode", paymentModeFilter);
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);

    window.open(`/api/v1/admin/payments?${params.toString()}`, "_blank");
  };

  // View Receipt Modal trigger
  const handleViewReceipt = (payment: PaymentRow) => {
    if (!payment.receipt) return;
    const rData: ReceiptData = {
      receiptNumber: payment.receipt.receiptNumber,
      issuedAt: payment.receipt.issuedAt,
      amount: payment.amount,
      currency: payment.currency,
      paymentMode: payment.paymentMode,
      referenceNumber: payment.referenceNumber || payment.gatewayPaymentId,
      memberName: payment.member.fullName,
      membershipNumber: payment.member.membershipNumber,
      enrollmentNumber: payment.member.enrollmentNumber,
      feeCategoryName: payment.feeCategory.name,
      recordedBy: payment.recordedBy?.fullName || "Online Gateway System",
      adjustments: payment.adjustments,
    };
    setSelectedReceipt(rData);
  };

  const maxMonthly = Math.max(1, ...metrics.monthlyTrend.map((m) => m.amount));

  return (
    <div className="space-y-6">
      {/* Top Header & Global Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#202631] text-[#3979D5]">
              Treasury & Accounts Folio
            </span>
            <span className="text-xs font-medium text-slate-500">Official Financial Year 2026-27</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#202631] mt-1">
            Accounting, Collections & Fee Management
          </h1>
          <p className="text-sm text-slate-600">
            Real-time verified ledger transactions, counter receipts, outstanding dues, and institutional audit trails.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition"
          >
            <Download className="h-4 w-4 text-slate-500" />
            <span>Export Ledger (CSV)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedFeeStructure(null);
              setIsFeeModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#3979D5]/40 bg-white px-3.5 py-2 text-xs font-semibold text-[#202631] shadow-xs hover:bg-amber-50/50 transition"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#3979D5]" />
            <span>Configure Tariffs</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPreselectedDueMember(null);
              setIsRecordModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3979D5] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#2D67BC] transition"
          >
            <Plus className="h-4 w-4 text-[#3979D5]" />
            <span>Record Manual Payment</span>
          </button>
        </div>
      </div>

      {/* Real Financial Metrics Cards (Summary KPIs) */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        {/* Daily Collection */}
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Today&apos;s Revenue</span>
            <DollarSign className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-lg font-bold text-slate-900">
            ₹{metrics.dailyCollection.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5">Real-time collections</p>
        </div>

        {/* Monthly Collection */}
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">This Month</span>
            <Calendar className="h-4 w-4 text-[#202631]" />
          </div>
          <div className="text-lg font-bold text-[#202631]">
            ₹{metrics.monthlyCollection.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5">Current calendar month</p>
        </div>

        {/* Yearly Collection */}
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">FY 2026-27</span>
            <TrendingUp className="h-4 w-4 text-[#3979D5]" />
          </div>
          <div className="text-lg font-bold text-[#202631]">
            ₹{metrics.yearlyCollection.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5">Since April 1, 2026</p>
        </div>

        {/* Total Historical */}
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Total Ledger</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-lg font-bold text-emerald-700">
            ₹{metrics.totalCollection.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5">All captured transactions</p>
        </div>

        {/* Pending Reconciliations */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-amber-800 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Pending / Clearing</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-lg font-bold text-amber-900">
            ₹{metrics.pendingAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-amber-700 mt-0.5">Requires reconciliation</p>
        </div>

        {/* Total Refunds */}
        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-rose-800 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Refunds & Waivers</span>
            <RotateCcw className="h-4 w-4 text-rose-600" />
          </div>
          <div className="text-lg font-bold text-rose-700">
            ₹{metrics.refundedAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-rose-600 mt-0.5">Authorized adjustments</p>
        </div>

        {/* Outstanding Dues */}
        <div
          onClick={() => setActiveTab("dues")}
          className="rounded-xl border border-red-200 bg-red-50/50 p-3.5 shadow-xs cursor-pointer hover:bg-red-100/50 transition"
        >
          <div className="flex items-center justify-between text-red-800 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Arrears & Dues</span>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </div>
          <div className="text-lg font-bold text-red-700">
            ₹{dues.summary.aggregateDuesAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-red-600 mt-0.5">
            {dues.summary.totalOverdueMembers} advocates overdue
          </p>
        </div>
      </div>

      {/* Visual Analytics & Distribution Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 12-Month Collections Trend Chart (Real Database Sums) */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#202631] uppercase tracking-wider">
                12-Month Collection Trajectory
              </h3>
              <p className="text-xs text-slate-500">
                Calculated from verified institutional payments across all channels
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-700">
              Peak: ₹{maxMonthly.toLocaleString("en-IN")}
            </span>
          </div>

          {/* SVG Bar Chart */}
          <div className="h-48 flex items-end gap-2 pt-6 pb-2 px-1 border-b border-slate-100">
            {metrics.monthlyTrend.map((item, idx) => {
              const heightPercent = maxMonthly > 0 ? (item.amount / maxMonthly) * 100 : 0;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-1 group relative">
                  {/* Tooltip */}
                  <div className="absolute -top-10 hidden group-hover:flex flex-col items-center z-20 pointer-events-none">
                    <div className="bg-[#202631] text-white text-[10px] rounded px-2 py-1 shadow-md whitespace-nowrap">
                      <p className="font-bold">₹{item.amount.toLocaleString("en-IN")}</p>
                      <p className="text-slate-300">{item.count} receipts</p>
                    </div>
                    <div className="w-1.5 h-1.5 bg-[#202631] rotate-45 -mt-0.5"></div>
                  </div>

                  {/* Bar */}
                  <div className="w-full bg-slate-100 rounded-t-sm relative flex items-end h-36">
                    <div
                      style={{ height: `${Math.max(6, heightPercent)}%` }}
                      className={`w-full rounded-t-sm transition-all duration-300 ${
                        item.amount > 0 ? "bg-[#202631] group-hover:bg-[#3979D5]" : "bg-slate-200"
                      }`}
                    />
                  </div>
                  {/* Label */}
                  <span className="text-[10px] font-medium text-slate-500 truncate w-full text-center">
                    {item.month}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Revenue Distribution by Category */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#202631] uppercase tracking-wider mb-1">
              Revenue by Category
            </h3>
            <p className="text-xs text-slate-500 mb-4">Allocation of captured receipts</p>

            <div className="space-y-3">
              {Object.entries(metrics.categoryBreakdown).map(([cat, val]) => {
                const percent = metrics.totalCollection > 0 ? (val.total / metrics.totalCollection) * 100 : 0;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">{cat}</span>
                      <span className="font-mono text-slate-900">
                        ₹{val.total.toLocaleString("en-IN")} ({percent.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        style={{ width: `${percent}%` }}
                        className="bg-[#3979D5] h-full rounded-full transition-all duration-500"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Payment Method Badges */}
          <div className="pt-4 border-t border-slate-100 mt-4">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-2">
              Payment Methods Breakdown
            </span>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(metrics.paymentMethodBreakdown).map(([mode, val]) => (
                <span
                  key={mode}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium"
                >
                  <CreditCard className="h-3 w-3 text-slate-400" />
                  <span>{mode}:</span>
                  <strong className="text-slate-900">₹{val.total.toLocaleString("en-IN")}</strong>
                  <span className="text-[10px] text-slate-400">({val.count})</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("ledger")}
          className={`pb-3 px-3 text-sm font-semibold transition border-b-2 flex items-center gap-2 ${
            activeTab === "ledger"
              ? "border-[#202631] text-[#202631]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <ReceiptIcon className="h-4 w-4" />
          <span>General Financial Ledger</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 font-mono">
            {pagination.total}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("structures")}
          className={`pb-3 px-3 text-sm font-semibold transition border-b-2 flex items-center gap-2 ${
            activeTab === "structures"
              ? "border-[#202631] text-[#202631]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>Fee Schedules & Tariffs</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 font-mono">
            {feeCategories.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("dues")}
          className={`pb-3 px-3 text-sm font-semibold transition border-b-2 flex items-center gap-2 ${
            activeTab === "dues"
              ? "border-red-600 text-red-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <AlertTriangle className="h-4 w-4 text-red-600" />
          <span>Outstanding Dues & Arrears</span>
          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800 font-bold">
            {dues.summary.totalOverdueMembers}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("refunds")}
          className={`pb-3 px-3 text-sm font-semibold transition border-b-2 flex items-center gap-2 ${
            activeTab === "refunds"
              ? "border-rose-600 text-rose-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <RotateCcw className="h-4 w-4" />
          <span>Refunds & Adjustments Register</span>
        </button>
      </div>

      {/* TAB 1: General Financial Ledger */}
      {activeTab === "ledger" && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <form
            onSubmit={handleFilterSubmit}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {/* Search */}
              <div className="md:col-span-2 relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by advocate name, membership no, receipt, or UTR..."
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-[#202631] focus:outline-hidden focus:ring-1 focus:ring-[#202631]"
                />
              </div>

              {/* Status */}
              <div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#202631] focus:outline-hidden focus:ring-1 focus:ring-[#202631]"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="CAPTURED">CAPTURED (Success)</option>
                  <option value="PENDING">PENDING / Initiated</option>
                  <option value="REFUNDED">REFUNDED</option>
                  <option value="FAILED">FAILED</option>
                </select>
              </div>

              {/* Fee Category */}
              <div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#202631] focus:outline-hidden focus:ring-1 focus:ring-[#202631]"
                >
                  <option value="ALL">All Fee Categories</option>
                  <option value="RENEWAL">RENEWAL</option>
                  <option value="NEW_MEMBERSHIP">NEW_MEMBERSHIP</option>
                  <option value="VEHICLE_PASS">VEHICLE_PASS</option>
                  <option value="CLERK_REG">CLERK_REG</option>
                  <option value="INTERN_REG">INTERN_REG</option>
                  <option value="ID_CARD">ID_CARD</option>
                  <option value="LIBRARY_FEE">LIBRARY_FEE</option>
                  <option value="WELFARE_FUND">WELFARE_FUND</option>
                  <option value="CHAMBER_RENT">CHAMBER_RENT</option>
                </select>
              </div>

              {/* Payment Mode */}
              <div>
                <select
                  value={paymentModeFilter}
                  onChange={(e) => setPaymentModeFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#202631] focus:outline-hidden focus:ring-1 focus:ring-[#202631]"
                >
                  <option value="ALL">All Payment Modes</option>
                  <option value="CASH">CASH</option>
                  <option value="CHEQUE">CHEQUE</option>
                  <option value="DD">DEMAND DRAFT (DD)</option>
                  <option value="BANK_TRANSFER">BANK TRANSFER (NEFT/RTGS)</option>
                  <option value="UPI_MANUAL">UPI MANUAL</option>
                  <option value="RAZORPAY">ONLINE GATEWAY</option>
                </select>
              </div>
            </div>

            {/* Date Range & Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">Date Range:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="rounded-md border border-slate-300 px-2.5 py-1 text-xs text-slate-700"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded-md border border-slate-300 px-2.5 py-1 text-xs text-slate-700"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 transition"
                >
                  Reset Filters
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3979D5] px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#2D67BC] transition"
                >
                  <Filter className="h-3.5 w-3.5" />
                  <span>Apply Filters</span>
                </button>
              </div>
            </div>
          </form>

          {/* Ledger Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-700">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Receipt / Ref</th>
                    <th className="px-4 py-3">Advocate / Member</th>
                    <th className="px-4 py-3">Fee Category</th>
                    <th className="px-4 py-3 text-right">Amount (INR)</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400">
                        No financial records found matching criteria.
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => {
                      const isPending = p.status === "PENDING" || p.status === "INITIATED";
                      const isCaptured = p.status === "CAPTURED";
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70 transition">
                          {/* Receipt */}
                          <td className="px-4 py-3">
                            {p.receipt ? (
                              <button
                                type="button"
                                onClick={() => handleViewReceipt(p)}
                                className="font-mono text-xs font-semibold text-[#202631] hover:underline flex items-center gap-1"
                              >
                                <ReceiptIcon className="h-3.5 w-3.5 text-[#3979D5]" />
                                <span>{p.receipt.receiptNumber}</span>
                              </button>
                            ) : (
                              <span className="font-mono text-xs text-slate-400">
                                {p.referenceNumber || p.id.slice(0, 8)}
                              </span>
                            )}
                          </td>

                          {/* Member */}
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{p.member.fullName}</div>
                            <div className="text-xs text-slate-500 font-mono">
                              {p.member.membershipNumber}
                              {p.member.enrollmentNumber && ` • ${p.member.enrollmentNumber}`}
                            </div>
                          </td>

                          {/* Fee Category */}
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-800">
                              {p.feeCategory.name}
                            </span>
                          </td>

                          {/* Amount */}
                          <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                            ₹{Number(p.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>

                          {/* Mode */}
                          <td className="px-4 py-3">
                            <span className="text-xs font-medium text-slate-600">{p.paymentMode}</span>
                            {p.referenceNumber && (
                              <p className="text-[10px] text-slate-400 truncate max-w-[120px]">
                                {p.referenceNumber}
                              </p>
                            )}
                          </td>

                          {/* Date */}
                          <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                            {new Date(p.createdAt).toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </td>

                          {/* Status */}
                          <td className="px-4 py-3">
                            {p.status === "CAPTURED" && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
                                <CheckCircle2 className="h-3 w-3" />
                                <span>Captured</span>
                              </span>
                            )}
                            {isPending && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800">
                                <Clock className="h-3 w-3" />
                                <span>Pending</span>
                              </span>
                            )}
                            {p.status === "REFUNDED" && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-rose-100 text-rose-800">
                                <RotateCcw className="h-3 w-3" />
                                <span>Refunded</span>
                              </span>
                            )}
                            {p.status === "FAILED" && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-slate-200 text-slate-700">
                                <XCircle className="h-3 w-3" />
                                <span>Failed</span>
                              </span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {p.receipt && (
                                <button
                                  type="button"
                                  onClick={() => handleViewReceipt(p)}
                                  title="View Institutional Receipt"
                                  className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition"
                                >
                                  <ReceiptIcon className="h-4 w-4 text-[#3979D5]" />
                                </button>
                              )}

                              {isPending && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedReconcilePayment({
                                      id: p.id,
                                      amount: p.amount,
                                      currency: p.currency,
                                      paymentMode: p.paymentMode,
                                      status: p.status,
                                      createdAt: p.createdAt,
                                      referenceNumber: p.referenceNumber,
                                      member: p.member,
                                      feeCategory: p.feeCategory,
                                    })
                                  }
                                  title="Reconcile & Clear Payment"
                                  className="inline-flex items-center gap-1 rounded bg-amber-100 hover:bg-amber-200 px-2 py-1 text-xs font-semibold text-amber-900 transition"
                                >
                                  <RefreshCw className="h-3 w-3" />
                                  <span>Reconcile</span>
                                </button>
                              )}

                              {isCaptured && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedRefundPayment({
                                      id: p.id,
                                      amount: p.amount,
                                      currency: p.currency,
                                      status: p.status,
                                      paymentMode: p.paymentMode,
                                      createdAt: p.createdAt,
                                      receipt: p.receipt,
                                      member: p.member,
                                      feeCategory: p.feeCategory,
                                      adjustments: p.adjustments,
                                    })
                                  }
                                  title="Authorize Refund or Waiver"
                                  className="inline-flex items-center gap-1 rounded border border-slate-200 hover:border-rose-300 hover:bg-rose-50 px-2 py-1 text-xs font-semibold text-slate-600 hover:text-rose-700 transition"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  <span>Refund</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                <div>
                  Showing Page <strong className="text-slate-800">{pagination.page}</strong> of{" "}
                  <strong className="text-slate-800">{pagination.totalPages}</strong> (
                  {pagination.total} total transactions)
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => fetchPayments(pagination.page - 1)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold disabled:opacity-40 hover:bg-slate-100"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => fetchPayments(pagination.page + 1)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold disabled:opacity-40 hover:bg-slate-100"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Fee Schedules & Tariffs */}
      {activeTab === "structures" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#202631]">Institutional Fee Schedules</h3>
              <p className="text-xs text-slate-600">
                Configured charge rates applied to membership applications, renewals, passes, and certificates.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedFeeStructure(null);
                setIsFeeModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3979D5] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#2D67BC] transition"
            >
              <Plus className="h-4 w-4 text-[#3979D5]" />
              <span>Add New Charge Rate</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {feeCategories.map((category) => (
              <div
                key={category.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs font-bold text-[#3979D5] bg-[#202631] px-2 py-0.5 rounded">
                      {category.code}
                    </span>
                    <span className="text-xs text-slate-400">
                      {category.structures?.length || 0} active structures
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm">{category.name}</h4>

                  <div className="mt-3 space-y-2">
                    {category.structures?.map((st: CategoryStructureItem) => (
                      <div
                        key={st.id}
                        className="rounded-lg bg-slate-50 p-3 border border-slate-200 text-xs flex justify-between items-center"
                      >
                        <div>
                          <div className="font-bold text-slate-800 text-sm">
                            ₹{Number(st.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {st.membershipCategory ? st.membershipCategory.name : "All Member Categories"}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Effective: {new Date(st.effectiveFrom).toLocaleDateString("en-IN")}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFeeStructure({
                              id: st.id,
                              feeCategoryId: category.id,
                              categoryCode: category.code,
                              categoryName: category.name,
                              amount: st.amount,
                              effectiveFrom: st.effectiveFrom,
                              effectiveUntil: st.effectiveUntil,
                              isActive: st.isActive,
                            });
                            setIsFeeModalOpen(true);
                          }}
                          className="px-2 py-1 text-xs font-semibold text-[#202631] hover:bg-slate-200 rounded transition"
                        >
                          Edit
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Outstanding Dues & Arrears */}
      {activeTab === "dues" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-600" />
                <h3 className="font-bold text-red-900 text-base">Arrears & Outstanding Dues Summary</h3>
              </div>
              <p className="text-xs text-red-700 mt-1">
                {dues.summary.totalOverdueMembers} advocates have overdue subscriptions totaling ₹
                {dues.summary.aggregateDuesAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}.
              </p>
            </div>
            <div className="text-right">
              <span className="text-xs text-red-700 font-semibold block uppercase">Total Dues</span>
              <span className="text-2xl font-black text-red-800">
                ₹{dues.summary.aggregateDuesAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-700">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Advocate / Member</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Validity Expired On</th>
                    <th className="px-4 py-3 text-right">Base Subscription</th>
                    <th className="px-4 py-3 text-right">Late Surcharge</th>
                    <th className="px-4 py-3 text-right">Total Due</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dues.members.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400">
                        No outstanding member dues found. All memberships are up to date.
                      </td>
                    </tr>
                  ) : (
                    dues.members.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/70 transition">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{m.fullName}</div>
                          <div className="text-xs text-slate-500 font-mono">
                            {m.membershipNumber}
                            {m.enrollmentNumber && ` • ${m.enrollmentNumber}`}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-600">
                          {m.category.name}
                        </td>
                        <td className="px-4 py-3 text-xs text-rose-700 font-medium">
                          {m.validUntil
                            ? `${new Date(m.validUntil).toLocaleDateString("en-IN")} (${m.daysOverdue} days overdue)`
                            : "Expired"}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-700">
                          ₹{m.standardFee.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-amber-700">
                          ₹{m.latePenalty.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-red-700 text-base">
                          ₹{m.totalDue.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setPreselectedDueMember({
                                id: m.id,
                                fullName: m.fullName,
                                membershipNumber: m.membershipNumber,
                                enrollmentNumber: m.enrollmentNumber,
                              });
                              setIsRecordModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 rounded bg-[#3979D5] hover:bg-[#2D67BC] text-white px-2.5 py-1 text-xs font-semibold transition"
                          >
                            <DollarSign className="h-3.5 w-3.5 text-[#3979D5]" />
                            <span>Collect Due</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Refunds & Adjustments Register */}
      {activeTab === "refunds" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#202631]">Authorized Refunds & Waivers Register</h3>
              <p className="text-xs text-slate-600">
                Institutional record of authorized financial adjustments, reversals, and fee waivers.
              </p>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500 font-semibold block uppercase">Total Adjustments</span>
              <span className="text-xl font-bold text-rose-700">
                ₹{metrics.refundedAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-700">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Adjustment Type</th>
                    <th className="px-4 py-3">Member & Folio</th>
                    <th className="px-4 py-3">Justification Reason</th>
                    <th className="px-4 py-3 text-right">Amount (INR)</th>
                    <th className="px-4 py-3">Authorized Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments
                    .filter((p) => p.adjustments && p.adjustments.length > 0)
                    .flatMap((p) =>
                      p.adjustments.map((a) => ({
                        ...a,
                        paymentFolio: p.receipt?.receiptNumber || p.id.slice(0, 8),
                        member: p.member,
                      }))
                    ).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400">
                        No financial adjustments or refunds on record.
                      </td>
                    </tr>
                  ) : (
                    payments
                      .filter((p) => p.adjustments && p.adjustments.length > 0)
                      .flatMap((p) =>
                        p.adjustments.map((a) => (
                          <tr key={a.id} className="hover:bg-slate-50/70 transition">
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${
                                  a.type === "REFUND"
                                    ? "bg-rose-100 text-rose-800"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                {a.type}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-900">{p.member.fullName}</div>
                              <div className="text-xs text-slate-500 font-mono">
                                Folio: {p.receipt?.receiptNumber || p.id.slice(0, 8)}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-700 max-w-sm">
                              {a.reason}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-rose-700">
                              - ₹{Number(a.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                              {new Date(a.createdAt).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </td>
                          </tr>
                        ))
                      )
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      {/* 1. Record Manual Payment Modal */}
      {isRecordModalOpen && (
        <RecordPaymentModal
          feeCategories={feeCategories}
          preselectedMember={preselectedDueMember}
          onClose={() => {
            setIsRecordModalOpen(false);
            setPreselectedDueMember(null);
          }}
          onSuccess={(receiptData) => {
            fetchPayments(1);
            if (receiptData) {
              setSelectedReceipt(receiptData);
            }
          }}
        />
      )}

      {/* 2. Official Institutional Receipt Modal */}
      {selectedReceipt && (
        <ReceiptViewModal
          receipt={selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
        />
      )}

      {/* 3. Reconcile Payment Modal */}
      {selectedReconcilePayment && (
        <ReconcilePaymentModal
          payment={selectedReconcilePayment}
          onClose={() => setSelectedReconcilePayment(null)}
          onSuccess={() => fetchPayments(pagination.page)}
        />
      )}

      {/* 4. Refund / Waiver Authorization Modal */}
      {selectedRefundPayment && (
        <RefundAuthorizationModal
          payment={selectedRefundPayment}
          onClose={() => setSelectedRefundPayment(null)}
          onSuccess={() => fetchPayments(pagination.page)}
        />
      )}

      {/* 5. Configure Fee Structure Modal */}
      {isFeeModalOpen && (
        <FeeStructureModal
          initialStructure={selectedFeeStructure}
          onClose={() => {
            setIsFeeModalOpen(false);
            setSelectedFeeStructure(null);
          }}
          onSuccess={() => {
            fetch("/api/v1/admin/fees")
              .then((r) => r.json())
              .then((d) => {
                if (d.data) setFeeCategories(d.data);
              });
          }}
        />
      )}
    </div>
  );
}
