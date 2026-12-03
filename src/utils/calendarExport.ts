export interface CalendarReminderInput {
  id?: string;
  title: string;
  sourceInstruction?: string;
  date: string; // Expected YYYY-MM-DD
  time: string; // Expected HH:MM (24-hour)
}

export interface CalendarEventPreview {
  uid: string;
  title: string;
  date: string;
  startTime: string;
  endDate: string;
  endTime: string;
  durationMinutes: number;
  timeZoneName: string;
  utcOffsetLabel: string;
  displayDate: string;
  displayTimeRange: string;
  description: string;
  filename: string;
  dtStartLocal: string;
  dtEndLocal: string;
}

export type CalendarValidationFailureReason =
  | "missing_title"
  | "missing_or_invalid_date"
  | "missing_or_invalid_time";

export type CalendarPreviewResult =
  | { ok: true; preview: CalendarEventPreview }
  | {
      ok: false;
      reason: CalendarValidationFailureReason;
      messageEn: string;
      messageKn: string;
    };

export interface CalendarDownloadResult {
  ok: boolean;
  errorEn?: string;
  errorKn?: string;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function parseStrictDate(
  dateStr: string
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const constructed = new Date(year, month - 1, day);
  if (
    constructed.getFullYear() !== year ||
    constructed.getMonth() !== month - 1 ||
    constructed.getDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

function parseStrictTime(
  timeStr: string
): { hour: number; minute: number } | null {
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(timeStr.trim());
  if (!match) return null;

  const hour = Number(match[1]);
  const minute = Number(match[2]);

  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  return { hour, minute };
}

function formatUtcOffsetLabel(dateObj: Date): string {
  // getTimezoneOffset() returns minutes behind UTC (e.g., -330 for UTC+05:30)
  const offsetMinutes = -dateObj.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  const hours = pad2(Math.floor(abs / 60));
  const mins = pad2(abs % 60);
  return `UTC${sign}${hours}:${mins}`;
}

function getDeviceTimeZoneName(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && typeof tz === "string" && tz.trim()) {
      return tz.trim();
    }
  } catch {
    // Fallback below if Intl timeZone is unavailable
  }
  return "Device local time";
}

function formatIcsLocalStamp(dateObj: Date): string {
  return (
    `${dateObj.getFullYear()}${pad2(dateObj.getMonth() + 1)}${pad2(
      dateObj.getDate()
    )}T` + `${pad2(dateObj.getHours())}${pad2(dateObj.getMinutes())}00`
  );
}

function formatIcsUtcStamp(dateObj: Date): string {
  return (
    `${dateObj.getUTCFullYear()}${pad2(dateObj.getUTCMonth() + 1)}${pad2(
      dateObj.getUTCDate()
    )}T` +
    `${pad2(dateObj.getUTCHours())}${pad2(dateObj.getUTCMinutes())}${pad2(
      dateObj.getUTCSeconds()
    )}Z`
  );
}

function formatHumanDate(dateObj: Date): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(dateObj);
  } catch {
    return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(
      dateObj.getDate()
    )}`;
  }
}

export function validateCalendarReminderInput(
  input: CalendarReminderInput
):
  | {
      ok: true;
      cleanTitle: string;
      cleanSourceInstruction: string;
      parsedDate: { year: number; month: number; day: number };
      parsedTime: { hour: number; minute: number };
    }
  | {
      ok: false;
      reason: CalendarValidationFailureReason;
      messageEn: string;
      messageKn: string;
    } {
  const cleanTitle = input.title.trim();
  if (!cleanTitle) {
    return {
      ok: false,
      reason: "missing_title",
      messageEn: "Please enter a reminder title before adding it to a calendar.",
      messageKn:
        "ಕ್ಯಾಲೆಂಡರ್‌ಗೆ ಸೇರಿಸುವ ಮೊದಲು ದಯವಿಟ್ಟು ಜ್ಞಾಪನೆಯ ವಿವರವನ್ನು ನಮೂದಿಸಿ.",
    };
  }

  const parsedDate = parseStrictDate(input.date);
  if (!parsedDate) {
    return {
      ok: false,
      reason: "missing_or_invalid_date",
      messageEn:
        "The reminder date is missing or invalid. Please enter a valid calendar date (YYYY-MM-DD).",
      messageKn:
        "ಜ್ಞಾಪನೆಯ ದಿನಾಂಕ ಕಾಣೆಯಾಗಿದೆ ಅಥವಾ ಸರಿಯಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು ಮಾನ್ಯ ದಿನಾಂಕವನ್ನು ನಮೂದಿಸಿ.",
    };
  }

  const parsedTime = parseStrictTime(input.time);
  if (!parsedTime) {
    return {
      ok: false,
      reason: "missing_or_invalid_time",
      messageEn:
        "The reminder time is missing or invalid. Please enter a valid time (HH:MM).",
      messageKn:
        "ಜ್ಞಾಪನೆಯ ಸಮಯ ಕಾಣೆಯಾಗಿದೆ ಅಥವಾ ಸರಿಯಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು ಮಾನ್ಯ ಸಮಯವನ್ನು ನಮೂದಿಸಿ.",
    };
  }

  return {
    ok: true,
    cleanTitle,
    cleanSourceInstruction: (input.sourceInstruction ?? "").trim(),
    parsedDate,
    parsedTime,
  };
}

export function buildCalendarEventPreview(
  input: CalendarReminderInput,
  durationMinutes = 30
): CalendarPreviewResult {
  const validation = validateCalendarReminderInput(input);
  if (!validation.ok) {
    return validation;
  }

  const { cleanTitle, cleanSourceInstruction, parsedDate, parsedTime } =
    validation;
  const safeDuration =
    Number.isFinite(durationMinutes) && durationMinutes > 0
      ? Math.round(durationMinutes)
      : 30;

  const startLocal = new Date(
    parsedDate.year,
    parsedDate.month - 1,
    parsedDate.day,
    parsedTime.hour,
    parsedTime.minute,
    0,
    0
  );
  const endLocal = new Date(startLocal.getTime() + safeDuration * 60_000);

  const normalizedDate = `${parsedDate.year}-${pad2(parsedDate.month)}-${pad2(
    parsedDate.day
  )}`;
  const normalizedStartTime = `${pad2(parsedTime.hour)}:${pad2(
    parsedTime.minute
  )}`;
  const normalizedEndDate = `${endLocal.getFullYear()}-${pad2(
    endLocal.getMonth() + 1
  )}-${pad2(endLocal.getDate())}`;
  const normalizedEndTime = `${pad2(endLocal.getHours())}:${pad2(
    endLocal.getMinutes()
  )}`;

  const descriptionLines = [`Follow-up reminder: ${cleanTitle}`];
  if (
    cleanSourceInstruction &&
    cleanSourceInstruction.toLowerCase() !== cleanTitle.toLowerCase()
  ) {
    descriptionLines.push(`Printed instruction: "${cleanSourceInstruction}"`);
  }

  const safeIdPart = (input.id || "reminder")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 32);
  const uid = `swasthyavaani-${safeIdPart || "followup"}-${normalizedDate}-${pad2(
    parsedTime.hour
  )}${pad2(parsedTime.minute)}@swasthyavaani.local`;

  const displayDate = formatHumanDate(startLocal);
  const displayTimeRange =
    normalizedEndDate === normalizedDate
      ? `${normalizedStartTime} – ${normalizedEndTime}`
      : `${normalizedStartTime} – ${normalizedEndDate} ${normalizedEndTime}`;

  return {
    ok: true,
    preview: {
      uid,
      title: cleanTitle,
      date: normalizedDate,
      startTime: normalizedStartTime,
      endDate: normalizedEndDate,
      endTime: normalizedEndTime,
      durationMinutes: safeDuration,
      timeZoneName: getDeviceTimeZoneName(),
      utcOffsetLabel: formatUtcOffsetLabel(startLocal),
      displayDate,
      displayTimeRange,
      description: descriptionLines.join("\n"),
      filename: `swasthyavaani-followup-${normalizedDate}.ics`,
      dtStartLocal: formatIcsLocalStamp(startLocal),
      dtEndLocal: formatIcsLocalStamp(endLocal),
    },
  };
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/**
 * Fold iCalendar lines to <= 75 UTF-8 octets per RFC 5545 Section 3.1
 * without splitting multi-byte UTF-8 characters (e.g. Kannada script).
 */
function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) {
    return line;
  }

  const chunks: string[] = [];
  let current = "";
  let currentBytes = 0;
  let maxBytes = 75;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    if (currentBytes + chBytes > maxBytes && current.length > 0) {
      chunks.push(current);
      current = ch;
      currentBytes = chBytes;
      // Continuation lines include a leading single space (1 octet)
      maxBytes = 74;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks.join("\r\n ");
}

/**
 * Generates an RFC 5545-compatible iCalendar (.ics) payload using local time
 * (FORM #1 DATE WITH LOCAL TIME) so the event opens in the device's local
 * time zone across mobile and desktop calendar apps.
 */
export function generateReminderIcs(
  preview: CalendarEventPreview,
  now: Date = new Date()
): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SwasthyaVaani//Follow-Up Reminder//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(preview.uid)}`,
    `DTSTAMP:${formatIcsUtcStamp(now)}`,
    `DTSTART:${preview.dtStartLocal}`,
    `DTEND:${preview.dtEndLocal}`,
    `SUMMARY:${escapeIcsText(preview.title)}`,
    `DESCRIPTION:${escapeIcsText(preview.description)}`,
    "STATUS:CONFIRMED",
    "TRANSP:OPAQUE",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
}

