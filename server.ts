import "dotenv/config";
import crypto from "crypto";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please check Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function getTtsAiClient(): GoogleGenAI {
  return getAiClient();
}

interface DocumentTextLocation {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

interface RawLocationInput {
  reliable?: boolean;
  ymin?: number;
  xmin?: number;
  ymax?: number;
  xmax?: number;
}

function sanitizeDocumentLocation(
  raw: RawLocationInput | undefined | null,
  requireReliableFlag: boolean
): DocumentTextLocation | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  if (requireReliableFlag && raw.reliable !== true) return undefined;

  const { ymin, xmin, ymax, xmax } = raw;
  if (
    typeof ymin !== "number" ||
    typeof xmin !== "number" ||
    typeof ymax !== "number" ||
    typeof xmax !== "number" ||
    !Number.isFinite(ymin) ||
    !Number.isFinite(xmin) ||
    !Number.isFinite(ymax) ||
    !Number.isFinite(xmax)
  ) {
    return undefined;
  }

  if (ymin < 0 || xmin < 0 || ymax > 1000 || xmax > 1000) {
    return undefined;
  }

  const width = xmax - xmin;
  const height = ymax - ymin;

  if (width < 80 || width > 960 || height < 18 || height > 320) {
    return undefined;
  }

  const areaRatio = (width * height) / 1_000_000;
  if (areaRatio > 0.3) {
    return undefined;
  }

  return {
    ymin: Math.round(ymin),
    xmin: Math.round(xmin),
    ymax: Math.round(ymax),
    xmax: Math.round(xmax),
  };
}

function computeBoxIoU(a: DocumentTextLocation, b: DocumentTextLocation): number {
  const interYMin = Math.max(a.ymin, b.ymin);
  const interXMin = Math.max(a.xmin, b.xmin);
  const interYMax = Math.min(a.ymax, b.ymax);
  const interXMax = Math.min(a.xmax, b.xmax);

  if (interYMax <= interYMin || interXMax <= interXMin) return 0;

  const interArea = (interYMax - interYMin) * (interXMax - interXMin);
  const areaA = (a.ymax - a.ymin) * (a.xmax - a.xmin);
  const areaB = (b.ymax - b.ymin) * (b.xmax - b.xmin);
  const unionArea = areaA + areaB - interArea;
  return unionArea > 0 ? interArea / unionArea : 0;
}

function dedupeOverlappingLocations<
  T extends { sourceLocation?: DocumentTextLocation },
>(rows: T[]): T[] {
  const clearIndices = new Set<number>();
  for (let i = 0; i < rows.length; i += 1) {
    const locA = rows[i].sourceLocation;
    if (!locA) continue;
    for (let j = i + 1; j < rows.length; j += 1) {
      const locB = rows[j].sourceLocation;
      if (!locB) continue;
      if (computeBoxIoU(locA, locB) > 0.7) {
        clearIndices.add(i);
        clearIndices.add(j);
      }
    }
  }
  if (clearIndices.size === 0) return rows;
  return rows.map((row, idx) => {
    if (!clearIndices.has(idx)) return row;
    const rest = { ...row };
    delete rest.sourceLocation;
    return rest;
  });
}

interface LabRowInput {
  id: string;
  testName: string;
  value: string;
  unit: string;
  referenceRange: string;
  needsReview?: boolean;
  reviewReason?: string;
  sourceLocation?: RawLocationInput;
}

interface ExtractedRow {
  testName: string;
  value: string;
  unit: string;
  referenceRange: string;
  needsReview: boolean;
  reviewReason: string;
  location?: RawLocationInput;
}

type ComparisonStatus =
  | "within_range"
  | "below_range"
  | "above_range"
  | "needs_review";

interface ExplainedRow {
  id: string;
  testName: string;
  value: string;
  unit: string;
  referenceRange: string;
  status: ComparisonStatus;
  kannadaSummary: string;
  englishSummary: string;
  sourceLocation?: DocumentTextLocation;
}

function isNeedsReviewText(val: string | undefined): boolean {
  if (!val) return true;
  const trimmed = val.trim().toLowerCase();
  return (
    trimmed.length === 0 ||
    trimmed === "needs review" ||
    trimmed === "unreadable" ||
    trimmed === "n/a" ||
    trimmed === "-" ||
    trimmed === "--" ||
    trimmed === "not visible" ||
    trimmed === "unclear"
  );
}

interface RawFollowUpInput {
  hasFollowUp?: boolean;
  sourceInstruction?: string;
  printedDate?: string;
  printedDateRaw?: string;
  printedTime?: string;
  isUnclear?: boolean;
  unclearReason?: string;
}

