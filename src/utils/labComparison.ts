import type { SavedDocumentHistoryItem } from "../types";

export type VisitCompareRowStatus =
  | "comparable"
  | "unit_missing"
  | "unit_mismatch"
  | "value_unclear";

export interface VisitComparisonRow {
  testName: string;
  earlierValue: string;
  earlierUnit: string;
  laterValue: string;
  laterUnit: string;
  status: VisitCompareRowStatus;
  deltaTextEn: string;
  deltaTextKn: string;
  direction: "higher" | "lower" | "unchanged" | "none";
}

export interface VisitComparisonResult {
  earlierDateLabel: string;
  laterDateLabel: string;
  matchedRows: VisitComparisonRow[];
  unmatchedCount: number;
}

function normalizeTestName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeUnit(unit: string): string {
  return unit.trim().toLowerCase().replace(/\s+/g, "");
}

function isMissingOrReview(text: string): boolean {
  const t = text.trim().toLowerCase();
  return (
    t === "" ||
    t === "needs review" ||
    t === "unreadable" ||
    t === "unclear" ||
    t === "n/a" ||
    t === "-"
  );
}

function parseNumeric(val: string): number | null {
  if (isMissingOrReview(val)) return null;
  const num = Number(val.replace(/,/g, "").trim());
  return Number.isFinite(num) ? num : null;
}

export function formatVisitDateLabel(item: SavedDocumentHistoryItem): string {
  if (item.printedDocumentDate && item.printedDocumentDate.trim()) {
    return `${item.printedDocumentDate.trim()} (Printed)`;
  }
  const d = new Date(item.uploadedAt);
  if (Number.isNaN(d.getTime())) return item.uploadedAt;
  return `${d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  })} (Uploaded)`;
}

function formatDelta(diff: number): string {
  const abs = Math.abs(diff);
  const rounded = Number.isInteger(abs) ? String(abs) : abs.toFixed(2).replace(/\.?0+$/, "");
  return rounded;
}

export function compareLabVisits(
  earlier: SavedDocumentHistoryItem,
  later: SavedDocumentHistoryItem
): VisitComparisonResult {
  const earlierRows = earlier.labExplanation?.rows ?? earlier.labRows ?? [];
  const laterRows = later.labExplanation?.rows ?? later.labRows ?? [];

  const earlierMap = new Map<
    string,
    { testName: string; value: string; unit: string }
  >();

  for (const row of earlierRows) {
    const key = normalizeTestName(row.testName);
    if (!key || isMissingOrReview(row.testName)) continue;
    if (!earlierMap.has(key)) {
      earlierMap.set(key, {
        testName: row.testName.trim(),
        value: row.value.trim(),
        unit: row.unit.trim(),
      });
    }
  }

  const matchedRows: VisitComparisonRow[] = [];
  const matchedKeys = new Set<string>();

  for (const lRow of laterRows) {
    const key = normalizeTestName(lRow.testName);
    if (!key || isMissingOrReview(lRow.testName)) continue;
    const eRow = earlierMap.get(key);
    if (!eRow) continue;

    matchedKeys.add(key);

    const eUnit = eRow.unit;
    const lUnit = lRow.unit.trim();
    const eVal = eRow.value;
    const lVal = lRow.value.trim();

    if (isMissingOrReview(eUnit) || isMissingOrReview(lUnit)) {
      matchedRows.push({
        testName: lRow.testName.trim(),
        earlierValue: eVal,
        earlierUnit: eUnit,
        laterValue: lVal,
        laterUnit: lUnit,
        status: "unit_missing",
        deltaTextEn: "Unit missing on one or both visits — cannot compare directly",
        deltaTextKn: "ಒಂದು ಅಥವಾ ಎರಡೂ ವರದಿಗಳಲ್ಲಿ ಘಟಕ (unit) ಇಲ್ಲ — ನೇರವಾಗಿ ಹೋಲಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ",
        direction: "none",
      });
      continue;
    }

    if (normalizeUnit(eUnit) !== normalizeUnit(lUnit)) {
      matchedRows.push({
        testName: lRow.testName.trim(),
        earlierValue: eVal,
        earlierUnit: eUnit,
        laterValue: lVal,
        laterUnit: lUnit,
        status: "unit_mismatch",
        deltaTextEn: `Different units (${eUnit} vs ${lUnit}) — cannot compare directly`,
        deltaTextKn: `ಬೇರೆ ಬೇರೆ ಘಟಕಗಳು (${eUnit} ಮತ್ತು ${lUnit}) — ನೇರವಾಗಿ ಹೋಲಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ`,
        direction: "none",
      });
      continue;
    }

    const eNum = parseNumeric(eVal);
    const lNum = parseNumeric(lVal);

    if (eNum === null || lNum === null) {
      matchedRows.push({
        testName: lRow.testName.trim(),
        earlierValue: eVal,
        earlierUnit: eUnit,
        laterValue: lVal,
        laterUnit: lUnit,
        status: "value_unclear",
        deltaTextEn: "Value unclear or non-numeric — needs review",
        deltaTextKn: "ಮೌಲ್ಯ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ — ಪರಿಶೀಲನೆ ಅಗತ್ಯವಿದೆ",
        direction: "none",
      });
      continue;
    }

    const diff = lNum - eNum;
    if (Math.abs(diff) < 1e-9) {
      matchedRows.push({
        testName: lRow.testName.trim(),
        earlierValue: eVal,
        earlierUnit: eUnit,
        laterValue: lVal,
        laterUnit: lUnit,
        status: "comparable",
        deltaTextEn: `Same printed value (0 ${lUnit} difference)`,
        deltaTextKn: `ಮುದ್ರಿತ ಮೌಲ್ಯದಲ್ಲಿ ಬದಲಾವಣೆ ಇಲ್ಲ (0 ${lUnit})`,
        direction: "unchanged",
      });
    } else if (diff > 0) {
      const amt = formatDelta(diff);
      matchedRows.push({
        testName: lRow.testName.trim(),
        earlierValue: eVal,
        earlierUnit: eUnit,
        laterValue: lVal,
        laterUnit: lUnit,
        status: "comparable",
        deltaTextEn: `Higher by ${amt} ${lUnit}`,
        deltaTextKn: `${amt} ${lUnit} ಹೆಚ್ಚು`,
        direction: "higher",
      });
    } else {
      const amt = formatDelta(diff);
      matchedRows.push({
        testName: lRow.testName.trim(),
        earlierValue: eVal,
        earlierUnit: eUnit,
        laterValue: lVal,
        laterUnit: lUnit,
        status: "comparable",
        deltaTextEn: `Lower by ${amt} ${lUnit}`,
        deltaTextKn: `${amt} ${lUnit} ಕಡಿಮೆ`,
        direction: "lower",
      });
    }
  }

  const allDistinctTests = new Set<string>();
  earlierRows.forEach((r) => {
    const k = normalizeTestName(r.testName);
    if (k && !isMissingOrReview(r.testName)) allDistinctTests.add(k);
  });
  laterRows.forEach((r) => {
    const k = normalizeTestName(r.testName);
    if (k && !isMissingOrReview(r.testName)) allDistinctTests.add(k);
  });

  return {
    earlierDateLabel: formatVisitDateLabel(earlier),
    laterDateLabel: formatVisitDateLabel(later),
    matchedRows,
    unmatchedCount: Math.max(0, allDistinctTests.size - matchedKeys.size),
  };
}