export function isEmbeddedIframe(): boolean {
  try {
    return typeof window !== "undefined" && window.self !== window.top;
  } catch {
    return true;
  }
}

export function createCalendarDataUri(preview: CalendarEventPreview): string {
  const icsContent = generateReminderIcs(preview);
  try {
    const bytes = new TextEncoder().encode(icsContent);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return `data:text/calendar;charset=utf-8;base64,${btoa(binary)}`;
  } catch {
    return `data:text/calendar;charset=utf-8,${encodeURIComponent(icsContent)}`;
  }
}

export function canShareCalendarFile(): boolean {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.share !== "function" ||
    typeof navigator.canShare !== "function" ||
    typeof File === "undefined"
  ) {
    return false;
  }
  try {
    const testFile = new File(["BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n"], "event.ics", {
      type: "text/calendar",
    });
    return navigator.canShare({ files: [testFile] });
  } catch {
    return false;
  }
}

export async function shareCalendarIcsFile(
  preview: CalendarEventPreview
): Promise<{ ok: boolean; cancelled?: boolean }> {
  if (!canShareCalendarFile()) return { ok: false };
  try {
    const file = new File([generateReminderIcs(preview)], preview.filename, {
      type: "text/calendar",
    });
    await navigator.share({
      title: preview.title,
      files: [file],
    });
    return { ok: true };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return { ok: false, cancelled: true };
    }
    return { ok: false };
  }
}

