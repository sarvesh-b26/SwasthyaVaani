import type {
  ExplainedPrescriptionRow,
  ExtractedFollowUp,
  ExtractedPrescriptionRow,
  PrescriptionExplanationResult,
  PrescriptionFieldKey,
  PrescriptionReminderItem,
} from "../types";

export type PrescriptionSamplePreset = "standard" | "unclear";

interface SamplePrescriptionSpec {
  medicineAndStrength: string;
  doseOrPattern: string;
  timing: string;
  frequencyAndDuration: string;
  printedInstructions: string;
  smudgeField?: PrescriptionFieldKey;
  rawPrintedNote?: string;
}

// 100% fictional prescription demo data (never derived from any real patient document)
const STANDARD_PRESCRIPTION_SPECS: SamplePrescriptionSpec[] = [
  {
    medicineAndStrength: "Tab. Paracetamol 500 mg",
    doseOrPattern: "1-0-1",
    timing: "After food",
    frequencyAndDuration: "Twice daily · 3 days",
    printedInstructions: "Take with a glass of water",
  },
  {
    medicineAndStrength: "Cap. Pantoprazole 40 mg",
    doseOrPattern: "1-0-0",
    timing: "Before breakfast",
    frequencyAndDuration: "Once daily · 5 days",
    printedInstructions: "Swallow whole, do not crush",
  },
  {
    medicineAndStrength: "Tab. Vitamin D3 1000 IU",
    doseOrPattern: "0-1-0",
    timing: "After lunch",
    frequencyAndDuration: "Once daily · 15 days",
    printedInstructions: "Continue as printed",
  },
];

const UNCLEAR_PRESCRIPTION_SPECS: SamplePrescriptionSpec[] = [
  {
    medicineAndStrength: "Tab. Metformin 500 mg",
    doseOrPattern: "1-0-1",
    timing: "After food",
    frequencyAndDuration: "Twice daily · 30 days",
    printedInstructions: "Take with meals",
  },
  {
    medicineAndStrength: "Tab. Cetirizine 10 mg",
    doseOrPattern: "Needs review",
    timing: "Needs review",
    frequencyAndDuration: "5 days",
    printedInstructions: "Printed code unclear (smudged)",
    smudgeField: "doseOrPattern",
    rawPrintedNote: "0-?-1 / smudged shorthand",
  },
  {
    medicineAndStrength: "Syp. Ambroxol 15 mg/5 ml",
    doseOrPattern: "5 ml · 1-0-1",
    timing: "After food",
    frequencyAndDuration: "Twice daily · 5 days",
    printedInstructions: "Shake bottle well before use",
  },
];

export function getSamplePrescriptionRows(
  preset: PrescriptionSamplePreset
): ExtractedPrescriptionRow[] {
  const specs =
    preset === "standard"
      ? STANDARD_PRESCRIPTION_SPECS
      : UNCLEAR_PRESCRIPTION_SPECS;

  // Deterministic canvas geometry from generateSamplePrescriptionImage (1040x1120):
  // table starts at y=386, each row height=165, inner padding 16px.
  return specs.map((spec, index) => {
    const isUnclear = preset === "unclear" && index === 1;
    const originalSnapshot = {
      medicineAndStrength: spec.medicineAndStrength,
      doseOrPattern: isUnclear
        ? spec.rawPrintedNote || "Unclear ink / shorthand"
        : spec.doseOrPattern,
      timing: isUnclear ? "Not clearly readable" : spec.timing,
      frequencyAndDuration: spec.frequencyAndDuration,
      printedInstructions: spec.printedInstructions,
    };

    const uncertainFields: PrescriptionFieldKey[] = isUnclear
      ? ["doseOrPattern", "timing"]
      : [];

    const yTop = 386 + index * 165 + 16;
    const yBottom = 386 + (index + 1) * 165 - 16;

    return {
      id: `rx-sample-${preset}-${index + 1}`,
      medicineAndStrength: spec.medicineAndStrength,
      doseOrPattern: spec.doseOrPattern,
      timing: spec.timing,
      frequencyAndDuration: spec.frequencyAndDuration,
      printedInstructions: spec.printedInstructions,
      originalExtracted: originalSnapshot,
      needsReview: isUnclear,
      reviewReason: isUnclear
        ? "Dose pattern and food timing are smudged on this line. Please check the printed prescription before confirming this schedule."
        : "",
      uncertainFields,
      confirmed: !isUnclear,
      sourceLocation: {
        ymin: Math.round((yTop / 1120) * 1000),
        xmin: Math.round((56 / 1040) * 1000),
        ymax: Math.round((yBottom / 1120) * 1000),
        xmax: Math.round((984 / 1040) * 1000),
      },
    };
  });
}

