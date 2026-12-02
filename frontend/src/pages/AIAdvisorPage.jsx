import { useEffect, useRef, useState } from "react";
import { Bot, Loader2, Send, Sparkles, Trash2, User } from "lucide-react";
import {
  AlertBanner,
  FormattedAIText,
  LoadingSpinner,
  PageHeader,
  StatCard,
} from "../components/ui";
import { aiAdvisorService } from "../services/api";
import { extractApiError, formatCurrency } from "../utils/formatters";

const SUGGESTED_QUESTIONS = [
  "How is my financial condition this month?",
  "Which expense categories increased compared with last month?",
  "Do I have any upcoming loan repayment risks?",
  "Which crop or farm is currently most profitable?",
  "What practical cost-management steps can I take this season?",
];

export default function AIAdvisorPage() {
  const [summary, setSummary] = useState(null);
  const [messages, setMessages] = useState([]);
  const [insights, setInsights] = useState("");
  const [disclaimer, setDisclaimer] = useState("");
  const [question, setQuestion] = useState("");
  const [loadingPage, setLoadingPage] = useState(true);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const chatEndRef = useRef(null);

  useEffect(() => {
    aiAdvisorService
      .getHistory()
      .then((res) => {
        setMessages(res.messages || []);
        setSummary(res.financial_summary || null);
        setDisclaimer(res.disclaimer || "");
      })
      .catch(() => setError("Unable to load AI advisor context."))
      .finally(() => setLoadingPage(false));
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const handleGenerateInsights = async () => {
    setLoadingInsights(true);
    setError("");
    try {
      const res = await aiAdvisorService.getInsights();
      setInsights(res.advice);
      if (res.financial_summary) setSummary(res.financial_summary);
      if (res.disclaimer) setDisclaimer(res.disclaimer);
    } catch (err) {
      const data = err?.response?.data;
      if (data?.financial_summary) setSummary(data.financial_summary);
      setError(
        data?.detail ||
          "Could not generate AI insights. Check your GEMINI_API_KEY configuration in backend/.env."
      );
    } finally {
      setLoadingInsights(false);
    }
  };

  const handleAsk = async (promptText) => {
    const q = (promptText ?? question).trim();
    if (!q || sending) return;
    setError("");
    setQuestion("");

    const optimisticUser = {
      id: `temp-${Date.now()}`,
      role: "user",
      message: q,
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setSending(true);

    try {
      const res = await aiAdvisorService.askQuestion(q);
      setMessages((prev) => [
        ...prev,
        {
          id: res.answer_id || `ans-${Date.now()}`,
          role: "assistant",
          message: res.answer,
        },
      ]);
      if (res.financial_summary) setSummary(res.financial_summary);
      if (res.disclaimer) setDisclaimer(res.disclaimer);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      setError(
        extractApiError(
          err,
          "Unable to reach Gemini AI right now. Verify GEMINI_API_KEY in backend/.env."
        )
      );
    } finally {
      setSending(false);
    }
  };

  const handleClearHistory = async () => {
    if (!window.confirm("Clear your AI advisor conversation history?")) return;
    try {
      await aiAdvisorService.clearHistory();
      setMessages([]);
    } catch {
      setError("Failed to clear conversation history.");
    }
  };

  if (loadingPage) return <LoadingSpinner label="Preparing AI Financial Advisor..." />;

  return (
    <div>
      <PageHeader
        title="AI Farm Financial Advisor"
        subtitle="Ask natural-language questions grounded in your verified PostgreSQL financial records."
        actions={
          <button
            type="button"
            onClick={handleGenerateInsights}
            disabled={loadingInsights}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            {loadingInsights ? "Generating Summary..." : "Generate Monthly AI Summary"}
          </button>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError("")} />

      {/* Grounded Financial Summary Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="This Month Income"
          value={formatCurrency(summary?.current_month?.income)}
          subtitle={`Prev month: ${formatCurrency(summary?.previous_month?.income)}`}
          tone="green"
        />
        <StatCard
          title="This Month Expenses"
          value={formatCurrency(summary?.current_month?.expenses)}
          subtitle={`Prev month: ${formatCurrency(summary?.previous_month?.expenses)}`}
          tone="red"
        />
        <StatCard
          title="Overall Net Profit"
          value={formatCurrency(summary?.overall_totals?.net_profit)}
          subtitle={`Total income: ${formatCurrency(summary?.overall_totals?.total_income)}`}
          tone={(summary?.overall_totals?.net_profit || 0) >= 0 ? "green" : "red"}
        />
        <StatCard
          title="Outstanding Loans"
          value={formatCurrency(summary?.loans_and_repayments?.total_outstanding_loan_balance)}
          subtitle={`Subsidies received: ${formatCurrency(summary?.subsidies?.total_subsidies_disbursed)}`}
          tone="amber"
        />
      </div>

      {/* AI Monthly Insights Panel */}
      {insights && (
        <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50/50 p-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-900">
            <Sparkles className="h-4 w-4 text-emerald-700" />
            AI-Generated Monthly Financial Briefing
          </div>
          <div className="rounded-lg border border-emerald-100 bg-white p-4 text-sm text-slate-700">
            <FormattedAIText text={insights} />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Suggested Questions Sidebar */}
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              Suggested Questions
            </h2>
            <div className="space-y-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={sending}
                  onClick={() => handleAsk(q)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {disclaimer && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
              {disclaimer}
            </div>
          )}
        </div>

        {/* Chat Interface */}
        <div className="flex h-[520px] flex-col rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-emerald-700 p-1.5 text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Gemini Farm Financial Assistant
                </p>
                <p className="text-[11px] text-slate-500">
                  Answers use your computed financial metrics — never executes transactions
                </p>
              </div>
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            )}
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-slate-500">
                <Bot className="mb-2 h-9 w-9 text-emerald-600" />
                <p className="text-sm font-medium text-slate-700">
                  Ask anything about your farm income, expenses, crops, or loans
                </p>
                <p className="mt-1 max-w-sm text-xs">
                  Pick a suggested question on the left or type your own below.
                </p>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex gap-3 ${
                    m.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {m.role === "assistant" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      m.role === "user"
                        ? "whitespace-pre-line bg-emerald-700 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-800"
                    }`}
                  >
                    {m.role === "assistant" ? (
                      <FormattedAIText text={m.message} />
                    ) : (
                      m.message
                    )}
                  </div>
                  {m.role === "user" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
                Analyzing your financial data with Gemini...
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
            className="flex gap-2 border-t border-slate-200 p-3.5"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about this month's profit, rising expenses, or upcoming loans..."
              className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !question.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Send className="h-4 w-4" /> Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