export async function copyCalendarIcsText(
  preview: CalendarEventPreview
): Promise<boolean> {
  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard ||
    typeof navigator.clipboard.writeText !== "function"
  ) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(generateReminderIcs(preview));
    return true;
  } catch {
    return false;
  }
}

export function isCalendarDownloadSupported(): boolean {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    typeof Blob === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return false;
  }
  const anchor = document.createElement("a");
  return "download" in anchor;
}

export function downloadCalendarIcs(
  preview: CalendarEventPreview
): CalendarDownloadResult {
  if (!isCalendarDownloadSupported()) {
    return {
      ok: false,
      errorEn:
        "Calendar file (.ics) download is not supported in this browser environment. Your in-app reminder remains saved on this device.",
      errorKn:
        "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಕ್ಯಾಲೆಂಡರ್ ಫೈಲ್ (.ics) ಡೌನ್‌ಲೋಡ್ ಲಭ್ಯವಿಲ್ಲ. ನಿಮ್ಮ ಆ್ಯಪ್-ಒಳಗಿನ ಜ್ಞಾಪನೆ ಈ ಸಾಧನದಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ಉಳಿದಿದೆ.",
    };
  }

  try {
    const icsContent = generateReminderIcs(preview);
    const blob = new Blob([icsContent], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);

    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = preview.filename;
    anchor.rel = "noopener";
    anchor.style.display = "none";

    document.body.appendChild(anchor);
    anchor.click();

    window.setTimeout(() => {
      if (anchor.parentNode) {
        anchor.parentNode.removeChild(anchor);
      }
      URL.revokeObjectURL(url);
    }, 1500);

    return { ok: true };
  } catch {
    return {
      ok: false,
      errorEn:
        "Could not start the calendar file (.ics) download on this device. Your in-app reminder remains saved.",
      errorKn:
        "ಈ ಸಾಧನದಲ್ಲಿ ಕ್ಯಾಲೆಂಡರ್ ಫೈಲ್ (.ics) ಡೌನ್‌ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ನಿಮ್ಮ ಆ್ಯಪ್-ಒಳಗಿನ ಜ್ಞಾಪನೆ ಉಳಿದಿದೆ.",
    };
  }
}