export function getSamplePrescriptionFollowUp(
  preset: PrescriptionSamplePreset
): ExtractedFollowUp {
  if (preset === "standard") {
    return {
      hasFollowUp: true,
      sourceInstruction:
        "Follow-up: Visit clinic with report on 2026-12-10 at 10:30 AM",
      printedDate: "2026-12-10",
      printedDateRaw: "2026-12-10",
      printedTime: "10:30",
      isUnclear: false,
      unclearReason: "",
    };
  }
  return {
    hasFollowUp: true,
    sourceInstruction: "Follow-up: Return for doctor review (date not stated)",
    printedDate: "",
    printedDateRaw: "",
    printedTime: "",
    isUnclear: true,
    unclearReason:
      "No specific calendar date or time is printed on this sample prescription. Please enter them manually before saving.",
  };
}

export function generateSamplePrescriptionImage(
  preset: PrescriptionSamplePreset
): string {
  const canvas = document.createElement("canvas");
  canvas.width = 1040;
  canvas.height = 1120;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not initialize canvas for sample prescription.");
  }

  // Paper background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle paper border
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  // Clinic header band (fictional)
  ctx.fillStyle = "#0F766E";
  ctx.fillRect(24, 24, canvas.width - 48, 118);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText("SYNTHETIC PRESCRIPTION (FICTIONAL DEMO)", 56, 76);

  ctx.font = "18px sans-serif";
  ctx.fillStyle = "#CCFBF1";
  ctx.fillText(
    "SwasthyaVaani Sample Health Clinic · Dr. A. Demo (Reg: DEMO-0000)",
    56,
    112
  );

  // Fictional patient header block
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(48, 164, canvas.width - 96, 86);
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(48, 164, canvas.width - 96, 86);

  ctx.fillStyle = "#334155";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText("Patient: Demo Patient (Synthetic)", 72, 200);
  ctx.fillText(
    preset === "standard"
      ? "Type: Printed Prescription Sample"
      : "Type: Sample With Unclear Line",
    72,
    230
  );
  ctx.font = "18px sans-serif";
  ctx.fillText("Date: 2026-12-03", 680, 200);
  ctx.fillText(
    preset === "standard" ? "Rx ID: RX-DEMO-1" : "Rx ID: RX-DEMO-2",
    680,
    230
  );

  // Rx symbol and section title
  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText("Rx  PRINTED MEDICINE INSTRUCTIONS", 48, 304);

  // Table Header
  const tableTop = 332;
  ctx.fillStyle = "#E2E8F0";
  ctx.fillRect(48, tableTop, canvas.width - 96, 54);

  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText("MEDICINE & STRENGTH", 64, tableTop + 34);
  ctx.fillText("DOSE PATTERN", 365, tableTop + 34);
  ctx.fillText("TIMING & DURATION", 545, tableTop + 34);
  ctx.fillText("INSTRUCTIONS", 790, tableTop + 34);

  const specs =
    preset === "standard"
      ? STANDARD_PRESCRIPTION_SPECS
      : UNCLEAR_PRESCRIPTION_SPECS;

  let y = tableTop + 54;
  const rowHeight = 165;

  specs.forEach((row, index) => {
    const isUnclear = preset === "unclear" && index === 1;
    ctx.fillStyle = index % 2 === 0 ? "#FFFFFF" : "#F8FAFC";
    ctx.fillRect(48, y, canvas.width - 96, rowHeight);

    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(48, y + rowHeight);
    ctx.lineTo(canvas.width - 48, y + rowHeight);
    ctx.stroke();

    // Medicine & strength
    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText(`${index + 1}) ${row.medicineAndStrength}`, 64, y + 66);

    // Dose pattern
    if (isUnclear) {
      ctx.fillStyle = "#64748B";
      ctx.font = "bold 20px monospace";
      ctx.fillText("0-?-1", 365, y + 66);

      ctx.fillStyle = "rgba(51, 65, 85, 0.78)";
      ctx.beginPath();
      ctx.ellipse(402, y + 60, 44, 15, -0.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#64748B";
      ctx.font = "15px sans-serif";
      ctx.fillText("(smudged)", 365, y + 102);
    } else {
      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 21px monospace";
      ctx.fillText(row.doseOrPattern, 365, y + 66);
    }

    // Timing & frequency/duration
    if (isUnclear) {
      ctx.fillStyle = "#64748B";
      ctx.font = "italic 17px sans-serif";
      ctx.fillText("[ink faded]", 545, y + 58);
      ctx.fillStyle = "#334155";
      ctx.font = "18px sans-serif";
      ctx.fillText(row.frequencyAndDuration, 545, y + 92);
    } else {
      ctx.fillStyle = "#0F172A";
      ctx.font = "600 18px sans-serif";
      ctx.fillText(row.timing, 545, y + 58);
      ctx.fillStyle = "#475569";
      ctx.font = "17px sans-serif";
      ctx.fillText(row.frequencyAndDuration, 545, y + 92);
    }

    // Printed instructions
    ctx.fillStyle = "#334155";
    ctx.font = "17px sans-serif";
    const words = (
      isUnclear ? "Check paper copy" : row.printedInstructions
    ).split(" ");
    let line = "";
    let lineY = y + 60;
    for (const word of words) {
      const testLine = line ? `${line} ${word}` : word;
      if (ctx.measureText(testLine).width > 180) {
        ctx.fillText(line, 790, lineY);
        line = word;
        lineY += 26;
      } else {
        line = testLine;
      }
    }
    if (line) {
      ctx.fillText(line, 790, lineY);
    }

    y += rowHeight;
  });

  // Follow-up instruction box on prescription sample
  ctx.fillStyle = "#F0FDFA";
  ctx.fillRect(48, 892, canvas.width - 96, 76);
  ctx.strokeStyle = "#99F6E4";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(48, 892, canvas.width - 96, 76);
  ctx.fillStyle = "#0F2426";
  ctx.font = "bold 19px sans-serif";
  ctx.fillText(
    preset === "standard"
      ? "Follow-up: Visit clinic with report on 2026-12-10 at 10:30 AM"
      : "Follow-up: Return for doctor review (date not stated)",
    64,
    937
  );

  // Footer
  ctx.fillStyle = "#64748B";
  ctx.font = "16px sans-serif";
  ctx.fillText(
    "Fictional sample prescription generated locally for SwasthyaVaani demonstration.",
    48,
    1005
  );
  ctx.fillText(
    "Do not change doses or stop medicines without consulting your doctor.",
    48,
    1035
  );

  return canvas.toDataURL("image/png");
}

