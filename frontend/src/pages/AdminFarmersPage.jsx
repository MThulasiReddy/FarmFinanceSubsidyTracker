import { useEffect, useState } from "react";
import { Users } from "lucide-react";
import { AlertBanner, EmptyState, LoadingSpinner, PageHeader } from "../components/ui";
import { farmerService } from "../services/api";
import { extractApiError } from "../utils/formatters";

export default function AdminFarmersPage() {
  const [farmers, setFarmers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    farmerService
      .listFarmers({ search: search || undefined, page_size: 100 })
      .then((res) => setFarmers(res.results || []))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [search]);

  return (
    <div>
      <PageHeader
        title="Farmer Directory"
        subtitle="Inspect registered farmer profiles, locations, and landholdings."
        actions={
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, district..."
            className="w-64 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError("")} />

      {loading ? (
        <LoadingSpinner label="Loading farmers..." />
      ) : farmers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No farmers found"
          description="No farmer accounts match your current search filter."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Farmer</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Land (Acres)</th>
                <th className="px-4 py-3">Farms</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {farmers.map((f) => (
                <tr key={f.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{f.full_name}</p>
                    <p className="text-xs text-slate-500">{f.email}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{f.phone || "—"}</td>
                  <td className="px-4 py-3 text-slate-700">
                    {[f.district, f.state].filter(Boolean).join(", ") || "—"}
                  </td>
                  <td className="px-4 py-3 capitalize text-slate-700">
                    {f.farmer_category?.replaceAll("_", " ")}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{f.total_land_acres}</td>
                  <td className="px-4 py-3 text-slate-700">{f.farms_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
