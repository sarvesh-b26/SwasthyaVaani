import { useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  BellPlus,
  CalendarClock,
  CheckCircle2,
} from "lucide-react";
import type {
  DisplayLanguage,
  DocumentType,
  ExtractedFollowUp,
} from "../types";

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
  }, [followUp]);

  const isDateOrInstructionUnclear = Boolean(
    hasSource &&
      (followUp?.isUnclear || !followUp?.printedDate || !followUp?.printedTime)
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setSavedNotice(null);

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setValidationError(
        isKn
          ? "ದಯವಿಟ್ಟು ಜ್ಞಾಪನೆ ಸೂಚನೆಯನ್ನು ನಮೂದಿಸಿ."
          : "Please enter a reminder note or follow-up instruction."
      );
      return;
    }
    if (!date) {
      setValidationError(
        isKn
          ? "ದಯವಿಟ್ಟು ಜ್ಞಾಪನೆಯ ದಿನಾಂಕವನ್ನು ಆಯ್ಕೆಮಾಡಿ."
          : "Please select or enter the follow-up date before saving."
      );
      return;
    }
    if (!time) {
      setValidationError(
        isKn
          ? "ದಯವಿಟ್ಟು ಜ್ಞಾಪನೆಯ ಸಮಯವನ್ನು ನಮೂದಿಸಿ."
          : "Please enter the reminder time before saving."
      );
      return;
    }

    onSaveReminder({
      title: cleanTitle,
      sourceInstruction: hasSource
        ? followUp?.sourceInstruction.trim() ?? ""
        : "",
      date,
      time,
      sourceDocumentType: documentType,
    });

    setSavedNotice(
      isKn
        ? `${date} (${time}) ದಿನಾಂಕಕ್ಕೆ ಜ್ಞಾಪನೆಯನ್ನು ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ.`
        : `Follow-up reminder saved on this device for ${date} at ${time}.`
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
              setSavedNotice(null);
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
              id="followup-date-input"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setSavedNotice(null);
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
                setSavedNotice(null);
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
            className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs flex flex-wrap items-center justify-between gap-2"
          >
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
    </div>
  );
}
