import { useState, type FormEvent } from "react";
import {
  Bell,
  BellOff,
  CalendarClock,
  CalendarPlus,
  Check,
  Edit3,
  FileText,
  Pill,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import type { DisplayLanguage, FollowUpReminder } from "../types";
import {
  validateCalendarReminderInput,
  type CalendarEventPreview,
} from "../utils/calendarExport";
import { CalendarExportModal } from "./CalendarExportModal";

interface RemindersViewProps {
  language: DisplayLanguage;
  reminders: FollowUpReminder[];
  onCreateReminder: (payload: {
    title: string;
    sourceInstruction: string;
    date: string;
    time: string;
  }) => void;
  onUpdateReminder: (
    id: string,
    updates: { title: string; date: string; time: string }
  ) => void;
  onToggleDismissReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onBackToAnalyze: () => void;
}

export function RemindersView({
  language,
  reminders,
  onCreateReminder,
  onUpdateReminder,
  onToggleDismissReminder,
  onDeleteReminder,
  onBackToAnalyze,
}: RemindersViewProps) {
  const isKn = language === "kn";

  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");
  const [addError, setAddError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [calendarModalReminder, setCalendarModalReminder] =
    useState<FollowUpReminder | null>(null);

  const sortedReminders = [...reminders].sort((a, b) => {
    if (a.status !== b.status) return a.status === "active" ? -1 : 1;
    const aKey = `${a.date}T${a.time}`;
    const bKey = `${b.date}T${b.time}`;
    return aKey.localeCompare(bKey);
  });

  const activeCount = reminders.filter((r) => r.status === "active").length;

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAddError(null);
    const validation = validateCalendarReminderInput({
      title: newTitle,
      date: newDate,
      time: newTime,
    });
    if (!validation.ok) {
      setAddError(isKn ? validation.messageKn : validation.messageEn);
      return;
    }

    onCreateReminder({
      title: validation.cleanTitle,
      sourceInstruction: "",
      date: newDate,
      time: newTime,
    });
    setNewTitle("");
    setNewDate("");
    setNewTime("");
    setShowAddForm(false);
    setStatusMessage(
      isKn
        ? "ಹೊಸ ಜ್ಞಾಪನೆಯನ್ನು ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ."
        : "Follow-up reminder saved on this device."
    );
  };

  const startEdit = (rem: FollowUpReminder, initialError?: string) => {
    setEditingId(rem.id);
    setEditTitle(rem.title);
    setEditDate(rem.date);
    setEditTime(rem.time);
    setEditError(initialError ?? null);
    setConfirmDeleteId(null);
  };

  const handleSaveEdit = (id: string) => {
    const validation = validateCalendarReminderInput({
      title: editTitle,
      date: editDate,
      time: editTime,
    });
    if (!validation.ok) {
      setEditError(isKn ? validation.messageKn : validation.messageEn);
      return;
    }
    onUpdateReminder(id, {
      title: validation.cleanTitle,
      date: editDate,
      time: editTime,
    });
    setEditingId(null);
    setEditError(null);
    setStatusMessage(
      isKn ? "ಜ್ಞಾಪನೆಯನ್ನು ನವೀಕರಿಸಲಾಗಿದೆ." : "Reminder updated."
    );
  };

  const handleOpenCalendarForReminder = (rem: FollowUpReminder) => {
    const validation = validateCalendarReminderInput({
      id: rem.id,
      title: rem.title,
      sourceInstruction: rem.sourceInstruction,
      date: rem.date,
      time: rem.time,
    });

    if (!validation.ok) {
      const errMsg = isKn ? validation.messageKn : validation.messageEn;
      startEdit(rem, errMsg);
      return;
    }

    setCalendarModalReminder(rem);
  };

  const handleCalendarDownloaded = (preview: CalendarEventPreview) => {
    setStatusMessage(
      isKn
        ? `${preview.date} (${preview.startTime}) ಗಾಗಿ ಕ್ಯಾಲೆಂಡರ್ ಫೈಲ್ (${preview.filename}) ಡೌನ್‌ಲೋಡ್ ಪ್ರಾರಂಭವಾಗಿದೆ. ಕ್ಯಾಲೆಂಡರ್‌ಗೆ ಸೇರಿಸಲು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿದ ಫೈಲ್ ತೆರೆಯಿರಿ. ನಿಮ್ಮ ಆ್ಯಪ್-ಒಳಗಿನ ಜ್ಞಾಪನೆಯೂ ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿದಿದೆ.`
        : `Calendar file (${preview.filename}) download started for ${preview.date} at ${preview.startTime} (${preview.durationMinutes} min, local time). Open the file to add it to your calendar. Your in-app reminder remains saved on this device.`
    );
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-7 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-900/70">
            On-Device Follow-Up Schedule · {activeCount} active
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F2426]">
            {isKn
              ? "ಮುಂದಿನ ಭೇಟಿಯ ಜ್ಞಾಪನೆಗಳು · Follow-Up Reminders"
              : "Follow-Up Reminders"}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed max-w-2xl">
            {isKn
              ? "ನೀವು ದೃಢಪಡಿಸಿ ಉಳಿಸಿದ ಮುಂದಿನ ಭೇಟಿ ಅಥವಾ ಪರೀಕ್ಷೆಯ ಜ್ಞಾಪನೆಗಳನ್ನು ಇಲ್ಲಿ ನೋಡಬಹುದು, ತಿದ್ದಬಹುದು ಅಥವಾ ಅಳಿಸಬಹುದು."
              : "View, edit, dismiss, or delete reminders you explicitly confirmed and saved on this device. No medication or appointment reminders are ever created automatically."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowAddForm((v) => !v);
              setAddError(null);
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B5E58] hover:bg-[#084A45] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>
              {isKn ? "ಹೊಸ ಜ್ಞಾಪನೆ ಸೇರಿಸಿ" : "Add Reminder Manually"}
            </span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-sm flex items-center justify-between gap-2"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Dismiss status message"
            className="p-1 rounded-lg hover:bg-emerald-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          noValidate
          className="glass-surface rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#0F2426]">
              {isKn
                ? "ಹೊಸ ಜ್ಞಾಪನೆ ನಮೂದಿಸಿ · New Follow-Up Reminder"
                : "Enter Follow-Up Reminder"}
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium text-slate-600 hover:bg-white/80 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div>
            <label
              htmlFor="manual-rem-title"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              {isKn
                ? "ಜ್ಞಾಪನೆ ವಿವರ (Instruction / Note)"
                : "Reminder instruction"}
            </label>
            <input
              id="manual-rem-title"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Clinic follow-up visit or repeat HbA1c test"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-[#0F2426] focus:outline-2 focus:outline-[#0B5E58]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="manual-rem-date"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {isKn ? "ದಿನಾಂಕ (Date)" : "Date"}
              </label>
              <input
                id="manual-rem-date"
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono-tabular text-[#0F2426] focus:outline-2 focus:outline-[#0B5E58]"
              />
            </div>

            <div>
              <label
                htmlFor="manual-rem-time"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {isKn ? "ಸಮಯ (Time)" : "Time"}
              </label>
              <input
                id="manual-rem-time"
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono-tabular text-[#0F2426] focus:outline-2 focus:outline-[#0B5E58]"
              />
            </div>
          </div>

          {addError && (
            <p
              role="alert"
              className="text-xs text-rose-900 bg-rose-50 border border-rose-200 rounded-xl p-2.5"
            >
              {addError}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0B5E58] hover:bg-[#084A45] text-white text-sm font-semibold cursor-pointer"
            >
              {isKn ? "ಜ್ಞಾಪನೆ ಉಳಿಸಿ" : "Save Reminder"}
            </button>
          </div>
        </form>
      )}

      {sortedReminders.length === 0 ? (
        <div className="medical-surface rounded-2xl p-8 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200/70 text-[#0B5E58] flex items-center justify-center">
            <CalendarClock className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-[#0F2426]">
            {isKn
              ? "ಯಾವುದೇ ಜ್ಞಾಪನೆಗಳನ್ನು ಉಳಿಸಲಾಗಿಲ್ಲ"
              : "No Follow-Up Reminders Saved"}
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            {isKn
              ? "ವರದಿ ಅಥವಾ ಚೀಟಿಯನ್ನು ಓದಿದ ನಂತರ, ಅಲ್ಲಿರುವ ಮುಂದಿನ ಭೇಟಿಯ ಸೂಚನೆಯಿಂದ ನೀವು ಜ್ಞಾಪನೆಯನ್ನು ದೃಢಪಡಿಸಿ ಉಳಿಸಬಹುದು."
              : "Process a lab report or prescription to create a follow-up reminder from a written instruction, or add one manually above."}
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onBackToAnalyze}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-teal-950/15 bg-white hover:bg-slate-50 text-sm font-semibold text-[#0B5E58] cursor-pointer"
            >
              {isKn ? "ವರದಿ / ಚೀಟಿ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ" : "Go to Upload"}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {sortedReminders.map((rem) => {
            const isDismissed = rem.status === "dismissed";
            const isEditing = editingId === rem.id;
            const isConfirmingDelete = confirmDeleteId === rem.id;

            return (
              <article
                key={rem.id}
                className={`medical-surface rounded-2xl p-5 space-y-3.5 ${
                  isDismissed ? "opacity-75 bg-slate-50/90" : ""
                }`}
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor={`edit-rem-title-${rem.id}`}
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Reminder instruction
                      </label>
                      <input
                        id={`edit-rem-title-${rem.id}`}
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-[#0F2426]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor={`edit-rem-date-${rem.id}`}
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Date
                        </label>
                        <input
                          id={`edit-rem-date-${rem.id}`}
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono-tabular text-[#0F2426]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`edit-rem-time-${rem.id}`}
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Time
                        </label>
                        <input
                          id={`edit-rem-time-${rem.id}`}
                          type="time"
                          value={editTime}
                          onChange={(e) => setEditTime(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono-tabular text-[#0F2426]"
                        />
                      </div>
                    </div>
                    {editError && (
                      <p role="alert" className="text-xs text-rose-800">
                        {editError}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(rem.id)}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0B5E58] hover:bg-[#084A45] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Save Changes</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                              isDismissed
                                ? "bg-slate-100 border-slate-300 text-slate-600"
                                : "bg-emerald-50 border-emerald-200 text-emerald-900"
                            }`}
                          >
                            {isDismissed ? (
                              <BellOff
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                            ) : (
                              <Bell
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                            )}
                            <span>
                              {isDismissed
                                ? isKn
                                  ? "ವಜಾಗೊಳಿಸಲಾಗಿದೆ · Dismissed"
                                  : "Dismissed"
                                : isKn
                                  ? "ಸಕ್ರಿಯ · Active"
                                  : "Active"}
                            </span>
                          </span>

                          {rem.sourceDocumentType && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F5F9F8] border border-teal-950/10 text-xs font-medium text-slate-700">
                              {rem.sourceDocumentType === "prescription" ? (
                                <Pill
                                  className="w-3.5 h-3.5 text-[#0B5E58]"
                                  aria-hidden="true"
                                />
                              ) : (
                                <FileText
                                  className="w-3.5 h-3.5 text-[#0B5E58]"
                                  aria-hidden="true"
                                />
                              )}
                              <span>
                                {rem.sourceDocumentType === "prescription"
                                  ? "Prescription"
                                  : "Lab Report"}
                              </span>
                            </span>
                          )}
                        </div>

                        <h2
                          className={`text-base sm:text-lg font-semibold text-[#0F2426] ${
                            isDismissed ? "line-through text-slate-500" : ""
                          }`}
                        >
                          {rem.title}
                        </h2>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <p className="text-xs text-slate-500">
                          {isKn ? "ದಿನಾಂಕ ಮತ್ತು ಸಮಯ" : "Confirmed Date & Time"}
                        </p>
                        <p className="text-sm sm:text-base font-mono-tabular font-semibold text-[#0B5E58]">
                          {rem.date} · {rem.time}
                        </p>
                      </div>
                    </div>

                    {rem.sourceInstruction && (
                      <div className="rounded-xl bg-[#F5F9F8] border border-teal-950/10 px-3.5 py-2.5 text-xs text-slate-700">
                        <span className="font-semibold text-slate-800">
                          {isKn
                            ? "ಮೂಲ ದಾಖಲೆ ಸೂಚನೆ:"
                            : "Source document instruction:"}
                        </span>{" "}
                        &ldquo;{rem.sourceInstruction}&rdquo;
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => handleOpenCalendarForReminder(rem)}
                        className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-100/80 border border-[#0B5E58]/25 text-xs font-semibold text-[#0B5E58] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <CalendarPlus
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {isKn
                            ? "ಕ್ಯಾಲೆಂಡರ್‌ಗೆ ಸೇರಿಸಿ · Add to Calendar"
                            : "Add to Calendar"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => startEdit(rem)}
                        className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F2426] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isKn ? "ತಿದ್ದಿ · Edit" : "Edit"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onToggleDismissReminder(rem.id);
                          setStatusMessage(
                            isDismissed
                              ? isKn
                                ? "ಜ್ಞಾಪನೆಯನ್ನು ಮತ್ತೆ ಸಕ್ರಿಯಗೊಳಿಸಲಾಗಿದೆ."
                                : "Reminder reactivated."
                              : isKn
                                ? "ಜ್ಞಾಪನೆಯನ್ನು ವಜಾಗೊಳಿಸಲಾಗಿದೆ."
                                : "Reminder dismissed."
                          );
                        }}
                        className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {isDismissed ? (
                          <RotateCcw
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <BellOff
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {isDismissed
                            ? isKn
                              ? "ಮತ್ತೆ ಸಕ್ರಿಯಗೊಳಿಸಿ · Restore"
                              : "Restore"
                            : isKn
                              ? "ವಜಾಗೊಳಿಸಿ · Dismiss"
                              : "Dismiss"}
                        </span>
                      </button>

                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-2 ml-auto">
                          <span className="text-xs font-medium text-rose-900">
                            {isKn ? "ಅಳಿಸಬೇಕೆ?" : "Delete?"}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteReminder(rem.id);
                              setConfirmDeleteId(null);
                              setStatusMessage(
                                isKn
                                  ? "ಜ್ಞಾಪನೆಯನ್ನು ಅಳಿಸಲಾಗಿದೆ."
                                  : "Reminder deleted."
                              );
                            }}
                            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-700 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rem.id)}
                          aria-label={`Delete reminder ${rem.title}`}
                          className="min-h-[44px] px-3 py-2 rounded-xl text-rose-700 hover:bg-rose-50 text-xs font-semibold inline-flex items-center gap-1.5 ml-auto cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isKn ? "ಅಳಿಸಿ · Delete" : "Delete"}</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}

      <CalendarExportModal
        isOpen={Boolean(calendarModalReminder)}
        language={language}
        reminder={calendarModalReminder}
        onClose={() => setCalendarModalReminder(null)}
        onEditReminder={() => {
          if (calendarModalReminder) {
            startEdit(calendarModalReminder);
          }
        }}
        onDownloadSuccess={handleCalendarDownloaded}
      />
    </section>
  );
}
