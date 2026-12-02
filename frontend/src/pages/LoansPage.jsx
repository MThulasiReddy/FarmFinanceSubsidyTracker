import { useEffect, useState } from "react";
import { History, Landmark, Plus, Trash2 } from "lucide-react";
import {
  AlertBanner,
  EmptyState,
  LoadingSpinner,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
} from "../components/ui";
import { farmService, loanService } from "../services/api";
import { extractApiError, formatCurrency, formatDate } from "../utils/formatters";

const todayIso = () => new Date().toISOString().slice(0, 10);

const EMPTY_LOAN = {
  lender_name: "",
  loan_purpose: "",
  farm: "",
  principal_amount: "",
  interest_rate: "7.00",
  start_date: todayIso(),
  due_date: "",
  repayment_frequency: "monthly",
  installment_amount: "",
  notes: "",
};

const EMPTY_REPAYMENT = {
  amount: "",
  payment_date: todayIso(),
  payment_method: "bank_transfer",
  reference_number: "",
  notes: "",
};

export default function LoansPage() {
  const [loans, setLoans] = useState([]);
  const [summary, setSummary] = useState({});
  const [farms, setFarms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [loanForm, setLoanForm] = useState(EMPTY_LOAN);
  const [savingLoan, setSavingLoan] = useState(false);

  const [selectedLoan, setSelectedLoan] = useState(null);
  const [repayments, setRepayments] = useState([]);
  const [repaymentModalOpen, setRepaymentModalOpen] = useState(false);
  const [repaymentForm, setRepaymentForm] = useState(EMPTY_REPAYMENT);
  const [savingRepayment, setSavingRepayment] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [loanRes, sumRes, farmRes] = await Promise.all([
        loanService.list({ page_size: 100 }),
        loanService.summary(),
        farmService.list({ page_size: 100 }),
      ]);
      setLoans(loanRes.results || []);
      setSummary(sumRes);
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

  const handleCreateLoan = async (e) => {
    e.preventDefault();
    setSavingLoan(true);
    setError("");
    const payload = {
      ...loanForm,
      farm: loanForm.farm || null,
      installment_amount: loanForm.installment_amount || null,
    };
    try {
      await loanService.create(payload);
      setLoanModalOpen(false);
      setLoanForm(EMPTY_LOAN);
      setSuccess("Agricultural loan recorded.");
      loadData();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSavingLoan(false);
    }
  };

  const handleDeleteLoan = async (loan) => {
    if (!window.confirm(`Delete loan from "${loan.lender_name}"?`)) return;
    try {
      await loanService.remove(loan.id);
      setSuccess("Loan deleted.");
      loadData();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const openRepaymentDrawer = async (loan) => {
    setSelectedLoan(loan);
    setRepaymentForm({
      ...EMPTY_REPAYMENT,
      amount: loan.installment_amount || "",
    });
    setRepaymentModalOpen(true);
    try {
      const res = await loanService.listRepayments({ loan: loan.id, page_size: 100 });
      setRepayments(res.results || []);
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleAddRepayment = async (e) => {
    e.preventDefault();
    if (!selectedLoan) return;
    setSavingRepayment(true);
    setError("");
    try {
      await loanService.createRepayment({
        ...repaymentForm,
        loan: selectedLoan.id,
      });
      setSuccess("Repayment recorded and loan balance updated.");
      const [repRes, loanListRes] = await Promise.all([
        loanService.listRepayments({ loan: selectedLoan.id, page_size: 100 }),
        loanService.list({ page_size: 100 }),
      ]);
      setRepayments(repRes.results || []);
      const updated = (loanListRes.results || []).find((l) => l.id === selectedLoan.id);
      if (updated) setSelectedLoan(updated);
      loadData();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSavingRepayment(false);
    }
  };

  const handleDeleteRepayment = async (repId) => {
    try {
      await loanService.removeRepayment(repId);
      const repRes = await loanService.listRepayments({
        loan: selectedLoan.id,
        page_size: 100,
      });
      setRepayments(repRes.results || []);
      loadData();
      setSuccess("Repayment removed and balance recalculated.");
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Loans & Repayments"
        subtitle="Track agricultural loans, repayment schedules across frequencies, and payment history."
        actions={
          <button
            type="button"
            onClick={() => setLoanModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" /> Add Loan
          </button>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError("")} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess("")} />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Total Principal"
          value={formatCurrency(summary.total_principal)}
          subtitle={`Active: ${summary.active_loans || 0} | Overdue: ${summary.overdue_loans || 0}`}
          tone="blue"
        />
        <StatCard
          title="Total Repaid"
          value={formatCurrency(summary.total_repaid)}
          subtitle={`Completed loans: ${summary.completed_loans || 0}`}
          tone="green"
        />
        <StatCard
          title="Outstanding Balance"
          value={formatCurrency(summary.total_outstanding)}
          subtitle="Simple annual interest pro-rated by tenure"
          tone="amber"
        />
      </div>

      {loading ? (
        <LoadingSpinner label="Loading agricultural loans..." />
      ) : loans.length === 0 ? (
        <EmptyState
          icon={Landmark}
          title="No loans recorded"
          description="Add KCC or agricultural equipment loans to monitor due dates, installments, and repayments."
        />
      ) : (
        <div className="space-y-4">
          {loans.map((loan) => (
            <div
              key={loan.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-base font-semibold text-slate-900">
                      {loan.lender_name}
                    </h3>
                    <StatusBadge status={loan.status} />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {loan.loan_purpose || "Agricultural credit"}
                    {loan.farm_name ? ` • ${loan.farm_name}` : ""} •{" "}
                    {loan.frequency_label} ({loan.interest_rate}% p.a.)
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openRepaymentDrawer(loan)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                  >
                    <History className="h-3.5 w-3.5" /> Repayments ({loan.repayments_count})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteLoan(loan)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-5">
                <div>
                  <p className="text-slate-400">Principal / Payable</p>
                  <p className="font-semibold text-slate-800">
                    {formatCurrency(loan.principal_amount)} /{" "}
                    {formatCurrency(loan.total_payable)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Installment</p>
                  <p className="font-semibold text-slate-800">
                    {formatCurrency(loan.installment_amount)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Total Repaid</p>
                  <p className="font-semibold text-emerald-700">
                    {formatCurrency(loan.total_repaid)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Outstanding</p>
                  <p className="font-semibold text-amber-700">
                    {formatCurrency(loan.outstanding_balance)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Next Due / Maturity</p>
                  <p className="font-semibold text-slate-800">
                    {loan.next_due_date ? formatDate(loan.next_due_date) : "Settled"} /{" "}
                    {formatDate(loan.due_date)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Loan Modal */}
      <Modal
        open={loanModalOpen}
        onClose={() => setLoanModalOpen(false)}
        title="Add Agricultural Loan"
      >
        <form onSubmit={handleCreateLoan} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Lender Name *
              </label>
              <input
                required
                value={loanForm.lender_name}
                onChange={(e) => setLoanForm({ ...loanForm, lender_name: e.target.value })}
                placeholder="State Bank of India (KCC)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Farm (Optional)
              </label>
              <select
                value={loanForm.farm}
                onChange={(e) => setLoanForm({ ...loanForm, farm: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">General</option>
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Loan Purpose
            </label>
            <input
              value={loanForm.loan_purpose}
              onChange={(e) => setLoanForm({ ...loanForm, loan_purpose: e.target.value })}
              placeholder="Seeds, irrigation pump, working capital"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Principal Amount (₹) *
              </label>
              <input
                required
                type="number"
                step="0.01"
                min="1"
                value={loanForm.principal_amount}
                onChange={(e) =>
                  setLoanForm({ ...loanForm, principal_amount: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Interest Rate (% p.a.) *
              </label>
              <input
                required
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={loanForm.interest_rate}
                onChange={(e) => setLoanForm({ ...loanForm, interest_rate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Start Date *
              </label>
              <input
                required
                type="date"
                value={loanForm.start_date}
                onChange={(e) => setLoanForm({ ...loanForm, start_date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Final Due Date *
              </label>
              <input
                required
                type="date"
                value={loanForm.due_date}
                onChange={(e) => setLoanForm({ ...loanForm, due_date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Repayment Frequency
              </label>
              <select
                value={loanForm.repayment_frequency}
                onChange={(e) =>
                  setLoanForm({ ...loanForm, repayment_frequency: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="half_yearly">Half-Yearly</option>
                <option value="yearly">Yearly</option>
                <option value="lump_sum">Lump Sum (At Maturity)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Installment (Optional)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Auto-calculated if blank"
                value={loanForm.installment_amount}
                onChange={(e) =>
                  setLoanForm({ ...loanForm, installment_amount: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <p className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-500">
            Note: Total payable is computed using simple annual interest pro-rated by
            tenure days. Leave installment blank to auto-calculate based on frequency.
          </p>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setLoanModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingLoan}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {savingLoan ? "Saving..." : "Save Loan"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Repayment History & Record Repayment Modal */}
      <Modal
        open={repaymentModalOpen}
        onClose={() => setRepaymentModalOpen(false)}
        title={`Repayments — ${selectedLoan?.lender_name || ""}`}
        maxWidth="max-w-2xl"
      >
        {selectedLoan && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 rounded-lg bg-slate-50 p-3 text-xs">
              <div>
                <p className="text-slate-500">Total Payable</p>
                <p className="font-semibold text-slate-900">
                  {formatCurrency(selectedLoan.total_payable)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Repaid</p>
                <p className="font-semibold text-emerald-700">
                  {formatCurrency(selectedLoan.total_repaid)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Remaining</p>
                <p className="font-semibold text-amber-700">
                  {formatCurrency(selectedLoan.outstanding_balance)}
                </p>
              </div>
            </div>

            {selectedLoan.status !== "completed" && (
              <form
                onSubmit={handleAddRepayment}
                className="space-y-3 rounded-lg border border-slate-200 p-4"
              >
                <h3 className="text-sm font-semibold text-slate-900">
                  Record New Repayment
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="Amount (₹)"
                    value={repaymentForm.amount}
                    onChange={(e) =>
                      setRepaymentForm({ ...repaymentForm, amount: e.target.value })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    type="date"
                    value={repaymentForm.payment_date}
                    onChange={(e) =>
                      setRepaymentForm({ ...repaymentForm, payment_date: e.target.value })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <select
                    value={repaymentForm.payment_method}
                    onChange={(e) =>
                      setRepaymentForm({
                        ...repaymentForm,
                        payment_method: e.target.value,
                      })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                    <option value="cheque">Cheque</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    placeholder="Reference Number (optional)"
                    value={repaymentForm.reference_number}
                    onChange={(e) =>
                      setRepaymentForm({
                        ...repaymentForm,
                        reference_number: e.target.value,
                      })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="Notes (optional)"
                    value={repaymentForm.notes}
                    onChange={(e) =>
                      setRepaymentForm({ ...repaymentForm, notes: e.target.value })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingRepayment}
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {savingRepayment ? "Recording..." : "Add Repayment"}
                </button>
              </form>
            )}

            <div>
              <h3 className="mb-2 text-sm font-semibold text-slate-900">
                Repayment History
              </h3>
              {repayments.length === 0 ? (
                <p className="text-xs text-slate-500">No repayments recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {repayments.map((rep) => (
                    <div
                      key={rep.id}
                      className="flex items-center justify-between px-3 py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-900">
                          {formatCurrency(rep.amount)}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDate(rep.payment_date)} •{" "}
                          {rep.payment_method.replaceAll("_", " ")}
                          {rep.reference_number ? ` • Ref: ${rep.reference_number}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteRepayment(rep.id)}
                        className="rounded p-1 text-rose-600 hover:bg-rose-50"
                        title="Remove repayment"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
