export type DemoStep = "upload" | "review" | "explain";

export type DocumentType = "lab_report" | "prescription";

export type DisplayLanguage = "kn" | "en";

export type ComparisonStatus =
  | "within_range"
  | "outside_range"
  | "below_range"
  | "above_range"
  | "needs_review";

export interface ExtractedLabRow {
  id: string;
  testName: string;
  value: string;
  unit: string;
  referenceRange: string;
  needsReview: boolean;
  reviewReason: string;
}

export interface ExplainedLabRow {
  id: string;
  testName: string;
  value: string;
  unit: string;
  referenceRange: string;
  status: ComparisonStatus;
  kannadaSummary: string;
  englishSummary: string;
}

export interface ExplanationResult {
  rows: ExplainedLabRow[];
  overallKannadaSummary: string;
  overallKannadaSpeech: string;
  overallEnglishSummary: string;
}

export type PrescriptionFieldKey =
  | "medicineAndStrength"
  | "doseOrPattern"
  | "timing"
  | "frequencyAndDuration"
  | "printedInstructions";

export interface PrescriptionFieldSnapshot {
  medicineAndStrength: string;
  doseOrPattern: string;
  timing: string;
  frequencyAndDuration: string;
  printedInstructions: string;
}

export interface ExtractedPrescriptionRow {
  id: string;
  medicineAndStrength: string;
  doseOrPattern: string;
  timing: string;
  frequencyAndDuration: string;
  printedInstructions: string;
  originalExtracted: PrescriptionFieldSnapshot;
  needsReview: boolean;
  reviewReason: string;
  uncertainFields: PrescriptionFieldKey[];
  confirmed: boolean;
}

export interface ExplainedPrescriptionRow {
  id: string;
  medicineAndStrength: string;
  doseOrPattern: string;
  timing: string;
  frequencyAndDuration: string;
  printedInstructions: string;
  status: "confirmed" | "needs_review";
  kannadaSummary: string;
  englishSummary: string;
}

export interface PrescriptionReminderItem {
  id: string;
  rowId: string;
  medicineAndStrength: string;
  doseOrPattern: string;
  timing: string;
  frequencyAndDuration: string;
  scheduleLabelKn: string;
  scheduleLabelEn: string;
}

export interface PrescriptionExplanationResult {
  rows: ExplainedPrescriptionRow[];
  reminders: PrescriptionReminderItem[];
  skippedForReviewCount: number;
  overallKannadaSummary: string;
  overallKannadaSpeech: string;
  overallEnglishSummary: string;
}
