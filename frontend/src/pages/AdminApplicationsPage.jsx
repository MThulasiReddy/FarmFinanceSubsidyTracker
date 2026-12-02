import { useEffect, useState } from "react";
import { FileCheck2 } from "lucide-react";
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

export default function AdminApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [reviewApp, setReviewApp] = useState(null);
  const [reviewForm, setReviewForm] = useState({
    status: "under_review",
    approved_amount: "",
    admin_remarks: "",
  });
  const [saving, setSaving] = useState(false);

  const loadApplications = () => {
    setLoading(true);
    subsidyService
      .listApplications({ status: statusFilter || undefined, page_size: 100 })
      .then((res) => setApplications(res.results || []))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadApplications();
  }, [statusFilter]);

  const openReview = (app) => {
    setReviewApp(app);
    setReviewForm({
      status: app.status,
      approved_amount: app.approved_amount ?? app.requested_amount,
      admin_remarks: app.admin_remarks || "",
    });
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewApp) return;
    setSaving(true);
    setError("");
    const payload = {
      status: reviewForm.status,
      admin_remarks: reviewForm.admin_remarks,
      approved_amount:
        reviewForm.status === "approved" || reviewForm.status === "disbursed"
          ? reviewForm.approved_amount
          : null,
    };
    try {
      await subsidyService.reviewApplication(reviewApp.id, payload);
      setReviewApp(null);
      setSuccess("Application status updated and farmer notified.");
      loadApplications();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Subsidy Applications Review"
        subtitle="Review farmer subsidy applications, set approved amounts, and update disbursement statuses."
        actions={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="under_review">Under Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="disbursed">Disbursed</option>
          </select>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError("")} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess("")} />

      {loading ? (
        <LoadingSpinner label="Loading subsidy applications..." />
      ) : applications.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title="No applications found"
          description="No subsidy applications match the selected status."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Farmer</th>
                <th className="px-4 py-3">Scheme</th>
                <th className="px-4 py-3">Requested</th>
                <th className="px-4 py-3">Approved</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Applied</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {applications.map((app) => (
                <tr key={app.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{app.farmer_name}</p>
                    <p className="text-xs text-slate-500">
                      {app.farmer_email} {app.farmer_state ? `• ${app.farmer_state}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{app.scheme_name}</p>
                    <p className="text-xs text-slate-500">{app.scheme_code}</p>
                  </td>
                  <td className="px-4 py-3">{formatCurrency(app.requested_amount)}</td>
                  <td className="px-4 py-3 font-medium text-emerald-700">
                    {app.approved_amount ? formatCurrency(app.approved_amount) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={app.status} label={app.status_label} />
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(app.applied_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openReview(app)}
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                    >
                      Review
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(reviewApp)}
        onClose={() => setReviewApp(null)}
        title={`Review Application — ${reviewApp?.farmer_name || ""}`}
      >
        {reviewApp && (
          <form onSubmit={handleReviewSubmit} className="space-y-4">
            <div className="rounded-lg bg-slate-50 p-3 text-xs space-y-1">
              <p>
                <strong>Scheme:</strong> {reviewApp.scheme_name} (Max:{" "}
                {formatCurrency(reviewApp.max_benefit_amount)})
              </p>
              <p>
                <strong>Requested:</strong> {formatCurrency(reviewApp.requested_amount)}
              </p>
              <p>
                <strong>Documents Declared:</strong>{" "}
                {reviewApp.submitted_documents || "None"}
              </p>
              {reviewApp.farmer_notes && (
                <p>
                  <strong>Farmer Notes:</strong> {reviewApp.farmer_notes}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Application Status
              </label>
              <select
                value={reviewForm.status}
                onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="submitted">Submitted</option>
                <option value="under_review">Under Review</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="disbursed">Disbursed</option>
              </select>
            </div>

            {(reviewForm.status === "approved" || reviewForm.status === "disbursed") && (
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Approved Amount (₹)
                </label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="1"
                  max={reviewApp.max_benefit_amount}
                  value={reviewForm.approved_amount}
                  onChange={(e) =>
                    setReviewForm({ ...reviewForm, approved_amount: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Admin Remarks
              </label>
              <textarea
                rows={3}
                value={reviewForm.admin_remarks}
                onChange={(e) =>
                  setReviewForm({ ...reviewForm, admin_remarks: e.target.value })
                }
                placeholder="Verification notes or reason for decision..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewApp(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Update Status"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
