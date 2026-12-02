import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertBanner, LoadingSpinner, PageHeader, StatCard } from "../components/ui";
import { farmService, reportService } from "../services/api";
import { extractApiError, formatCurrency } from "../utils/formatters";

const PIE_COLORS = [
  "#15803d",
  "#22c55e",
  "#0284c7",
  "#d97706",
  "#e11d48",
  "#7c3aed",
  "#0d9488",
  "#64748b",
];

export default function ReportsPage() {
  const [report, setReport] = useState(null);
  const [farms, setFarms] = useState([]);
  const [filters, setFilters] = useState({ farm: "", start_date: "", end_date: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    farmService.list({ page_size: 100 }).then((r) => setFarms(r.results || [])).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v !== "")
    );
    reportService
      .farmerSummary(params)
      .then((res) => setReport(res))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [filters]);

  if (loading) return <LoadingSpinner label="Generating financial reports..." />;

  return (
    <div>
      <PageHeader
        title="Financial Reports"
        subtitle="Analyze farm-wise performance, monthly income trends, expense distribution, and crop profitability."
      />

      <AlertBanner type="error" message={error} onClose={() => setError("")} />

      <div className="mb-6 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <select
          value={filters.farm}
          onChange={(e) => setFilters({ ...filters, farm: e.target.value })}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Farms</option>
          {farms.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={filters.start_date}
          onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="date"
          value={filters.end_date}
          onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={() => setFilters({ farm: "", start_date: "", end_date: "" })}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Reset Filters
        </button>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-4">
        <StatCard title="Total Income" value={formatCurrency(report?.total_income)} tone="green" />
        <StatCard title="Total Expenses" value={formatCurrency(report?.total_expenses)} tone="red" />
        <StatCard
          title="Net Profit"
          value={formatCurrency(report?.net_profit)}
          tone={(report?.net_profit || 0) >= 0 ? "green" : "red"}
        />
        <StatCard
          title="Subsidies Disbursed"
          value={formatCurrency(report?.subsidies_received)}
          tone="blue"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Monthly Income vs Expense */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Monthly Income vs Expense Trend
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report?.monthly_trends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => formatCurrency(v)} />
                <Legend />
                <Bar dataKey="income" name="Income" fill="#15803d" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expenses" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Expense Breakdown Pie */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Expense Breakdown by Category
          </h2>
          {report?.expense_by_category?.length ? (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={report.expense_by_category}
                    dataKey="total"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    outerRadius={95}
                    label={(entry) => entry.label}
                  >
                    {report.expense_by_category.map((entry, idx) => (
                      <Cell
                        key={entry.category}
                        fill={PIE_COLORS[idx % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatCurrency(v)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-12 text-center text-sm text-slate-500">
              No expense records in this period.
            </p>
          )}
        </div>

        {/* Farm-wise Financial Table */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Farm-Wise Expenditure & Income
          </h2>
          {report?.farm_breakdown?.length ? (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2">Farm</th>
                  <th className="py-2">Income</th>
                  <th className="py-2">Expense</th>
                  <th className="py-2 text-right">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.farm_breakdown.map((f) => (
                  <tr key={f.farm_id}>
                    <td className="py-2.5 font-medium text-slate-900">
                      {f.farm_name}{" "}
                      <span className="text-xs text-slate-400">({f.area_acres} ac)</span>
                    </td>
                    <td className="py-2.5 text-emerald-700">{formatCurrency(f.income)}</td>
                    <td className="py-2.5 text-rose-600">{formatCurrency(f.expense)}</td>
                    <td
                      className={`py-2.5 text-right font-semibold ${
                        f.net_profit >= 0 ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {formatCurrency(f.net_profit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-slate-500">No farms recorded yet.</p>
          )}
        </div>

        {/* Crop-wise Profitability Table */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Crop-Wise Profitability
          </h2>
          {report?.crop_profitability?.length ? (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2">Crop</th>
                  <th className="py-2">Income</th>
                  <th className="py-2">Expense</th>
                  <th className="py-2 text-right">Net</th>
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
          ) : (
            <p className="text-sm text-slate-500">
              Tag transactions with crops to inspect crop-level profitability.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
