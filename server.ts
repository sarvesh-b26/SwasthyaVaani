import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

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

interface LabRowInput {
  id: string;
  testName: string;
  value: string;
  unit: string;
  referenceRange: string;
  needsReview?: boolean;
  reviewReason?: string;
}

interface ExtractedRow {
  testName: string;
  value: string;
  unit: string;
  referenceRange: string;
  needsReview: boolean;
  reviewReason: string;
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

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const msg = error instanceof Error ? error.message : String(error);
      const isTransient =
        msg.includes("503") ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("ECONNRESET") ||
        msg.includes("ETIMEDOUT");
      if (!isTransient || attempt === maxAttempts) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

let skipHydrogenUntil = 0;

function withTimeout<T>(promise: Promise<T>, ms = 40000): Promise<T> {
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

async function generateTextWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: unknown;
    systemInstruction: string;
    responseSchema: unknown;
  }
) {
  const attempts: Array<{ model: string; withThinking: boolean }> =
    Date.now() < skipHydrogenUntil
      ? [
          { model: "gemini-3.1-flash-lite", withThinking: false },
          { model: "gemini-3.1-flash-lite", withThinking: false },
        ]
      : [
          { model: "gemini-3.1-flash-lite", withThinking: false },
          { model: "gemini-4-hydrogen", withThinking: true },
        ];

  let lastError: unknown;
  let retriedLiteAfterHydrogenQuota = false;

  for (let i = 0; i < attempts.length; i += 1) {
    const { model, withThinking } = attempts[i];
    try {
      return await withTimeout(
        ai.models.generateContent({
          model,
          contents: params.contents as Parameters<
            typeof ai.models.generateContent
          >[0]["contents"],
          config: {
            ...(withThinking
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction: params.systemInstruction,
            responseMimeType: "application/json",
            responseSchema: params.responseSchema as NonNullable<
              Parameters<typeof ai.models.generateContent>[0]["config"]
            >["responseSchema"],
          },
        }),
        40000
      );
    } catch (error) {
      lastError = error;
      const msg = error instanceof Error ? error.message : String(error);
      const isHydrogenDailyQuota =
        model === "gemini-4-hydrogen" &&
        (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) &&
        (msg.includes("per day") || msg.includes("free_tier_requests"));

      if (isHydrogenDailyQuota) {
        skipHydrogenUntil = Date.now() + parseRetryDelayMs(msg);
        if (!retriedLiteAfterHydrogenQuota) {
          retriedLiteAfterHydrogenQuota = true;
          attempts.push({ model: "gemini-3.1-flash-lite", withThinking: false });
        }
      }

      const isTransient =
        msg.includes("503") ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("429") ||
        msg.includes("RESOURCE_EXHAUSTED") ||
        msg.includes("ECONNRESET") ||
        msg.includes("ETIMEDOUT");

      if (!isTransient || i === attempts.length - 1) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 600));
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
    const isDailyLimit =
      parsedMessage.includes("per day") ||
      parsedMessage.includes("free_tier_requests");
    return {
      status: 429,
      message: isDailyLimit
        ? "Daily free-tier Gemini API request limit reached for this API key. Upgrading to a billing-enabled API key in Settings > Secrets increases your quota."
        : "Rate limit reached. Please wait a few seconds and try again.",
    };
  }
  if (raw.includes("503") || raw.includes("UNAVAILABLE")) {
    return {
      status: 500,
      message:
        "The AI service is temporarily busy. Please tap again in a few seconds.",
    };
  }
  return { status: 500, message: parsedMessage };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  // 1. Extract visible test rows from a lab report image (in memory only)
  app.post("/api/extract", async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
      };

      if (!imageBase64 || typeof imageBase64 !== "string") {
        res.status(400).json({ error: "No report image was provided." });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, "");
      const safeMime =
        mimeType && mimeType.startsWith("image/") ? mimeType : "image/png";

      const ai = getAiClient();

      const response = await generateTextWithFallback(ai, {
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
                },
                required: [
                  "testName",
                  "value",
                  "unit",
                  "referenceRange",
                  "needsReview",
                  "reviewReason",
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

      const parsed = JSON.parse((response.text ?? "{}").trim()) as {
        reportReadable?: boolean;
        documentNote?: string;
        printedDocumentDate?: string;
        followUp?: RawFollowUpInput;
        rows?: ExtractedRow[];
      };

      const rows = (parsed.rows ?? []).map((row, index) => {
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
        };
      });

      const cleanDocDate = (parsed.printedDocumentDate ?? "").trim();

      res.json({
        reportReadable: Boolean(parsed.reportReadable && rows.length > 0),
        documentNote: (parsed.documentNote ?? "").trim(),
        printedDocumentDate: isValidIsoDate(cleanDocDate) ? cleanDocDate : "",
        followUp: normalizeFollowUp(parsed.followUp),
        rows,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Compare strictly against printed ranges and explain in simple Kannada + English
  app.post("/api/explain", async (req, res) => {
    try {
      const { rows } = req.body as { rows?: LabRowInput[] };

      if (!Array.isArray(rows) || rows.length === 0) {
        res
          .status(400)
          .json({ error: "Please include at least one lab test row." });
        return;
      }

      const ai = getAiClient();

      const sanitizedRows = rows.map((r) => ({
        id: r.id,
        testName: (r.testName ?? "").trim() || "Needs review",
        value: (r.value ?? "").trim() || "Needs review",
        unit: (r.unit ?? "").trim(),
        referenceRange: (r.referenceRange ?? "").trim() || "Needs review",
      }));

      const response = await generateTextWithFallback(ai, {
        contents: JSON.stringify({ tests: sanitizedRows }),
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

      const parsed = JSON.parse((response.text ?? "{}").trim()) as {
        rows?: Array<{
          id: string;
          status: string;
          kannadaSummary: string;
          englishSummary: string;
        }>;
        overallKannadaSummary?: string;
        overallKannadaSpeech?: string;
        overallEnglishSummary?: string;
      };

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
          ...inputRow,
          status,
          kannadaSummary,
          englishSummary,
        };
      });

      res.json({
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
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Extract printed medicine rows from a prescription image (in memory only)
  app.post("/api/prescription/extract", async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
      };

      if (!imageBase64 || typeof imageBase64 !== "string") {
        res.status(400).json({ error: "No prescription image was provided." });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, "");
      const safeMime =
        mimeType && mimeType.startsWith("image/") ? mimeType : "image/png";

      const ai = getAiClient();

      const response = await generateTextWithFallback(ai, {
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

      const parsed = JSON.parse((response.text ?? "{}").trim()) as {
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
        }>;
      };

      const validFieldKeys = new Set([
        "medicineAndStrength",
        "doseOrPattern",
        "timing",
        "frequencyAndDuration",
        "printedInstructions",
      ]);

      const rows = (parsed.rows ?? []).map((row, index) => {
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
        };
      });

      const cleanRxDate = (parsed.printedDocumentDate ?? "").trim();

      res.json({
        documentReadable: Boolean(parsed.documentReadable && rows.length > 0),
        documentNote: (parsed.documentNote ?? "").trim(),
        printedDocumentDate: isValidIsoDate(cleanRxDate) ? cleanRxDate : "",
        followUp: normalizeFollowUp(parsed.followUp),
        rows,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Explain confirmed prescription instructions in simple Kannada & create reminders ONLY for confirmed rows
  app.post("/api/prescription/explain", async (req, res) => {
    try {
      const { rows } = req.body as {
        rows?: Array<{
          id: string;
          medicineAndStrength?: string;
          doseOrPattern?: string;
          timing?: string;
          frequencyAndDuration?: string;
          printedInstructions?: string;
          needsReview?: boolean;
          confirmed?: boolean;
        }>;
      };

      if (!Array.isArray(rows) || rows.length === 0) {
        res.status(400).json({
          error: "Please include at least one medicine row.",
        });
        return;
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
        };
      });

      const confirmedOnly = normalizedRows.filter((r) => r.isConfirmed);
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
        const response = await generateTextWithFallback(ai, {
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

        const parsed = JSON.parse((response.text ?? "{}").trim()) as {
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
        };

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

      res.json({
        rows: explainedRows,
        reminders,
        skippedForReviewCount,
        overallKannadaSummary: overallKannadaSummary || fallbackKnSummary,
        overallKannadaSpeech:
          overallKannadaSpeech || overallKannadaSummary || fallbackKnSummary,
        overallEnglishSummary: overallEnglishSummary || fallbackEnSummary,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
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

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: text.trim(),
                speechMetadata: {
                  style:
                    lang === "kn"
                      ? "Warm, calm, patient-friendly Kannada speaker explaining lab results clearly and gently"
                      : "Warm, calm, patient-friendly speaker explaining lab results clearly and gently",
                },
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
      }));

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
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
