import { useEffect, useState } from "react";
import { Pencil, Plus, Sprout, Trash2 } from "lucide-react";
import {
  AlertBanner,
  EmptyState,
  LoadingSpinner,
  Modal,
  PageHeader,
  StatusBadge,
} from "../components/ui";
import { cropService, farmService } from "../services/api";
import { extractApiError, formatDate } from "../utils/formatters";

const EMPTY_CROP = {
  farm: "",
  name: "",
  season: "kharif",
  sowing_date: "",
  expected_harvest_date: "",
  actual_harvest_date: "",
  quantity_produced: "",
  measurement_unit: "quintal",
  notes: "",
};

export default function CropsPage() {
  const [crops, setCrops] = useState([]);
  const [farms, setFarms] = useState([]);
  const [farmFilter, setFarmFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_CROP);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [cropRes, farmRes] = await Promise.all([
        cropService.list({ farm: farmFilter || undefined, page_size: 100 }),
        farmService.list({ page_size: 100 }),
      ]);
      setCrops(cropRes.results || []);
      setFarms(farmRes.results || []);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [farmFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_CROP, farm: farms[0]?.id ? String(farms[0].id) : "" });
    setModalOpen(true);
  };

  const openEdit = (crop) => {
    setEditing(crop);
    setForm({
      farm: String(crop.farm),
      name: crop.name,
      season: crop.season,
      sowing_date: crop.sowing_date || "",
      expected_harvest_date: crop.expected_harvest_date || "",
      actual_harvest_date: crop.actual_harvest_date || "",
      quantity_produced: crop.quantity_produced ?? "",
      measurement_unit: crop.measurement_unit || "quintal",
      notes: crop.notes || "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      ...form,
      actual_harvest_date: form.actual_harvest_date || null,
      quantity_produced: form.quantity_produced === "" ? null : form.quantity_produced,
    };
    try {
      if (editing) {
        await cropService.update(editing.id, payload);
        setSuccess("Crop record updated.");
      } else {
        await cropService.create(payload);
        setSuccess("Crop added to farm.");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (crop) => {
    if (!window.confirm(`Delete crop "${crop.name}"?`)) return;
    try {
      await cropService.remove(crop.id);
      setSuccess("Crop deleted.");
      loadData();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Crop Management"
        subtitle="Track sowing dates, expected and actual harvests, and yields across your farms."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={farmFilter}
              onChange={(e) => setFarmFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Farms</option>
              {farms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={openCreate}
              disabled={farms.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> Add Crop
            </button>
          </div>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError("")} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess("")} />

      {farms.length === 0 && !loading ? (
        <EmptyState
          icon={Sprout}
          title="Add a farm first"
          description="Crops belong to a specific farm. Create a farm in 'My Farms' before recording crops."
        />
      ) : loading ? (
        <LoadingSpinner label="Loading crops..." />
      ) : crops.length === 0 ? (
        <EmptyState
          icon={Sprout}
          title="No crops recorded"
          description="Record sowing details, expected harvest dates, and harvested quantities."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              Add First Crop
            </button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Crop & Farm</th>
                <th className="px-4 py-3">Season</th>
                <th className="px-4 py-3">Sowing Date</th>
                <th className="px-4 py-3">Expected Harvest</th>
                <th className="px-4 py-3">Actual / Yield</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {crops.map((crop) => (
                <tr key={crop.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{crop.name}</p>
                    <p className="text-xs text-slate-500">{crop.farm_name}</p>
                  </td>
                  <td className="px-4 py-3 capitalize text-slate-700">{crop.season}</td>
                  <td className="px-4 py-3 text-slate-700">{formatDate(crop.sowing_date)}</td>
                  <td className="px-4 py-3 text-slate-700">
                    {formatDate(crop.expected_harvest_date)}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {crop.actual_harvest_date ? (
                      <div>
                        <p>{formatDate(crop.actual_harvest_date)}</p>
                        {crop.quantity_produced && (
                          <p className="text-xs text-emerald-700">
                            {crop.quantity_produced} {crop.measurement_unit}
                          </p>
                        )}
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={crop.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(crop)}
                        className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
                        title="Edit"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(crop)}
                        className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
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
        title={editing ? "Edit Crop" : "Add Crop"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Farm *</label>
              <select
                required
                value={form.farm}
                onChange={(e) => setForm({ ...form, farm: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Season</label>
              <select
                value={form.season}
                onChange={(e) => setForm({ ...form, season: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="kharif">Kharif</option>
                <option value="rabi">Rabi</option>
                <option value="zaid">Zaid</option>
                <option value="perennial">Perennial</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Crop Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Wheat (HD-2967)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Sowing Date *
              </label>
              <input
                required
                type="date"
                value={form.sowing_date}
                onChange={(e) => setForm({ ...form, sowing_date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Expected Harvest Date *
              </label>
              <input
                required
                type="date"
                value={form.expected_harvest_date}
                onChange={(e) => setForm({ ...form, expected_harvest_date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Actual Harvest
              </label>
              <input
                type="date"
                value={form.actual_harvest_date}
                onChange={(e) => setForm({ ...form, actual_harvest_date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Quantity Produced
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.quantity_produced}
                onChange={(e) => setForm({ ...form, quantity_produced: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Unit</label>
              <select
                value={form.measurement_unit}
                onChange={(e) => setForm({ ...form, measurement_unit: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="kg">Kilograms (kg)</option>
                <option value="quintal">Quintals</option>
                <option value="ton">Metric Tons</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
              {saving ? "Saving..." : editing ? "Save Changes" : "Add Crop"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
