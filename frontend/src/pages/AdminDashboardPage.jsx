import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Award, CheckCircle2, Clock, FileCheck2, Tractor, Users } from "lucide-react";
import { AlertBanner, LoadingSpinner, PageHeader, StatCard } from "../components/ui";
import { reportService } from "../services/api";
import { extractApiError, formatDate } from "../utils/formatters";

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    reportService
      .adminOverview()
      .then((res) => setStats(res))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading platform overview..." />;

  return (
    <div>
      <PageHeader
        title="Administrator Dashboard"
        subtitle="Monitor registered farmers, farms, government schemes, and subsidy applications."
        actions={
          <div className="flex gap-2">
            <Link
              to="/admin/schemes"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Manage Schemes
            </Link>
            <Link
              to="/admin/applications"
              className="rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              Review Applications
            </Link>
          </div>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError("")} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Registered Farmers"
          value={stats?.total_farmers ?? 0}
          icon={Users}
          tone="green"
        />
        <StatCard
          title="Total Farms"
          value={stats?.total_farms ?? 0}
          icon={Tractor}
          tone="blue"
        />
        <StatCard
          title="Total Applications"
          value={stats?.total_applications ?? 0}
          subtitle={`Active schemes: ${stats?.active_schemes ?? 0}`}
          icon={FileCheck2}
          tone="slate"
        />
        <StatCard
          title="Pending Review"
          value={stats?.pending_applications ?? 0}
          icon={Clock}
          tone="amber"
        />
        <StatCard
          title="Approved / Disbursed"
          value={stats?.approved_applications ?? 0}
          subtitle={`Disbursed: ${stats?.disbursed_applications ?? 0}`}
          icon={CheckCircle2}
          tone="green"
        />
      </div>

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Recently Registered Farmers
          </h2>
          <Link
            to="/admin/farmers"
            className="text-xs font-medium text-emerald-700 hover:underline"
          >
            View all farmers
          </Link>
        </div>
        {stats?.recent_farmers?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2">Name</th>
                  <th className="py-2">Location</th>
                  <th className="py-2">Category</th>
                  <th className="py-2">Land (Acres)</th>
                  <th className="py-2">Registered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.recent_farmers.map((f) => (
                  <tr key={f.id}>
                    <td className="py-2.5">
                      <p className="font-medium text-slate-900">{f.full_name}</p>
                      <p className="text-xs text-slate-500">{f.email}</p>
                    </td>
                    <td className="py-2.5 text-slate-700">
                      {[f.district, f.state].filter(Boolean).join(", ") || "—"}
                    </td>
                    <td className="py-2.5 capitalize text-slate-700">
                      {f.farmer_category?.replaceAll("_", " ")}
                    </td>
                    <td className="py-2.5 text-slate-700">{f.total_land_acres}</td>
                    <td className="py-2.5 text-slate-500">{formatDate(f.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-500">No farmers registered yet.</p>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          to="/admin/schemes"
          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 hover:border-emerald-300"
        >
          <div>
            <h3 className="font-semibold text-slate-900">Scheme Management</h3>
            <p className="mt-1 text-xs text-slate-500">
              Create, edit, or close government subsidy schemes ({stats?.total_schemes ?? 0} total)
            </p>
          </div>
          <Award className="h-6 w-6 text-emerald-700" />
        </Link>
        <Link
          to="/admin/applications"
          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 hover:border-emerald-300"
        >
          <div>
            <h3 className="font-semibold text-slate-900">Application Review Queue</h3>
            <p className="mt-1 text-xs text-slate-500">
              Review, approve, disburse, or reject pending farmer applications
            </p>
          </div>
          <FileCheck2 className="h-6 w-6 text-emerald-700" />
        </Link>
      </div>
    </div>
  );
}
