import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Award,
  Bell,
  Bot,
  Landmark,
  Sprout,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertBanner,
  FormattedAIText,
  LoadingSpinner,
  PageHeader,
  StatCard,
  StatusBadge,
} from "../components/ui";
import {
  aiAdvisorService,
  notificationService,
  reportService,
} from "../services/api";
import { extractApiError, formatCurrency, formatDate } from "../utils/formatters";

export default function FarmerDashboardPage() {
  const [report, setReport] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [aiInsights, setAiInsights] = useState(null);
  const [aiError, setAiError] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      reportService.farmerSummary(),
      notificationService.list({ page_size: 5 }),
    ])
      .then(([rep, notif]) => {
        setReport(rep);
        setNotifications(notif.results || []);
        window.dispatchEvent(new Event("notifications-updated"));
      })
      .catch((err) => setError(extractApiError(err, "Failed to load dashboard.")))
      .finally(() => setLoading(false));
  }, []);

  const fetchAiInsights = async () => {
    setAiLoading(true);
    setAiError("");
    try {
      const res = await aiAdvisorService.getInsights();
      setAiInsights(res);
    } catch (err) {
      setAiError(
        err?.response?.data?.detail ||
          "AI insights unavailable. Configure GEMINI_API_KEY in backend/.env to enable Gemini analysis."
      );
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading farm financial dashboard..." />;

  return (
    <div>
      <PageHeader
        title="Farmer Financial Dashboard"
        subtitle="Real-time overview of farm income, expenses, loans, subsidies, and AI insights."
        actions={
          <div className="flex gap-2">
            <Link
              to="/transactions"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              + Record Transaction
            </Link>
            <Link
              to="/ai-advisor"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              <Bot className="h-4 w-4" /> Ask AI Advisor
            </Link>
          </div>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError("")} />

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          title="Total Income"
          value={formatCurrency(report?.total_income)}
          subtitle={`This month: ${formatCurrency(report?.current_month?.income)}`}
          icon={TrendingUp}
          tone="green"
        />
        <StatCard
          title="Total Expenses"
          value={formatCurrency(report?.total_expenses)}
          subtitle={`This month: ${formatCurrency(report?.current_month?.expenses)}`}
          icon={TrendingDown}
          tone="red"
        />
        <StatCard
          title="Net Profit"
          value={formatCurrency(report?.net_profit)}
          subtitle={`Farms: ${report?.farms_count || 0} | Crops: ${report?.crops_count || 0}`}
          icon={Wallet}
          tone={(report?.net_profit || 0) >= 0 ? "green" : "red"}
        />
        <StatCard
          title="Outstanding Loans"
          value={formatCurrency(report?.outstanding_loans)}
          subtitle={`Repaid: ${formatCurrency(report?.total_loan_repaid)}`}
          icon={Landmark}
          tone="amber"
        />
        <StatCard
          title="Subsidies Disbursed"
          value={formatCurrency(report?.subsidies_received)}
          subtitle="Verified internal records"
          icon={Award}
          tone="blue"
        />
      </div>

      {/* Charts & AI Insights */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Monthly Income vs Expenses
              </h2>
              <p className="text-xs text-slate-500">Last 6 months financial trend</p>
            </div>
            <Link
              to="/reports"
              className="text-xs font-medium text-emerald-700 hover:underline"
            >
              View detailed reports
            </Link>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report?.monthly_trends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Legend />
                <Bar dataKey="income" name="Income" fill="#15803d" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expenses" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AI Financial Insights Card */}
        <div className="flex flex-col justify-between rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-xs">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-emerald-700 p-2 text-white">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    AI Financial Insights
                  </h2>
                  <p className="text-xs text-slate-500">Powered by Google Gemini</p>
                </div>
              </div>
              <button
                type="button"
                onClick={fetchAiInsights}
                disabled={aiLoading}
                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {aiLoading ? "Analyzing..." : aiInsights ? "Refresh" : "Generate"}
              </button>
            </div>

            {aiError && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                {aiError}
              </div>
            )}

            {aiInsights ? (
              <div className="space-y-2 text-sm text-slate-700">
                <div className="max-h-56 overflow-y-auto rounded-lg border border-emerald-100 bg-white p-3 text-xs leading-relaxed">
                  <FormattedAIText text={aiInsights.advice} />
                </div>
                <p className="text-[11px] text-slate-500">{aiInsights.disclaimer}</p>
              </div>
            ) : (
              !aiError && (
                <div className="rounded-lg border border-dashed border-emerald-200 bg-white p-4 text-xs text-slate-600">
                  Click <strong>Generate</strong> to analyze your current month income (
                  {formatCurrency(report?.current_month?.income)}), expenses (
                  {formatCurrency(report?.current_month?.expenses)}), and upcoming loan
                  installments with Gemini AI.
                </div>
              )
            )}
          </div>

          <Link
            to="/ai-advisor"
            className="mt-4 block text-center text-xs font-semibold text-emerald-700 hover:underline"
          >
            Open full AI Financial Advisor chat →
          </Link>
        </div>
      </div>

      {/* Crop Profitability, Upcoming Loans, Recent Transactions, Notifications */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Crop-wise profitability */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Sprout className="h-4 w-4 text-emerald-700" /> Crop-Wise Profitability
            </h2>
            <Link to="/crops" className="text-xs font-medium text-emerald-700 hover:underline">
              Manage crops
            </Link>
          </div>
          {report?.crop_profitability?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2">Crop</th>
                    <th className="py-2">Income</th>
                    <th className="py-2">Expense</th>
                    <th className="py-2 text-right">Net Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.crop_profitability.map((c) => (
                    <tr key={c.crop_id}>
                      <td className="py-2.5">
                        <p className="font-medium text-slate-900">{c.crop_name}</p>
                        <p className="text-xs text-slate-500">{c.farm_name}</p>
                      </td>
                      <td className="py-2.5 text-emerald-700">{formatCurrency(c.income)}</td>
                      <td className="py-2.5 text-rose-600">{formatCurrency(c.expense)}</td>
                      <td
                        className={`py-2.5 text-right font-semibold ${
                          c.net_profit >= 0 ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {formatCurrency(c.net_profit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Link income and expense transactions to crops to see crop-wise profitability.
            </p>
          )}
        </div>

        {/* Upcoming Repayments */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Landmark className="h-4 w-4 text-emerald-700" /> Upcoming Loan Repayments
            </h2>
            <Link to="/loans" className="text-xs font-medium text-emerald-700 hover:underline">
              Manage loans
            </Link>
          </div>
          {report?.upcoming_repayments?.length ? (
            <div className="space-y-3">
              {report.upcoming_repayments.map((loan) => (
                <div
                  key={loan.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {loan.lender_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Due: {formatDate(loan.next_due_date)} • Installment:{" "}
                      {formatCurrency(loan.installment_amount)}
                    </p>
                  </div>
                  <div className="text-right">
                    <StatusBadge status={loan.status} />
                    <p className="mt-1 text-xs font-medium text-slate-700">
                      Bal: {formatCurrency(loan.outstanding_balance)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No active or upcoming loan repayments.</p>
          )}
        </div>

        {/* Recent Transactions */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Transactions
            </h2>
            <Link
              to="/transactions"
              className="text-xs font-medium text-emerald-700 hover:underline"
            >
              View all
            </Link>
          </div>
          {report?.recent_transactions?.length ? (
            <div className="divide-y divide-slate-100">
              {report.recent_transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {tx.category_label}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDate(tx.transaction_date)}
                      {tx.farm_name ? ` • ${tx.farm_name}` : ""}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-semibold ${
                      tx.transaction_type === "income"
                        ? "text-emerald-700"
                        : "text-rose-600"
                    }`}
                  >
                    {tx.transaction_type === "income" ? "+" : "-"}
                    {formatCurrency(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No transactions recorded yet.</p>
          )}
        </div>

        {/* Recent Notifications */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Bell className="h-4 w-4 text-emerald-700" /> Recent Notifications
            </h2>
            <Link
              to="/notifications"
              className="text-xs font-medium text-emerald-700 hover:underline"
            >
              View all
            </Link>
          </div>
          {notifications.length ? (
            <div className="space-y-2.5">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-lg border p-3 ${
                    n.is_read
                      ? "border-slate-100 bg-white"
                      : "border-emerald-200 bg-emerald-50/40"
                  }`}
                >
                  <p className="text-sm font-medium text-slate-900">{n.title}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No notifications right now.</p>
          )}
        </div>
      </div>
    </div>
  );
}
