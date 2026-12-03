import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  FileText,
  Loader2,
  Pill,
  RotateCw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import type { DisplayLanguage, DocumentType } from "../types";
import type { SamplePreset } from "../utils/sampleReports";

interface UploadStepProps {
  documentType: DocumentType;
  language: DisplayLanguage;
  imageDataUrl: string | null;
  canRetryUpload: boolean;
  isExtracting: boolean;
  errorMessage: string | null;
  onChangeDocumentType: (nextType: DocumentType) => void;
  onSelectFile: (file: File) => void;
  onRetryUpload: () => void;
  onSelectSample: (preset: SamplePreset) => void;
  onOpenPrivacy: () => void;
}

export function UploadStep({
  documentType,
  language,
  imageDataUrl,
  canRetryUpload,
  isExtracting,
  errorMessage,
  onChangeDocumentType,
  onSelectFile,
  onRetryUpload,
  onSelectSample,
  onOpenPrivacy,
}: UploadStepProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const isPrescription = documentType === "prescription";
  const isKn = language === "kn";

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelectFile(file);
    }
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isExtracting) return;
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      onSelectFile(file);
    }
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-7 sm:py-11">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Editorial Guide (high-contrast calm reading surface) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="text-xs font-medium text-teal-900/70 flex flex-wrap items-center gap-2">
            <span>SwasthyaVaani</span>
            <span aria-hidden="true">·</span>
            <span>ಕನ್ನಡ ರೋಗಿಗಳ ಸಹಾಯಕ</span>
            <span aria-hidden="true">·</span>
            <span>Patient Demo</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F2426] leading-[1.35] text-balance">
            {isPrescription
              ? isKn
                ? "ನಿಮ್ಮ ವೈದ್ಯರ ಚೀಟಿಯನ್ನು ಸರಳ ಕನ್ನಡದಲ್ಲಿ ತಿಳಿಯಿರಿ"
                : "Understand your printed prescription in simple Kannada"
              : isKn
                ? "ನಿಮ್ಮ ಲ್ಯಾಬ್ ವರದಿಯನ್ನು ಸರಳ ಕನ್ನಡದಲ್ಲಿ ತಿಳಿಯಿರಿ"
                : "Understand your lab report in simple Kannada"}
          </h1>

          <p className="text-base text-slate-700 leading-[1.65]">
            {isPrescription
              ? isKn
                ? "ಮುದ್ರಿತ ವೈದ್ಯರ ಚೀಟಿಯ ಸ್ಪಷ್ಟ ಫೋಟೋವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಕೆಳಗಿನ ಮಾದರಿ ಚೀಟಿಯನ್ನು ಪ್ರಯತ್ನಿಸಿ. ಮುಂದುವರಿಯುವ ಮೊದಲು ನೀವು ಎಲ್ಲಾ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ತಿದ್ದಬಹುದು."
                : "Upload a clear, printed prescription photo or try a fictional sample below. Compare the extracted text side by side and correct any details before creating reminders or listening in Kannada."
              : isKn
                ? "ಲ್ಯಾಬ್ ವರದಿಯ ಫೋಟೋವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಕೆಳಗಿನ ಮಾದರಿ ವರದಿಯನ್ನು ಪ್ರಯತ್ನಿಸಿ. ಸರಳ ಕನ್ನಡ ವಿವರಣೆ ಮತ್ತು ಧ್ವನಿಯನ್ನು ಕೇಳುವ ಮೊದಲು ನೀವು ಅಂಕಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ತಿದ್ದಬಹುದು."
                : "Upload a photo of a lab report or try a synthetic sample report below. Check and edit the extracted numbers before viewing the simple Kannada explanation and listening aloud."}
          </p>

          <div className="medical-surface rounded-2xl p-5 space-y-3 text-sm text-slate-700">
            <p className="font-semibold text-[#0F2426]">
              {isKn ? "ಈ ಸಹಾಯಕ ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ" : "How it works"}
            </p>
            {isPrescription ? (
              <ol className="space-y-2.5 list-decimal list-inside leading-relaxed">
                <li>
                  {isKn
                    ? "ಸ್ಪಷ್ಟ ಮುದ್ರಿತ ಚೀಟಿಯ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಮಾದರಿ ಆಯ್ಕೆಮಾಡಿ."
                    : "Upload a clear printed prescription image or try a fictional sample."}
                </li>
                <li>
                  {isKn
                    ? "ಮೂಲ ಪಠ್ಯದೊಂದಿಗೆ ಪ್ರತಿ ಸಾಲನ್ನು ಪರಿಶೀಲಿಸಿ, ಅಗತ್ಯವಿದ್ದರೆ ತಿದ್ದಿ ದೃಢಪಡಿಸಿ."
                    : "Compare fields against original extracted text and review unclear lines."}
                </li>
                <li>
                  {isKn
                    ? "ದೃಢಪಡಿಸಿದ ಜ್ಞಾಪನೆಗಳನ್ನು ನೋಡಿ ಮತ್ತು ಸರಳ ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿ."
                    : "Review confirmed reminders and listen to the simple Kannada summary."}
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 list-decimal list-inside leading-relaxed">
                <li>
                  {isKn
                    ? "ಲ್ಯಾಬ್ ವರದಿಯ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಮಾದರಿ ವರದಿ ಆಯ್ಕೆಮಾಡಿ."
                    : "Upload a lab report image or use a synthetic sample report."}
                </li>
                <li>
                  {isKn
                    ? "ಹೊರತೆಗೆದ ಪರೀಕ್ಷೆಯ ಹೆಸರು, ಮೌಲ್ಯ ಮತ್ತು ಮಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ."
                    : "Review and fix any extracted test name, value, or printed range."}
                </li>
                <li>
                  {isKn
                    ? "ಸರಳ ಕನ್ನಡದಲ್ಲಿ ವಿವರಣೆಯನ್ನು ಓದಿ ಮತ್ತು ಧ್ವನಿಯಲ್ಲಿ ಕೇಳಿ."
                    : "Read and listen to the simple Kannada explanation."}
                </li>
              </ol>
            )}
          </div>

          <div className="flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed px-1">
            <ShieldCheck
              className="w-4 h-4 text-[#0B5E58] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p>
                {isPrescription
                  ? "Privacy note: Sample prescriptions use fictional data. Nothing is saved automatically. Uploaded images are sent to the Google Gemini API only to read and explain your prescription. History, reminders, or images are stored locally in this browser only if you explicitly choose to save them."
                  : "Privacy note: Sample reports use synthetic data. Nothing is saved automatically. Uploaded images are sent to the Google Gemini API only to read and explain your report. History, reminders, or images are stored locally in this browser only if you explicitly choose to save them."}
              </p>
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="font-semibold text-[#0B5E58] hover:underline cursor-pointer"
              >
                {isKn
                  ? "ಗೌಪ್ಯತೆ ಮತ್ತು ಡೇಟಾ ನಿಯಂತ್ರಣಗಳನ್ನು ತೆರೆಯಿರಿ"
                  : "View Privacy & Data Controls"}
              </button>
            </div>
          </div>
        </div>

        {/* Right Liquid-Glass Upload Workspace */}
        <div className="lg:col-span-7 glass-surface rounded-3xl p-5 sm:p-7 space-y-5">
          {/* Document Type Segmented Selector */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-600">
              {isKn
                ? "ದಾಖಲೆಯ ಪ್ರಕಾರವನ್ನು ಆಯ್ಕೆಮಾಡಿ · Document Type"
                : "Select Document Type · ದಾಖಲೆಯ ಪ್ರಕಾರ"}
            </span>
            <div
              role="group"
              aria-label="Document type"
              className="grid grid-cols-2 gap-1.5 p-1 bg-teal-950/6 border border-teal-950/10 rounded-xl"
            >
              <button
                type="button"
                disabled={isExtracting}
                onClick={() => onChangeDocumentType("lab_report")}
                className={`min-h-[44px] px-3 py-2 rounded-[10px] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                  documentType === "lab_report"
                    ? "bg-white text-[#0B5E58] shadow-sm"
                    : "text-slate-600 hover:text-[#0F2426]"
                }`}
              >
                <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Lab Report · ಲ್ಯಾಬ್ ವರದಿ</span>
              </button>
              <button
                type="button"
                disabled={isExtracting}
                onClick={() => onChangeDocumentType("prescription")}
                className={`min-h-[44px] px-3 py-2 rounded-[10px] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                  documentType === "prescription"
                    ? "bg-white text-[#0B5E58] shadow-sm"
                    : "text-slate-600 hover:text-[#0F2426]"
                }`}
              >
                <Pill className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Prescription · ಚೀಟಿ</span>
              </button>
            </div>
          </div>

          {isExtracting ? (
            <div className="py-10 px-4 rounded-2xl bg-white/80 border border-teal-950/10 flex flex-col items-center text-center space-y-4">
              {imageDataUrl && (
                <div className="w-36 h-44 rounded-2xl overflow-hidden border border-teal-950/12 bg-white shadow-sm">
                  <img
                    src={imageDataUrl}
                    alt={
                      isPrescription
                        ? "Prescription being read"
                        : "Lab report being read"
                    }
                    className="w-full h-full object-cover opacity-90"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}
              <Loader2
                className="w-8 h-8 text-[#0B5E58] animate-spin"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-base font-semibold text-[#0F2426]">
                  {isPrescription
                    ? "ಚೀಟಿಯಲ್ಲಿರುವ ಔಷಧಿ ವಿವರಗಳನ್ನು ಓದಲಾಗುತ್ತಿದೆ..."
                    : "ವರದಿಯಲ್ಲಿರುವ ಅಂಕಿಗಳನ್ನು ಓದಲಾಗುತ್ತಿದೆ..."}
                </p>
                <p className="text-sm text-slate-600">
                  {isPrescription
                    ? "Reading printed medicine names, dosage patterns, food timing, and instructions."
                    : "Reading visible test names, values, units, and printed ranges."}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors ${
                  isDragging
                    ? "border-[#0B5E58] bg-teal-50/75"
                    : "border-teal-900/20 bg-gradient-to-b from-white/85 to-teal-50/45"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                  id="document-upload-input"
                />

                <div className="mx-auto w-13 h-13 rounded-2xl bg-[#0B5E58]/10 border border-[#0B5E58]/15 text-[#0B5E58] flex items-center justify-center mb-4">
                  <Upload className="w-6 h-6" aria-hidden="true" />
                </div>

                <h2 className="text-base sm:text-lg font-semibold text-[#0F2426]">
                  {isPrescription
                    ? isKn
                      ? "ಮುದ್ರಿತ ವೈದ್ಯರ ಚೀಟಿಯ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ"
                      : "Upload a Printed Prescription Image"
                    : isKn
                      ? "ಲ್ಯಾಬ್ ವರದಿಯ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ"
                      : "Upload a Lab Report Image"}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
                  {isPrescription
                    ? "Take a clear photo or choose a PNG, JPG, or WebP image of a printed prescription"
                    : "Take a clear photo or choose a PNG, JPG, or WebP image of a lab report"}
                </p>

                <div className="mt-5">
                  <label
                    htmlFor="document-upload-input"
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 text-sm font-semibold text-white bg-[#0B5E58] hover:bg-[#084A45] rounded-xl shadow-[0_6px_18px_-4px_rgba(11,94,88,0.45)] cursor-pointer transition-all focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#0B5E58]"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {isPrescription
                        ? "Upload Prescription Image"
                        : "Upload Report Image"}
                    </span>
                  </label>
                </div>
              </div>

              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-teal-950/10" />
                <span className="px-3 text-xs font-medium text-slate-500 whitespace-nowrap">
                  {isPrescription
                    ? "Or try a fictional sample prescription"
                    : "Or try a synthetic sample report"}
                </span>
                <div className="flex-grow border-t border-teal-950/10" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onSelectSample("standard")}
                  className="medical-surface min-h-[56px] px-4 py-3 rounded-2xl hover:border-teal-700/40 hover:bg-white text-left transition-all flex items-center gap-3.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5E58]"
                >
                  <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/70 text-[#0B5E58] flex items-center justify-center shrink-0">
                    {isPrescription ? (
                      <Pill className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <FileText className="w-4 h-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F2426] truncate">
                      {isPrescription
                        ? "Use Sample Prescription"
                        : "Use Sample Report"}
                    </p>
                    <p className="text-xs text-slate-600 truncate">
                      {isPrescription
                        ? "Fictional 3-medicine printed sheet"
                        : "Synthetic blood & sugar panel"}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectSample("smudged")}
                  className="medical-surface min-h-[56px] px-4 py-3 rounded-2xl hover:border-amber-500/40 hover:bg-white text-left transition-all flex items-center gap-3.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5E58]"
                >
                  <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-800 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F2426] truncate">
                      Sample With Unclear Line
                    </p>
                    <p className="text-xs text-slate-600 truncate">
                      Shows &ldquo;Needs review&rdquo; check
                    </p>
                  </div>
                </button>
              </div>
            </>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="p-4 rounded-2xl bg-rose-50/95 border border-rose-200 text-rose-950 text-sm space-y-3"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="w-5 h-5 text-rose-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">
                    {isPrescription
                      ? "Could not read the uploaded prescription right now"
                      : "Could not read the uploaded report right now"}
                  </p>
                  <p className="mt-0.5 text-rose-800">{errorMessage}</p>
                  <p className="mt-1 text-xs text-rose-800">
                    {isPrescription
                      ? "You can retry your uploaded photo or try the fictional sample prescriptions above anytime."
                      : "You can retry your uploaded photo or try the synthetic sample reports above anytime."}
                  </p>
                </div>
              </div>

              {canRetryUpload && (
                <div className="flex flex-wrap gap-2 pl-8">
                  <button
                    type="button"
                    onClick={onRetryUpload}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-rose-300 hover:bg-rose-100/70 text-rose-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Retry Uploaded Image</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