function isNeedsReviewText(text: string | undefined): boolean {
  if (!text) return true;
  const t = text.trim().toLowerCase();
  return (
    t.length === 0 ||
    t === "needs review" ||
    t === "unreadable" ||
    t === "unclear" ||
    t === "not clearly readable"
  );
}

function buildScheduleLabels(
  doseOrPattern: string,
  timing: string
): { kn: string; en: string } {
  const codeMatch = doseOrPattern.match(/([012½]+)\s*-\s*([012½]+)\s*-\s*([012½]+)/);
  const partsKn: string[] = [];
  const partsEn: string[] = [];

  if (codeMatch) {
    if (codeMatch[1] !== "0") {
      partsKn.push("ಬೆಳಿಗ್ಗೆ");
      partsEn.push("Morning");
    }
    if (codeMatch[2] !== "0") {
      partsKn.push("ಮಧ್ಯಾಹ್ನ");
      partsEn.push("Afternoon");
    }
    if (codeMatch[3] !== "0") {
      partsKn.push("ರಾತ್ರಿ");
      partsEn.push("Night");
    }
  }

  const timeKn = partsKn.length > 0 ? partsKn.join(" · ") : "ಮುದ್ರಿತ ಸಮಯದಂತೆ";
  const timeEn = partsEn.length > 0 ? partsEn.join(" · ") : "As printed";
  const cleanTiming = timing.trim();

  if (cleanTiming && !isNeedsReviewText(cleanTiming)) {
    return {
      kn: `${timeKn} (${cleanTiming})`,
      en: `${timeEn} (${cleanTiming})`,
    };
  }
  return { kn: timeKn, en: timeEn };
}

