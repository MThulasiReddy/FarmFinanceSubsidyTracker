import { useEffect, useState } from "react";
import { Bell, CheckCheck, Send } from "lucide-react";
import {
  AlertBanner,
  EmptyState,
  LoadingSpinner,
  Modal,
  PageHeader,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { farmerService, notificationService } from "../services/api";
import { extractApiError, formatDate } from "../utils/formatters";

export default function NotificationsPage() {
  const { isAdmin } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [farmers, setFarmers] = useState([]);
  const [noticeForm, setNoticeForm] = useState({
    user_id: "",
    title: "",
    message: "",
  });
  const [sending, setSending] = useState(false);

  const loadNotifications = () => {
    setLoading(true);
    notificationService
      .list({ page_size: 100 })
      .then((res) => {
        setNotifications(res.results || []);
        window.dispatchEvent(new Event("notifications-updated"));
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadNotifications();
    if (isAdmin) {
      farmerService
        .listFarmers({ page_size: 100 })
        .then((res) => setFarmers(res.results || []))
        .catch(() => {});
    }
  }, [isAdmin]);

  const handleMarkRead = async (id) => {
    try {
      await notificationService.markRead(id);
      loadNotifications();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      setSuccess("All notifications marked as read.");
      loadNotifications();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleSendNotice = async (e) => {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      const payload = {
        title: noticeForm.title,
        message: noticeForm.message,
        user_id: noticeForm.user_id ? Number(noticeForm.user_id) : null,
      };
      const res = await notificationService.sendNotice(payload);
      setSendModalOpen(false);
      setNoticeForm({ user_id: "", title: "", message: "" });
      setSuccess(`Notification sent to ${res.sent_count} farmer(s).`);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle="Stay informed about loan due dates, subsidy deadlines, and application updates."
        actions={
          <div className="flex gap-2">
            {notifications.some((n) => !n.is_read) && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <CheckCheck className="h-4 w-4" /> Mark All Read
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setSendModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-800"
              >
                <Send className="h-4 w-4" /> Send Notice to Farmers
              </button>
            )}
          </div>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError("")} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess("")} />

      {loading ? (
        <LoadingSpinner label="Loading notifications..." />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="Upcoming loan installments, overdue alerts, closing subsidies, and application status updates appear here."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                n.is_read
                  ? "border-slate-200 bg-white"
                  : "border-emerald-200 bg-emerald-50/40"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {n.type_label}
                  </span>
                  <span className="text-xs text-slate-400">{formatDate(n.created_at)}</span>
                  {!n.is_read && (
                    <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  )}
                </div>
                <h3 className="mt-1 text-sm font-semibold text-slate-900">{n.title}</h3>
                <p className="mt-0.5 text-sm text-slate-600">{n.message}</p>
              </div>
              {!n.is_read && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(n.id)}
                  className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={sendModalOpen}
        onClose={() => setSendModalOpen(false)}
        title="Send Notice to Farmers"
      >
        <form onSubmit={handleSendNotice} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Recipient
            </label>
            <select
              value={noticeForm.user_id}
              onChange={(e) => setNoticeForm({ ...noticeForm, user_id: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">All Active Farmers</option>
              {farmers.map((f) => (
                <option key={f.id} value={f.user_id}>
                  {f.full_name} ({f.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Title *</label>
            <input
              required
              value={noticeForm.title}
              onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
              placeholder="New Kharif Subsidy Window Open"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Message *
            </label>
            <textarea
              required
              rows={3}
              value={noticeForm.message}
              onChange={(e) => setNoticeForm({ ...noticeForm, message: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSendModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {sending ? "Sending..." : "Send Notice"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
