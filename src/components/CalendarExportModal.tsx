import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Globe,
  Share2,
  ShieldCheck,
  X,
} from "lucide-react";
import type { DisplayLanguage } from "../types";
import {
  buildCalendarEventPreview,
  canShareCalendarFile,
  copyCalendarIcsText,
  createCalendarDataUri,
  generateReminderIcs,
  isEmbeddedIframe,
  shareCalendarIcsFile,
  type CalendarEventPreview,
  type CalendarReminderInput,
} from "../utils/calendarExport";

interface CalendarExportModalProps {
  isOpen: boolean;
  language: DisplayLanguage;
  reminder: CalendarReminderInput | null;
  durationMinutes?: number;
  onClose: () => void;
  onEditReminder?: () => void;
  onDownloadSuccess: (preview: CalendarEventPreview) => void;
}

export function CalendarExportModal({
  isOpen,
  language,
  reminder,
  durationMinutes = 30,
  onClose,
  onEditReminder,
  onDownloadSuccess,
}: CalendarExportModalProps) {
  const isKn = language === "kn";
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadStartedNotice, setDownloadStartedNotice] = useState<
    string | null
  >(null);
  const [copiedIcs, setCopiedIcs] = useState(false);
  const [showRawIcs, setShowRawIcs] = useState(false);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [preparedUrl, setPreparedUrl] = useState<string | null>(null);

  const inIframe = useMemo(() => isEmbeddedIframe(), []);
  const supportsShareFile = useMemo(() => canShareCalendarFile(), []);
  const currentAppHref =
    typeof window !== "undefined" ? window.location.href : "/";

  const previewResult = useMemo(() => {
    if (!isOpen || !reminder) return null;
    return buildCalendarEventPreview(reminder, durationMinutes);
  }, [isOpen, reminder, durationMinutes]);

  const validPreview =
    previewResult && previewResult.ok ? previewResult.preview : null;

  const icsContent = useMemo(() => {
    if (!validPreview) return "";
    return generateReminderIcs(validPreview);
  }, [validPreview]);

  const dataUri = useMemo(() => {
    if (!validPreview) return "";
    return createCalendarDataUri(validPreview);
  }, [validPreview]);

  useEffect(() => {
    if (!isOpen || !validPreview || !icsContent) {
      setBlobUrl(null);
      return;
    }

    if (
      typeof Blob === "undefined" ||
      typeof URL === "undefined" ||
      typeof URL.createObjectURL !== "function"
    ) {
      setBlobUrl(null);
      return;
    }

    const blob = new Blob([icsContent], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);

    return () => {
      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 5000);
    };
  }, [isOpen, validPreview, icsContent]);

  useEffect(() => {
    if (!isOpen || !validPreview) {
      setPreparedUrl(null);
      return;
    }

    let cancelled = false;
    setPreparedUrl(null);

    fetch("/api/calendar/prepare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: validPreview.title,
        date: validPreview.date,
        time: validPreview.startTime,
        durationMinutes: validPreview.durationMinutes,
        description: validPreview.description,
        uid: validPreview.uid,
      }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { downloadUrl?: string };
      })
      .then((data) => {
        if (!cancelled && data?.downloadUrl) {
          setPreparedUrl(data.downloadUrl);
        }
      })
      .catch(() => {
        // Data URI and Blob URL remain available offline
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, validPreview]);

  useEffect(() => {
    if (!isOpen) {
      setDownloadError(null);
      setDownloadStartedNotice(null);
      setCopiedIcs(false);
      setShowRawIcs(false);
      return;
    }

    setDownloadError(null);
    setDownloadStartedNotice(null);
    setCopiedIcs(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !reminder || !previewResult) return null;

  const markDownloadTriggered = () => {
    if (!validPreview) return;
    setDownloadError(null);
    setDownloadStartedNotice(
      inIframe
        ? isKn
          ? `${validPreview.filename} ಡೌನ್‌ಲೋಡ್ ಪ್ರಾರಂಭಿಸಲಾಗಿದೆ. ಪ್ರಿವ್ಯೂ ವಿಂಡೋದಲ್ಲಿ ಬ್ರೌಸರ್ "Something went wrong" ತೋರಿಸಿದರೆ, ಕೆಳಗಿನ "ಪೂರ್ಣ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ" ಅಥವಾ ".ics ಪಠ್ಯ ನಕಲಿಸಿ" ಬಳಸಿ. ನಿಮ್ಮ ಆ್ಯಪ್-ಒಳಗಿನ ಜ್ಞಾಪನೆ ಸುರಕ್ಷಿತವಾಗಿದೆ.`
          : `Requested download for ${validPreview.filename}. If your browser shows "Something went wrong" inside this embedded preview window, tap "Open App in Full Tab" or "Copy .ics Text" below. Your in-app reminder remains saved.`
        : isKn
          ? `${validPreview.filename} ಕ್ಯಾಲೆಂಡರ್ ಫೈಲ್ ಡೌನ್‌ಲೋಡ್ ಪ್ರಾರಂಭವಾಗಿದೆ. ಕ್ಯಾಲೆಂಡರ್‌ಗೆ ಸೇರಿಸಲು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿದ ಫೈಲ್ ತೆರೆಯಿರಿ.`
          : `Calendar file (${validPreview.filename}) download started. Open the downloaded file to add it to your calendar.`
    );
    onDownloadSuccess(validPreview);
  };

  const handleShareFile = async () => {
    if (!validPreview) return;
    setDownloadError(null);
    const res = await shareCalendarIcsFile(validPreview);
    if (res.ok) {
      markDownloadTriggered();
    } else if (!res.cancelled) {
      setDownloadError(
        isKn
          ? "ಈ ಸಾಧನದಲ್ಲಿ ನೇರ ಹಂಚಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಡೌನ್‌ಲೋಡ್ ಅಥವಾ ನಕಲಿಸಿ ಆಯ್ಕೆಯನ್ನು ಬಳಸಿ."
          : "Direct file sharing is unavailable here. Use Download .ics File or Copy .ics Text below. Your in-app reminder remains saved."
      );
    }
  };

  const handleCopyIcs = async () => {
    if (!validPreview) return;
    const ok = await copyCalendarIcsText(validPreview);
    if (ok) {
      setCopiedIcs(true);
      setDownloadError(null);
      window.setTimeout(() => setCopiedIcs(false), 3000);
    } else {
      setShowRawIcs(true);
      setDownloadError(
        isKn
          ? "ಕ್ಲಿಪ್‌ಬೋರ್ಡ್‌ಗೆ ನಕಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಕೆಳಗಿನ .ics ಪಠ್ಯವನ್ನು ಆಯ್ಕೆಮಾಡಿ ನಕಲಿಸಿ. ನಿಮ್ಮ ಆ್ಯಪ್-ಒಳಗಿನ ಜ್ಞಾಪನೆ ಸುರಕ್ಷಿತವಾಗಿದೆ."
          : "Could not copy automatically. Select the .ics text below manually. Your in-app reminder remains saved."
      );
    }
  };

  // Use self-contained base64 data URI inside iframes (avoids both blob partition
  // failures and proxy auth redirects in Chrome's DownloadManager). Outside iframes,
  // prefer Blob URL with data URI fallback.
  const primaryDownloadHref = inIframe
    ? dataUri || blobUrl || "#"
    : blobUrl || dataUri || "#";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0F2426]/45 backdrop-blur-xs"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="calendar-review-modal-title"
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white border border-teal-950/15 shadow-2xl p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0B5E58] flex items-center justify-center shrink-0">
              <CalendarPlus className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="calendar-review-modal-title"
                className="text-base sm:text-lg font-bold text-[#0F2426]"
              >
                {isKn
                  ? "ಕ್ಯಾಲೆಂಡರ್ ಈವೆಂಟ್ ಪರಿಶೀಲಿಸಿ · Review Calendar Event"
                  : "Review Calendar Event Details"}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                {isKn
                  ? "ಕ್ಯಾಲೆಂಡರ್ ಫೈಲ್ (.ics) ಡೌನ್‌ಲೋಡ್ ಮಾಡುವ ಮೊದಲು ಕೆಳಗಿನ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ."
                  : "Review these details before downloading the standard .ics calendar file."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isKn ? "ಮುಚ್ಚಿ" : "Close calendar review"}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {!previewResult.ok || !validPreview ? (
          <div className="space-y-4">
            <div
              role="alert"
              className="rounded-2xl bg-amber-50 border border-amber-300 p-4 text-sm text-amber-950 flex items-start gap-2.5"
            >
              <AlertTriangle
                className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-semibold">
                  {isKn
                    ? "ದಿನಾಂಕ ಅಥವಾ ಸಮಯವನ್ನು ಸರಿಪಡಿಸಿ · Correct Date or Time"
                    : "Please correct the reminder date or time"}
                </p>
                <p className="text-xs leading-relaxed">
                  {!previewResult.ok
                    ? isKn
                      ? previewResult.messageKn
                      : previewResult.messageEn
                    : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 cursor-pointer"
              >
                {isKn ? "ಮುಚ್ಚಿ · Close" : "Close"}
              </button>
              {onEditReminder && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditReminder();
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B5E58] hover:bg-[#084A45] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {isKn ? "ದಿನಾಂಕ / ಸಮಯ ಸರಿಪಡಿಸಿ" : "Fix Date or Time"}
                  </span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#F5F9F8] border border-teal-950/12 p-4 space-y-3.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-900/70">
                  {isKn ? "ಈವೆಂಟ್ ಶೀರ್ಷಿಕೆ · Event Title" : "Event Title"}
                </p>
                <p className="mt-0.5 text-base font-semibold text-[#0F2426]">
                  {validPreview.title}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-teal-950/10">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-900/70 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isKn ? "ದಿನಾಂಕ ಮತ್ತು ಸಮಯ" : "Date & Time"}</span>
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-[#0F2426]">
                    {validPreview.displayDate}
                  </p>
                  <p className="text-xs font-mono-tabular font-semibold text-[#0B5E58] mt-0.5">
                    {validPreview.date} · {validPreview.displayTimeRange} (
                    {validPreview.durationMinutes} {isKn ? "ನಿಮಿಷ" : "min"})
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-900/70 flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {isKn ? "ಸ್ಥಳೀಯ ಸಮಯ ವಲಯ" : "Device Local Time Zone"}
                    </span>
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-[#0F2426]">
                    {validPreview.timeZoneName}
                  </p>
                  <p className="text-xs font-mono-tabular text-slate-600 mt-0.5">
                    {validPreview.utcOffsetLabel}
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-teal-950/10">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-900/70">
                  {isKn ? "ಸಂಕ್ಷಿಪ್ತ ವಿವರಣೆ · Description" : "Description"}
                </p>
                <p className="mt-1 text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                  {validPreview.description}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-teal-50/70 border border-teal-200/80 p-3 text-xs text-teal-950 flex items-start gap-2.5 leading-relaxed">
              <ShieldCheck
                className="w-4 h-4 text-[#0B5E58] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                {isKn
                  ? "ನೀವು ಅನುಮೋದಿಸಿದ ಮೇಲಿನ ಜ್ಞಾಪನೆ ವಿವರಗಳನ್ನು ಮಾತ್ರ .ics ಫೈಲ್‌ನಲ್ಲಿ ಸೇರಿಸಲಾಗುತ್ತದೆ. ನಿಮ್ಮ ಕ್ಯಾಲೆಂಡರ್ ಖಾತೆಗೆ ಯಾವುದೇ ಅನುಮತಿ ಕೇಳಲಾಗುವುದಿಲ್ಲ."
                  : "Only the approved reminder details above are included in the .ics file. No calendar account access is requested, and no other health data is shared."}
              </span>
            </div>

            {downloadStartedNotice && (
              <div
                role="status"
                className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-950 flex items-start gap-2 leading-relaxed"
              >
                <CheckCircle2
                  className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{downloadStartedNotice}</span>
              </div>
            )}

            {downloadError && (
              <div
                role="alert"
                className="rounded-xl bg-amber-50 border border-amber-300 p-3 text-xs text-amber-950 flex items-start gap-2 leading-relaxed"
              >
                <AlertTriangle
                  className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{downloadError}</span>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 cursor-pointer"
              >
                {downloadStartedNotice
                  ? isKn
                    ? "ಮುಗಿದಿದೆ · Done"
                    : "Done"
                  : isKn
                    ? "ರದ್ದುಮಾಡಿ · Cancel"
                    : "Cancel"}
              </button>

              {onEditReminder && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditReminder();
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-teal-950/15 bg-white hover:bg-teal-50/50 text-sm font-semibold text-[#0B5E58] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" aria-hidden="true" />
                  <span>{isKn ? "ತಿದ್ದಿ · Edit" : "Edit Details"}</span>
                </button>
              )}

              <a
                href={primaryDownloadHref}
                download={validPreview.filename}
                rel="noopener"
                onClick={() => markDownloadTriggered()}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B5E58] hover:bg-[#084A45] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors no-underline"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isKn
                    ? ".ics ಕ್ಯಾಲೆಂಡರ್ ಫೈಲ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ"
                    : "Download .ics File"}
                </span>
              </a>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2.5">
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {inIframe
                  ? isKn
                    ? "ಪ್ರಿವ್ಯೂ ವಿಂಡೋದಲ್ಲಿ Chrome ಡೌನ್‌ಲೋಡ್ ತಡೆದರೆ, ಪೂರ್ಣ ಬ್ರೌಸರ್ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ಆ್ಯಪ್ ತೆರೆಯಿರಿ ಅಥವಾ .ics ಪಠ್ಯವನ್ನು ನಕಲಿಸಿ."
                    : 'Embedded preview frames sometimes interrupt Chrome downloads ("Something went wrong"). If that happens, open SwasthyaVaani in a full browser tab or copy the .ics text below.'
                  : isKn
                    ? "ಫೈಲ್ ಡೌನ್‌ಲೋಡ್ ಆಗದಿದ್ದರೆ, ಕೆಳಗಿನ ಪರ್ಯಾಯಗಳನ್ನು ಬಳಸಿ."
                    : "If your browser does not save the file directly, try the options below."}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                {inIframe && (
                  <a
                    href={currentAppHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#0B5E58]/30 bg-teal-50/60 hover:bg-teal-100/70 text-xs font-semibold text-[#0B5E58] inline-flex items-center justify-center gap-1.5 cursor-pointer no-underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {isKn
                        ? "ಪೂರ್ಣ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ"
                        : "Open App in Full Tab"}
                    </span>
                  </a>
                )}

                {preparedUrl && (
                  <a
                    href={preparedUrl}
                    target="_blank"
                    rel="noopener"
                    onClick={() => markDownloadTriggered()}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-1.5 cursor-pointer no-underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {isKn
                        ? "ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ .ics ತೆರೆಯಿರಿ"
                        : "Open .ics in New Tab"}
                    </span>
                  </a>
                )}

                {supportsShareFile && (
                  <button
                    type="button"
                    onClick={handleShareFile}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {isKn
                        ? "ಕ್ಯಾಲೆಂಡರ್‌ಗೆ ಹಂಚಿಕೊಳ್ಳಿ"
                        : "Share / Open in Calendar"}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyIcs}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedIcs ? (
                    <Check
                      className="w-3.5 h-3.5 text-emerald-700"
                      aria-hidden="true"
                    />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {copiedIcs
                      ? isKn
                        ? "ನಕಲಿಸಲಾಗಿದೆ!"
                        : "Copied .ics Text!"
                      : isKn
                        ? ".ics ಪಠ್ಯ ನಕಲಿಸಿ"
                        : "Copy .ics Text"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowRawIcs((v) => !v)}
                  className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#0B5E58] hover:bg-teal-50 cursor-pointer"
                >
                  {showRawIcs
                    ? isKn
                      ? ".ics ಮರೆಮಾಡಿ"
                      : "Hide .ics text"
                    : isKn
                      ? ".ics ಪಠ್ಯ ನೋಡಿ"
                      : "View .ics text"}
                </button>
              </div>

              {showRawIcs && (
                <pre className="mt-2 p-3 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto select-all leading-relaxed">
                  {icsContent}
                </pre>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
