import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  ZoomIn,
  X,
} from "lucide-react";
import type {
  DisplayLanguage,
  ExtractedPrescriptionRow,
  PrescriptionFieldKey,
} from "../types";

interface PrescriptionReviewStepProps {
  language: DisplayLanguage;
  imageDataUrl: string | null;
  rows: ExtractedPrescriptionRow[];
  documentNote: string | null;
  isSampleMode?: boolean;
  isFallbackResult: boolean;
  isExplaining: boolean;
  errorMessage: string | null;
  onUpdateRow: (
    id: string,
    field: PrescriptionFieldKey,
    nextValue: string
  ) => void;
  onToggleConfirmRow: (id: string) => void;
  onAddRow: () => void;
  onDeleteRow: (id: string) => void;
  onBack: () => void;
  onTrySample: () => void;
  onContinue: () => void;
}

const FIELD_CONFIG: Array<{
  key: PrescriptionFieldKey;
  label: string;
  placeholder: string;
  mono?: boolean;
}> = [
  {
    key: "medicineAndStrength",
    label: "Medicine & Strength (ಔಷಧಿ ಮತ್ತು ಶಕ್ತಿ)",
    placeholder: "e.g. Tab. Paracetamol 500 mg",
  },
  {
    key: "doseOrPattern",
    label: "Dose / Pattern Code (ಪ್ರಮಾಣ / 1-0-1)",
    placeholder: "e.g. 1-0-1 or 5 ml",
    mono: true,
  },
  {
    key: "timing",
    label: "Food / Timing (ಊಟದ ಮೊದಲು/ನಂತರ)",
    placeholder: "If stated, e.g. After food",
  },
  {
    key: "frequencyAndDuration",
    label: "Frequency & Duration (ಎಷ್ಟು ದಿನ / ಬಾರಿ)",
    placeholder: "If stated, e.g. Twice daily · 5 days",
  },
  {
    key: "printedInstructions",
    label: "Printed Instructions (ಇತರ ಸೂಚನೆಗಳು)",
    placeholder: "If stated, e.g. Swallow whole",
  },
];

function isFieldUncertain(val: string): boolean {
  const t = val.trim().toLowerCase();
  return t === "needs review" || t === "unclear" || t === "unreadable";
}

function isRowUnconfirmed(row: ExtractedPrescriptionRow): boolean {
  return (
    row.needsReview ||
    !row.confirmed ||
    row.medicineAndStrength.trim() === "" ||
    row.doseOrPattern.trim() === "" ||
    isFieldUncertain(row.medicineAndStrength) ||
    isFieldUncertain(row.doseOrPattern) ||
    isFieldUncertain(row.timing) ||
    isFieldUncertain(row.frequencyAndDuration) ||
    isFieldUncertain(row.printedInstructions)
  );
}

