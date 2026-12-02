import { useEffect, useState } from "react";
import { Award, Pencil, Plus, Trash2 } from "lucide-react";
import {
  AlertBanner,
  EmptyState,
  LoadingSpinner,
  Modal,
  PageHeader,
  StatusBadge,
} from "../components/ui";
import { subsidyService } from "../services/api";
import { extractApiError, formatCurrency, formatDate } from "../utils/formatters";

const EMPTY_SCHEME = {
  name: "",
  scheme_code: "",
  description: "",
  eligibility_criteria: "",
  target_states: "",
  eligible_categories: "",
  min_land_acres: "",
  max_land_acres: "",
  max_benefit_amount: "",
  required_documents: "",
  open_date: "",
  close_date: "",
  official_link: "",
  is_active: true,
};

export default function AdminSchemesPage() {
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_SCHEME);
  const [saving, setSaving] = useState(false);

  const loadSchemes = () => {
    setLoading(true);
    subsidyService
      .listSchemes({ page_size: 100 })
      .then((res) => setSchemes(res.results || []))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSchemes();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_SCHEME);
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditing(s);
    setForm({
      name: s.name,
      scheme_code: s.scheme_code,
      description: s.description,
      eligibility_criteria: s.eligibility_criteria,
      target_states: s.target_states || "",
      eligible_categories: s.eligible_categories || "",
      min_land_acres: s.min_land_acres ?? "",
      max_land_acres: s.max_land_acres ?? "",
      max_benefit_amount: s.max_benefit_amount,
      required_documents: s.required_documents,
      open_date: s.open_date,
      close_date: s.close_date,
      official_link: s.official_link || "",
      is_active: s.is_active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      ...form,
      min_land_acres: form.min_land_acres === "" ? null : form.min_land_acres,
      max_land_acres: form.max_land_acres === "" ? null : form.max_land_acres,
    };
    try {
      if (editing) {
        await subsidyService.updateScheme(editing.id, payload);
        setSuccess("Scheme updated.");
      } else {
        await subsidyService.createScheme(payload);
        setSuccess("Government scheme created.");
      }
      setModalOpen(false);
      loadSchemes();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s) => {
    if (!window.confirm(`Delete scheme "${s.name}"?`)) return;
    try {
      await subsidyService.removeScheme(s.id);
      setSuccess("Scheme deleted.");
      loadSchemes();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Manage Government Subsidy Schemes"
        subtitle="Create, update, and configure eligibility criteria for subsidy schemes."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" /> Add Scheme
          </button>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError("")} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess("")} />

      {loading ? (
        <LoadingSpinner label="Loading schemes..." />
      ) : schemes.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No schemes created"
          description="Add a government subsidy scheme so farmers can check eligibility and apply."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Scheme</th>
                <th className="px-4 py-3">Max Benefit</th>
                <th className="px-4 py-3">Window</th>
                <th className="px-4 py-3">States</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {schemes.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{s.name}</p>
                    <p className="text-xs text-slate-500">{s.scheme_code}</p>
                  </td>
                  <td className="px-4 py-3 font-medium text-emerald-700">
                    {formatCurrency(s.max_benefit_amount)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {formatDate(s.open_date)} – {formatDate(s.close_date)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {s.target_states || "All India"}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      status={s.is_open ? "active" : "Closed"}
                      label={s.is_open ? "Open" : "Inactive / Closed"}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(s)}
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
        title={editing ? "Edit Scheme" : "Add Government Subsidy Scheme"}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Scheme Name *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Scheme Code *
              </label>
              <input
                required
                value={form.scheme_code}
                onChange={(e) => setForm({ ...form, scheme_code: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Description *
            </label>
            <textarea
              required
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Eligibility Criteria Description *
            </label>
            <textarea
              required
              rows={2}
              value={form.eligibility_criteria}
              onChange={(e) => setForm({ ...form, eligibility_criteria: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Target States (comma-separated, blank = All)
              </label>
              <input
                value={form.target_states}
                onChange={(e) => setForm({ ...form, target_states: e.target.value })}
                placeholder="Uttar Pradesh, Bihar"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Eligible Categories (comma-separated)
              </label>
              <input
                value={form.eligible_categories}
                onChange={(e) =>
                  setForm({ ...form, eligible_categories: e.target.value })
                }
                placeholder="marginal,small"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Min Land (Acres)
              </label>
              <input
                type="number"
                step="0.01"
                value={form.min_land_acres}
                onChange={(e) => setForm({ ...form, min_land_acres: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Max Land (Acres)
              </label>
              <input
                type="number"
                step="0.01"
                value={form.max_land_acres}
                onChange={(e) => setForm({ ...form, max_land_acres: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Max Benefit (₹) *
              </label>
              <input
                required
                type="number"
                step="0.01"
                min="1"
                value={form.max_benefit_amount}
                onChange={(e) =>
                  setForm({ ...form, max_benefit_amount: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Required Documents *
            </label>
            <input
              required
              value={form.required_documents}
              onChange={(e) => setForm({ ...form, required_documents: e.target.value })}
              placeholder="Aadhaar, Land Record, Bank Passbook"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Open Date *
              </label>
              <input
                required
                type="date"
                value={form.open_date}
                onChange={(e) => setForm({ ...form, open_date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Close Date *
              </label>
              <input
                required
                type="date"
                value={form.close_date}
                onChange={(e) => setForm({ ...form, close_date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Official URL
              </label>
              <input
                type="url"
                value={form.official_link}
                onChange={(e) => setForm({ ...form, official_link: e.target.value })}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
            />
            Scheme is active
          </label>

          <div className="flex justify-end gap-2">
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
              {saving ? "Saving..." : editing ? "Update Scheme" : "Create Scheme"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
