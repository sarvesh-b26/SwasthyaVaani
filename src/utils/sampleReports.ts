import type {
  ComparisonStatus,
  ExplainedLabRow,
  ExplanationResult,
  ExtractedFollowUp,
  ExtractedLabRow,
} from "../types";

export type SamplePreset = "standard" | "smudged";

interface SampleRowSpec {
  testName: string;
  value: string;
  unit: string;
  range: string;
  smudgeValue?: boolean;
}

const STANDARD_SAMPLE_ROWS: SampleRowSpec[] = [
  {
    testName: "Hemoglobin (Hb)",
    value: "10.8",
    unit: "g/dL",
    range: "12.0 - 15.5",
  },
  {
    testName: "Fasting Blood Glucose",
    value: "136",
    unit: "mg/dL",
    range: "70 - 100",
  },
  {
    testName: "Total Cholesterol",
    value: "178",
    unit: "mg/dL",
    range: "< 200",
  },
  {
    testName: "Platelet Count",
    value: "245000",
    unit: "/cumm",
    range: "150000 - 450000",
  },
];

const SMUDGED_SAMPLE_ROWS: SampleRowSpec[] = [
  {
    testName: "Fasting Blood Glucose",
    value: "94",
    unit: "mg/dL",
    range: "70 - 100",
  },
  {
    testName: "Hemoglobin (Hb)",
    value: "11.2",
    unit: "g/dL",
    range: "12.0 - 15.5",
    smudgeValue: true,
  },
  {
    testName: "TSH (Thyroid Stimulating)",
    value: "3.2",
    unit: "uIU/mL",
    range: "0.4 - 4.2",
  },
  {
    testName: "Serum Creatinine",
    value: "0.9",
    unit: "mg/dL",
    range: "0.6 - 1.2",
  },
];

export function getSampleExtractedRows(
  preset: SamplePreset
): ExtractedLabRow[] {
  const specs =
    preset === "standard" ? STANDARD_SAMPLE_ROWS : SMUDGED_SAMPLE_ROWS;

  // Deterministic canvas geometry from generateSampleReportImage (960x1080):
  // table starts at y=376, each row height=112, inner padding 12px.
  return specs.map((spec, index) => {
    const yTop = 376 + index * 112 + 12;
    const yBottom = 376 + (index + 1) * 112 - 12;

    return {
      id: `sample-${preset}-${index + 1}`,
      testName: spec.testName,
      value: spec.smudgeValue ? "Needs review" : spec.value,
      unit: spec.unit,
      referenceRange: spec.range,
      needsReview: Boolean(spec.smudgeValue),
      reviewReason: spec.smudgeValue
        ? "This value is smudged on the sample report. Please check the report image and enter the number, or leave it as Needs review."
        : "",
      sourceLocation: {
        ymin: Math.round((yTop / 1080) * 1000),
        xmin: Math.round((56 / 960) * 1000),
        ymax: Math.round((yBottom / 1080) * 1000),
        xmax: Math.round((904 / 960) * 1000),
      },
    };
  });
}

export function getSampleFollowUp(preset: SamplePreset): ExtractedFollowUp {
  if (preset === "standard") {
    return {
      hasFollowUp: true,
      sourceInstruction:
        "Follow-up: Repeat Hemoglobin & Fasting Glucose check on 2026-12-18 at 10:00 AM",
      printedDate: "2026-12-18",
      printedDateRaw: "2026-12-18",
      printedTime: "10:00",
      isUnclear: false,
      unclearReason: "",
    };
  }
  return {
    hasFollowUp: true,
    sourceInstruction: "Follow-up: Review after [smudged] weeks (date unclear)",
    printedDate: "",
    printedDateRaw: "",
    printedTime: "",
    isUnclear: true,
    unclearReason:
      "The follow-up date and time are unclear on the sample report. Please enter them manually before saving.",
  };
}

