import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Plus,
  Trash2,
  ZoomIn,
  X,
} from "lucide-react";
import type { DisplayLanguage, ExtractedLabRow } from "../types";

interface ReviewStepProps {
  language: DisplayLanguage;
  imageDataUrl: string | null;
  rows: ExtractedLabRow[];
  documentNote: string | null;
  isSampleMode?: boolean;
  isFallbackResult: boolean;
  isExplaining: boolean;
  errorMessage: string | null;
  onUpdateRow: (
    id: string,
    field: "testName" | "value" | "unit" | "referenceRange",
    nextValue: string
  ) => void;
  onAddRow: () => void;
  onDeleteRow: (id: string) => void;
  onBack: () => void;
  onTrySample: () => void;
  onContinue: () => void;
}

function isRowFlagged(row: ExtractedLabRow): boolean {
  const check = (s: string) => {
    const t = s.trim().toLowerCase();
    return t === "" || t === "needs review" || t === "unreadable";
  };
  return (
    row.needsReview ||
    check(row.testName) ||
    check(row.value) ||
    check(row.referenceRange)
  );
}

export function ReviewStep({
  language,
  imageDataUrl,
  rows,
  documentNote,
  isSampleMode = false,
  isFallbackResult,
  isExplaining,
  errorMessage,
  onUpdateRow,
  onAddRow,
  onDeleteRow,
  onBack,
  onTrySample,
  onContinue,
}: ReviewStepProps) {
  const [zoomOpen, setZoomOpen] = useState(false);

  const isKn = language === "kn";
  const flaggedCount = rows.filter(isRowFlagged).length;

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-9">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-900/70">
            Step 2 of 3 · Verify Extracted Lab Values
          </p>
          <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-[#0F2426] leading-snug text-balance">
            {isKn
              ? "ವರದಿಯ ಅಂಕಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ · Check Extracted Values"
              : "Check & Correct Extracted Lab Values"}
          </h1>
          <p className="mt-1 text-sm text-slate-600 leading-relaxed">
            {isKn
              ? "ಮುಂದುವರಿಯುವ ಮೊದಲು ನಿಮ್ಮ ಕಾಗದದ ವರದಿಯೊಂದಿಗೆ ಈ ಅಂಕಿಗಳನ್ನು ಹೋಲಿಸಿ ತಿದ್ದುಪಡಿ ಮಾಡಿ."
              : "Please compare these numbers with your printed report and fix any mistakes before continuing."}
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          disabled={isExplaining}
          className="self-start sm:self-auto min-h-[44px] px-4 py-2 rounded-xl bg-white/85 border border-teal-950/12 hover:bg-white text-sm font-medium text-[#0F2426] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Change Image</span>
        </button>
      </div>

      {isSampleMode && (
        <div
          role="status"
          className="mb-5 p-4 rounded-2xl bg-teal-50/90 border border-teal-200 text-slate-900 text-sm space-y-0.5"
        >
          <p className="font-semibold text-[#0B5E58]">
            Synthetic demo data — not a real patient report
          </p>
          <p className="text-xs text-slate-700">
            {isKn
              ? "ಕೃತಕ ಮಾದರಿ ವರದಿ — ಇದು ನಿಜವಾದ ರೋಗಿಯ ವರದಿಯಲ್ಲ. ಮುಂದುವರಿಯುವ ಮೊದಲು ನೀವು ಮೌಲ್ಯಗಳನ್ನು ಪರಿಶೀಲಿಸಬಹುದು ಅಥವಾ ತಿದ್ದಬಹುದು."
              : "Built-in sample report values are loaded so you can review or edit them before continuing."}
          </p>
        </div>
      )}

      {!isSampleMode && isFallbackResult && (
        <div
          role="status"
          className="mb-5 p-4 rounded-2xl bg-sky-50/90 border border-sky-200/90 text-slate-900 text-sm space-y-1"
        >
          <p className="font-semibold text-[#0F2426]">
            Fallback Demo Result · ತಾತ್ಕಾಲಿಕ ಡೆಮೊ ಫಲಿತಾಂಶ
          </p>
          <p className="text-slate-700">
            The AI service is temporarily busy or over quota, so this screen is
            showing a fallback result.
          </p>
        </div>
      )}

      {flaggedCount > 0 && (
        <div
          role="status"
          className="mb-6 p-4 rounded-2xl bg-amber-50/95 border border-amber-300 text-amber-950 flex items-start gap-3"
        >
          <AlertTriangle
            className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="text-sm space-y-1">
            <p className="font-semibold">
              {flaggedCount} {flaggedCount === 1 ? "line needs" : "lines need"}{" "}
              review · ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ
            </p>
            <p className="text-amber-900 leading-relaxed">
              Some values or reference ranges could not be read clearly. We do
              not guess missing numbers. Please check your paper report and type
              the printed text below, or leave it marked &ldquo;Needs
              review&rdquo;.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Report Image Reference Column (Glass Preview Frame) */}
        {imageDataUrl && (
          <div className="lg:col-span-5 glass-surface rounded-2xl p-4 lg:sticky lg:top-20">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-semibold text-[#0F2426]">
                Your Report Image
              </span>
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-[#0B5E58] bg-teal-50/90 border border-teal-200/70 hover:bg-teal-100/80 rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Zoom</span>
              </button>
            </div>
            <div className="rounded-xl overflow-hidden border border-teal-950/10 bg-white max-h-[320px] lg:max-h-[540px] flex items-center justify-center">
              <img
                src={imageDataUrl}
                alt="Uploaded lab report preview"
                className="w-full h-auto max-h-[320px] lg:max-h-[540px] object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        )}

        {/* Editable Rows Column (High-Contrast Solid Medical Surface) */}
        <div
          className={`${imageDataUrl ? "lg:col-span-7" : "lg:col-span-12"} space-y-4`}
        >
          {rows.length === 0 ? (
            <div className="medical-surface border-amber-300 rounded-2xl p-6 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-[#0F2426]">
                    ಲ್ಯಾಬ್ ಪರೀಕ್ಷೆಯ ಅಂಕಿಗಳು ಕಂಡುಬಂದಿಲ್ಲ · No Lab Test Values Found
                  </h2>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {documentNote ||
                      "We could not find lab test rows (test name, observed value, and printed reference range) in this image."}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    You are currently in Lab Report mode. If you uploaded a
                    printed prescription instead, go back and switch the
                    document type to Prescription.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={onBack}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B5E58] hover:bg-[#084A45] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Upload Lab Report Photo</span>
                </button>
                <button
                  type="button"
                  onClick={onTrySample}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Use Sample Lab Report</span>
                </button>
                <button
                  type="button"
                  onClick={onAddRow}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Add Row Manually</span>
                </button>
              </div>
            </div>
          ) : (
            rows.map((row, idx) => {
              const flagged = isRowFlagged(row);
              return (
                <div
                  key={row.id}
                  className={`medical-surface rounded-2xl p-4 sm:p-5 space-y-4 ${
                    flagged ? "border-amber-400" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-100">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-600">
                        Test {idx + 1}
                      </span>
                      {flagged && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                            <AlertTriangle
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            <span>Needs review · ಪರಿಶೀಲನೆ ಅಗತ್ಯವಿದೆ</span>
                          </span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteRow(row.id)}
                      disabled={isExplaining}
                      aria-label={`Remove test ${row.testName || idx + 1}`}
                      className="min-h-[38px] min-w-[38px] px-2.5 py-1.5 rounded-xl text-slate-500 hover:text-rose-700 hover:bg-rose-50 inline-flex items-center justify-center gap-1 text-xs font-medium cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span className="sr-only sm:not-sr-only">Remove</span>
                    </button>
                  </div>

                  {flagged && row.reviewReason && (
                    <p className="text-xs text-amber-900 bg-amber-50/90 border border-amber-200/80 rounded-xl px-3 py-2 leading-relaxed">
                      {row.reviewReason}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`test-name-${row.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1.5"
                      >
                        Test Name (ಪರೀಕ್ಷೆಯ ಹೆಸರು)
                      </label>
                      <input
                        id={`test-name-${row.id}`}
                        type="text"
                        value={row.testName}
                        onChange={(e) =>
                          onUpdateRow(row.id, "testName", e.target.value)
                        }
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium text-[#0F2426] bg-white focus:outline-2 focus:outline-[#0B5E58]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`value-${row.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1.5"
                      >
                        Observed Value (ಮೌಲ್ಯ)
                      </label>
                      <input
                        id={`value-${row.id}`}
                        type="text"
                        value={row.value}
                        onChange={(e) =>
                          onUpdateRow(row.id, "value", e.target.value)
                        }
                        className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-mono-tabular focus:outline-2 focus:outline-[#0B5E58] ${
                          row.value.trim().toLowerCase() === "needs review" ||
                          row.value.trim() === ""
                            ? "border-amber-400 bg-amber-50/70 text-amber-950 font-semibold"
                            : "border-slate-300 bg-white text-[#0F2426]"
                        }`}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`unit-${row.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1.5"
                      >
                        Unit (ಘಟಕ)
                      </label>
                      <input
                        id={`unit-${row.id}`}
                        type="text"
                        value={row.unit}
                        placeholder="e.g. g/dL"
                        onChange={(e) =>
                          onUpdateRow(row.id, "unit", e.target.value)
                        }
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-[#0F2426] bg-white focus:outline-2 focus:outline-[#0B5E58]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`range-${row.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1.5"
                      >
                        Printed Reference Range (ವರದಿಯಲ್ಲಿರುವ ಸಾಮಾನ್ಯ ಮಿತಿ)
                      </label>
                      <input
                        id={`range-${row.id}`}
                        type="text"
                        value={row.referenceRange}
                        onChange={(e) =>
                          onUpdateRow(row.id, "referenceRange", e.target.value)
                        }
                        className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-mono-tabular focus:outline-2 focus:outline-[#0B5E58] ${
                          row.referenceRange.trim().toLowerCase() ===
                            "needs review" || row.referenceRange.trim() === ""
                            ? "border-amber-400 bg-amber-50/70 text-amber-950 font-semibold"
                            : "border-slate-300 bg-white text-[#0F2426]"
                        }`}
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {rows.length > 0 && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={onAddRow}
                disabled={isExplaining}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-teal-950/15 bg-white/90 hover:bg-white text-sm font-medium text-[#0F2426] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Missed Test</span>
              </button>

              <button
                type="button"
                onClick={onContinue}
                disabled={isExplaining}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#0B5E58] hover:bg-[#084A45] disabled:opacity-50 text-white text-sm sm:text-base font-semibold shadow-[0_6px_18px_-4px_rgba(11,94,88,0.4)] inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                {isExplaining ? (
                  <>
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Preparing Simple Kannada Explanation...</span>
                  </>
                ) : (
                  <>
                    <span>Continue · ಸರಳ ಕನ್ನಡದಲ್ಲಿ ವಿವರಿಸಿ</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="p-4 rounded-2xl bg-rose-50/95 border border-rose-200 text-rose-950 text-sm space-y-2.5"
            >
              <p>{errorMessage}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onContinue}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white border border-rose-300 hover:bg-rose-100/70 text-xs font-semibold text-rose-900 cursor-pointer"
                >
                  Try Again
                </button>
                <button
                  type="button"
                  onClick={onTrySample}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  Use Sample Report Instead
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Zoom Overlay */}
      {zoomOpen && imageDataUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zoomed report image"
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md p-4 flex flex-col items-center justify-center"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            className="self-end mb-3 min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl bg-white text-[#0F2426] text-sm font-semibold inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Close</span>
          </button>
          <div
            className="max-w-4xl max-h-[85vh] overflow-auto rounded-2xl bg-white p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={imageDataUrl}
              alt="Zoomed lab report"
              className="w-full h-auto"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      )}
    </section>
  );
}