export function PrescriptionReviewStep({
  language,
  imageDataUrl,
  rows,
  documentNote,
  isSampleMode = false,
  isFallbackResult,
  isExplaining,
  errorMessage,
  onUpdateRow,
  onToggleConfirmRow,
  onAddRow,
  onDeleteRow,
  onBack,
  onTrySample,
  onContinue,
}: PrescriptionReviewStepProps) {
  const [zoomOpen, setZoomOpen] = useState(false);

  const isKn = language === "kn";
  const reviewCount = rows.filter(isRowUnconfirmed).length;

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-9">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-900/70">
            Step 2 of 3 · Verify Printed Prescription Table
          </p>
          <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-[#0F2426] leading-snug text-balance">
            {isKn
              ? "ಚೀಟಿಯ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ · Check Extracted Medicines"
              : "Check & Correct Extracted Medicines"}
          </h1>
          <p className="mt-1 text-sm text-slate-600 leading-relaxed">
            {isKn
              ? "ಮುಂದುವರಿಯುವ ಮೊದಲು ಪ್ರತಿ ಸಾಲನ್ನು ಪಕ್ಕದಲ್ಲಿರುವ ಮೂಲ ಪಠ್ಯ ಮತ್ತು ಚೀಟಿಯ ಚಿತ್ರದೊಂದಿಗೆ ಹೋಲಿಸಿ ತಿದ್ದಿ."
              : "Compare each editable field with the original extracted text beside it and your prescription image before continuing."}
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
              ? "ಕೃತಕ ಮಾದರಿ ಚೀಟಿ — ಇದು ನಿಜವಾದ ರೋಗಿಯ ದಾಖಲೆಯಲ್ಲ. ಮುಂದುವರಿಯುವ ಮೊದಲು ನೀವು ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಬಹುದು."
              : "Built-in fictional prescription rows are loaded so you can review or edit them before continuing."}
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

      {reviewCount > 0 && (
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
              {reviewCount}{" "}
              {reviewCount === 1 ? "medicine line needs" : "medicine lines need"}{" "}
              review · ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ
            </p>
            <p className="text-amber-900 leading-relaxed">
              Unclear shorthand or smudged fields are marked &ldquo;Needs
              review&rdquo;. We do not guess unclear text or create reminders for
              unconfirmed lines until you check and update or confirm them.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Prescription Image Preview (Frosted Glass Frame) */}
        {imageDataUrl && (
          <div className="lg:col-span-4 glass-surface rounded-2xl p-4 lg:sticky lg:top-20">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-semibold text-[#0F2426]">
                Uploaded Prescription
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
            <div className="rounded-xl overflow-hidden border border-teal-950/10 bg-white max-h-[300px] lg:max-h-[540px] flex items-center justify-center">
              <img
                src={imageDataUrl}
                alt="Uploaded prescription preview"
                className="w-full h-auto max-h-[300px] lg:max-h-[540px] object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        )}

        {/* Editable Prescription Table (High-Contrast Medical Surface) */}
        <div
          className={`${imageDataUrl ? "lg:col-span-8" : "lg:col-span-12"} space-y-4`}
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
                    ಔಷಧಿ ವಿವರಗಳು ಕಂಡುಬಂದಿಲ್ಲ · No Printed Medicines Found
                  </h2>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {documentNote ||
                      "We could not read printed medicine rows from this image. Please upload a clear printed prescription or try a fictional sample."}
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
                  <span>Upload Prescription Photo</span>
                </button>
                <button
                  type="button"
                  onClick={onTrySample}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Use Sample Prescription</span>
                </button>
                <button
                  type="button"
                  onClick={onAddRow}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Add Medicine Manually</span>
                </button>
              </div>
            </div>
          ) : (
            rows.map((row, idx) => {
              const unconfirmed = isRowUnconfirmed(row);
              const hasUncertainText =
                isFieldUncertain(row.medicineAndStrength) ||
                isFieldUncertain(row.doseOrPattern) ||
                isFieldUncertain(row.timing) ||
                isFieldUncertain(row.frequencyAndDuration) ||
                isFieldUncertain(row.printedInstructions) ||
                row.medicineAndStrength.trim() === "" ||
                row.doseOrPattern.trim() === "";

              return (
                <div
                  key={row.id}
                  className={`medical-surface rounded-2xl p-4 sm:p-5 space-y-4 ${
                    unconfirmed ? "border-amber-400" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-600">
                        Medicine {idx + 1}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      {unconfirmed ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                          <AlertTriangle
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                          <span>
                            Needs review (no reminder until confirmed)
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                          <CheckCircle2
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                          <span>Confirmed for summary &amp; reminder</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {!hasUncertainText && (
                        <button
                          type="button"
                          onClick={() => onToggleConfirmRow(row.id)}
                          disabled={isExplaining}
                          className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                            row.confirmed
                              ? "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                              : "border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100"
                          }`}
                        >
                          {row.confirmed ? "Confirmed" : "Confirm Row"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteRow(row.id)}
                        disabled={isExplaining}
                        aria-label={`Remove medicine ${row.medicineAndStrength || idx + 1}`}
                        className="min-h-[36px] min-w-[36px] px-2.5 py-1.5 rounded-xl text-slate-500 hover:text-rose-700 hover:bg-rose-50 inline-flex items-center justify-center gap-1 text-xs font-medium cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        <span className="sr-only sm:not-sr-only">Remove</span>
                      </button>
                    </div>
                  </div>

                  {unconfirmed && row.reviewReason && (
                    <p className="text-xs text-amber-950 bg-amber-50/90 border border-amber-200/80 rounded-xl px-3 py-2 leading-relaxed">
                      {row.reviewReason}
                    </p>
                  )}

                  {/* Editable Table Header (Desktop) */}
                  <div className="hidden sm:grid sm:grid-cols-12 gap-3 text-[11px] font-semibold text-slate-500 px-1">
                    <div className="sm:col-span-3">Field</div>
                    <div className="sm:col-span-5">Editable Value</div>
                    <div className="sm:col-span-4">Original Extracted Text</div>
                  </div>

                  {/* Editable Rows with Side-by-Side Original Extracted Text */}
                  <div className="divide-y divide-slate-100">
                    {FIELD_CONFIG.map((field) => {
                      const currentVal = row[field.key];
                      const originalVal = row.originalExtracted[field.key];
                      const isRequiredMissing =
                        (field.key === "medicineAndStrength" ||
                          field.key === "doseOrPattern") &&
                        currentVal.trim() === "";
                      const isFlaggedField =
                        isFieldUncertain(currentVal) || isRequiredMissing;

                      return (
                        <div
                          key={field.key}
                          className="py-3 first:pt-0 last:pb-0 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 items-center"
                        >
                          <label
                            htmlFor={`rx-${row.id}-${field.key}`}
                            className="sm:col-span-3 text-xs font-medium text-slate-700"
                          >
                            {field.label}
                          </label>

                          <div className="sm:col-span-5">
                            <input
                              id={`rx-${row.id}-${field.key}`}
                              type="text"
                              value={currentVal}
                              placeholder={field.placeholder}
                              onChange={(e) =>
                                onUpdateRow(row.id, field.key, e.target.value)
                              }
                              className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-sm focus:outline-2 focus:outline-[#0B5E58] ${
                                field.mono ? "font-mono-tabular" : ""
                              } ${
                                isFlaggedField
                                  ? "border-amber-400 bg-amber-50/70 text-amber-950 font-semibold"
                                  : "border-slate-300 bg-white text-[#0F2426]"
                              }`}
                            />
                          </div>

                          <div className="sm:col-span-4 text-xs text-slate-700 bg-[#F5F9F8] border border-teal-950/10 rounded-xl px-3 py-2.5 flex sm:block items-baseline justify-between gap-2">
                            <span className="sm:hidden font-medium text-slate-500 shrink-0">
                              Original:
                            </span>
                            <span
                              className={`break-words ${
                                field.mono ? "font-mono-tabular" : ""
                              } ${
                                originalVal
                                  ? "text-slate-800"
                                  : "text-slate-400 italic"
                              }`}
                            >
                              {originalVal || "Not stated on prescription"}
                            </span>
                          </div>
                        </div>
                      );
                    })}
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
                <span>Add Missed Medicine</span>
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
                  Use Sample Prescription Instead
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
          aria-label="Zoomed prescription image"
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
              alt="Zoomed prescription"
              className="w-full h-auto"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      )}
    </section>
  );
}
