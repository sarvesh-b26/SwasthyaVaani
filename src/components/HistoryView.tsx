import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRightLeft,
  ExternalLink,
  FileText,
  History,
  Image as ImageIcon,
  Pill,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { DisplayLanguage, SavedDocumentHistoryItem } from "../types";
import {
  compareLabVisits,
  formatVisitDateLabel,
} from "../utils/labComparison";

interface HistoryViewProps {
  language: DisplayLanguage;
  historyItems: SavedDocumentHistoryItem[];
  onReopenItem: (item: SavedDocumentHistoryItem) => void;
  onDeleteItem: (id: string) => void;
  onGoToUpload: () => void;
}

export function HistoryView({
  language,
  historyItems,
  onReopenItem,
  onDeleteItem,
  onGoToUpload,
}: HistoryViewProps) {
  const isKn = language === "kn";
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const sortedItems = useMemo(
    () =>
      [...historyItems].sort(
        (a, b) =>
          new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
      ),
    [historyItems]
  );

  const labItems = useMemo(
    () =>
      sortedItems.filter(
        (item) =>
          item.documentType === "lab_report" &&
          (item.labExplanation?.rows?.length || item.labRows?.length)
      ),
    [sortedItems]
  );

  const [earlierId, setEarlierId] = useState<string>("");
  const [laterId, setLaterId] = useState<string>("");

  const effectiveEarlierId =
    earlierId && labItems.some((i) => i.id === earlierId)
      ? earlierId
      : labItems.length >= 2
        ? labItems[1].id
        : "";
  const effectiveLaterId =
    laterId && labItems.some((i) => i.id === laterId)
      ? laterId
      : labItems.length >= 1
        ? labItems[0].id
        : "";

  const comparison = useMemo(() => {
    if (
      !effectiveEarlierId ||
      !effectiveLaterId ||
      effectiveEarlierId === effectiveLaterId
    ) {
      return null;
    }
    const earlier = labItems.find((i) => i.id === effectiveEarlierId);
    const later = labItems.find((i) => i.id === effectiveLaterId);
    if (!earlier || !later) return null;
    return compareLabVisits(earlier, later);
  }, [effectiveEarlierId, effectiveLaterId, labItems]);

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-7 sm:py-10 space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-900/70">
            On-Device Saved Records · {sortedItems.length} saved
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F2426]">
            {isKn
              ? "ದಾಖಲೆ ಇತಿಹಾಸ · Document History"
              : "Saved Document History"}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed max-w-2xl">
            {isKn
              ? "ನೀವು ಉಳಿಸಲು ಆಯ್ಕೆ ಮಾಡಿದ ಲ್ಯಾಬ್ ವರದಿಗಳು ಮತ್ತು ಚೀಟಿಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ. ಹಿಂದಿನ ವಿವರಣೆಯನ್ನು ಮತ್ತೆ ತೆರೆಯಿರಿ ಅಥವಾ ಅಳಿಸಿ."
              : "Reports and prescriptions you explicitly chose to save on this device. Reopen any explanation, compare matching lab tests with clear units, or delete individual items."}
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToUpload}
          className="self-start sm:self-auto min-h-[44px] px-4 py-2 rounded-xl bg-[#0B5E58] hover:bg-[#084A45] text-white text-sm font-semibold cursor-pointer transition-colors"
        >
          {isKn ? "ಹೊಸ ದಾಖಲೆ ಓದಿ" : "Analyze New Document"}
        </button>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-sm"
        >
          {statusMessage}
        </div>
      )}

      {sortedItems.length === 0 ? (
        <div className="medical-surface rounded-2xl p-8 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200/70 text-[#0B5E58] flex items-center justify-center">
            <History className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-[#0F2426]">
            {isKn
              ? "ಇತಿಹಾಸದಲ್ಲಿ ಯಾವುದೇ ದಾಖಲೆ ಉಳಿಸಲಾಗಿಲ್ಲ"
              : "No Saved Documents Yet"}
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            {isKn
              ? "ದಾಖಲೆಗಳನ್ನು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಉಳಿಸಲಾಗುವುದಿಲ್ಲ. ವರದಿ ಅಥವಾ ಚೀಟಿಯ ವಿವರಣೆಯ ಹಂತದಲ್ಲಿ ನೀವು 'ಇತಿಹಾಸದಲ್ಲಿ ಉಳಿಸಿ' ಬಟನ್ ಒತ್ತಿದಾಗ ಮಾತ್ರ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ."
              : "Documents are never saved automatically. After reviewing an explanation on Step 3, choose Save to History to store an item on this device."}
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onGoToUpload}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-teal-950/15 bg-white hover:bg-slate-50 text-sm font-semibold text-[#0B5E58] cursor-pointer"
            >
              {isKn ? "ಅಪ್‌ಲೋಡ್ ಪುಟಕ್ಕೆ ಹೋಗಿ" : "Go to Upload"}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {sortedItems.map((item) => {
            const isRx = item.documentType === "prescription";
            const uploadDateLabel = new Date(item.uploadedAt).toLocaleString(
              undefined,
              {
                year: "numeric",
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              }
            );
            const itemCount = isRx
              ? item.prescriptionExplanation?.rows.length ??
                item.prescriptionRows?.length ??
                0
              : item.labExplanation?.rows.length ?? item.labRows?.length ?? 0;

            return (
              <article
                key={item.id}
                className="medical-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F5F9F8] border border-teal-950/10 font-semibold text-[#0B5E58]">
                      {isRx ? (
                        <Pill className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {isRx
                          ? isKn
                            ? "ಚೀಟಿ · Prescription"
                            : "Prescription"
                          : isKn
                            ? "ಲ್ಯಾಬ್ ವರದಿ · Lab Report"
                            : "Lab Report"}
                      </span>
                    </span>

                    <span className="text-slate-600">
                      {isKn ? "ಅಪ್‌ಲೋಡ್:" : "Uploaded:"} {uploadDateLabel}
                    </span>

                    {item.printedDocumentDate && (
                      <span className="text-slate-600">
                        · {isKn ? "ಮುದ್ರಿತ ದಿನಾಂಕ:" : "Printed date:"}{" "}
                        {item.printedDocumentDate}
                      </span>
                    )}

                    {item.hasSavedImage && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-900 font-medium">
                        <ImageIcon className="w-3 h-3" aria-hidden="true" />
                        <span>Image saved</span>
                      </span>
                    )}
                  </div>

                  <h2 className="text-base sm:text-lg font-semibold text-[#0F2426] truncate">
                    {item.title}
                  </h2>

                  <p className="text-xs text-slate-600">
                    {itemCount}{" "}
                    {isRx
                      ? itemCount === 1
                        ? "medicine"
                        : "medicines"
                      : itemCount === 1
                        ? "test"
                        : "tests"}
                    {item.isSample ? " · Sample Demo" : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onReopenItem(item)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0B5E58] hover:bg-[#084A45] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {isKn ? "ವಿವರಣೆ ತೆರೆಯಿರಿ · Reopen" : "Reopen Explanation"}
                    </span>
                  </button>

                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteItem(item.id);
                          setConfirmDeleteId(null);
                          setStatusMessage(
                            isKn
                              ? "ಇತಿಹಾಸದಿಂದ ದಾಖಲೆಯನ್ನು ಅಳಿಸಲಾಗಿದೆ."
                              : "Saved document deleted from history."
                          );
                        }}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      aria-label={`Delete saved document ${item.title}`}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isKn ? "ಅಳಿಸಿ" : "Delete"}</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Safe Cross-Visit Lab Comparison (strict matching tests + dates + units) */}
      {labItems.length >= 2 && (
        <div className="glass-surface rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0B5E58]/10 border border-[#0B5E58]/15 text-[#0B5E58] flex items-center justify-center shrink-0">
              <ArrowRightLeft className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-[#0F2426]">
                {isKn
                  ? "ಎರಡು ಲ್ಯಾಬ್ ಭೇಟಿಗಳ ಹೋಲಿಕೆ · Compare Saved Lab Visits"
                  : "Compare Matching Tests Across Visits"}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">
                {isKn
                  ? "ಹೊಂದಾಣಿಕೆಯಾಗುವ ಪರೀಕ್ಷೆಗಳು, ಸ್ಪಷ್ಟ ದಿನಾಂಕ ಮತ್ತು ಒಂದೇ ಘಟಕ (unit) ಇದ್ದರೆ ಮಾತ್ರ ಅಂಕಿಗಳನ್ನು ಪಕ್ಕದಲ್ಲಿ ತೋರಿಸಲಾಗುತ್ತದೆ."
                  : "Compares only matching test names with clear dates and matching units. Missing or different units are flagged and not compared numerically."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="compare-earlier-visit"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {isKn ? "ಹಿಂದಿನ ವರದಿ (Visit A)" : "Earlier report (Visit A)"}
              </label>
              <select
                id="compare-earlier-visit"
                value={effectiveEarlierId}
                onChange={(e) => setEarlierId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-[#0F2426]"
              >
                {labItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} — {formatVisitDateLabel(item)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="compare-later-visit"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {isKn ? "ನಂತರದ ವರದಿ (Visit B)" : "Later report (Visit B)"}
              </label>
              <select
                id="compare-later-visit"
                value={effectiveLaterId}
                onChange={(e) => setLaterId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-[#0F2426]"
              >
                {labItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} — {formatVisitDateLabel(item)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {effectiveEarlierId === effectiveLaterId ? (
            <p className="text-xs text-slate-600 bg-white/80 rounded-xl p-3 border border-teal-950/10">
              {isKn
                ? "ಹೋಲಿಸಲು ದಯವಿಟ್ಟು ಎರಡು ಬೇರೆ ಲ್ಯಾಬ್ ವರದಿಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ."
                : "Select two different saved lab reports above to compare matching tests."}
            </p>
          ) : comparison && comparison.matchedRows.length === 0 ? (
            <p className="text-xs text-slate-700 bg-white/80 rounded-xl p-3 border border-teal-950/10">
              {isKn
                ? "ಈ ಎರಡು ವರದಿಗಳ ನಡುವೆ ಒಂದೇ ಹೆಸರಿನ ಪರೀಕ್ಷೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ."
                : "No matching test names were found between these two saved lab reports."}
            </p>
          ) : (
            comparison && (
              <div className="space-y-3">
                <div className="medical-surface rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="bg-[#F5F9F8] border-b border-teal-950/10 text-slate-600">
                        <tr>
                          <th className="py-3 px-4 font-semibold">Test Name</th>
                          <th className="py-3 px-4 font-semibold">
                            {comparison.earlierDateLabel}
                          </th>
                          <th className="py-3 px-4 font-semibold">
                            {comparison.laterDateLabel}
                          </th>
                          <th className="py-3 px-4 font-semibold">
                            Printed Difference / Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {comparison.matchedRows.map((row) => {
                          const isFlagged = row.status !== "comparable";
                          return (
                            <tr key={row.testName}>
                              <td className="py-3 px-4 font-semibold text-[#0F2426]">
                                {row.testName}
                              </td>
                              <td className="py-3 px-4 font-mono-tabular text-slate-800">
                                {row.earlierValue}{" "}
                                {row.earlierUnit ? (
                                  <span className="font-sans text-xs text-slate-500">
                                    {row.earlierUnit}
                                  </span>
                                ) : (
                                  <span className="font-sans text-xs text-amber-800">
                                    (no unit)
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 font-mono-tabular text-slate-800">
                                {row.laterValue}{" "}
                                {row.laterUnit ? (
                                  <span className="font-sans text-xs text-slate-500">
                                    {row.laterUnit}
                                  </span>
                                ) : (
                                  <span className="font-sans text-xs text-amber-800">
                                    (no unit)
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                {isFlagged ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold">
                                    <AlertTriangle
                                      className="w-3.5 h-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>
                                      {isKn ? row.deltaTextKn : row.deltaTextEn}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="font-medium text-slate-800">
                                    {isKn ? row.deltaTextKn : row.deltaTextEn}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 text-xs text-slate-700 bg-white/85 rounded-xl p-3.5 border border-teal-950/10 leading-relaxed">
                  <ShieldCheck
                    className="w-4 h-4 text-[#0B5E58] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <p>
                    {isKn
                      ? "ಈ ಹೋಲಿಕೆಯು ಒಂದೇ ಪರೀಕ್ಷೆ ಮತ್ತು ಒಂದೇ ಘಟಕದ ಮುದ್ರಿತ ಅಂಕಿಗಳ ವ್ಯತ್ಯಾಸವನ್ನು ಮಾತ್ರ ತೋರಿಸುತ್ತದೆ. ಈ ಬದಲಾವಣೆ ವೈದ್ಯಕೀಯವಾಗಿ ಮಹತ್ವದ್ದೇ ಎಂದು ಇದು ನಿರ್ಧರಿಸುವುದಿಲ್ಲ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ವೈದ್ಯರೊಂದಿಗೆ ಚರ್ಚಿಸಿ."
                      : "This table shows only arithmetic differences between matching tests with matching units and clear dates. It does not diagnose conditions or judge whether a change is medically significant. Please discuss changes across visits with your doctor."}
                  </p>
                </div>
              </div>
            )
          )}
        </div>
      )}
    </section>
  );
}