function isValidIsoDate(val: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const parsed = new Date(`${val}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(val);
}

function isValidTime24(val: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(val)) return false;
  const [h, m] = val.split(":").map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

function normalizeFollowUp(raw?: RawFollowUpInput) {
  const sourceInstruction = (raw?.sourceInstruction ?? "").trim();
  const printedDateRaw = (raw?.printedDateRaw ?? "").trim();
  const rawIsoDate = (raw?.printedDate ?? "").trim();
  const rawTime = (raw?.printedTime ?? "").trim();

  const printedDate = isValidIsoDate(rawIsoDate) ? rawIsoDate : "";
  const printedTime = isValidTime24(rawTime) ? rawTime : "";
  const hasFollowUp = Boolean(
    raw?.hasFollowUp || sourceInstruction || printedDate || printedDateRaw
  );

  if (!hasFollowUp) {
    return {
      hasFollowUp: false,
      sourceInstruction: "",
      printedDate: "",
      printedDateRaw: "",
      printedTime: "",
      isUnclear: false,
      unclearReason: "",
    };
  }

  const missingDateOrTime = !printedDate || !printedTime;
  const isUnclear = Boolean(raw?.isUnclear || missingDateOrTime || !sourceInstruction);

  let unclearReason = (raw?.unclearReason ?? "").trim();
  if (isUnclear && !unclearReason) {
    if (!printedDate && !printedTime) {
      unclearReason =
        "The exact calendar date and time are not clearly printed. Please enter them manually before saving.";
    } else if (!printedDate) {
      unclearReason =
        "No exact calendar date is printed on the document. Please enter the date manually.";
    } else if (!printedTime) {
      unclearReason =
        "No time is printed on the document. Please enter a time manually.";
    } else {
      unclearReason =
        "The follow-up instruction was unclear. Please confirm the wording, date, and time.";
    }
  }

  return {
    hasFollowUp: true,
    sourceInstruction,
    printedDate,
    printedDateRaw,
    printedTime,
    isUnclear,
    unclearReason,
  };
}

const FREE_VISION_MODELS: Array<{ model: string; timeoutMs: number }> = [
  { model: "gemini-3.5-flash-lite", timeoutMs: 22000 },
  { model: "gemma-4-26b-a4b-it", timeoutMs: 22000 },
  { model: "gemini-flash-lite-latest", timeoutMs: 26000 },
  { model: "gemma-4-31b-it", timeoutMs: 28000 },
  { model: "gemini-3.8-flash", timeoutMs: 18000 },
  { model: "gemini-3.7-flash", timeoutMs: 18000 },
  { model: "gemini-3.1-flash-lite", timeoutMs: 18000 },
  { model: "gemini-3.6-flash", timeoutMs: 18000 },
  { model: "gemini-3.5-flash", timeoutMs: 18000 },
  { model: "gemini-4-hydrogen", timeoutMs: 18000 },
];

const FREE_TTS_MODELS: Array<{
  model: string;
  supportsSpeechMetadata: boolean;
}> = [
  { model: "gemini-3.8-flash-tts", supportsSpeechMetadata: true },
  { model: "gemini-3.1-flash-tts-preview", supportsSpeechMetadata: false },
  { model: "gemini-3.8-flash-lite-tts", supportsSpeechMetadata: true },
];

const modelCooldownUntil = new Map<string, number>();

function isModelAvailable(model: string, now = Date.now()): boolean {
  return (modelCooldownUntil.get(model) ?? 0) <= now;
}

function isDailyQuotaError(msg: string): boolean {
  return (
    (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) &&
    (msg.includes("per day") ||
      msg.includes("free_tier_requests") ||
      msg.includes("exceeded your current quota"))
  );
}

function isModelUnsupportedError(msg: string): boolean {
  return (
    msg.includes("404") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("no longer available") ||
    msg.includes("not supported for this model") ||
    msg.includes("not found for API version")
  );
}

function recordModelFailure(model: string, msg: string): boolean {
  const now = Date.now();
  if (isDailyQuotaError(msg)) {
    modelCooldownUntil.set(model, now + parseRetryDelayMs(msg));
    return true;
  }
  if (isModelUnsupportedError(msg)) {
    modelCooldownUntil.set(model, now + 6 * 60 * 60 * 1000);
    return true;
  }
  const isTransient =
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("ECONNRESET") ||
    msg.includes("ETIMEDOUT");
  if (isTransient) {
    // Brief cooldown so subsequent requests immediately try healthier free models first
    modelCooldownUntil.set(model, now + 25 * 1000);
    return true;
  }
  return false;
}

function withTimeout<T>(promise: Promise<T>, ms = 18000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("503 UNAVAILABLE: Upstream model timed out."));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function parseRetryDelayMs(msg: string): number {
  const match = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/);
  if (match) {
    const seconds = Number(match[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 12 * 60 * 60 * 1000);
    }
  }
  return 60 * 60 * 1000;
}

function parseModelJson<T>(rawText: string | undefined): T {
  const cleaned = (rawText ?? "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) {
    throw new Error("503 UNAVAILABLE: Empty model JSON response.");
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        // Fall through to retryable error
      }
    }
    throw new Error("503 UNAVAILABLE: Malformed model JSON response.");
  }
}

async function generateJsonWithFallback<T>(
  ai: GoogleGenAI,
  params: {
    contents: unknown;
    systemInstruction: string;
    responseSchema: unknown;
    totalBudgetMs?: number;
  }
): Promise<T> {
  const startedAt = Date.now();
  const totalBudgetMs = params.totalBudgetMs ?? 24000;

  const now = Date.now();
  const ready = FREE_VISION_MODELS.filter((m) => isModelAvailable(m.model, now));
  const shortCooldown = FREE_VISION_MODELS.filter((m) => {
    const until = modelCooldownUntil.get(m.model) ?? 0;
    return until > now && until - now <= 30 * 1000;
  });
  const candidates =
    ready.length + shortCooldown.length > 0
      ? [...ready, ...shortCooldown]
      : FREE_VISION_MODELS.slice(0, 5);

  let lastError: unknown;

  for (let i = 0; i < candidates.length; i += 1) {
    const elapsed = Date.now() - startedAt;
    const remaining = totalBudgetMs - elapsed;
    if (i > 0 && remaining < 5000) {
      break;
    }

    const { model, timeoutMs } = candidates[i];
    const effectiveTimeout = Math.min(timeoutMs, Math.max(5000, remaining));
    const attemptStart = Date.now();

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: params.contents as Parameters<
            typeof ai.models.generateContent
          >[0]["contents"],
          config: {
            systemInstruction: params.systemInstruction,
            responseMimeType: "application/json",
            responseSchema: params.responseSchema as NonNullable<
              Parameters<typeof ai.models.generateContent>[0]["config"]
            >["responseSchema"],
          },
        }),
        effectiveTimeout
      );
      modelCooldownUntil.delete(model);
      return parseModelJson<T>(response.text);
    } catch (error) {
      lastError = error;
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(
        `[AI fallback] ${model} failed in ${Date.now() - attemptStart}ms: ${msg
          .replace(/\s+/g, " ")
          .slice(0, 180)}`
      );
      const shouldTryNext = recordModelFailure(model, msg);

      if (!shouldTryNext || i === candidates.length - 1) {
        throw error;
      }

      // Yield briefly before switching immediately to the next distinct free model
      if (Date.now() - startedAt + 150 + 5000 >= totalBudgetMs) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }

  throw lastError;
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const raw =
    error instanceof Error ? error.message : "Unexpected server error";

  let parsedMessage = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      parsedMessage = parsed.error.message;
    }
  } catch {
    // Keep raw message when it is plain text
  }

  if (parsedMessage.includes("GEMINI_API_KEY")) {
    return { status: 500, message: parsedMessage };
  }
  if (raw.includes("403") || raw.includes("PERMISSION_DENIED")) {
    return {
      status: 500,
      message:
        "API key permission denied. Please check your Gemini API key in Settings > Secrets.",
    };
  }
  if (raw.includes("API_KEY_INVALID") || raw.includes("API key not valid")) {
    return {
      status: 400,
      message:
        "Invalid API key. Please verify your Gemini API key in Settings > Secrets.",
    };
  }
  if (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
    const isDailyLimit = isDailyQuotaError(raw) || isDailyQuotaError(parsedMessage);
    return {
      status: 429,
      message: isDailyLimit
        ? "Daily free-tier Gemini API request limit reached for this API key. Upgrading to a billing-enabled API key in Settings > Secrets increases your quota."
        : "Rate limit reached across the free-tier models. Please wait a few seconds and try again.",
    };
  }
  if (raw.includes("503") || raw.includes("UNAVAILABLE")) {
    return {
      status: 503,
      message:
        "The free-tier AI models are temporarily experiencing high demand. Please tap Retry Uploaded Image in a few seconds.",
    };
  }
  return { status: 500, message: parsedMessage };
}

class HttpInputError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function executeLabExtract(
  body: unknown,
  totalBudgetMs = 20000
) {
  const { imageBase64, mimeType } = (body ?? {}) as {
    imageBase64?: string;
    mimeType?: string;
  };

  if (!imageBase64 || typeof imageBase64 !== "string") {
    throw new HttpInputError(400, "No report image was provided.");
  }

  const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, "");
  const safeMime =
    mimeType && mimeType.startsWith("image/") ? mimeType : "image/png";

  const ai = getAiClient();

  const parsed = await generateJsonWithFallback<{
    reportReadable?: boolean;
    documentNote?: string;
    printedDocumentDate?: string;
    followUp?: RawFollowUpInput;
    rows?: ExtractedRow[];
  }>(ai, {
    totalBudgetMs,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: safeMime,
            data: cleanBase64,
          },
        },
        {
          text: "Read this lab report image and extract ONLY the visible lab test rows (test name, observed value, unit, and printed reference range), plus any clearly printed report date and follow-up instruction if present. Follow the safety rules strictly.",
        },
      ],
    },
    systemInstruction: [
      "You are a careful medical lab report transcription assistant.",
      "Extract ONLY what is visibly printed in the image: testName, value, unit, and referenceRange.",
      "NEVER guess, invent, or fill in standard medical reference ranges from memory if a range is missing, cut off, blurry, or smudged.",
      "NEVER diagnose conditions or recommend treatments.",
      "If a test value or reference range is unreadable, blurry, smudged, cut off, or missing, set that field to exact text 'Needs review', set needsReview to true, and give a short plain reason in reviewReason (e.g. 'Value is smudged' or 'Reference range not visible').",
      "If a test has no unit printed and clearly requires none (or none is visible), leave unit as '' unless the unit text itself is smudged/unreadable, in which case set unit to 'Needs review'.",
      "Ignore patient names, lab headers, doctor signatures, prescriptions, and medicine lists.",
      "For printedDocumentDate: extract the report date ONLY if an exact calendar date is clearly printed (formatted YYYY-MM-DD), otherwise ''.",
      "For followUp: ONLY if a follow-up visit, repeat test date, or review instruction is visibly written on the report, set hasFollowUp true and copy the exact text into sourceInstruction. Put an ISO date YYYY-MM-DD in printedDate ONLY if an unambiguous calendar date is explicitly printed (NEVER calculate or guess dates from phrases like 'after 2 weeks'), put the raw date text in printedDateRaw, put 24h HH:MM in printedTime ONLY if a clock time is explicitly printed (NEVER invent a default time). If the date, time, or instruction is missing, relative, or smudged, set isUnclear true with a brief unclearReason. If no follow-up instruction appears on the report, set hasFollowUp false and all followUp strings to ''.",
      "For each row's location: ONLY set reliable: true with normalized 0-to-1000 coordinates [ymin, xmin, ymax, xmax] bounding that printed row (test name and value) when you can locate the row cleanly and reliably on the image. If the image is tilted, blurry, handwritten, cropped, or you are at all uncertain of exact row coordinates, set reliable: false and 0 for all four numbers. NEVER guess coordinates.",
      "If the image is a doctor's prescription, consultation note, bill, or non-lab document with NO lab test table/results, return an empty rows array, set reportReadable to false, and explain briefly in documentNote (without naming diseases, diagnosing, or explaining medicines) that it appears to be a prescription or non-lab document rather than a lab test report with values and reference ranges.",
    ].join(" "),
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        reportReadable: {
          type: Type.BOOLEAN,
          description:
            "True if at least one lab test row could be identified on the image.",
        },
        documentNote: {
          type: Type.STRING,
          description:
            "Short plain-language note if no lab tests were found (e.g. blurry image or doctor's prescription instead of lab report). Empty string if rows were found.",
        },
        printedDocumentDate: {
          type: Type.STRING,
          description:
            "Printed report date in YYYY-MM-DD format ONLY if clearly visible, otherwise empty string.",
        },
        followUp: {
          type: Type.OBJECT,
          properties: {
            hasFollowUp: { type: Type.BOOLEAN },
            sourceInstruction: { type: Type.STRING },
            printedDate: { type: Type.STRING },
            printedDateRaw: { type: Type.STRING },
            printedTime: { type: Type.STRING },
            isUnclear: { type: Type.BOOLEAN },
            unclearReason: { type: Type.STRING },
          },
          required: [
            "hasFollowUp",
            "sourceInstruction",
            "printedDate",
            "printedDateRaw",
            "printedTime",
            "isUnclear",
            "unclearReason",
          ],
        },
        rows: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              testName: { type: Type.STRING },
              value: { type: Type.STRING },
              unit: { type: Type.STRING },
              referenceRange: { type: Type.STRING },
              needsReview: { type: Type.BOOLEAN },
              reviewReason: { type: Type.STRING },
              location: {
                type: Type.OBJECT,
                properties: {
                  reliable: { type: Type.BOOLEAN },
                  ymin: { type: Type.NUMBER },
                  xmin: { type: Type.NUMBER },
                  ymax: { type: Type.NUMBER },
                  xmax: { type: Type.NUMBER },
                },
                required: ["reliable", "ymin", "xmin", "ymax", "xmax"],
              },
            },
            required: [
              "testName",
              "value",
              "unit",
              "referenceRange",
              "needsReview",
              "reviewReason",
              "location",
            ],
          },
        },
      },
      required: [
        "reportReadable",
        "documentNote",
        "printedDocumentDate",
        "followUp",
        "rows",
      ],
    },
  });

      const rawRows = (parsed.rows ?? []).map((row, index) => {
        const valueMissing = isNeedsReviewText(row.value);
        const rangeMissing = isNeedsReviewText(row.referenceRange);
        const nameMissing = isNeedsReviewText(row.testName);
        const flagged = Boolean(
          row.needsReview || valueMissing || rangeMissing || nameMissing
        );

        let reason = row.reviewReason?.trim() ?? "";
        if (flagged && !reason) {
          if (valueMissing && rangeMissing) {
            reason = "Value and range could not be read clearly.";
          } else if (valueMissing) {
            reason = "Test value could not be read clearly.";
          } else if (rangeMissing) {
            reason = "Reference range is missing or unreadable.";
          } else {
            reason = "Please check this line against your paper report.";
          }
        }

        const sanitizedLocation = sanitizeDocumentLocation(row.location, true);

        return {
          id: `row-${index + 1}-${Date.now()}`,
          testName: nameMissing ? "Needs review" : row.testName.trim(),
          value: valueMissing ? "Needs review" : row.value.trim(),
          unit: (row.unit ?? "").trim(),
          referenceRange: rangeMissing
            ? "Needs review"
            : row.referenceRange.trim(),
          needsReview: flagged,
          reviewReason: reason,
          ...(sanitizedLocation ? { sourceLocation: sanitizedLocation } : {}),
        };
      });

      const rows = dedupeOverlappingLocations(rawRows);
      const cleanDocDate = (parsed.printedDocumentDate ?? "").trim();

  return {
    reportReadable: Boolean(parsed.reportReadable && rows.length > 0),
    documentNote: (parsed.documentNote ?? "").trim(),
    printedDocumentDate: isValidIsoDate(cleanDocDate) ? cleanDocDate : "",
    followUp: normalizeFollowUp(parsed.followUp),
    rows,
  };
}

async function executeLabExplain(
  body: unknown,
  totalBudgetMs = 20000
) {
  const { rows } = (body ?? {}) as { rows?: LabRowInput[] };

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new HttpInputError(400, "Please include at least one lab test row.");
  }

  const ai = getAiClient();

  const sanitizedRows = rows.map((r) => ({
    id: r.id,
    testName: (r.testName ?? "").trim() || "Needs review",
    value: (r.value ?? "").trim() || "Needs review",
    unit: (r.unit ?? "").trim(),
    referenceRange: (r.referenceRange ?? "").trim() || "Needs review",
    sourceLocation: sanitizeDocumentLocation(r.sourceLocation, false),
  }));

  const rowsForPrompt = sanitizedRows.map(
    ({ sourceLocation: _loc, ...rest }) => rest
  );

  const parsed = await generateJsonWithFallback<{
    rows?: Array<{
      id: string;
      status: string;
      kannadaSummary: string;
      englishSummary: string;
    }>;
    overallKannadaSummary?: string;
    overallKannadaSpeech?: string;
    overallEnglishSummary?: string;
  }>(ai, {
    totalBudgetMs,
    contents: JSON.stringify({ tests: rowsForPrompt }),
    systemInstruction: [
      "You are SwasthyaVaani, a gentle, clear patient communication helper for Kannada-speaking patients.",
      "STRICT SAFETY RULES:",
      "1. Compare each test's observed value ONLY against the referenceRange text provided for that exact row. NEVER use external medical knowledge to invent or substitute a reference range.",
      "2. If testName, value, or referenceRange is 'Needs review', blank, unreadable, non-numeric when a number is needed, or has an ambiguous multi-group range where you would have to guess (e.g. Male vs Female not specified), you MUST set status to 'needs_review' and kindly ask the patient to check their paper report or ask their doctor.",
      "3. NEVER diagnose any disease or medical condition (do NOT say 'you have diabetes' or 'you have anemia').",
      "4. NEVER recommend treatments, home remedies, diets, medicines, or dosage changes.",
      "5. Use warm, everyday, spoken-style simple Kannada (ಸರಳ ಕನ್ನಡ) that a patient or elderly family member can easily understand. Keep medical test names understandable (you may mention the common Kannada meaning like ರಕ್ತದ ಸಕ್ಕರೆ / ಹಿಮೋಗ್ಲೋಬಿನ್ in simple words).",
      "6. Produce matching plain, reassuring English in englishSummary and overallEnglishSummary.",
      "7. For overallKannadaSpeech, write a natural 3 to 5 sentence spoken summary in pure Kannada script (avoid English abbreviations or symbols like '<' or '-' that sound awkward when read aloud; write ranges naturally in Kannada words if mentioned, and always end by advising the patient to discuss the report with their doctor).",
    ].join(" "),
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        rows: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              status: {
                type: Type.STRING,
                description:
                  "One of: within_range, below_range, above_range, needs_review",
              },
              kannadaSummary: { type: Type.STRING },
              englishSummary: { type: Type.STRING },
            },
            required: [
              "id",
              "status",
              "kannadaSummary",
              "englishSummary",
            ],
          },
        },
        overallKannadaSummary: { type: Type.STRING },
        overallKannadaSpeech: { type: Type.STRING },
        overallEnglishSummary: { type: Type.STRING },
      },
      required: [
        "rows",
        "overallKannadaSummary",
        "overallKannadaSpeech",
        "overallEnglishSummary",
      ],
    },
  });

      const aiMap = new Map(
        (parsed.rows ?? []).map((item) => [item.id, item])
      );

      const allowedStatuses = new Set<ComparisonStatus>([
        "within_range",
        "below_range",
        "above_range",
        "needs_review",
      ]);

      const explainedRows: ExplainedRow[] = sanitizedRows.map((inputRow) => {
        const aiRow = aiMap.get(inputRow.id);
        const forceNeedsReview =
          isNeedsReviewText(inputRow.testName) ||
          isNeedsReviewText(inputRow.value) ||
          isNeedsReviewText(inputRow.referenceRange);

        let status: ComparisonStatus = "needs_review";
        if (
          !forceNeedsReview &&
          aiRow &&
          allowedStatuses.has(aiRow.status as ComparisonStatus)
        ) {
          status = aiRow.status as ComparisonStatus;
        }

        const kannadaSummary = forceNeedsReview
          ? "ಈ ಪರೀಕ್ಷೆಯ ಮೌಲ್ಯ ಅಥವಾ ಸಾಮಾನ್ಯ ಮಿತಿ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ವರದಿಯನ್ನು ಪರಿಶೀಲಿಸಿ ಅಥವಾ ವೈದ್ಯರೊಂದಿಗೆ ತೋರಿಸಿ."
          : aiRow?.kannadaSummary ||
            "ದಯವಿಟ್ಟು ಈ ಫಲಿತಾಂಶವನ್ನು ನಿಮ್ಮ ವೈದ್ಯರೊಂದಿಗೆ ಪರಿಶೀಲಿಸಿ.";

        const englishSummary = forceNeedsReview
          ? "This value or reference range needs review. Please check your printed report or confirm with your doctor."
          : aiRow?.englishSummary ||
            "Please review this result with your doctor.";

        return {
          id: inputRow.id,
          testName: inputRow.testName,
          value: inputRow.value,
          unit: inputRow.unit,
          referenceRange: inputRow.referenceRange,
          status,
          kannadaSummary,
          englishSummary,
          ...(inputRow.sourceLocation
            ? { sourceLocation: inputRow.sourceLocation }
            : {}),
        };
      });

  return {
    rows: explainedRows,
    overallKannadaSummary:
      parsed.overallKannadaSummary ||
      "ನಿಮ್ಮ ವರದಿಯ ವಿವರಗಳನ್ನು ಕೆಳಗೆ ನೀಡಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಸಂಪೂರ್ಣ ಸಲಹೆಗಾಗಿ ನಿಮ್ಮ ವೈದ್ಯರನ್ನು ಸಂಪರ್ಕಿಸಿ.",
    overallKannadaSpeech:
      parsed.overallKannadaSpeech ||
      parsed.overallKannadaSummary ||
      "ನಿಮ್ಮ ವರದಿಯ ವಿವರಗಳನ್ನು ಕೆಳಗೆ ನೀಡಲಾಗಿದೆ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ವೈದ್ಯರನ್ನು ಭೇಟಿ ಮಾಡಿ ಸಲಹೆ ಪಡೆಯಿರಿ.",
    overallEnglishSummary:
      parsed.overallEnglishSummary ||
      "Here is a simple comparison against the reference ranges printed on your report. Please share these results with your doctor.",
  };
}

async function executePrescriptionExtract(
  body: unknown,
  totalBudgetMs = 20000
) {
  const { imageBase64, mimeType } = (body ?? {}) as {
    imageBase64?: string;
    mimeType?: string;
  };

  if (!imageBase64 || typeof imageBase64 !== "string") {
    throw new HttpInputError(400, "No prescription image was provided.");
  }

  const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, "");
  const safeMime =
    mimeType && mimeType.startsWith("image/") ? mimeType : "image/png";

  const ai = getAiClient();

  const parsed = await generateJsonWithFallback<{
    documentReadable?: boolean;
    documentNote?: string;
    printedDocumentDate?: string;
    followUp?: RawFollowUpInput;
    rows?: Array<{
      medicineAndStrength?: string;
      doseOrPattern?: string;
      timing?: string;
      frequencyAndDuration?: string;
      printedInstructions?: string;
      uncertainFields?: string[];
      needsReview?: boolean;
      reviewReason?: string;
      location?: RawLocationInput;
    }>;
  }>(ai, {
    totalBudgetMs,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: safeMime,
            data: cleanBase64,
          },
        },
        {
          text: "Read this printed prescription image and extract ONLY each visible medicine row: medicine name and strength, dose or dosage pattern, timing (including before/after food if stated), frequency and duration if stated, any printed instructions, plus any clearly printed prescription date and follow-up visit instruction if present. Keep dosage codes visible as written. Do not guess unclear handwriting or shorthand or invent follow-up dates.",
        },
      ],
    },
    systemInstruction: [
      "You are a careful printed prescription transcription assistant.",
      "Extract ONLY what is visibly printed for each medicine:",
      "1. medicineAndStrength: exact medicine name and strength as printed (e.g. 'Tab. Paracetamol 500 mg').",
      "2. doseOrPattern: exact dose or dosage pattern code as printed (e.g. '1-0-1', '1-0-0', '5 ml', '1 tablet'). Keep standard printed dosage codes visible verbatim.",
      "3. timing: timing including before or after food ONLY if stated (e.g. 'After food', 'Before breakfast'). Leave empty string '' if not printed.",
      "4. frequencyAndDuration: frequency and duration ONLY if stated (e.g. 'Twice daily · 5 days'). Leave empty string '' if not printed.",
      "5. printedInstructions: any additional printed instructions ONLY if stated (e.g. 'Swallow whole with water'). Leave empty string '' if not printed.",
      "STRICT SAFETY RULES:",
      "- NEVER diagnose conditions, NEVER suggest alternative medicines or dose changes, and NEVER check drug interactions.",
      "- Keep standard printed dosage codes like '1-0-1' visible verbatim.",
      "- If any field has unclear handwriting, smudged digits, or ambiguous shorthand (like 'PRN', 'SOS', 'HS', 'OD', 'BD' without plain words printed), put the exact visible snippet (or 'Unreadable') in that field, add the field key to uncertainFields, set needsReview to true, and explain briefly in reviewReason. Do NOT guess its meaning.",
      "- Ignore patient names, addresses, phone numbers, and diagnosis text.",
      "- For printedDocumentDate: extract the prescription date ONLY if clearly printed as YYYY-MM-DD, else ''.",
      "- For followUp: ONLY if a follow-up appointment, review date, or return instruction is visibly written on the prescription, set hasFollowUp true and copy the exact text into sourceInstruction. Put YYYY-MM-DD in printedDate ONLY if an unambiguous calendar date is explicitly printed (NEVER calculate dates from 'after 5 days'), put raw date text in printedDateRaw, and put 24h HH:MM in printedTime ONLY if explicitly printed (NEVER invent a time). Set isUnclear true with unclearReason if date, time, or text is missing, relative, or smudged. If no follow-up instruction appears, set hasFollowUp false and all strings ''.",
      "- For each row's location: ONLY set reliable: true with normalized 0-to-1000 coordinates [ymin, xmin, ymax, xmax] bounding that printed medicine line when you can locate it cleanly and reliably on the image. If handwriting is messy, tilted, overlapping, blurry, or you are uncertain of exact row coordinates, set reliable: false and 0 for all four numbers. NEVER guess coordinates.",
      "- If the image is a lab test report with reference ranges (and no medicines) or is unreadable, return rows: [], documentReadable: false, and explain briefly in documentNote (suggesting Lab Report mode if it looks like a lab report).",
    ].join(" "),
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        documentReadable: { type: Type.BOOLEAN },
        documentNote: { type: Type.STRING },
        printedDocumentDate: { type: Type.STRING },
        followUp: {
          type: Type.OBJECT,
          properties: {
            hasFollowUp: { type: Type.BOOLEAN },
            sourceInstruction: { type: Type.STRING },
            printedDate: { type: Type.STRING },
            printedDateRaw: { type: Type.STRING },
            printedTime: { type: Type.STRING },
            isUnclear: { type: Type.BOOLEAN },
            unclearReason: { type: Type.STRING },
          },
          required: [
            "hasFollowUp",
            "sourceInstruction",
            "printedDate",
            "printedDateRaw",
            "printedTime",
            "isUnclear",
            "unclearReason",
          ],
        },
        rows: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              medicineAndStrength: { type: Type.STRING },
              doseOrPattern: { type: Type.STRING },
              timing: { type: Type.STRING },
              frequencyAndDuration: { type: Type.STRING },
              printedInstructions: { type: Type.STRING },
              uncertainFields: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              needsReview: { type: Type.BOOLEAN },
              reviewReason: { type: Type.STRING },
              location: {
                type: Type.OBJECT,
                properties: {
                  reliable: { type: Type.BOOLEAN },
                  ymin: { type: Type.NUMBER },
                  xmin: { type: Type.NUMBER },
                  ymax: { type: Type.NUMBER },
                  xmax: { type: Type.NUMBER },
                },
                required: ["reliable", "ymin", "xmin", "ymax", "xmax"],
              },
            },
            required: [
              "medicineAndStrength",
              "doseOrPattern",
              "timing",
              "frequencyAndDuration",
              "printedInstructions",
              "uncertainFields",
              "needsReview",
              "reviewReason",
              "location",
            ],
          },
        },
      },
      required: [
        "documentReadable",
        "documentNote",
        "printedDocumentDate",
        "followUp",
        "rows",
      ],
    },
  });

      const validFieldKeys = new Set([
        "medicineAndStrength",
        "doseOrPattern",
        "timing",
        "frequencyAndDuration",
        "printedInstructions",
      ]);

      const rawRows = (parsed.rows ?? []).map((row, index) => {
        const rawMed = (row.medicineAndStrength ?? "").trim();
        const rawDose = (row.doseOrPattern ?? "").trim();
        const rawTiming = (row.timing ?? "").trim();
        const rawFreq = (row.frequencyAndDuration ?? "").trim();
        const rawInstr = (row.printedInstructions ?? "").trim();

        const uncertainSet = new Set<string>(
          (row.uncertainFields ?? []).filter((f) => validFieldKeys.has(f))
        );

        if (isNeedsReviewText(rawMed)) uncertainSet.add("medicineAndStrength");
        if (isNeedsReviewText(rawDose)) uncertainSet.add("doseOrPattern");
        if (
          rawTiming.toLowerCase() === "needs review" ||
          rawTiming.toLowerCase() === "unclear" ||
          rawTiming.toLowerCase() === "unreadable"
        ) {
          uncertainSet.add("timing");
        }
        if (
          rawFreq.toLowerCase() === "needs review" ||
          rawFreq.toLowerCase() === "unclear" ||
          rawFreq.toLowerCase() === "unreadable"
        ) {
          uncertainSet.add("frequencyAndDuration");
        }
        if (
          rawInstr.toLowerCase() === "needs review" ||
          rawInstr.toLowerCase() === "unclear" ||
          rawInstr.toLowerCase() === "unreadable"
        ) {
          uncertainSet.add("printedInstructions");
        }

        const uncertainFields = Array.from(uncertainSet);
        const flagged = Boolean(row.needsReview || uncertainFields.length > 0);
        const sanitizedLocation = sanitizeDocumentLocation(row.location, true);

        return {
          id: `rx-${index + 1}-${Date.now()}`,
          medicineAndStrength: uncertainSet.has("medicineAndStrength")
            ? "Needs review"
            : rawMed,
          doseOrPattern: uncertainSet.has("doseOrPattern")
            ? "Needs review"
            : rawDose,
          timing: uncertainSet.has("timing") ? "Needs review" : rawTiming,
          frequencyAndDuration: uncertainSet.has("frequencyAndDuration")
            ? "Needs review"
            : rawFreq,
          printedInstructions: uncertainSet.has("printedInstructions")
            ? "Needs review"
            : rawInstr,
          originalExtracted: {
            medicineAndStrength: rawMed,
            doseOrPattern: rawDose,
            timing: rawTiming,
            frequencyAndDuration: rawFreq,
            printedInstructions: rawInstr,
          },
          uncertainFields,
          needsReview: flagged,
          reviewReason:
            (row.reviewReason ?? "").trim() ||
            (flagged
              ? "Some text or shorthand was unclear. Please verify against your printed prescription before confirming this schedule."
              : ""),
          confirmed: !flagged,
          ...(sanitizedLocation ? { sourceLocation: sanitizedLocation } : {}),
        };
      });

      const rows = dedupeOverlappingLocations(rawRows);
      const cleanRxDate = (parsed.printedDocumentDate ?? "").trim();

  return {
    documentReadable: Boolean(parsed.documentReadable && rows.length > 0),
    documentNote: (parsed.documentNote ?? "").trim(),
    printedDocumentDate: isValidIsoDate(cleanRxDate) ? cleanRxDate : "",
    followUp: normalizeFollowUp(parsed.followUp),
    rows,
  };
}

async function executePrescriptionExplain(
  body: unknown,
  totalBudgetMs = 20000
) {
  const { rows } = (body ?? {}) as {
    rows?: Array<{
      id: string;
      medicineAndStrength?: string;
      doseOrPattern?: string;
      timing?: string;
      frequencyAndDuration?: string;
      printedInstructions?: string;
      needsReview?: boolean;
      confirmed?: boolean;
      sourceLocation?: RawLocationInput;
    }>;
  };

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new HttpInputError(400, "Please include at least one medicine row.");
  }

  const normalizedRows = rows.map((r) => {
    const med = (r.medicineAndStrength ?? "").trim() || "Needs review";
    const dose = (r.doseOrPattern ?? "").trim() || "Needs review";
    const timing = (r.timing ?? "").trim();
    const freq = (r.frequencyAndDuration ?? "").trim();
    const instr = (r.printedInstructions ?? "").trim();

    const hasReviewField =
      Boolean(r.needsReview) ||
      r.confirmed === false ||
      isNeedsReviewText(med) ||
      isNeedsReviewText(dose) ||
      timing.toLowerCase() === "needs review" ||
      freq.toLowerCase() === "needs review" ||
      instr.toLowerCase() === "needs review";

    return {
      id: r.id,
      medicineAndStrength: med,
      doseOrPattern: dose,
      timing,
      frequencyAndDuration: freq,
      printedInstructions: instr,
      isConfirmed: !hasReviewField,
      sourceLocation: sanitizeDocumentLocation(r.sourceLocation, false),
    };
  });

  const confirmedOnly = normalizedRows
    .filter((r) => r.isConfirmed)
    .map(({ sourceLocation: _loc, ...rest }) => rest);
  const ai = getAiClient();

  let aiRowsMap = new Map<
    string,
    {
      kannadaSummary: string;
      englishSummary: string;
      scheduleLabelKn: string;
      scheduleLabelEn: string;
    }
  >();
  let overallKannadaSummary = "";
  let overallKannadaSpeech = "";
  let overallEnglishSummary = "";

  if (confirmedOnly.length > 0) {
    const parsed = await generateJsonWithFallback<{
      rows?: Array<{
        id: string;
        kannadaSummary: string;
        englishSummary: string;
        scheduleLabelKn: string;
        scheduleLabelEn: string;
      }>;
      overallKannadaSummary?: string;
      overallKannadaSpeech?: string;
      overallEnglishSummary?: string;
    }>(ai, {
      totalBudgetMs,
      contents: JSON.stringify({
        confirmedMedicines: confirmedOnly,
        unconfirmedCount: normalizedRows.length - confirmedOnly.length,
      }),
      systemInstruction: [
        "You are SwasthyaVaani, a gentle patient communication helper for Kannada-speaking patients.",
        "Explain ONLY the confirmed, printed medicine instructions provided in JSON.",
        "STRICT SAFETY RULES:",
        "1. Keep printed dosage codes (such as '1-0-1', '1-0-0', '0-1-0', '5 ml') visible verbatim in both summaries and schedule labels.",
        "2. NEVER guess missing timing, food instructions, or durations that were not provided.",
        "3. NEVER diagnose medical conditions or state what disease a medicine treats.",
        "4. NEVER recommend changing a medicine, skipping a dose, increasing/decreasing a dose, or checking drug interactions.",
        "5. Use warm, simple everyday spoken-style Kannada (ಸರಳ ಕನ್ನಡ) for kannadaSummary, scheduleLabelKn, and overallKannadaSummary.",
        "6. For overallKannadaSpeech, write a natural 3 to 5 sentence spoken summary in pure Kannada script (spell out dosage patterns clearly in Kannada words while keeping the summary faithful to the printed instructions, mention if any lines still need review without reminders, and end by reminding the patient to ask their doctor or pharmacist if they have any questions).",
      ].join(" "),
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          rows: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                kannadaSummary: { type: Type.STRING },
                englishSummary: { type: Type.STRING },
                scheduleLabelKn: { type: Type.STRING },
                scheduleLabelEn: { type: Type.STRING },
              },
              required: [
                "id",
                "kannadaSummary",
                "englishSummary",
                "scheduleLabelKn",
                "scheduleLabelEn",
              ],
            },
          },
          overallKannadaSummary: { type: Type.STRING },
          overallKannadaSpeech: { type: Type.STRING },
          overallEnglishSummary: { type: Type.STRING },
        },
        required: [
          "rows",
          "overallKannadaSummary",
          "overallKannadaSpeech",
          "overallEnglishSummary",
        ],
      },
    });

        aiRowsMap = new Map((parsed.rows ?? []).map((item) => [item.id, item]));
        overallKannadaSummary = (parsed.overallKannadaSummary ?? "").trim();
        overallKannadaSpeech = (parsed.overallKannadaSpeech ?? "").trim();
        overallEnglishSummary = (parsed.overallEnglishSummary ?? "").trim();
      }

      const reminders: Array<{
        id: string;
        rowId: string;
        medicineAndStrength: string;
        doseOrPattern: string;
        timing: string;
        frequencyAndDuration: string;
        scheduleLabelKn: string;
        scheduleLabelEn: string;
      }> = [];

      let skippedForReviewCount = 0;

      const explainedRows = normalizedRows.map((row) => {
        if (!row.isConfirmed) {
          skippedForReviewCount += 1;
          return {
            id: row.id,
            medicineAndStrength: row.medicineAndStrength,
            doseOrPattern: row.doseOrPattern,
            timing: row.timing || "Needs review",
            frequencyAndDuration: row.frequencyAndDuration || "Needs review",
            printedInstructions: row.printedInstructions,
            status: "needs_review" as const,
            kannadaSummary: `${row.medicineAndStrength} ವಿವರಗಳಲ್ಲಿ ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ (Needs review). ಮುದ್ರಿತ ಚೀಟಿಯನ್ನು ನೋಡಿ ದೃಢಪಡಿಸುವವರೆಗೆ ಇದಕ್ಕೆ ಜ್ಞಾಪನೆ (reminder) ತಯಾರಿಸಲಾಗಿಲ್ಲ.`,
            englishSummary: `One or more fields for ${row.medicineAndStrength} are marked Needs review. No reminder was created until you confirm the printed instructions.`,
            ...(row.sourceLocation ? { sourceLocation: row.sourceLocation } : {}),
          };
        }

        const aiRow = aiRowsMap.get(row.id);
        reminders.push({
          id: `rem-${row.id}`,
          rowId: row.id,
          medicineAndStrength: row.medicineAndStrength,
          doseOrPattern: row.doseOrPattern,
          timing: row.timing || "As printed",
          frequencyAndDuration: row.frequencyAndDuration || "As printed",
          scheduleLabelKn: aiRow?.scheduleLabelKn || row.doseOrPattern,
          scheduleLabelEn: aiRow?.scheduleLabelEn || row.doseOrPattern,
        });

        return {
          id: row.id,
          medicineAndStrength: row.medicineAndStrength,
          doseOrPattern: row.doseOrPattern,
          timing: row.timing,
          frequencyAndDuration: row.frequencyAndDuration,
          printedInstructions: row.printedInstructions,
          status: "confirmed" as const,
          kannadaSummary:
            aiRow?.kannadaSummary ||
            `${row.medicineAndStrength} — ಪ್ರಮಾಣ: ${row.doseOrPattern}. ಮುದ್ರಿತ ಸೂಚನೆಯಂತೆ ತೆಗೆದುಕೊಳ್ಳಿ.`,
          englishSummary:
            aiRow?.englishSummary ||
            `${row.medicineAndStrength} — Dose: ${row.doseOrPattern}. Follow as printed on the prescription.`,
          ...(row.sourceLocation ? { sourceLocation: row.sourceLocation } : {}),
        };
      });

      const fallbackKnSummary =
        skippedForReviewCount > 0 && reminders.length === 0
          ? "ಎಲ್ಲಾ ಔಷಧಿ ಸಾಲುಗಳಿಗೆ ಪರಿಶೀಲನೆ ಅಗತ್ಯವಿರುವುದರಿಂದ ಯಾವುದೇ ಜ್ಞಾಪನೆಗಳನ್ನು ತಯಾರಿಸಲಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು ಹಿಂದಿನ ಹಂತದಲ್ಲಿ ವಿವರಗಳನ್ನು ದೃಢಪಡಿಸಿ."
          : "ದೃಢಪಡಿಸಿದ ಮುದ್ರಿತ ಸೂಚನೆಗಳ ಆಧಾರದ ಮೇಲೆ ವಿವರಣೆಯನ್ನು ನೀಡಲಾಗಿದೆ. ಸಂದೇಹವಿದ್ದರೆ ನಿಮ್ಮ ವೈದ್ಯರನ್ನು ಕೇಳಿ.";

      const fallbackEnSummary =
        skippedForReviewCount > 0 && reminders.length === 0
          ? "All medicine lines still need review, so no reminders were created yet. Please go back and confirm the printed details."
          : "This explanation uses only your confirmed printed instructions. Please consult your doctor or pharmacist for medical advice.";

  return {
    rows: explainedRows,
    reminders,
    skippedForReviewCount,
    overallKannadaSummary: overallKannadaSummary || fallbackKnSummary,
    overallKannadaSpeech:
      overallKannadaSpeech || overallKannadaSummary || fallbackKnSummary,
    overallEnglishSummary: overallEnglishSummary || fallbackEnSummary,
  };
}

type AiJobKind = "lab_extract" | "lab_explain" | "rx_extract" | "rx_explain";

interface AiJobEntry {
  status: "pending" | "done" | "error";
  createdAt: number;
  result?: unknown;
  error?: string;
  errorStatus?: number;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));
  app.use(express.urlencoded({ extended: false, limit: "64kb" }));

  const aiJobs = new Map<string, AiJobEntry>();

  const pruneOldJobs = () => {
    const cutoff = Date.now() - 10 * 60 * 1000;
    for (const [id, entry] of aiJobs.entries()) {
      if (entry.createdAt < cutoff) {
        aiJobs.delete(id);
      }
    }
  };

  const formatRouteError = (error: unknown) => {
    if (error instanceof HttpInputError) {
      return { status: error.status, message: error.message };
    }
    return formatGeminiError(error);
  };

  // Async background job endpoints so slow upstream model retries never hit HTTP proxy timeouts
  app.post("/api/jobs/:kind", (req, res) => {
    pruneOldJobs();
    const kind = req.params.kind as AiJobKind;
    const validKinds = new Set<AiJobKind>([
      "lab_extract",
      "lab_explain",
      "rx_extract",
      "rx_explain",
    ]);
    if (!validKinds.has(kind)) {
      res.status(400).json({ error: "Unsupported job type." });
      return;
    }

    const body = req.body as { imageBase64?: string; rows?: unknown[] } | undefined;
    if (kind === "lab_extract" || kind === "rx_extract") {
      if (!body?.imageBase64 || typeof body.imageBase64 !== "string") {
        res.status(400).json({ error: "No document image was provided." });
        return;
      }
    } else if (!Array.isArray(body?.rows) || body.rows.length === 0) {
      res.status(400).json({ error: "Please include at least one item row." });
      return;
    }

    const jobId = crypto.randomUUID();
    aiJobs.set(jobId, { status: "pending", createdAt: Date.now() });

    const run = () => {
      switch (kind) {
        case "lab_extract":
          return executeLabExtract(req.body, 105000);
        case "lab_explain":
          return executeLabExplain(req.body, 105000);
        case "rx_extract":
          return executePrescriptionExtract(req.body, 105000);
        case "rx_explain":
          return executePrescriptionExplain(req.body, 105000);
      }
    };

    void run()
      .then((result) => {
        aiJobs.set(jobId, {
          status: "done",
          createdAt: Date.now(),
          result,
        });
      })
      .catch((error) => {
        const formatted = formatRouteError(error);
        aiJobs.set(jobId, {
          status: "error",
          createdAt: Date.now(),
          error: formatted.message,
          errorStatus: formatted.status,
        });
      });

    res.setHeader("Cache-Control", "no-store");
    res.status(202).json({ jobId });
  });

  app.get("/api/jobs/:jobId", (req, res) => {
    pruneOldJobs();
    const jobId = (req.params.jobId ?? "").trim();
    const entry = aiJobs.get(jobId);
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    if (!entry) {
      res.status(404).json({ error: "Job expired or server restarted." });
      return;
    }
    if (entry.status === "pending") {
      res.json({ status: "pending" });
      return;
    }
    if (entry.status === "done") {
      res.json({ status: "done", result: entry.result });
      return;
    }
    res.json({
      status: "error",
      error: entry.error || "AI request failed.",
      errorStatus: entry.errorStatus || 500,
    });
  });

  // 1. Extract visible test rows from a lab report image (in memory only)
  app.post("/api/extract", async (req, res) => {
    try {
      res.json(await executeLabExtract(req.body, 20000));
    } catch (error) {
      const formatted = formatRouteError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Compare strictly against printed ranges and explain in simple Kannada + English
  app.post("/api/explain", async (req, res) => {
    try {
      res.json(await executeLabExplain(req.body, 20000));
    } catch (error) {
      const formatted = formatRouteError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Extract printed medicine rows from a prescription image (in memory only)
  app.post("/api/prescription/extract", async (req, res) => {
    try {
      res.json(await executePrescriptionExtract(req.body, 20000));
    } catch (error) {
      const formatted = formatRouteError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Explain confirmed prescription instructions in simple Kannada & create reminders ONLY for confirmed rows
  app.post("/api/prescription/explain", async (req, res) => {
    try {
      res.json(await executePrescriptionExplain(req.body, 20000));
    } catch (error) {
      const formatted = formatRouteError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 5. Generate spoken Kannada (or English) WAV audio via Gemini TTS
  app.post("/api/tts", async (req, res) => {
    try {
      const { text, language } = req.body as {
        text?: string;
        language?: "kn" | "en";
      };

      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "No text provided for audio playback." });
        return;
      }

      const ai = getTtsAiClient();
      const lang = language === "en" ? "en" : "kn";
      const now = Date.now();
      const readyTts = FREE_TTS_MODELS.filter((m) =>
        isModelAvailable(m.model, now)
      );
      const ttsCandidates = readyTts.length > 0 ? readyTts : FREE_TTS_MODELS;

      let base64Audio: string | undefined;
      let lastTtsError: unknown;

      for (let i = 0; i < ttsCandidates.length; i += 1) {
        const candidate = ttsCandidates[i];
        try {
          const response = await withTimeout(
            ai.models.generateContent({
              model: candidate.model,
              contents: [
                {
                  role: "user",
                  parts: [
                    candidate.supportsSpeechMetadata
                      ? {
                          text: text.trim(),
                          speechMetadata: {
                            style:
                              lang === "kn"
                                ? "Warm, calm, patient-friendly Kannada speaker explaining lab results clearly and gently"
                                : "Warm, calm, patient-friendly speaker explaining lab results clearly and gently",
                          },
                        }
                      : {
                          text: text.trim(),
                        },
                  ],
                },
              ],
              config: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: "Kore" },
                  },
                },
              },
            }),
            12000
          );

          const inlinePart = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
          const audioData = inlinePart?.data;
          if (audioData) {
            modelCooldownUntil.delete(candidate.model);
            const rawBuf = Buffer.from(audioData, "base64");
            const isAlreadyWav =
              rawBuf.length >= 12 &&
              rawBuf.subarray(0, 4).toString("ascii") === "RIFF" &&
              rawBuf.subarray(8, 12).toString("ascii") === "WAVE";

            if (isAlreadyWav) {
              base64Audio = audioData;
            } else {
              const rateMatch = inlinePart?.mimeType?.match(/rate=(\d+)/i);
              const chMatch = inlinePart?.mimeType?.match(/channels=(\d+)/i);
              const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000;
              const numChannels = chMatch ? Number(chMatch[1]) || 1 : 1;
              const bitsPerSample = 16;
              const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
              const blockAlign = (numChannels * bitsPerSample) / 8;

              const header = Buffer.alloc(44);
              header.write("RIFF", 0, "ascii");
              header.writeUInt32LE(36 + rawBuf.length, 4);
              header.write("WAVE", 8, "ascii");
              header.write("fmt ", 12, "ascii");
              header.writeUInt32LE(16, 16);
              header.writeUInt16LE(1, 20);
              header.writeUInt16LE(numChannels, 22);
              header.writeUInt32LE(sampleRate, 24);
              header.writeUInt32LE(byteRate, 28);
              header.writeUInt16LE(blockAlign, 32);
              header.writeUInt16LE(bitsPerSample, 34);
              header.write("data", 36, "ascii");
              header.writeUInt32LE(rawBuf.length, 40);

              base64Audio = Buffer.concat([header, rawBuf]).toString("base64");
            }
            break;
          }
          lastTtsError = new Error("503 UNAVAILABLE: Empty audio response.");
        } catch (err) {
          lastTtsError = err;
          const msg = err instanceof Error ? err.message : String(err);
          const shouldTryNext = recordModelFailure(candidate.model, msg);
          if (!shouldTryNext || i === ttsCandidates.length - 1) {
            throw err;
          }
        }
      }

      if (!base64Audio) {
        if (lastTtsError) {
          throw lastTtsError;
        }
        res.status(500).json({
          error: "Could not generate audio right now. Please try again.",
        });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  interface EphemeralIcsEntry {
    icsPayload: string;
    filename: string;
    expiresAt: number;
  }

  const ephemeralIcsStore = new Map<string, EphemeralIcsEntry>();

  const pruneExpiredIcsEntries = () => {
    const now = Date.now();
    for (const [token, entry] of ephemeralIcsStore.entries()) {
      if (entry.expiresAt <= now) {
        ephemeralIcsStore.delete(token);
      }
    }
    if (ephemeralIcsStore.size > 200) {
      const oldestKey = ephemeralIcsStore.keys().next().value;
      if (oldestKey) ephemeralIcsStore.delete(oldestKey);
    }
  };

  const buildValidatedIcsPayload = (rawBody: unknown):
    | { ok: true; icsPayload: string; filename: string }
    | { ok: false; error: string } => {
    const body = (rawBody ?? {}) as {
      title?: string;
      date?: string;
      time?: string;
      durationMinutes?: string | number;
      description?: string;
      uid?: string;
    };

    const title =
      typeof body.title === "string" ? body.title.trim().slice(0, 240) : "";
    const date = typeof body.date === "string" ? body.date.trim() : "";
    const time = typeof body.time === "string" ? body.time.trim() : "";

    if (!title) {
      return { ok: false, error: "Reminder title is required." };
    }

    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    const timeMatch = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(time);
    if (!dateMatch || !timeMatch) {
      return {
        ok: false,
        error: "Valid reminder date and time are required.",
      };
    }

    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);
    const hour = Number(timeMatch[1]);
    const minute = Number(timeMatch[2]);

    const dateCheck = new Date(Date.UTC(year, month - 1, day));
    if (
      month < 1 ||
      month > 12 ||
      day < 1 ||
      day > 31 ||
      dateCheck.getUTCFullYear() !== year ||
      dateCheck.getUTCMonth() !== month - 1 ||
      dateCheck.getUTCDate() !== day ||
      hour < 0 ||
      hour > 23 ||
      minute < 0 ||
      minute > 59
    ) {
      return { ok: false, error: "Invalid calendar date or time." };
    }

    const parsedDuration = Number(body.durationMinutes);
    const durationMinutes =
      Number.isFinite(parsedDuration) &&
      parsedDuration >= 5 &&
      parsedDuration <= 480
        ? Math.round(parsedDuration)
        : 30;

    const pad2 = (n: number) => String(n).padStart(2, "0");
    const startWallUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
    const endWallUtc = new Date(startWallUtc + durationMinutes * 60_000);
    const dtStartLocal = `${year}${pad2(month)}${pad2(day)}T${pad2(
      hour
    )}${pad2(minute)}00`;
    const dtEndLocal = `${endWallUtc.getUTCFullYear()}${pad2(
      endWallUtc.getUTCMonth() + 1
    )}${pad2(endWallUtc.getUTCDate())}T${pad2(endWallUtc.getUTCHours())}${pad2(
      endWallUtc.getUTCMinutes()
    )}00`;

    const now = new Date();
    const dtStamp = `${now.getUTCFullYear()}${pad2(
      now.getUTCMonth() + 1
    )}${pad2(now.getUTCDate())}T${pad2(now.getUTCHours())}${pad2(
      now.getUTCMinutes()
    )}${pad2(now.getUTCSeconds())}Z`;

    const rawDesc =
      typeof body.description === "string" && body.description.trim()
        ? body.description.trim().slice(0, 600)
        : `Follow-up reminder: ${title}`;

    const safeUid =
      typeof body.uid === "string" &&
      /^[a-zA-Z0-9._@-]{4,120}$/.test(body.uid.trim())
        ? body.uid.trim()
        : `swasthyavaani-followup-${date}-${pad2(hour)}${pad2(
            minute
          )}@swasthyavaani.local`;

    const escapeIcs = (value: string) =>
      value
        .replace(/\\/g, "\\\\")
        .replace(/\r\n|\r|\n/g, "\\n")
        .replace(/;/g, "\\;")
        .replace(/,/g, "\\,");

    const foldIcs = (line: string) => {
      if (Buffer.byteLength(line, "utf8") <= 75) return line;
      const chunks: string[] = [];
      let current = "";
      let currentBytes = 0;
      let maxBytes = 75;
      for (const ch of line) {
        const chBytes = Buffer.byteLength(ch, "utf8");
        if (currentBytes + chBytes > maxBytes && current.length > 0) {
          chunks.push(current);
          current = ch;
          currentBytes = chBytes;
          maxBytes = 74;
        } else {
          current += ch;
          currentBytes += chBytes;
        }
      }
      if (current.length > 0) chunks.push(current);
      return chunks.join("\r\n ");
    };

    const icsLines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//SwasthyaVaani//Follow-Up Reminder//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      `UID:${escapeIcs(safeUid)}`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${dtStartLocal}`,
      `DTEND:${dtEndLocal}`,
      `SUMMARY:${escapeIcs(title)}`,
      `DESCRIPTION:${escapeIcs(rawDesc)}`,
      "STATUS:CONFIRMED",
      "TRANSP:OPAQUE",
      "END:VEVENT",
      "END:VCALENDAR",
    ];

    return {
      ok: true,
      icsPayload: `${icsLines.map(foldIcs).join("\r\n")}\r\n`,
      filename: `swasthyavaani-followup-${date}.ics`,
    };
  };

  app.post("/api/calendar/prepare", (req, res) => {
    pruneExpiredIcsEntries();
    const built = buildValidatedIcsPayload(req.body);
    if (!built.ok) {
      res.status(400).json({ error: built.error });
      return;
    }

    const token = crypto.randomUUID();
    ephemeralIcsStore.set(token, {
      icsPayload: built.icsPayload,
      filename: built.filename,
      expiresAt: Date.now() + 2 * 60 * 1000,
    });

    res.setHeader("Cache-Control", "no-store");
    res.json({
      downloadUrl: `/api/calendar/ics/${token}`,
      filename: built.filename,
    });
  });

  app.get("/api/calendar/ics/:token", (req, res) => {
    pruneExpiredIcsEntries();
    const token = (req.params.token ?? "").trim();
    if (!/^[a-zA-Z0-9-]{8,64}$/.test(token)) {
      res.status(400).type("text/plain").send("Invalid download token.");
      return;
    }

    const entry = ephemeralIcsStore.get(token);
    if (!entry || entry.expiresAt <= Date.now()) {
      res
        .status(404)
        .type("text/plain")
        .send("Download link expired. Please return to SwasthyaVaani and select Add to Calendar again.");
      return;
    }

    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${entry.filename}"`
    );
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.status(200).send(entry.icsPayload);
  });

  app.post("/api/calendar/ics", (req, res) => {
    const built = buildValidatedIcsPayload(req.body);
    if (!built.ok) {
      res.status(400).type("text/plain").send(built.error);
      return;
    }

    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${built.filename}"`
    );
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.status(200).send(built.icsPayload);
  });

  app.all("/api/*", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });

  app.use(
    (
      err: Error,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith("/api/")) {
        res.status(500).json({
          error: err?.message || "Unexpected server error.",
        });
        return;
      }
      next(err);
    }
  );

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`SwasthyaVaani server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
