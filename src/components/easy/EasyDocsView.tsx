import { useMemo, useState } from "react";
import { Download, FileText, Printer, Search } from "lucide-react";
import type { EasyPriceBreakdown, SimplePartRow } from "../../lib/easyMode";
import type { UiLang } from "../../lib/i18n";
import { toCsv } from "../../lib/csv";

/**
 * Full-stage simplified Parts Summary & Price Quote views for Easy Mode
 * so users can review, search, export CSV (formula-safe), or print without
 * leaving Easy Mode. All dimensions strictly stay in millimeters (mm).
 */
export function EasyDocsView({
  mode,
  lang,
  isDramatic,
  projectName,
  unitCount,
  rows,
  price,
  onPrintSummary,
  onOpenProposal,
}: {
  mode: "parts" | "price";
  lang: UiLang;
  isDramatic: boolean;
  projectName: string;
  unitCount: number;
  rows: SimplePartRow[];
  price: EasyPriceBreakdown;
  onPrintSummary: () => void;
  onOpenProposal: () => void;
}) {
  const isAr = lang === "ar";
  const [query, setQuery] = useState("");

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.cabinetName.toLowerCase().includes(q) ||
        r.partName.toLowerCase().includes(q) ||
        r.materialLabel.toLowerCase().includes(q),
    );
  }, [query, rows]);

  const handleDownloadCsv = () => {
    const headers = ["Cabinet", "Group", "Part", "Qty", "Size (mm)", "Material"];
    const csvBody = toCsv([
      headers,
      ...filteredRows.map((r) => [
        r.cabinetName,
        r.groupName ?? "",
        r.partName,
        r.quantity,
        r.sizeMm,
        r.materialLabel,
      ]),
    ]);
    const blob = new Blob([csvBody], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(projectName || "easy-project").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-parts.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const bgCls = isDramatic ? "bg-[#0f1319] text-slate-100" : "bg-[#f3f5f8] text-slate-900";
  const cardCls = isDramatic
    ? "bg-slate-900/90 border-white/10 text-slate-100"
    : "bg-white border-slate-200 text-slate-900";
  const subCls = isDramatic ? "text-slate-400" : "text-slate-500";
  const divCls = isDramatic ? "border-white/10" : "border-slate-200";
  const btnCls = isDramatic
    ? "bg-white/8 hover:bg-white/14 text-slate-100 border-white/12"
    : "bg-white hover:bg-slate-50 text-slate-800 border-slate-300";

  return (
    <div className={`absolute inset-0 z-10 overflow-y-auto pt-[72px] pb-[84px] px-4 sm:px-8 ${bgCls}`}>
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">
              {mode === "parts"
                ? isAr
                  ? "ملخص قائمة التقطيع والقطع (مم)"
                  : "Parts & Cut Summary (mm)"
                : isAr
                  ? "ملخص التسعير وعرض السعر"
                  : "Price Estimate & Client Quote"}
            </h2>
            <p className={`text-xs ${subCls}`}>
              {projectName || (isAr ? "مشروع بدون اسم" : "Untitled Project")} · {unitCount}{" "}
              {isAr ? "وحدات" : "units"} · ~{price.sheetEstimate} {isAr ? "لوح" : "sheets"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {mode === "parts" && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${btnCls}`}
                >
                  <Download className="h-3.5 w-3.5" />
                  {isAr ? "تنزيل CSV" : "Export CSV"}
                </button>
                <button
                  type="button"
                  onClick={onPrintSummary}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-amber-400 px-3 py-2 text-xs font-semibold text-white dark:text-slate-950 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {isAr ? "طباعة القائمة" : "Print Summary"}
                </button>
              </>
            )}
            {mode === "price" && (
              <button
                type="button"
                onClick={onOpenProposal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" />
                {isAr ? "عرض سعر العميل PDF" : "Client PDF Proposal"}
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: isAr ? "الوحدات" : "Units", value: unitCount },
            { label: isAr ? "إجمالي القطع" : "Total Panels", value: price.partCount },
            { label: isAr ? "الألواح التقديرية" : "Est. Sheets", value: `~${price.sheetEstimate}` },
            {
              label: isAr ? "الإجمالي التقديري" : "Est. Total",
              value: `${price.currency} ${price.total.toLocaleString()}`,
              accent: true,
            },
          ].map((kpi) => (
            <div key={kpi.label} className={`rounded-2xl border p-3.5 ${cardCls}`}>
              <div className={`text-[11px] font-medium ${subCls}`}>{kpi.label}</div>
              <div
                className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                  kpi.accent ? "text-emerald-600 dark:text-emerald-400" : ""
                }`}
              >
                {kpi.value}
              </div>
            </div>
          ))}
        </div>

        {mode === "parts" ? (
          <div className={`rounded-2xl border overflow-hidden ${cardCls}`}>
            <div className={`flex items-center gap-2 border-b px-4 py-2.5 ${divCls}`}>
              <Search className={`h-4 w-4 ${subCls}`} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isAr ? "ابحث باسم الخزانة أو القطعة أو الخامة…" : "Search cabinet, part, or material…"}
                className="w-full bg-transparent text-xs outline-none placeholder:opacity-60"
              />
              <span className={`shrink-0 text-[11px] tabular-nums ${subCls}`}>
                {filteredRows.length} {isAr ? "صف" : "rows"}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className={isDramatic ? "bg-white/[0.03]" : "bg-slate-50"}>
                  <tr className={`border-b text-[11px] font-semibold ${divCls} ${subCls}`}>
                    <th className="px-4 py-2.5 text-start">{isAr ? "الخزانة" : "Cabinet"}</th>
                    <th className="px-4 py-2.5 text-start">{isAr ? "القطعة" : "Part"}</th>
                    <th className="px-4 py-2.5 text-center">{isAr ? "العدد" : "Qty"}</th>
                    <th className="px-4 py-2.5 text-end">{isAr ? "المقاس (مم)" : "Size (mm)"}</th>
                    <th className="px-4 py-2.5 text-start">{isAr ? "الخامة" : "Material"}</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${divCls}`}>
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className={`px-4 py-10 text-center text-xs ${subCls}`}>
                        {isAr ? "لا توجد قطع مطابقة." : "No matching panels yet."}
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((r, i) => (
                      <tr key={i} className={isDramatic ? "hover:bg-white/[0.02]" : "hover:bg-slate-50/70"}>
                        <td className="px-4 py-2 font-medium">{r.cabinetName}</td>
                        <td className="px-4 py-2">{r.partName}</td>
                        <td className="px-4 py-2 text-center font-mono tabular-nums font-semibold">×{r.quantity}</td>
                        <td className="px-4 py-2 text-end font-mono tabular-nums">{r.sizeMm}</td>
                        <td className={`px-4 py-2 ${subCls}`}>{r.materialLabel}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className={`rounded-2xl border p-5 space-y-3 ${cardCls}`}>
            <h3 className="text-sm font-semibold">
              {isAr ? "تفاصيل التكلفة التقديرية" : "Cost Breakdown"}
            </h3>
            <div className={`divide-y text-sm ${divCls}`}>
              {[
                { label: isAr ? "ألواح البوكس والظهر" : "Carcass boards & backs", val: price.carcassBoards },
                { label: isAr ? "الأبواب وواجهات الأدراج" : "Doors & drawer fronts", val: price.doorsAndFronts },
                { label: isAr ? "المفصلات والمجاري والمقابض" : "Hinges, slides & handles", val: price.hardwareAndFittings },
                { label: isAr ? "شريط الحواف والتجميع" : "Edge finish & assembly", val: price.edgeAndAssembly },
              ].map((line) => (
                <div key={line.label} className="flex items-center justify-between py-3">
                  <span className={subCls}>{line.label}</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {price.currency} {line.val.toLocaleString()}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between pt-3 text-base font-bold">
                <span>{isAr ? "الإجمالي التقديري" : "Estimated Total"}</span>
                <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {price.currency} {price.total.toLocaleString()}
                </span>
              </div>
            </div>
            <div className={`rounded-xl border p-3 text-xs ${divCls} ${subCls}`}>
              {isAr
                ? `ملخص سريع: ${price.doorCount} باب · ${price.drawerCount} درج · ${price.partCount} قطعة · حوالي ${price.sheetEstimate} لوح. عدّل الأسعار التفصيلية في وضع Pro.`
                : `Quick summary: ${price.doorCount} doors · ${price.drawerCount} drawers · ${price.partCount} panels · ~${price.sheetEstimate} sheets. Adjust vendor unit rates anytime inside Pro mode.`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
