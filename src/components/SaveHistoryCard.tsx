import { useEffect, useState } from "react";
import { BookmarkCheck, BookmarkPlus, Eye, History, X } from "lucide-react";
import type { DisplayLanguage, DocumentType } from "../types";

interface SaveHistoryCardProps {
  language: DisplayLanguage;
  documentType: DocumentType;
  defaultTitle: string;
  initialPrintedDate?: string;
  canSaveOriginalImage: boolean;
  isReopenedHistoryItem: boolean;
  reopenedUploadedAt?: string;
  reopenedImageUrl?: string | null;
  alreadySavedId: string | null;
  onSaveToHistory: (options: {
    title: string;
    printedDocumentDate: string;
    saveOriginalImage: boolean;
  }) => Promise<void> | void;
  onOpenHistory: () => void;
}

export function SaveHistoryCard({
  language,
  documentType,
  defaultTitle,
  initialPrintedDate = "",
  canSaveOriginalImage,
  isReopenedHistoryItem,
  reopenedUploadedAt,
  reopenedImageUrl,
  alreadySavedId,
  onSaveToHistory,
  onOpenHistory,
}: SaveHistoryCardProps) {
  const isKn = language === "kn";
  const [title, setTitle] = useState(defaultTitle);
  const [printedDate, setPrintedDate] = useState(initialPrintedDate);
  // Never save original image unless user clearly checks this box
  const [saveOriginalImage, setSaveOriginalImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showSavedImageModal, setShowSavedImageModal] = useState(false);

  useEffect(() => {
    setTitle(defaultTitle);
    setPrintedDate(initialPrintedDate);
    setSaveOriginalImage(false);
  }, [defaultTitle, initialPrintedDate]);

  if (isReopenedHistoryItem) {
    const formattedDate = reopenedUploadedAt
      ? new Date(reopenedUploadedAt).toLocaleString(undefined, {
          year: "numeric",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

    return (
      <>
        <div className="medical-surface rounded-2xl p-5 space-y-3 border-teal-700/25">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <History
                className="w-4 h-4 text-[#0B5E58] shrink-0 mt-1"
                aria-hidden="true"
              />
              <div>
                <h3 className="text-sm font-semibold text-[#0F2426]">
                  {isKn
                    ? "ಉಳಿಸಿದ ಇತಿಹಾಸದಿಂದ ತೆರೆಯಲಾಗಿದೆ · Saved History Entry"
                    : "Reopened from Document History"}
                </h3>
                {formattedDate && (
                  <p className="text-xs text-slate-600 mt-0.5">
                    {isKn ? "ಉಳಿಸಿದ ದಿನಾಂಕ:" : "Processed on:"} {formattedDate}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenHistory}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-teal-950/15 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0B5E58] cursor-pointer"
            >
              {isKn ? "ಇತಿಹಾಸಕ್ಕೆ ಹಿಂತಿರುಗಿ" : "Back to History"}
            </button>
          </div>

          {reopenedImageUrl && (
            <button
              type="button"
              onClick={() => setShowSavedImageModal(true)}
              className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-teal-50 border border-teal-200/80 hover:bg-teal-100/70 text-xs font-semibold text-[#0B5E58] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isKn
                  ? "ಉಳಿಸಿದ ಮೂಲ ಚಿತ್ರವನ್ನು ನೋಡಿ · View Saved Original Image"
                  : "View Saved Original Document Image"}
              </span>
            </button>
          )}
        </div>

        {showSavedImageModal && reopenedImageUrl && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Saved original document image"
            className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md p-4 flex flex-col items-center justify-center"
            onClick={() => setShowSavedImageModal(false)}
          >
            <button
              type="button"
              onClick={() => setShowSavedImageModal(false)}
              className="self-end mb-3 min-h-[44px] px-4 py-2 rounded-xl bg-white text-[#0F2426] text-sm font-semibold inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Close</span>
            </button>
            <div
              className="max-w-4xl max-h-[85vh] overflow-auto rounded-2xl bg-white p-2 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={reopenedImageUrl}
                alt="Saved document"
                className="w-full h-auto"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        )}
      </>
    );
  }

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSaveToHistory({
        title: title.trim() || defaultTitle,
        printedDocumentDate: printedDate,
        saveOriginalImage,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="medical-surface rounded-2xl p-5 space-y-3.5">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/70 text-[#0B5E58] flex items-center justify-center shrink-0">
          {alreadySavedId ? (
            <BookmarkCheck className="w-5 h-5" aria-hidden="true" />
          ) : (
            <BookmarkPlus className="w-5 h-5" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-[#0F2426]">
            {isKn
              ? "ದಾಖಲೆ ಇತಿಹಾಸದಲ್ಲಿ ಉಳಿಸಿ · Save to History"
              : "Save to Device History"}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
            {isKn
              ? "ನಿಮ್ಮ ಒಪ್ಪಿಗೆ ಇಲ್ಲದೆ ಯಾವ ದಾಖಲೆಯನ್ನೂ ಉಳಿಸಲಾಗುವುದಿಲ್ಲ. ಮುಂದೆ ನೋಡಲು ಬಯಸಿದರೆ ಮಾತ್ರ ಈ ಸಾಧನದ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಉಳಿಸಿ."
              : "Nothing is saved automatically. Choose below if you want to keep this explanation in your browser history on this device."}
          </p>
        </div>
      </div>

      {alreadySavedId ? (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs flex flex-wrap items-center justify-between gap-2"
        >
          <span className="font-medium">
            {isKn
              ? "ಈ ವಿವರಣೆಯನ್ನು ಈ ಸಾಧನದ ಇತಿಹಾಸದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ."
              : "Saved to Document History on this device."}
          </span>
          <button
            type="button"
            onClick={onOpenHistory}
            className="font-semibold underline text-[#0B5E58] hover:text-[#084A45] cursor-pointer"
          >
            {isKn ? "ಇತಿಹಾಸ ನೋಡಿ" : "View History"}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="history-title-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {isKn ? "ಶೀರ್ಷಿಕೆ (Label)" : "Document label"}
              </label>
              <input
                id="history-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  documentType === "lab_report"
                    ? "e.g. Routine Blood Report"
                    : "e.g. Clinic Prescription"
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-[#0F2426] focus:outline-2 focus:outline-[#0B5E58]"
              />
            </div>

            <div>
              <label
                htmlFor="history-doc-date"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {isKn
                  ? "ವರದಿಯ ದಿನಾಂಕ (ಐಚ್ಛಿಕ)"
                  : "Printed document date (optional)"}
              </label>
              <input
                id="history-doc-date"
                type="date"
                value={printedDate}
                onChange={(e) => setPrintedDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono-tabular text-[#0F2426] focus:outline-2 focus:outline-[#0B5E58]"
              />
            </div>
          </div>

          {canSaveOriginalImage && (
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F5F9F8] border border-teal-950/10 cursor-pointer">
              <input
                type="checkbox"
                checked={saveOriginalImage}
                onChange={(e) => setSaveOriginalImage(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0B5E58] shrink-0"
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                <span className="font-semibold text-[#0F2426] block">
                  {isKn
                    ? "ಮೂಲ ದಾಖಲೆಯ ಚಿತ್ರವನ್ನೂ ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಿ (ಐಚ್ಛಿಕ)"
                    : "Also save the original document image on this device (optional)"}
                </span>
                {isKn
                  ? "ಇದು ಗುರುತು ಹಾಕದಿದ್ದರೆ, ಕೇವಲ ಹೊರತೆಗೆದ ಪಠ್ಯ ಮತ್ತು ವಿವರಣೆಯನ್ನು ಮಾತ್ರ ಉಳಿಸಲಾಗುತ್ತದೆ."
                  : "Off by default. Unless checked, the original image file is not saved when adding to history."}
              </span>
            </label>
          )}

          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#0B5E58]/30 bg-teal-50/85 hover:bg-teal-100/80 disabled:opacity-60 text-[#0B5E58] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
            <span>
              {isSaving
                ? isKn
                  ? "ಉಳಿಸಲಾಗುತ್ತಿದೆ..."
                  : "Saving..."
                : isKn
                  ? "ಇತಿಹಾಸದಲ್ಲಿ ಉಳಿಸಿ · Save Explanation to History"
                  : "Save Explanation to History"}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