export function buildSamplePrescriptionExplanation(
  rows: ExtractedPrescriptionRow[]
): PrescriptionExplanationResult {
  const reminders: PrescriptionReminderItem[] = [];
  let skippedForReviewCount = 0;

  const explainedRows: ExplainedPrescriptionRow[] = rows.map((row) => {
    const med = row.medicineAndStrength.trim() || "Needs review";
    const dose = row.doseOrPattern.trim() || "Needs review";
    const timing = row.timing.trim();
    const freq = row.frequencyAndDuration.trim();
    const instr = row.printedInstructions.trim();

    const hasUncertainCore =
      row.needsReview ||
      !row.confirmed ||
      isNeedsReviewText(med) ||
      isNeedsReviewText(dose) ||
      timing.toLowerCase() === "needs review" ||
      freq.toLowerCase() === "needs review" ||
      instr.toLowerCase() === "needs review";

    if (hasUncertainCore) {
      skippedForReviewCount += 1;
      return {
        id: row.id,
        medicineAndStrength: med,
        doseOrPattern: dose,
        timing: timing || "Needs review",
        frequencyAndDuration: freq || "Needs review",
        printedInstructions: instr,
        status: "needs_review",
        kannadaSummary: `${med} ವಿವರಗಳಲ್ಲಿ ಕೆಲವು ಅಂಶಗಳು ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ (Needs review). ದಯವಿಟ್ಟು ಮುದ್ರಿತ ಚೀಟಿಯನ್ನು ನೋಡಿ ದೃಢಪಡಿಸುವವರೆಗೆ ಇದಕ್ಕೆ ಜ್ಞಾಪನೆ (reminder) ಸೇರಿಸಲಾಗಿಲ್ಲ.`,
        englishSummary: `One or more fields for ${med} are marked Needs review. No reminder was created until you confirm the printed instructions.`,
        ...(row.sourceLocation ? { sourceLocation: row.sourceLocation } : {}),
      };
    }

    const schedule = buildScheduleLabels(dose, timing);
    reminders.push({
      id: `rem-${row.id}`,
      rowId: row.id,
      medicineAndStrength: med,
      doseOrPattern: dose,
      timing: timing || "As printed",
      frequencyAndDuration: freq || "As printed",
      scheduleLabelKn: schedule.kn,
      scheduleLabelEn: schedule.en,
    });

    const timingNoteKn = timing ? ` ಊಟದ ಸಮಯ: ${timing}.` : "";
    const freqNoteKn = freq ? ` ಅವಧಿ: ${freq}.` : "";
    const instrNoteKn = instr ? ` ಸೂಚನೆ: ${instr}.` : "";

    const timingNoteEn = timing ? ` Timing: ${timing}.` : "";
    const freqNoteEn = freq ? ` Schedule: ${freq}.` : "";
    const instrNoteEn = instr ? ` Instructions: ${instr}.` : "";

    return {
      id: row.id,
      medicineAndStrength: med,
      doseOrPattern: dose,
      timing,
      frequencyAndDuration: freq,
      printedInstructions: instr,
      status: "confirmed",
      kannadaSummary: `${med} — ಮುದ್ರಿತ ಪ್ರಮಾಣ: ${dose}.${timingNoteKn}${freqNoteKn}${instrNoteKn} ಚೀಟಿಯಲ್ಲಿ ಬರೆದಿರುವಂತೆ ತೆಗೆದುಕೊಳ್ಳಿ.`,
      englishSummary: `${med} — Printed dose: ${dose}.${timingNoteEn}${freqNoteEn}${instrNoteEn} Follow only as printed on the prescription.`,
      ...(row.sourceLocation ? { sourceLocation: row.sourceLocation } : {}),
    };
  });

  const confirmedCount = reminders.length;
  const knParts: string[] = [];
  const enParts: string[] = [];

  if (confirmedCount > 0) {
    knParts.push(
      `ದೃಢಪಡಿಸಿದ ${confirmedCount} ಔಷಧಿಗಳಿಗೆ ಮುದ್ರಿತ ಸೂಚನೆಯಂತೆ ಜ್ಞಾಪನೆ ಪಟ್ಟಿಯನ್ನು ತಯಾರಿಸಲಾಗಿದೆ.`
    );
    enParts.push(
      `Prepared reminders for ${confirmedCount} confirmed ${confirmedCount === 1 ? "medicine" : "medicines"} using only the printed instructions.`
    );
  }
  if (skippedForReviewCount > 0) {
    knParts.push(
      `${skippedForReviewCount} ಔಷಧಿಗಳಿಗೆ ಪರಿಶೀಲನೆ ಬಾಕಿ ಇರುವುದರಿಂದ ಜ್ಞಾಪನೆಗಳನ್ನು ಸೇರಿಸಲಾಗಿಲ್ಲ.`
    );
    enParts.push(
      `${skippedForReviewCount} ${skippedForReviewCount === 1 ? "line needs" : "lines need"} review and ${skippedForReviewCount === 1 ? "was" : "were"} excluded from reminders until confirmed.`
    );
  }

  knParts.push(
    "ಔಷಧಿ ಅಥವಾ ಪ್ರಮಾಣವನ್ನು ಬದಲಾಯಿಸುವ ಮೊದಲು ದಯವಿಟ್ಟು ನಿಮ್ಮ ವೈದ್ಯರನ್ನು ಕೇಳಿ."
  );
  enParts.push(
    "This summary repeats only the confirmed printed instructions and does not recommend dose changes or check interactions."
  );

  const speechLines = explainedRows.map((row) => row.kannadaSummary);
  speechLines.push(
    "ಯಾವುದೇ ಔಷಧಿ ಅಥವಾ ಪ್ರಮಾಣದ ಕುರಿತು ಸಂದೇಹವಿದ್ದರೆ ದಯವಿಟ್ಟು ನಿಮ್ಮ ವೈದ್ಯರನ್ನು ಕೇಳಿ."
  );

  return {
    rows: explainedRows,
    reminders,
    skippedForReviewCount,
    overallKannadaSummary: knParts.join(" "),
    overallKannadaSpeech: speechLines.join(" "),
    overallEnglishSummary: enParts.join(" "),
  };
}
