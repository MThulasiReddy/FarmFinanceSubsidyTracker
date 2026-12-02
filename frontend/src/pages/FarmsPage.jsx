import { useEffect, useState } from "react";
import { Pencil, Plus, Tractor, Trash2 } from "lucide-react";
import {
  AlertBanner,
  EmptyState,
  LoadingSpinner,
  Modal,
  PageHeader,
} from "../components/ui";
import { farmService } from "../services/api";
import { extractApiError, SOIL_TYPES } from "../utils/formatters";

const EMPTY_FORM = {
  name: "",
  location: "",
  area_acres: "",
  soil_type: "loamy",
  irrigation_source: "",
};

export default function FarmsPage() {
  const [farms, setFarms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadFarms = () => {
    setLoading(true);
    farmService
      .list({ page_size: 100 })
      .then((res) => setFarms(res.results || []))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadFarms();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (farm) => {
    setEditing(farm);
    setForm({
      name: farm.name,
      location: farm.location,
      area_acres: farm.area_acres,
      soil_type: farm.soil_type,
      irrigation_source: farm.irrigation_source || "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (editing) {
        await farmService.update(editing.id, form);
        setSuccess("Farm updated successfully.");
      } else {
        await farmService.create(form);
        setSuccess("Farm added successfully.");
      }
      setModalOpen(false);
      loadFarms();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (farm) => {
    if (!window.confirm(`Delete farm "${farm.name}"? Associated crops will also be removed.`)) {
      return;
    }
    try {
      await farmService.remove(farm.id);
      setSuccess("Farm deleted.");
      loadFarms();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="My Farms"
        subtitle="Manage your agricultural land plots, soil types, and irrigation sources."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" /> Add Farm
          </button>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError("")} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess("")} />

      {loading ? (
        <LoadingSpinner label="Loading farms..." />
      ) : farms.length === 0 ? (
        <EmptyState
          icon={Tractor}
          title="No farms added yet"
          description="Add your first farm plot to start tracking crops, farm-wise expenses, and subsidy applications."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              Add Your First Farm
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {farms.map((farm) => (
            <div
              key={farm.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {farm.name}
                    </h3>
                    <p className="text-xs text-slate-500">{farm.location}</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    {farm.area_acres} acres
                  </span>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
                  <div>
                    <dt className="text-slate-400">Soil Type</dt>
                    <dd className="font-medium capitalize text-slate-700">
                      {farm.soil_type}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Crops Recorded</dt>
                    <dd className="font-medium text-slate-700">{farm.crops_count}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-400">Irrigation</dt>
                    <dd className="font-medium text-slate-700">
                      {farm.irrigation_source || "Not specified"}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => openEdit(farm)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(farm)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Farm" : "Add New Farm"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Farm Name *
            </label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="North Canal Plot"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Location *
            </label>
            <input
              required
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="Village / Sector"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Land Area (Acres) *
              </label>
              <input
                required
                type="number"
                step="0.01"
                min="0.01"
                value={form.area_acres}
                onChange={(e) => setForm({ ...form, area_acres: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Soil Type
              </label>
              <select
                value={form.soil_type}
                onChange={(e) => setForm({ ...form, soil_type: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                {SOIL_TYPES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Irrigation Source
            </label>
            <input
              value={form.irrigation_source}
              onChange={(e) => setForm({ ...form, irrigation_source: e.target.value })}
              placeholder="Borewell, Canal, Drip, Rain-fed"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {saving ? "Saving..." : editing ? "Save Changes" : "Add Farm"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
