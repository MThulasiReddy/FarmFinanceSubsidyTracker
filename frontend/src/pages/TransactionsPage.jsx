import { useEffect, useState } from "react";
import { ArrowLeftRight, Pencil, Plus, Trash2 } from "lucide-react";
import {
  AlertBanner,
  EmptyState,
  LoadingSpinner,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
} from "../components/ui";
import { cropService, farmService, transactionService } from "../services/api";
import {
  ALL_CATEGORIES,
  EXPENSE_CATEGORIES,
  extractApiError,
  formatCurrency,
  formatDate,
  INCOME_CATEGORIES,
} from "../utils/formatters";

const todayIso = () => new Date().toISOString().slice(0, 10);

const EMPTY_TX = {
  transaction_type: "expense",
  category: "seeds",
  amount: "",
  transaction_date: todayIso(),
  farm: "",
  crop: "",
  description: "",
};

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({ total_income: 0, total_expenses: 0, net_profit: 0 });
  const [farms, setFarms] = useState([]);
  const [crops, setCrops] = useState([]);
  const [filters, setFilters] = useState({
    transaction_type: "",
    category: "",
    farm: "",
    start_date: "",
    end_date: "",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_TX);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v !== "")
    );
    try {
      const [txRes, sumRes, farmRes, cropRes] = await Promise.all([
        transactionService.list({ ...params, page_size: 100 }),
        transactionService.summary(params),
        farmService.list({ page_size: 100 }),
        cropService.list({ page_size: 100 }),
      ]);
      setTransactions(txRes.results || []);
      setSummary(sumRes);
      setFarms(farmRes.results || []);
      setCrops(cropRes.results || []);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filters]);

  const categoriesForType = (type) =>
    type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const openCreate = (txType = "expense") => {
    setEditing(null);
    setForm({
      ...EMPTY_TX,
      transaction_type: txType,
      category: txType === "income" ? "crop_sales" : "seeds",
    });
    setModalOpen(true);
  };

  const openEdit = (tx) => {
    setEditing(tx);
    setForm({
      transaction_type: tx.transaction_type,
      category: tx.category,
      amount: tx.amount,
      transaction_date: tx.transaction_date,
      farm: tx.farm ? String(tx.farm) : "",
      crop: tx.crop ? String(tx.crop) : "",
      description: tx.description || "",
    });
    setModalOpen(true);
  };

  const handleTypeChange = (newType) => {
    const defaultCat = newType === "income" ? "crop_sales" : "seeds";
    setForm((prev) => ({ ...prev, transaction_type: newType, category: defaultCat }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      ...form,
      farm: form.farm || null,
      crop: form.crop || null,
    };
    try {
      if (editing) {
        await transactionService.update(editing.id, payload);
        setSuccess("Transaction updated.");
      } else {
        await transactionService.create(payload);
        setSuccess("Transaction recorded.");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tx) => {
    if (!window.confirm(`Delete this ${tx.transaction_type} of ${formatCurrency(tx.amount)}?`)) {
      return;
    }
    try {
      await transactionService.remove(tx.id);
      setSuccess("Transaction deleted.");
      loadData();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const availableCrops = form.farm
    ? crops.filter((c) => String(c.farm) === String(form.farm))
    : crops;

  return (
    <div>
      <PageHeader
        title="Income & Expenses"
        subtitle="Track farm revenue, input costs, and net profit with farm and crop attribution."
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => openCreate("income")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" /> Record Income
            </button>
            <button
              type="button"
              onClick={() => openCreate("expense")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
            >
              <Plus className="h-4 w-4" /> Record Expense
            </button>
          </div>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError("")} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess("")} />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard title="Filtered Income" value={formatCurrency(summary.total_income)} tone="green" />
        <StatCard title="Filtered Expenses" value={formatCurrency(summary.total_expenses)} tone="red" />
        <StatCard
          title="Net Profit"
          value={formatCurrency(summary.net_profit)}
          tone={summary.net_profit >= 0 ? "green" : "red"}
        />
      </div>

      {/* Filters */}
      <div className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <select
          value={filters.transaction_type}
          onChange={(e) => setFilters({ ...filters, transaction_type: e.target.value })}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
        </select>
        <select
          value={filters.category}
          onChange={(e) => setFilters({ ...filters, category: e.target.value })}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Categories</option>
          {ALL_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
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
          title="Start date"
        />
        <div className="flex gap-2">
          <input
            type="date"
            value={filters.end_date}
            onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            title="End date"
          />
          <button
            type="button"
            onClick={() =>
              setFilters({
                transaction_type: "",
                category: "",
                farm: "",
                start_date: "",
                end_date: "",
              })
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            Reset
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading transactions..." />
      ) : transactions.length === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          title="No transactions found"
          description="Record crop sales, government benefits, seeds, fertilizer, labour, or irrigation expenses."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Farm / Crop</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                    {formatDate(tx.transaction_date)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={tx.transaction_type} />
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800">
                    {tx.category_label}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {tx.farm_name || "General"}
                    {tx.crop_name ? ` • ${tx.crop_name}` : ""}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{tx.description || "—"}</td>
                  <td
                    className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${
                      tx.transaction_type === "income"
                        ? "text-emerald-700"
                        : "text-rose-600"
                    }`}
                  >
                    {tx.transaction_type === "income" ? "+" : "-"}
                    {formatCurrency(tx.amount)}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(tx)}
                      className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(tx)}
                      className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Transaction" : "Record Transaction"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Type</label>
              <select
                value={form.transaction_type}
                onChange={(e) => handleTypeChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="income">Income</option>
                <option value="expense">Expense</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {categoriesForType(form.transaction_type).map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Amount (₹) *
              </label>
              <input
                required
                type="number"
                step="0.01"
                min="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Date *
              </label>
              <input
                required
                type="date"
                value={form.transaction_date}
                onChange={(e) => setForm({ ...form, transaction_date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Farm (Optional)
              </label>
              <select
                value={form.farm}
                onChange={(e) => setForm({ ...form, farm: e.target.value, crop: "" })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">General / All Farms</option>
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Crop (Optional)
              </label>
              <select
                value={form.crop}
                onChange={(e) => setForm({ ...form, crop: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">None</option>
                {availableCrops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Description
            </label>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="e.g., Urea bags for wheat plot"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {saving ? "Saving..." : editing ? "Update" : "Save Transaction"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