export function generateSampleReportImage(preset: SamplePreset): string {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not initialize canvas for sample report.");
  }

  // Paper background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle paper border
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  // Lab header band
  ctx.fillStyle = "#0F766E";
  ctx.fillRect(24, 24, canvas.width - 48, 110);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText("SYNTHETIC LAB REPORT (SAMPLE)", 56, 76);

  ctx.font = "18px sans-serif";
  ctx.fillStyle = "#CCFBF1";
  ctx.fillText(
    "SwasthyaVaani Demonstration Data · Not a Real Patient Report",
    56,
    110
  );

  // Sample metadata strip
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(48, 156, canvas.width - 96, 92);
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(48, 156, canvas.width - 96, 92);

  ctx.fillStyle = "#334155";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText("Patient: Synthetic Sample", 72, 194);
  ctx.fillText(
    preset === "standard"
      ? "Panel: Sample Routine Check"
      : "Panel: Sample With Unclear Value",
    72,
    226
  );
  ctx.font = "18px sans-serif";
  ctx.fillText("Date: 2026-12-03", 620, 194);
  ctx.fillText(
    preset === "standard" ? "Sample ID: DEMO-101" : "Sample ID: DEMO-102",
    620,
    226
  );

  // Section heading
  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("LABORATORY INVESTIGATION REPORT (SYNTHETIC)", 48, 296);

  // Table header
  const tableTop = 324;
  ctx.fillStyle = "#E2E8F0";
  ctx.fillRect(48, tableTop, canvas.width - 96, 52);

  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 19px sans-serif";
  ctx.fillText("TEST NAME", 68, tableTop + 33);
  ctx.fillText("OBSERVED VALUE", 400, tableTop + 33);
  ctx.fillText("UNITS", 600, tableTop + 33);
  ctx.fillText("BIO. REF. INTERVAL", 720, tableTop + 33);

  const rows =
    preset === "standard" ? STANDARD_SAMPLE_ROWS : SMUDGED_SAMPLE_ROWS;

  let y = tableTop + 52;
  const rowHeight = 112;

  rows.forEach((row, index) => {
    ctx.fillStyle = index % 2 === 0 ? "#FFFFFF" : "#F8FAFC";
    ctx.fillRect(48, y, canvas.width - 96, rowHeight);

    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(48, y + rowHeight);
    ctx.lineTo(canvas.width - 48, y + rowHeight);
    ctx.stroke();

    // Test Name
    ctx.fillStyle = "#0F172A";
    ctx.font = "600 20px sans-serif";
    ctx.fillText(row.testName, 68, y + 64);

    // Value (or smudged ink blot)
    if (row.smudgeValue) {
      ctx.fillStyle = "#94A3B8";
      ctx.font = "bold 22px monospace";
      ctx.fillText("??.?", 410, y + 64);

      ctx.fillStyle = "rgba(51, 65, 85, 0.78)";
      ctx.beginPath();
      ctx.ellipse(438, y + 58, 42, 16, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(15, 23, 42, 0.62)";
      ctx.beginPath();
      ctx.ellipse(455, y + 56, 26, 11, 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 22px monospace";
      ctx.fillText(row.value, 410, y + 64);
    }

    // Unit
    ctx.fillStyle = "#475569";
    ctx.font = "19px sans-serif";
    ctx.fillText(row.unit, 600, y + 64);

    // Reference Range
    ctx.fillStyle = "#334155";
    ctx.font = "19px monospace";
    ctx.fillText(row.range, 720, y + 64);

    y += rowHeight;
  });

  // Printed follow-up box on sample report
  ctx.fillStyle = "#F0FDFA";
  ctx.fillRect(48, 845, canvas.width - 96, 86);
  ctx.strokeStyle = "#99F6E4";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(48, 845, canvas.width - 96, 86);
  ctx.fillStyle = "#0F2426";
  ctx.font = "bold 19px sans-serif";
  ctx.fillText(
    preset === "standard"
      ? "Follow-up: Repeat Hemoglobin & Fasting Glucose check on 2026-12-18 at 10:00 AM"
      : "Follow-up: Review after [smudged] weeks (date unclear)",
    68,
    895
  );

  // Footer note on sample report
  ctx.fillStyle = "#64748B";
  ctx.font = "16px sans-serif";
  ctx.fillText(
    "Note: This is synthetic sample data generated locally for SwasthyaVaani demonstration.",
    48,
    980
  );
  ctx.fillText(
    "Always discuss real laboratory reports with a qualified doctor.",
    48,
    1010
  );

  return canvas.toDataURL("image/png");
}

function getKannadaTestLabel(testName: string): string {
  const lower = testName.toLowerCase();
  if (lower.includes("hemoglobin") || lower.includes("(hb)")) {
    return "ಹಿಮೋಗ್ಲೋಬಿನ್ (ರಕ್ತದ ಬಲ)";
  }
  if (lower.includes("glucose") || lower.includes("sugar")) {
    return "ರಕ್ತದ ಸಕ್ಕರೆ ಪ್ರಮಾಣ";
  }
  if (lower.includes("cholesterol")) {
    return "ಕೊಲೆಸ್ಟ್ರಾಲ್ ಪ್ರಮಾಣ";
  }
  if (lower.includes("platelet")) {
    return "ಪ್ಲೇಟ್‌ಲೆಟ್ ಸಂಖ್ಯೆ";
  }
  if (lower.includes("tsh") || lower.includes("thyroid")) {
    return "ಥೈರಾಯ್ಡ್ (TSH) ಪ್ರಮಾಣ";
  }
  if (lower.includes("creatinine")) {
    return "ಕ್ರಿಯೇಟಿನಿನ್ ಪ್ರಮಾಣ";
  }
  return testName;
}

function isNeedsReviewValue(text: string): boolean {
  const t = text.trim().toLowerCase();
  return (
    t.length === 0 ||
    t === "needs review" ||
    t === "unreadable" ||
    t === "n/a" ||
    t === "-" ||
    t === "--"
  );
}

function compareValueToPrintedRange(
  valueStr: string,
  rangeStr: string
): { status: ComparisonStatus; direction: "within" | "below" | "above" | "unknown" } {
  if (isNeedsReviewValue(valueStr) || isNeedsReviewValue(rangeStr)) {
    return { status: "needs_review", direction: "unknown" };
  }

  const numericValue = Number(valueStr.replace(/,/g, "").trim());
  if (!Number.isFinite(numericValue)) {
    return { status: "needs_review", direction: "unknown" };
  }

  const normalizedRange = rangeStr.replace(/,/g, "").trim();

  // Pattern 1: "min - max" or "min to max"
  const betweenMatch = normalizedRange.match(
    /^(-?\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(-?\d+(?:\.\d+)?)$/i
  );
  if (betweenMatch) {
    const min = Number(betweenMatch[1]);
    const max = Number(betweenMatch[2]);
    if (Number.isFinite(min) && Number.isFinite(max)) {
      if (numericValue < min) {
        return { status: "outside_range", direction: "below" };
      }
      if (numericValue > max) {
        return { status: "outside_range", direction: "above" };
      }
      return { status: "within_range", direction: "within" };
    }
  }

  // Pattern 2: "< max" or "<= max"
  const upperMatch = normalizedRange.match(/^(<=?)\s*(-?\d+(?:\.\d+)?)$/);
  if (upperMatch) {
    const inclusive = upperMatch[1] === "<=";
    const max = Number(upperMatch[2]);
    if (Number.isFinite(max)) {
      const ok = inclusive ? numericValue <= max : numericValue < max;
      return ok
        ? { status: "within_range", direction: "within" }
        : { status: "outside_range", direction: "above" };
    }
  }

  // Pattern 3: "> min" or ">= min"
  const lowerMatch = normalizedRange.match(/^(>=?)\s*(-?\d+(?:\.\d+)?)$/);
  if (lowerMatch) {
    const inclusive = lowerMatch[1] === ">=";
    const min = Number(lowerMatch[2]);
    if (Number.isFinite(min)) {
      const ok = inclusive ? numericValue >= min : numericValue > min;
      return ok
        ? { status: "within_range", direction: "within" }
        : { status: "outside_range", direction: "below" };
    }
  }

  return { status: "needs_review", direction: "unknown" };
}

export function buildSampleExplanation(
  rows: ExtractedLabRow[]
): ExplanationResult {
  const explainedRows: ExplainedLabRow[] = rows.map((row) => {
    const name = row.testName.trim() || "Needs review";
    const value = row.value.trim() || "Needs review";
    const unit = row.unit.trim();
    const referenceRange = row.referenceRange.trim() || "Needs review";

    if (isNeedsReviewValue(name)) {
      return {
        id: row.id,
        testName: name,
        value,
        unit,
        referenceRange,
        status: "needs_review",
        kannadaSummary:
          "ಈ ಪರೀಕ್ಷೆಯ ಹೆಸರು ಅಥವಾ ವಿವರಗಳು ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು ವರದಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.",
        englishSummary:
          "This test line needs review. Please check the printed sample report.",
        sourceLocation: row.sourceLocation,
      };
    }

    const comparison = compareValueToPrintedRange(value, referenceRange);
    const knLabel = getKannadaTestLabel(name);
    const valueWithUnit = unit ? `${value} ${unit}` : value;

    if (comparison.status === "needs_review") {
      return {
        id: row.id,
        testName: name,
        value,
        unit,
        referenceRange,
        status: "needs_review",
        kannadaSummary: `${knLabel} ಮೌಲ್ಯ ಅಥವಾ ವರದಿಯಲ್ಲಿರುವ ಸಾಮಾನ್ಯ ಮಿತಿ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು ಮುದ್ರಿತ ವರದಿಯನ್ನು ಪರಿಶೀಲಿಸಿ ಅಥವಾ ವೈದ್ಯರಿಗೆ ತೋರಿಸಿ.`,
        englishSummary: `The value or printed range for ${name} could not be checked clearly. Please verify it on the report or ask your doctor.`,
        sourceLocation: row.sourceLocation,
      };
    }

    if (comparison.status === "within_range") {
      return {
        id: row.id,
        testName: name,
        value,
        unit,
        referenceRange,
        status: "within_range",
        kannadaSummary: `${knLabel} ಫಲಿತಾಂಶ (${valueWithUnit}) ವರದಿಯಲ್ಲಿ ಮುದ್ರಿತವಾಗಿರುವ ಮಿತಿಯೊಳಗೆ (${referenceRange}) ಇದೆ.`,
        englishSummary: `${name} (${valueWithUnit}) is within the printed range (${referenceRange}) on this report.`,
        sourceLocation: row.sourceLocation,
      };
    }

    const directionEn =
      comparison.direction === "below" ? "below" : "above";
    const directionKn =
      comparison.direction === "below" ? "ಕಡಿಮೆ" : "ಹೆಚ್ಚು";

    return {
      id: row.id,
      testName: name,
      value,
      unit,
      referenceRange,
      status: "outside_range",
      kannadaSummary: `${knLabel} ಫಲಿತಾಂಶ (${valueWithUnit}) ವರದಿಯಲ್ಲಿ ಮುದ್ರಿತವಾಗಿರುವ ಮಿತಿಗಿಂತ (${referenceRange}) ${directionKn} ಇದೆ. ಇದರ ಅರ್ಥವನ್ನು ತಿಳಿಯಲು ವೈದ್ಯರಿಗೆ ತೋರಿಸಿ.`,
      englishSummary: `${name} (${valueWithUnit}) is ${directionEn} the printed range (${referenceRange}) on this report. Please share this result with your doctor.`,
      sourceLocation: row.sourceLocation,
    };
  });

  const withinCount = explainedRows.filter(
    (r) => r.status === "within_range"
  ).length;
  const outsideCount = explainedRows.filter(
    (r) => r.status === "outside_range"
  ).length;
  const reviewCount = explainedRows.filter(
    (r) => r.status === "needs_review"
  ).length;

  const knParts: string[] = [];
  const enParts: string[] = [];

  if (withinCount > 0) {
    knParts.push(`${withinCount} ಪರೀಕ್ಷೆಗಳು ಮುದ್ರಿತ ಮಿತಿಯೊಳಗೆ ಇವೆ.`);
    enParts.push(
      `${withinCount} ${withinCount === 1 ? "test is" : "tests are"} within the printed range.`
    );
  }
  if (outsideCount > 0) {
    knParts.push(`${outsideCount} ಪರೀಕ್ಷೆಗಳು ಮುದ್ರಿತ ಮಿತಿಯಿಂದ ಹೊರಗಿವೆ.`);
    enParts.push(
      `${outsideCount} ${outsideCount === 1 ? "test is" : "tests are"} outside the printed range.`
    );
  }
  if (reviewCount > 0) {
    knParts.push(
      `${reviewCount} ಪರೀಕ್ಷೆಗೆ ಪರಿಶೀಲನೆ ಅಗತ್ಯವಿದೆ ಏಕೆಂದರೆ ಮೌಲ್ಯ ಅಥವಾ ಮಿತಿ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ.`
    );
    enParts.push(
      `${reviewCount} ${reviewCount === 1 ? "test needs" : "tests need"} review because a value or range was unclear.`
    );
  }

  knParts.push("ಸಂಪೂರ್ಣ ವೈದ್ಯಕೀಯ ಸಲಹೆಗಾಗಿ ದಯವಿಟ್ಟು ನಿಮ್ಮ ವೈದ್ಯರನ್ನು ಭೇಟಿ ಮಾಡಿ.");
  enParts.push(
    "This summary compares numbers only against the ranges printed on the sample report. Please consult your doctor for medical advice."
  );

  const spokenSegments = explainedRows.map((row) => row.kannadaSummary);
  spokenSegments.push(
    "ದಯವಿಟ್ಟು ನಿಮ್ಮ ವರದಿಯನ್ನು ವೈದ್ಯರೊಂದಿಗೆ ತೋರಿಸಿ ಸೂಕ್ತ ಸಲಹೆ ಪಡೆಯಿರಿ."
  );

  return {
    rows: explainedRows,
    overallKannadaSummary: knParts.join(" "),
    overallKannadaSpeech: spokenSegments.join(" "),
    overallEnglishSummary: enParts.join(" "),
  };
}
