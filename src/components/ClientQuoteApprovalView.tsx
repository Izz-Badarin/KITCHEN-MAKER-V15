import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, FileCheck2, MessageSquare } from "lucide-react";
import {
  getQuoteApprovalByToken,
  respondToQuoteApproval,
  type QuoteApprovalDoc,
} from "../lib/firebase";
import { Btn } from "./ui";

export function ClientQuoteApprovalView({ token }: { token: string }) {
  const [loading, setLoading] = useState(true);
  const [docData, setDocData] = useState<QuoteApprovalDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [clientName, setClientName] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getQuoteApprovalByToken(token)
      .then((res) => {
        if (!active) return;
        if (!res) {
          setError("This quote link could not be found or has been removed.");
        } else {
          setDocData(res);
          setClientName(res.clientName || "");
        }
      })
      .catch(() => {
        if (active) setError("Unable to load quote right now. Check your connection and try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleRespond = async (decision: "approved" | "changes_requested") => {
    if (!docData) return;
    const trimmedName = clientName.trim();
    if (!trimmedName) {
      setError("Please enter your name before submitting.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await respondToQuoteApproval(token, decision, trimmedName, note.trim());
      setDocData({
        ...docData,
        status: decision,
        clientResponseName: trimmedName,
        clientResponseNote: note.trim() || undefined,
      });
    } catch {
      setError("Could not submit your response. This link may have expired or already been answered.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#070f1d] p-6 text-sm text-ink-300">
        Loading quote proposal…
      </div>
    );
  }

  if (!docData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#070f1d] p-6">
        <div className="max-w-md w-full rounded-md border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0d1626] p-6 text-center space-y-2">
          <AlertTriangle className="mx-auto h-7 w-7 text-amber-500" />
          <h1 className="text-base font-semibold text-ink-100">Quote Unavailable</h1>
          <p className="text-xs text-ink-400">{error || "Invalid or expired approval link."}</p>
        </div>
      </div>
    );
  }

  const expired = docData.expiresAtMs > 0 && docData.expiresAtMs < Date.now() && docData.status === "pending";
  const statusLabel =
    docData.status === "approved"
      ? "Approved"
      : docData.status === "changes_requested"
        ? "Changes Requested"
        : docData.status === "revoked"
          ? "Superseded / Revoked"
          : expired
            ? "Expired"
            : "Awaiting Approval";

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070f1d] py-8 px-4 text-ink-100">
      <div className="mx-auto max-w-3xl rounded-md border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0d1626] overflow-hidden">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#101a2c] px-6 py-4">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-wider text-ink-400">
              Client Quote Approval · {docData.revisionLabel}
            </p>
            <h1 className="mt-0.5 text-lg font-bold text-ink-100">{docData.projectName}</h1>
            {docData.clientName && (
              <p className="text-xs text-ink-400">Prepared for {docData.clientName}</p>
            )}
          </div>
          <div className="text-right">
            <span
              className={`font-mono text-[11px] font-semibold uppercase ${
                docData.status === "approved"
                  ? "text-emerald-700 dark:text-emerald-300"
                  : docData.status === "changes_requested"
                    ? "text-amber-700 dark:text-amber-300"
                    : expired || docData.status === "revoked"
                      ? "text-red-600 dark:text-red-400"
                      : "text-sky-700 dark:text-sky-300"
              }`}
            >
              {statusLabel}
            </span>
            <p className="mt-0.5 font-mono text-[10.5px] text-ink-400 tabular-nums">
              Valid until {new Date(docData.expiresAtMs).toISOString().slice(0, 10)}
            </p>
          </div>
        </header>

        <div className="p-6 space-y-5">
          <div className="overflow-x-auto rounded-[4px] border border-slate-200 dark:border-white/[0.08]">
            <table className="tbl w-full text-xs">
              <thead>
                <tr>
                  <th>Cabinet / Scope Item</th>
                  <th className="!text-right">Dimensions</th>
                  <th className="!text-right">Qty</th>
                </tr>
              </thead>
              <tbody>
                {docData.summaryItems.map((item, idx) => (
                  <tr key={idx}>
                    <td className="font-medium text-ink-100">{item.label}</td>
                    <td className="!text-right font-mono tabular-nums text-ink-300">{item.size || "—"}</td>
                    <td className="!text-right font-mono tabular-nums">{item.qty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col items-end gap-1 border-t border-slate-200 dark:border-white/[0.08] pt-3 font-mono text-xs tabular-nums">
            {docData.subtotal !== undefined && (
              <div className="flex w-64 justify-between text-ink-300">
                <span>Subtotal</span>
                <span>{docData.currency} {docData.subtotal.toFixed(2)}</span>
              </div>
            )}
            {docData.taxAmount !== undefined && docData.taxAmount > 0 && (
              <div className="flex w-64 justify-between text-ink-300">
                <span>Tax / VAT</span>
                <span>{docData.currency} {docData.taxAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex w-64 justify-between border-t border-slate-300 dark:border-white/[0.14] pt-1.5 text-sm font-bold text-ink-100">
              <span>Grand Total</span>
              <span>{docData.currency} {docData.grandTotal.toFixed(2)}</span>
            </div>
          </div>

          {docData.notes && (
            <div className="rounded-[4px] border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#091220] p-3 text-xs text-ink-300">
              <strong className="text-ink-100">Scope Notes:</strong> {docData.notes}
            </div>
          )}

          {error && (
            <div className="rounded-[4px] border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {docData.status === "pending" && !expired ? (
            <div className="space-y-3 border-t border-slate-200 dark:border-white/[0.08] pt-4">
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-medium text-ink-200">Your Full Name *</span>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g. Sarah Ahmed"
                    className="w-full rounded-[4px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2.5 py-1.5 text-ink-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-ink-200">Comments / Revisions (Optional)</span>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Notes about finish, timing, or requested edits"
                    className="w-full rounded-[4px] border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#08101c] px-2.5 py-1.5 text-ink-100"
                  />
                </label>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Btn
                  variant="warn"
                  disabled={submitting}
                  onClick={() => void handleRespond("changes_requested")}
                >
                  <MessageSquare size={14} /> Request Revisions
                </Btn>
                <Btn
                  variant="ok"
                  disabled={submitting}
                  onClick={() => void handleRespond("approved")}
                >
                  <FileCheck2 size={14} /> Approve Quote
                </Btn>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-[4px] border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#091220] p-3 text-xs text-ink-200">
              {docData.status === "approved" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-semibold">{statusLabel}</div>
                {docData.clientResponseName && (
                  <p className="text-ink-400">
                    Response recorded from <strong>{docData.clientResponseName}</strong>
                    {docData.clientResponseNote ? ` — "${docData.clientResponseNote}"` : ""}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
