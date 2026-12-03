import { useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Cloud,
  Eye,
  FileText,
  HardDrive,
  Image as ImageIcon,
  Pill,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type {
  DisplayLanguage,
  FollowUpReminder,
  SavedDocumentHistoryItem,
} from "../types";
import { loadDocumentImage } from "../utils/storage";

interface PrivacyControlsViewProps {
  language: DisplayLanguage;
  historyItems: SavedDocumentHistoryItem[];
  reminders: FollowUpReminder[];
  onDeleteHistoryItem: (id: string) => void;
  onDeleteSavedImageOnly: (historyId: string) => Promise<void> | void;
  onDeleteReminder: (id: string) => void;
  onDeleteAllData: () => Promise<void> | void;
}

export function PrivacyControlsView({
  language,
  historyItems,
  reminders,
  onDeleteHistoryItem,
  onDeleteSavedImageOnly,
  onDeleteReminder,
  onDeleteAllData,
}: PrivacyControlsViewProps) {
  const isKn = language === "kn";
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const savedImagesItems = historyItems.filter((item) => item.hasSavedImage);

  const handlePreviewImage = async (historyId: string) => {
    const img = await loadDocumentImage(historyId);
    if (img) {
      setPreviewImageUrl(img);
    } else {
      setStatusMessage(
        isKn
          ? "ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಿದ ಚಿತ್ರ ಕಂಡುಬಂದಿಲ್ಲ."
          : "Saved image could not be found in browser storage."
      );
    }
  };

  const handleConfirmDeleteAll = async () => {
    setIsDeletingAll(true);
    try {
      await onDeleteAllData();
      setConfirmDeleteAll(false);
      setStatusMessage(
        isKn
          ? "ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದ್ದ ಎಲ್ಲಾ ದಾಖಲೆಗಳು, ಚಿತ್ರಗಳು ಮತ್ತು ಜ್ಞಾಪನೆಗಳನ್ನು ಅಳಿಸಲಾಗಿದೆ."
          : "All saved history entries, saved document images, and reminders have been removed from this device."
      );
    } finally {
      setIsDeletingAll(false);
    }
  };

  const totalSavedCount = historyItems.length + reminders.length;

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-7 sm:py-10 space-y-6">
      <div>
        <p className="text-xs font-medium text-teal-900/70">
          Data Storage &amp; User Controls
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F2426]">
          {isKn
            ? "ಗೌಪ್ಯತೆ ಮತ್ತು ಡೇಟಾ ನಿಯಂತ್ರಣ · Privacy Controls"
            : "Privacy & Data Controls"}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed max-w-2xl">
          {isKn
            ? "ನಿಮ್ಮ ಮಾಹಿತಿ ಎಲ್ಲಿ ಸಂಗ್ರಹವಾಗುತ್ತದೆ ಮತ್ತು ಏನನ್ನು ಹೊರಗಿನ ಸೇವೆಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ ಎಂಬುದರ ಸ್ಪಷ್ಟ ವಿವರ ಇಲ್ಲಿದೆ. ನೀವು ಯಾವಾಗ ಬೇಕಾದರೂ ಉಳಿಸಿದ ಡೇಟಾವನ್ನು ನೋಡಬಹುದು ಅಥವಾ ಅಳಿಸಬಹುದು."
            : "See plainly what stays on your device, what is sent for AI reading or voice playback, and delete any saved item or everything at once."}
        </p>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-sm flex items-center justify-between gap-2"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Close message"
            className="p-1 rounded-lg hover:bg-emerald-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Plain-Language Honest Explanation: Device Storage vs. External Service */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="medical-surface rounded-2xl p-5 space-y-2.5">
          <div className="flex items-center gap-2.5 text-[#0B5E58] font-semibold text-sm">
            <HardDrive className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isKn
                ? "ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗುವ ಮಾಹಿತಿ (On This Device)"
                : "Stored Locally on This Device"}
            </span>
          </div>
          <ul className="text-xs sm:text-sm text-slate-700 space-y-2 leading-relaxed list-disc list-inside">
            <li>
              {isKn
                ? "ನೀವು ಸ್ವತಃ ಉಳಿಸಲು ಆಯ್ಕೆ ಮಾಡಿದ ದಾಖಲೆ ಇತಿಹಾಸ ಮತ್ತು ಜ್ಞಾಪನೆಗಳು ನಿಮ್ಮ ಬ್ರೌಸರ್ ಸಂಗ್ರಹದಲ್ಲಿ (localStorage) ಮಾತ್ರ ಉಳಿಯುತ್ತವೆ."
                : "History entries and follow-up reminders are saved only when you explicitly confirm saving them, inside this browser's local storage."}
            </li>
            <li>
              {isKn
                ? "ನೀವು 'ಮೂಲ ಚಿತ್ರವನ್ನೂ ಉಳಿಸಿ' ಎಂದು ಗುರುತು ಹಾಕಿದರೆ ಮಾತ್ರ ಮೂಲ ಚಿತ್ರವನ್ನು ಬ್ರೌಸರ್ IndexedDB ಯಲ್ಲಿ ಉಳಿಸಲಾಗುತ್ತದೆ."
                : "Original uploaded document images are NOT saved unless you explicitly check the optional save-image box; if checked, they stay in this browser's IndexedDB."}
            </li>
            <li>
              {isKn
                ? "SwasthyaVaani ತನ್ನದೇ ಆದ ಯಾವುದೇ ಬ್ಯಾಕ್‌ಎಂಡ್ ಡೇಟಾಬೇಸ್‌ನಲ್ಲಿ ನಿಮ್ಮ ದಾಖಲೆಗಳನ್ನು ಉಳಿಸುವುದಿಲ್ಲ."
                : "This app's backend server does not have a database and does not store your reports, prescriptions, or reminders."}
            </li>
          </ul>
        </div>

        <div className="medical-surface rounded-2xl p-5 space-y-2.5">
          <div className="flex items-center gap-2.5 text-[#0B5E58] font-semibold text-sm">
            <Cloud className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isKn
                ? "AI ಸೇವೆಗೆ ಕಳುಹಿಸಲಾಗುವ ಮಾಹಿತಿ (External Processing)"
                : "Sent to an External Service for Processing"}
            </span>
          </div>
          <ul className="text-xs sm:text-sm text-slate-700 space-y-2 leading-relaxed list-disc list-inside">
            <li>
              {isKn
                ? "ನೀವು ನಿಜವಾದ ಫೋಟೋವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿದಾಗ, ಪಠ್ಯವನ್ನು ಓದಲು ಮತ್ತು ಕನ್ನಡ ವಿವರಣೆ ಅಥವಾ ಧ್ವನಿ ತಯಾರಿಸಲು ಆ ಚಿತ್ರ/ಪಠ್ಯವನ್ನು Google Gemini API ಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ."
                : "When you upload a document photo or request Gemini voice playback, the image or confirmed text is sent through this app's server to the Google Gemini API to read, explain, or speak."}
            </li>
            <li>
              {isKn
                ? "ಹೊರಗಿನ AI ಸೇವೆಯ ಸರ್ವರ್‌ಗಳಲ್ಲಿ ವಿನಂತಿ ಲಾಗ್‌ಗಳು ಎಷ್ಟು ಸಮಯ ಉಳಿಯುತ್ತವೆ ಅಥವಾ ಅಳಿಸಲ್ಪಡುತ್ತವೆಯೇ ಎಂಬುದನ್ನು ಈ ಆ್ಯಪ್ ಪರಿಶೀಲಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ."
                : "Once sent to the Gemini API, this app cannot verify or control external server retention, encryption at rest, or deletion timelines on third-party AI servers."}
            </li>
            <li>
              {isKn
                ? "ಮಾದರಿ ಬಟನ್‌ಗಳು ಕಾಲ್ಪನಿಕ/ಕೃತಕ (synthetic) ಡೇಟಾವನ್ನು ಬಳಸುತ್ತವೆ."
                : "Synthetic sample reports and fictional prescriptions never include real patient information."}
            </li>
          </ul>
        </div>
      </div>

      {/* 1. Saved Original Document Images */}
      <div className="medical-surface rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-[#0B5E58]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0F2426]">
              {isKn
                ? "ಉಳಿಸಿದ ಮೂಲ ದಾಖಲೆ ಚಿತ್ರಗಳು · Saved Original Images"
                : "Saved Original Document Images"}
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-600">
            {savedImagesItems.length} saved
          </span>
        </div>

        {savedImagesItems.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-600">
            {isKn
              ? "ಈ ಸಾಧನದಲ್ಲಿ ಯಾವುದೇ ಮೂಲ ದಾಖಲೆ ಚಿತ್ರಗಳನ್ನು ಉಳಿಸಲಾಗಿಲ್ಲ."
              : "No original document images are saved on this device."}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {savedImagesItems.map((item) => (
              <li
                key={item.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="text-sm">
                  <p className="font-semibold text-[#0F2426]">{item.title}</p>
                  <p className="text-xs text-slate-600">
                    {item.documentType === "prescription"
                      ? "Prescription"
                      : "Lab Report"}{" "}
                    · Uploaded{" "}
                    {new Date(item.uploadedAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handlePreviewImage(item.id)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F2426] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>View Image</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteSavedImageOnly(item.id);
                      setStatusMessage(
                        isKn
                          ? "ಉಳಿಸಿದ ಚಿತ್ರವನ್ನು ಅಳಿಸಲಾಗಿದೆ (ಪಠ್ಯ ಇತಿಹಾಸ ಉಳಿದಿದೆ)."
                          : "Saved image deleted from device (text explanation kept in history)."
                      );
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-xs font-semibold text-rose-700 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delete Image</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 2. Saved Document History Entries */}
      <div className="medical-surface rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#0B5E58]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0F2426]">
              {isKn
                ? "ಉಳಿಸಿದ ದಾಖಲೆ ಇತಿಹಾಸ · Saved History Entries"
                : "Saved History Entries"}
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-600">
            {historyItems.length} saved
          </span>
        </div>

        {historyItems.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-600">
            {isKn
              ? "ಯಾವುದೇ ಇತಿಹಾಸ ದಾಖಲೆಗಳನ್ನು ಉಳಿಸಲಾಗಿಲ್ಲ."
              : "No saved history entries on this device."}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {historyItems.map((item) => (
              <li
                key={item.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.documentType === "prescription" ? (
                    <Pill
                      className="w-4 h-4 text-[#0B5E58] shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <FileText
                      className="w-4 h-4 text-[#0B5E58] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F2426] truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-600">
                      Uploaded {new Date(item.uploadedAt).toLocaleString()}
                      {item.hasSavedImage ? " · Includes saved image" : ""}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onDeleteHistoryItem(item.id);
                    setStatusMessage(
                      isKn
                        ? "ಇತಿಹಾಸ ದಾಖಲೆಯನ್ನು ಅಳಿಸಲಾಗಿದೆ."
                        : `Deleted "${item.title}" from saved history.`
                    );
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-xs font-semibold text-rose-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete Entry</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 3. Saved Follow-Up Reminders */}
      <div className="medical-surface rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarClock
              className="w-4 h-4 text-[#0B5E58]"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold text-[#0F2426]">
              {isKn
                ? "ಉಳಿಸಿದ ಜ್ಞಾಪನೆಗಳು · Saved Follow-Up Reminders"
                : "Saved Follow-Up Reminders"}
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-600">
            {reminders.length} saved
          </span>
        </div>

        {reminders.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-600">
            {isKn
              ? "ಯಾವುದೇ ಜ್ಞಾಪನೆಗಳನ್ನು ಉಳಿಸಲಾಗಿಲ್ಲ."
              : "No saved reminders on this device."}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {reminders.map((rem) => (
              <li
                key={rem.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F2426] truncate">
                    {rem.title}
                  </p>
                  <p className="text-xs text-slate-600 font-mono-tabular">
                    {rem.date} · {rem.time} ({rem.status})
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onDeleteReminder(rem.id);
                    setStatusMessage(
                      isKn
                        ? "ಜ್ಞಾಪನೆಯನ್ನು ಅಳಿಸಲಾಗಿದೆ."
                        : `Deleted reminder "${rem.title}".`
                    );
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-xs font-semibold text-rose-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete Reminder</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Delete All Saved Data With Explicit Confirmation Step */}
      <div className="medical-surface rounded-2xl p-5 sm:p-6 border-rose-200/90 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck
            className="w-5 h-5 text-rose-700 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-base font-semibold text-[#0F2426]">
              {isKn
                ? "ಎಲ್ಲಾ ಉಳಿಸಿದ ಡೇಟಾವನ್ನು ಅಳಿಸಿ · Delete All Saved Data"
                : "Delete All Saved Data on This Device"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">
              {isKn
                ? "ಈ ಸಾಧನದ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಉಳಿಸಲಾದ ಎಲ್ಲಾ ಇತಿಹಾಸ ದಾಖಲೆಗಳು, ಉಳಿಸಿದ ಮೂಲ ಚಿತ್ರಗಳು ಮತ್ತು ಜ್ಞಾಪನೆಗಳನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸುತ್ತದೆ."
                : "Removes every saved history entry, saved original document image, and follow-up reminder stored in this browser."}
            </p>
          </div>
        </div>

        {confirmDeleteAll ? (
          <div
            role="alertdialog"
            aria-label="Confirm deleting all saved data"
            className="p-4 rounded-xl bg-rose-50 border border-rose-300 space-y-3"
          >
            <div className="flex items-start gap-2.5 text-rose-950 text-xs sm:text-sm">
              <AlertTriangle
                className="w-4 h-4 text-rose-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p className="leading-relaxed">
                {isKn
                  ? `ನೀವು ${historyItems.length} ದಾಖಲೆಗಳು, ${savedImagesItems.length} ಉಳಿಸಿದ ಚಿತ್ರಗಳು, ಮತ್ತು ${reminders.length} ಜ್ಞಾಪನೆಗಳನ್ನು ಈ ಸಾಧನದಿಂದ ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲು ಖಚಿತವಾಗಿ ಬಯಸುತ್ತೀರಾ?`
                  : `Are you sure you want to delete ${historyItems.length} saved history ${historyItems.length === 1 ? "entry" : "entries"}, ${savedImagesItems.length} saved ${savedImagesItems.length === 1 ? "image" : "images"}, and ${reminders.length} ${reminders.length === 1 ? "reminder" : "reminders"} from this device? This cannot be undone.`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={isDeletingAll}
                onClick={handleConfirmDeleteAll}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                {isDeletingAll
                  ? "Deleting..."
                  : isKn
                    ? "ಹೌದು, ಎಲ್ಲವನ್ನೂ ಅಳಿಸಿ"
                    : "Yes, Delete All Saved Data"}
              </button>
              <button
                type="button"
                disabled={isDeletingAll}
                onClick={() => setConfirmDeleteAll(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={totalSavedCount === 0}
            onClick={() => setConfirmDeleteAll(true)}
            className="min-h-[44px] px-5 py-2.5 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 disabled:opacity-50 disabled:cursor-not-allowed text-rose-900 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>
              {isKn
                ? "ಎಲ್ಲಾ ಉಳಿಸಿದ ಡೇಟಾವನ್ನು ಅಳಿಸಿ · Delete All Saved Data"
                : "Delete All Saved Data"}
            </span>
          </button>
        )}
      </div>

      {/* Preview Saved Image Modal */}
      {previewImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Saved document image preview"
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md p-4 flex flex-col items-center justify-center"
          onClick={() => setPreviewImageUrl(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewImageUrl(null)}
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
              src={previewImageUrl}
              alt="Saved document"
              className="w-full h-auto"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      )}
    </section>
  );
}
