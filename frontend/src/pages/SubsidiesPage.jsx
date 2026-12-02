import { useEffect, useState } from "react";
import { Award, CheckCircle2, ExternalLink, Info, ShieldAlert } from "lucide-react";
import {
  AlertBanner,
  EmptyState,
  LoadingSpinner,
  Modal,
  PageHeader,
  StatusBadge,
} from "../components/ui";
import { farmService, subsidyService } from "../services/api";
import { extractApiError, formatCurrency, formatDate } from "../utils/formatters";

export default function SubsidiesPage() {
  const [schemes, setSchemes] = useState([]);
  const [applications, setApplications] = useState([]);
  const [farms, setFarms] = useState([]);
  const [tab, setTab] = useState("schemes");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [applyScheme, setApplyScheme] = useState(null);
  const [appForm, setAppForm] = useState({
    farm: "",
    requested_amount: "",
    submitted_documents: "",
    farmer_notes: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [schemeRes, appRes, farmRes] = await Promise.all([
        subsidyService.listSchemes({ page_size: 100 }),
        subsidyService.listApplications({ page_size: 100 }),
        farmService.list({ page_size: 100 }),
      ]);
      setSchemes(schemeRes.results || []);
      setApplications(appRes.results || []);
      setFarms(farmRes.results || []);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openApplyModal = (scheme) => {
    setApplyScheme(scheme);
    setAppForm({
      farm: farms[0]?.id ? String(farms[0].id) : "",
      requested_amount: scheme.max_benefit_amount,
      submitted_documents: scheme.required_documents,
      farmer_notes: "",
    });
  };

  const handleApply = async (e) => {
    e.preventDefault();
    if (!applyScheme) return;
    setSubmitting(true);
    setError("");
    try {
      await subsidyService.submitApplication({
        scheme: applyScheme.id,
        farm: appForm.farm || null,
        requested_amount: appForm.requested_amount,
        submitted_documents: appForm.submitted_documents,
        farmer_notes: appForm.farmer_notes,
      });
      setApplyScheme(null);
      setSuccess("Subsidy application submitted for review.");
      setTab("applications");
      loadData();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (appId) => {
    if (!window.confirm("Withdraw this pending subsidy application?")) return;
    try {
      await subsidyService.withdrawApplication(appId);
      setSuccess("Application withdrawn.");
      loadData();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Government Subsidies & Applications"
        subtitle="Browse available agricultural schemes, check rule-based eligibility, and track applications internally."
      />

      <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          <strong>Important Notice:</strong> This module manages scheme information and
          tracks applications internally. It is not directly connected to official
          government portals, and rule-based eligibility checks are advisory only and do
          not guarantee official approval.
        </p>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError("")} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess("")} />

      <div className="mb-5 flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab("schemes")}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
            tab === "schemes"
              ? "border-emerald-700 text-emerald-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Available Schemes ({schemes.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("applications")}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
            tab === "applications"
              ? "border-emerald-700 text-emerald-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          My Applications ({applications.length})
        </button>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading subsidies..." />
      ) : tab === "schemes" ? (
        schemes.length === 0 ? (
          <EmptyState
            icon={Award}
            title="No active schemes available"
            description="Check back later for newly listed government schemes."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {schemes.map((scheme) => {
              const elig = scheme.eligibility;
              return (
                <div
                  key={scheme.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                          {scheme.scheme_code}
                        </span>
                        <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                          {scheme.name}
                        </h3>
                      </div>
                      {elig && <StatusBadge status={elig.status_label} />}
                    </div>

                    <p className="mt-2 text-sm text-slate-600">{scheme.description}</p>

                    <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs">
                      <div>
                        <p className="text-slate-400">Max Benefit</p>
                        <p className="font-semibold text-emerald-700">
                          {formatCurrency(scheme.max_benefit_amount)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Application Window</p>
                        <p className="font-medium text-slate-800">
                          {formatDate(scheme.open_date)} – {formatDate(scheme.close_date)}
                        </p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-slate-400">Eligibility Criteria</p>
                        <p className="text-slate-700">{scheme.eligibility_criteria}</p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-slate-400">Required Documents</p>
                        <p className="text-slate-700">{scheme.required_documents}</p>
                      </div>
                    </div>

                    {elig && (
                      <div className="mt-3 rounded-lg border border-slate-200 p-3 text-xs">
                        <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-800">
                          {elig.eligible ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <ShieldAlert className="h-4 w-4 text-amber-600" />
                          )}
                          Rule-Based Eligibility Assessment
                        </p>
                        <ul className="list-disc space-y-0.5 pl-4 text-slate-600">
                          {elig.reasons.map((r, idx) => (
                            <li key={idx}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    {scheme.official_link ? (
                      <a
                        href={scheme.official_link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                      >
                        Official Info <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <span />
                    )}

                    <button
                      type="button"
                      disabled={!scheme.is_open}
                      onClick={() => openApplyModal(scheme)}
                      className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      {scheme.is_open ? "Apply Internally" : "Window Closed"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : applications.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No subsidy applications yet"
          description="Select an available scheme to submit and track your subsidy application."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Scheme</th>
                <th className="px-4 py-3">Requested</th>
                <th className="px-4 py-3">Approved</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Remarks</th>
                <th className="px-4 py-3">Applied On</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {applications.map((app) => (
                <tr key={app.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{app.scheme_name}</p>
                    <p className="text-xs text-slate-500">
                      {app.scheme_code}
                      {app.farm_name ? ` • ${app.farm_name}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3">{formatCurrency(app.requested_amount)}</td>
                  <td className="px-4 py-3 font-medium text-emerald-700">
                    {app.approved_amount ? formatCurrency(app.approved_amount) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={app.status} label={app.status_label} />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {app.admin_remarks || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(app.applied_at)}</td>
                  <td className="px-4 py-3 text-right">
                    {app.status === "submitted" && (
                      <button
                        type="button"
                        onClick={() => handleWithdraw(app.id)}
                        className="text-xs font-medium text-rose-600 hover:underline"
                      >
                        Withdraw
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(applyScheme)}
        onClose={() => setApplyScheme(null)}
        title={`Apply: ${applyScheme?.name || ""}`}
      >
        <form onSubmit={handleApply} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Farm (Optional)
              </label>
              <select
                value={appForm.farm}
                onChange={(e) => setAppForm({ ...appForm, farm: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Not farm-specific</option>
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Requested Amount (₹) *
              </label>
              <input
                required
                type="number"
                step="0.01"
                min="1"
                max={applyScheme?.max_benefit_amount}
                value={appForm.requested_amount}
                onChange={(e) =>
                  setAppForm({ ...appForm, requested_amount: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Documents Prepared / Attached
            </label>
            <textarea
              rows={2}
              value={appForm.submitted_documents}
              onChange={(e) =>
                setAppForm({ ...appForm, submitted_documents: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Additional Notes
            </label>
            <textarea
              rows={2}
              value={appForm.farmer_notes}
              onChange={(e) => setAppForm({ ...appForm, farmer_notes: e.target.value })}
              placeholder="Explain intended use of subsidy..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setApplyScheme(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Application"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
