import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  BellPlus,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
} from "lucide-react";
import type {
  DisplayLanguage,
  DocumentType,
  ExtractedFollowUp,
} from "../types";
import {
  validateCalendarReminderInput,
  type CalendarEventPreview,
  type CalendarReminderInput,
} from "../utils/calendarExport";
import { CalendarExportModal } from "./CalendarExportModal";

interface FollowUpReminderCardProps {
  language: DisplayLanguage;
  documentType: DocumentType;
  followUp: ExtractedFollowUp | null;
  onSaveReminder: (payload: {
    title: string;
    sourceInstruction: string;
    date: string;
    time: string;
    sourceDocumentType: DocumentType;
  }) => void;
  onOpenReminders: () => void;
}

export function FollowUpReminderCard({
  language,
  documentType,
  followUp,
  onSaveReminder,
  onOpenReminders,
}: FollowUpReminderCardProps) {
  const isKn = language === "kn";
  const hasSource = Boolean(
    followUp?.hasFollowUp && followUp.sourceInstruction.trim()
  );

  const [title, setTitle] = useState(
    hasSource ? followUp?.sourceInstruction ?? "" : ""
  );
  const [date, setDate] = useState(followUp?.printedDate ?? "");
  const [time, setTime] = useState(followUp?.printedTime ?? "");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [savedReminder, setSavedReminder] =
    useState<CalendarReminderInput | null>(null);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [calendarDownloadNotice, setCalendarDownloadNotice] = useState<
    string | null
  >(null);

  const dateInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const sourceText =
      followUp?.hasFollowUp && followUp.sourceInstruction.trim()
        ? followUp.sourceInstruction.trim()
        : "";
    setTitle(sourceText);
    setDate(followUp?.printedDate ?? "");
    setTime(followUp?.printedTime ?? "");
    setValidationError(null);
    setSavedNotice(null);
    setSavedReminder(null);
    setShowCalendarModal(false);
    setCalendarDownloadNotice(null);
  }, [followUp]);

  const isDateOrInstructionUnclear = Boolean(
    hasSource &&
      (followUp?.isUnclear || !followUp?.printedDate || !followUp?.printedTime)
  );

  const clearSavedFeedbackOnEdit = () => {
    setSavedNotice(null);
    setSavedReminder(null);
    setCalendarDownloadNotice(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setSavedNotice(null);
    setSavedReminder(null);
    setCalendarDownloadNotice(null);

    const validation = validateCalendarReminderInput({
      title,
      date,
      time,
    });
    if (!validation.ok) {
      setValidationError(isKn ? validation.messageKn : validation.messageEn);
      return;
    }

    const cleanSource = hasSource
      ? followUp?.sourceInstruction.trim() ?? ""
      : "";

    onSaveReminder({
      title: validation.cleanTitle,
      sourceInstruction: cleanSource,
      date,
      time,
      sourceDocumentType: documentType,
    });

    setSavedReminder({
      title: validation.cleanTitle,
      sourceInstruction: cleanSource,
      date,
      time,
    });

    setSavedNotice(
      isKn
        ? `${date} (${time}) ದಿನಾಂಕಕ್ಕೆ ಜ್ಞಾಪನೆಯನ್ನು ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ.`
        : `Follow-up reminder saved on this device for ${date} at ${time}.`
    );
  };

  const handleOpenCalendarReview = () => {
    if (!savedReminder) return;
    const validation = validateCalendarReminderInput(savedReminder);
    if (!validation.ok) {
      setValidationError(isKn ? validation.messageKn : validation.messageEn);
      return;
    }
    setCalendarDownloadNotice(null);
    setShowCalendarModal(true);
  };

  const handleCalendarDownloaded = (preview: CalendarEventPreview) => {
    setCalendarDownloadNotice(
      isKn
        ? `${preview.date} (${preview.startTime}) ಗಾಗಿ ಕ್ಯಾಲೆಂಡರ್ ಫೈಲ್ (${preview.filename}) ಡೌನ್‌ಲೋಡ್ ಪ್ರಾರಂಭವಾಗಿದೆ. ಕ್ಯಾಲೆಂಡರ್‌ಗೆ ಸೇರಿಸಲು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿದ ಫೈಲ್ ತೆರೆಯಿರಿ. ನಿಮ್ಮ ಆ್ಯಪ್-ಒಳಗಿನ ಜ್ಞಾಪನೆಯೂ ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿದಿದೆ.`
        : `Calendar file (${preview.filename}) download started for ${preview.date} at ${preview.startTime} (${preview.durationMinutes} min, local time). Open the file to add it to your calendar. Your in-app reminder remains saved on this device.`
    );
  };

  return (
    <div className="medical-surface rounded-2xl p-5 space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/70 text-[#0B5E58] flex items-center justify-center shrink-0">
          <CalendarClock className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-[#0F2426]">
            {isKn
              ? "ಮುಂದಿನ ಭೇಟಿಯ ಜ್ಞಾಪನೆ · Follow-Up Reminder"
              : "Follow-Up Reminder"}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
            {isKn
              ? "ಯಾವುದೇ ಜ್ಞಾಪನೆಯನ್ನು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಉಳಿಸಲಾಗುವುದಿಲ್ಲ. ನೀವು ದಿನಾಂಕ ಮತ್ತು ಸಮಯವನ್ನು ಪರಿಶೀಲಿಸಿ ದೃಢಪಡಿಸಿದ ನಂತರವೇ ಉಳಿಸಲಾಗುತ್ತದೆ."
              : "Reminders are never saved automatically. Confirm or enter the date and time below before saving."}
          </p>
        </div>
      </div>

      {hasSource ? (
        <div className="rounded-xl bg-[#F5F9F8] border border-teal-950/10 p-3.5 space-y-2">
          <p className="text-[11px] font-semibold text-teal-900/75">
            {isKn
              ? "ದಾಖಲೆಯಲ್ಲಿ ಕಂಡುಬಂದ ಸೂಚನೆ · Source Document Instruction"
              : "Source instruction from document"}
          </p>
          <p className="text-sm font-medium text-[#0F2426] leading-relaxed">
            &ldquo;{followUp?.sourceInstruction}&rdquo;
          </p>
          {followUp?.printedDateRaw && (
            <p className="text-xs text-slate-600">
              {isKn ? "ಮುದ್ರಿತ ದಿನಾಂಕ:" : "Printed date text:"}{" "}
              <span className="font-mono-tabular font-medium">
                {followUp.printedDateRaw}
              </span>
            </p>
          )}
        </div>
      ) : (
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-700 leading-relaxed">
          {isKn
            ? "ಈ ದಾಖಲೆಯಲ್ಲಿ ಯಾವುದೇ ಸ್ಪಷ್ಟ ಮುಂದಿನ ಭೇಟಿಯ ದಿನಾಂಕ ಅಥವಾ ಸೂಚನೆ ಮುದ್ರಿತವಾಗಿಲ್ಲ. ನಿಮಗೆ ಬೇಕಿದ್ದರೆ ಕೆಳಗೆ ನೀವೇ ವಿವರಗಳನ್ನು ನಮೂದಿಸಿ ಜ್ಞಾಪನೆಯನ್ನು ಉಳಿಸಬಹುದು."
            : "No follow-up date or instruction was printed in this document. If you want a reminder, enter the instruction, date, and time manually below."}
        </div>
      )}

      {isDateOrInstructionUnclear && (
        <div
          role="status"
          className="rounded-xl bg-amber-50 border border-amber-300 p-3 text-xs text-amber-950 flex items-start gap-2.5 leading-relaxed"
        >
          <AlertTriangle
            className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">
              {isKn
                ? "ದಿನಾಂಕ ಅಥವಾ ಸಮಯ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ · Manual Entry Needed"
                : "Date or time needs manual entry"}
            </p>
            <p className="mt-0.5">
              {followUp?.unclearReason ||
                (isKn
                  ? "ದಾಖಲೆಯ ದಿನಾಂಕ ಅಥವಾ ಸಮಯ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು ನೀವೇ ದಿನಾಂಕ ಮತ್ತು ಸಮಯವನ್ನು ನಮೂದಿಸಿ."
                  : "The document's follow-up date or time is unclear or missing. Please enter it manually.")}
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <div>
          <label
            htmlFor="followup-title-input"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            {isKn
              ? "ಜ್ಞಾಪನೆ ವಿವರ (Reminder Note)"
              : "Follow-up reminder instruction"}
          </label>
          <input
            id="followup-title-input"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              clearSavedFeedbackOnEdit();
            }}
            placeholder={
              isKn
                ? "ಉದಾ: ವೈದ್ಯರನ್ನು ಭೇಟಿ ಮಾಡಿ / Repeat blood test"
                : "e.g. Repeat Fasting Glucose test or clinic follow-up"
            }
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-[#0F2426] focus:outline-2 focus:outline-[#0B5E58]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="followup-date-input"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              {isKn ? "ದಿನಾಂಕ (Date)" : "Confirm or enter date"}
            </label>
            <input
              ref={dateInputRef}
              id="followup-date-input"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                clearSavedFeedbackOnEdit();
              }}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono-tabular text-[#0F2426] focus:outline-2 focus:outline-[#0B5E58]"
            />
          </div>

          <div>
            <label
              htmlFor="followup-time-input"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              {isKn ? "ಸಮಯ (Time)" : "Confirm or enter time"}
            </label>
            <input
              id="followup-time-input"
              type="time"
              value={time}
              onChange={(e) => {
                setTime(e.target.value);
                clearSavedFeedbackOnEdit();
              }}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono-tabular text-[#0F2426] focus:outline-2 focus:outline-[#0B5E58]"
            />
          </div>
        </div>

        {validationError && (
          <p
            role="alert"
            className="text-xs text-rose-900 bg-rose-50 border border-rose-200 rounded-xl p-2.5"
          >
            {validationError}
          </p>
        )}

        {savedNotice && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2
                  className="w-4 h-4 text-emerald-700 shrink-0"
                  aria-hidden="true"
                />
                <span>{savedNotice}</span>
              </span>
              <button
                type="button"
                onClick={onOpenReminders}
                className="font-semibold underline text-[#0B5E58] hover:text-[#084A45] cursor-pointer"
              >
                {isKn ? "ಜ್ಞಾಪನೆಗಳನ್ನು ನೋಡಿ" : "View Reminders"}
              </button>
            </div>

            {savedReminder && (
              <div className="pt-2 border-t border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="text-[11px] text-emerald-900/90 leading-snug">
                  {isKn
                    ? "ನಿಮ್ಮ ಫೋನ್ ಅಥವಾ ಕಂಪ್ಯೂಟರ್ ಕ್ಯಾಲೆಂಡರ್‌ಗೆ ಈ ಜ್ಞಾಪನೆಯನ್ನು ಸೇರಿಸಬೇಕೆ?"
                    : "Want this on your phone or computer calendar?"}
                </span>
                <button
                  type="button"
                  onClick={handleOpenCalendarReview}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-teal-50 border border-[#0B5E58]/30 text-[#0B5E58] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shrink-0"
                >
                  <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {isKn
                      ? "ಕ್ಯಾಲೆಂಡರ್‌ಗೆ ಸೇರಿಸಿ · Add to Calendar"
                      : "Add to Calendar"}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {calendarDownloadNotice && (
          <div
            role="status"
            className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-950 text-xs flex items-start gap-2 leading-relaxed"
          >
            <CheckCircle2
              className="w-4 h-4 text-[#0B5E58] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{calendarDownloadNotice}</span>
          </div>
        )}

        <button
          type="submit"
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B5E58] hover:bg-[#084A45] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <BellPlus className="w-4 h-4" aria-hidden="true" />
          <span>
            {isKn
              ? "ದೃಢಪಡಿಸಿ ಮತ್ತು ಜ್ಞಾಪನೆ ಉಳಿಸಿ · Confirm & Save"
              : "Confirm & Save Reminder"}
          </span>
        </button>
      </form>

      <CalendarExportModal
        isOpen={showCalendarModal}
        language={language}
        reminder={savedReminder}
        onClose={() => setShowCalendarModal(false)}
        onEditReminder={() => {
          dateInputRef.current?.focus();
        }}
        onDownloadSuccess={handleCalendarDownloaded}
      />
    </div>
  );
}
