export type DemoStep = "upload" | "review" | "explain";

export type AppView = "flow" | "reminders" | "history" | "privacy";

export type DocumentType = "lab_report" | "prescription";

export type DisplayLanguage = "kn" | "en";

export type ComparisonStatus =
  | "within_range"
  | "outside_range"
  | "below_range"
  | "above_range"
  | "needs_review";

export interface ExtractedFollowUp {
  hasFollowUp: boolean;
  sourceInstruction: string;
  printedDate: string; // YYYY-MM-DD only if unambiguously printed, else ""
  printedDateRaw: string; // Exact date snippet as written, else ""
  printedTime: string; // HH:MM (24h) only if unambiguously printed, else ""
  isUnclear: boolean;
  unclearReason: string;
}

export interface DocumentTextLocation {
  ymin: number; // 0..1000 normalized top
  xmin: number; // 0..1000 normalized left
  ymax: number; // 0..1000 normalized bottom
  xmax: number; // 0..1000 normalized right
}

export interface ExtractedLabRow {
  id: string;
  testName: string;
  value: string;
  unit: string;
  referenceRange: string;
  needsReview: boolean;
  reviewReason: string;
  sourceLocation?: DocumentTextLocation;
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
  sourceLocation?: DocumentTextLocation;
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
  sourceLocation?: DocumentTextLocation;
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
  sourceLocation?: DocumentTextLocation;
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

export interface FollowUpReminder {
  id: string;
  title: string;
  sourceInstruction: string;
  date: string; // YYYY-MM-DD confirmed by user
  time: string; // HH:MM confirmed by user
  status: "active" | "dismissed";
  sourceDocumentId?: string;
  sourceDocumentType?: DocumentType;
  sourceDocumentTitle?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedDocumentHistoryItem {
  id: string;
  documentType: DocumentType;
  title: string;
  uploadedAt: string; // ISO timestamp of when document was processed/uploaded
  printedDocumentDate?: string; // Printed date on report/prescription if provided/confirmed
  isSample: boolean;
  hasSavedImage: boolean;
  documentNote?: string | null;
  followUp?: ExtractedFollowUp | null;
  labRows?: ExtractedLabRow[];
  labExplanation?: ExplanationResult;
  prescriptionRows?: ExtractedPrescriptionRow[];
  prescriptionExplanation?: PrescriptionExplanationResult;
}
