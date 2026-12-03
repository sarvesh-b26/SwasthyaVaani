/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { ExplainStep } from "./components/ExplainStep";
import { HistoryView } from "./components/HistoryView";
import { PrescriptionExplainStep } from "./components/PrescriptionExplainStep";
import { PrescriptionReviewStep } from "./components/PrescriptionReviewStep";
import { PrivacyControlsView } from "./components/PrivacyControlsView";
import { RemindersView } from "./components/RemindersView";
import { ReviewStep } from "./components/ReviewStep";
import { StepHeader } from "./components/StepHeader";
import { UploadStep } from "./components/UploadStep";
import type {
  AppView,
  DemoStep,
  DisplayLanguage,
  DocumentType,
  ExplanationResult,
  ExtractedFollowUp,
  ExtractedLabRow,
  ExtractedPrescriptionRow,
  FollowUpReminder,
  PrescriptionExplanationResult,
  PrescriptionFieldKey,
  SavedDocumentHistoryItem,
} from "./types";
import { postAiJob } from "./utils/apiClient";
import {
  buildSamplePrescriptionExplanation,
  generateSamplePrescriptionImage,
  getSamplePrescriptionFollowUp,
  getSamplePrescriptionRows,
  type PrescriptionSamplePreset,
} from "./utils/samplePrescriptions";
import {
  buildSampleExplanation,
  generateSampleReportImage,
  getSampleExtractedRows,
  getSampleFollowUp,
  type SamplePreset,
} from "./utils/sampleReports";
import {
  deleteAllSavedData,
  deleteDocumentImage,
  loadDocumentImage,
  loadHistory,
  loadReminders,
  saveDocumentImage,
  saveHistory,
  saveReminders,
} from "./utils/storage";

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read image file."));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read selected file."));
    reader.readAsDataURL(file);
  });
}

function optimizeImageForUpload(
  dataUrl: string,
  mimeType: string
): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      if (scale === 1 && dataUrl.length < 350_000) {
        resolve({ dataUrl, mimeType });
        return;
      }

      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve({ dataUrl, mimeType });
        return;
      }
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const compressed = canvas.toDataURL("image/jpeg", 0.82);
      resolve({ dataUrl: compressed, mimeType: "image/jpeg" });
    };
    img.onerror = () => resolve({ dataUrl, mimeType });
    img.src = dataUrl;
  });
}

function isFieldMissing(val: string): boolean {
  const t = val.trim().toLowerCase();
  return t === "" || t === "needs review" || t === "unreadable";
}

function isPrescriptionFieldUncertain(val: string): boolean {
  const t = val.trim().toLowerCase();
  return t === "needs review" || t === "unreadable" || t === "unclear";
}

function shouldKeepSourceLocation(prevName: string, nextName: string): boolean {
  const prevClean = prevName.trim().toLowerCase();
  const nextClean = nextName.trim().toLowerCase();
  if (!nextClean) return false;
  if (!prevClean || prevClean === "needs review" || prevClean === "unreadable") {
    return true;
  }
  if (prevClean === nextClean) return true;
  const prevTokens = prevClean
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3);
  if (prevTokens.length === 0) return true;
  return prevTokens.some((token) => nextClean.includes(token));
}

function isServiceBusyOrQuotaError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("busy") ||
    msg.includes("quota") ||
    msg.includes("rate limit") ||
    msg.includes("too long") ||
    msg.includes("restarting") ||
    msg.includes("unavailable") ||
    msg.includes("503") ||
    msg.includes("429") ||
    msg.includes("500")
  );
}

export default function App() {
  const [appView, setAppView] = useState<AppView>("flow");
  const [documentType, setDocumentType] = useState<DocumentType>("lab_report");
  const [step, setStep] = useState<DemoStep>("upload");
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [lastUploadPayload, setLastUploadPayload] = useState<{
    dataUrl: string;
    mimeType: string;
  } | null>(null);
  const [samplePreset, setSamplePreset] = useState<SamplePreset | null>(null);
  const [isFallbackExtract, setIsFallbackExtract] = useState(false);
  const [isFallbackExplain, setIsFallbackExplain] = useState(false);

  // Follow-up & document date extracted from current document
  const [printedDocumentDate, setPrintedDocumentDate] = useState<string>("");
  const [followUp, setFollowUp] = useState<ExtractedFollowUp | null>(null);

  // Lab report state
  const [extractedRows, setExtractedRows] = useState<ExtractedLabRow[]>([]);
  const [explanation, setExplanation] = useState<ExplanationResult | null>(
    null
  );

  // Prescription state
  const [prescriptionRows, setPrescriptionRows] = useState<
    ExtractedPrescriptionRow[]
  >([]);
  const [prescriptionExplanation, setPrescriptionExplanation] =
    useState<PrescriptionExplanationResult | null>(null);

  const [documentNote, setDocumentNote] = useState<string | null>(null);
  const [language, setLanguage] = useState<DisplayLanguage>("kn");

  const [isExtracting, setIsExtracting] = useState(false);
  const [isExplaining, setIsExplaining] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Persisted on-device user data (only saved when user explicitly chooses)
  const [reminders, setReminders] = useState<FollowUpReminder[]>(() =>
    loadReminders()
  );
  const [historyItems, setHistoryItems] = useState<SavedDocumentHistoryItem[]>(
    () => loadHistory()
  );
  const [savedHistoryIdForSession, setSavedHistoryIdForSession] = useState<
    string | null
  >(null);
  const [reopenedHistoryItem, setReopenedHistoryItem] =
    useState<SavedDocumentHistoryItem | null>(null);
  const [reopenedImageUrl, setReopenedImageUrl] = useState<string | null>(null);

  const resetSessionData = () => {
    setImageDataUrl(null);
    setLastUploadPayload(null);
    setSamplePreset(null);
    setIsFallbackExtract(false);
    setIsFallbackExplain(false);
    setPrintedDocumentDate("");
    setFollowUp(null);
    setExtractedRows([]);
    setExplanation(null);
    setPrescriptionRows([]);
    setPrescriptionExplanation(null);
    setDocumentNote(null);
    setErrorMessage(null);
    setIsExtracting(false);
    setIsExplaining(false);
    setSavedHistoryIdForSession(null);
    setReopenedHistoryItem(null);
    setReopenedImageUrl(null);
  };

  const handleChangeDocumentType = (nextType: DocumentType) => {
    if (nextType === documentType) return;
    resetSessionData();
    setStep("upload");
    setDocumentType(nextType);
  };

  const runExtraction = async (
    dataUrl: string,
    mimeType: string,
    activePreset: SamplePreset | null,
    targetType: DocumentType
  ) => {
    setAppView("flow");
    setStep("upload");
    setSamplePreset(activePreset);
    setIsFallbackExtract(false);
    setIsFallbackExplain(false);
    setImageDataUrl(dataUrl);
    setLastUploadPayload(activePreset ? null : { dataUrl, mimeType });
    setDocumentNote(null);
    setPrintedDocumentDate("");
    setFollowUp(null);
    setErrorMessage(null);
    setIsExtracting(true);
    setExplanation(null);
    setPrescriptionExplanation(null);
    setSavedHistoryIdForSession(null);
    setReopenedHistoryItem(null);
    setReopenedImageUrl(null);

    const executeExtract = async () => {
      if (targetType === "prescription") {
        const data = await postAiJob<{
          rows?: ExtractedPrescriptionRow[];
          documentNote?: string;
          printedDocumentDate?: string;
          followUp?: ExtractedFollowUp;
        }>("rx_extract", {
          imageBase64: dataUrl,
          mimeType,
        });

        setPrescriptionRows(data.rows ?? []);
        setDocumentNote(data.documentNote || null);
        setPrintedDocumentDate(data.printedDocumentDate || "");
        setFollowUp(data.followUp ?? null);
        setStep("review");
      } else {
        const data = await postAiJob<{
          rows?: ExtractedLabRow[];
          documentNote?: string;
          printedDocumentDate?: string;
          followUp?: ExtractedFollowUp;
        }>("lab_extract", {
          imageBase64: dataUrl,
          mimeType,
        });

        setExtractedRows(data.rows ?? []);
        setDocumentNote(data.documentNote || null);
        setPrintedDocumentDate(data.printedDocumentDate || "");
        setFollowUp(data.followUp ?? null);
        setStep("review");
      }
    };

    try {
      await executeExtract();
    } catch (err) {
      if (activePreset && isServiceBusyOrQuotaError(err)) {
        if (targetType === "prescription") {
          const rxPreset: PrescriptionSamplePreset =
            activePreset === "standard" ? "standard" : "unclear";
          setPrescriptionRows(getSamplePrescriptionRows(rxPreset));
          setFollowUp(getSamplePrescriptionFollowUp(rxPreset));
        } else {
          setExtractedRows(getSampleExtractedRows(activePreset));
          setFollowUp(getSampleFollowUp(activePreset));
        }
        setPrintedDocumentDate("2026-12-03");
        setIsFallbackExtract(true);
        setStep("review");
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "The AI service could not read the uploaded document right now. Please try again."
        );
      }
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSelectFile = async (file: File) => {
    setErrorMessage(null);
    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please choose an image file (PNG, JPG, or WebP).");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setErrorMessage("Image is too large. Please use an image under 15 MB.");
      return;
    }

    try {
      const rawUrl = await fileToDataUrl(file);
      const optimized = await optimizeImageForUpload(rawUrl, file.type);
      await runExtraction(
        optimized.dataUrl,
        optimized.mimeType,
        null,
        documentType
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not open the selected file."
      );
    }
  };

  const handleRetryUpload = async () => {
    if (!lastUploadPayload) return;
    await runExtraction(
      lastUploadPayload.dataUrl,
      lastUploadPayload.mimeType,
      null,
      documentType
    );
  };

  const handleSelectSample = (preset: SamplePreset) => {
    try {
      setAppView("flow");
      setErrorMessage(null);
      setIsExtracting(false);
      setIsExplaining(false);
      setIsFallbackExtract(false);
      setIsFallbackExplain(false);
      setSamplePreset(preset);
      setLastUploadPayload(null);
      setDocumentNote(null);
      setExplanation(null);
      setPrescriptionExplanation(null);
      setSavedHistoryIdForSession(null);
      setReopenedHistoryItem(null);
      setReopenedImageUrl(null);
      setPrintedDocumentDate("2026-12-03");

      if (documentType === "prescription") {
        const rxPreset: PrescriptionSamplePreset =
          preset === "standard" ? "standard" : "unclear";
        const sampleUrl = generateSamplePrescriptionImage(rxPreset);
        setImageDataUrl(sampleUrl);
        setPrescriptionRows(getSamplePrescriptionRows(rxPreset));
        setFollowUp(getSamplePrescriptionFollowUp(rxPreset));
      } else {
        const sampleUrl = generateSampleReportImage(preset);
        setImageDataUrl(sampleUrl);
        setExtractedRows(getSampleExtractedRows(preset));
        setFollowUp(getSampleFollowUp(preset));
      }

      setStep("review");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not load sample document."
      );
    }
  };

  // Lab row handlers
  const handleUpdateRow = (
    id: string,
    field: "testName" | "value" | "unit" | "referenceRange",
    nextValue: string
  ) => {
    setExtractedRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const updated = { ...row, [field]: nextValue };
        const stillNeedsReview =
          isFieldMissing(updated.testName) ||
          isFieldMissing(updated.value) ||
          isFieldMissing(updated.referenceRange);
        const keepLoc =
          field !== "testName" ||
          shouldKeepSourceLocation(row.testName, nextValue);
        const nextRow: ExtractedLabRow = {
          ...updated,
          needsReview: stillNeedsReview,
          reviewReason: stillNeedsReview ? row.reviewReason : "",
        };
        if (!keepLoc) {
          delete nextRow.sourceLocation;
        }
        return nextRow;
      })
    );
  };

  const handleAddRow = () => {
    setExtractedRows((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        testName: "",
        value: "",
        unit: "",
        referenceRange: "",
        needsReview: true,
        reviewReason: "Added manually. Please fill in the printed details.",
      },
    ]);
  };

  const handleDeleteRow = (id: string) => {
    setExtractedRows((prev) => prev.filter((row) => row.id !== id));
  };

  // Prescription row handlers
  const handleUpdatePrescriptionRow = (
    id: string,
    field: PrescriptionFieldKey,
    nextValue: string
  ) => {
    setPrescriptionRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const updated = { ...row, [field]: nextValue };
        const stillHasUncertain =
          updated.medicineAndStrength.trim() === "" ||
          updated.doseOrPattern.trim() === "" ||
          isPrescriptionFieldUncertain(updated.medicineAndStrength) ||
          isPrescriptionFieldUncertain(updated.doseOrPattern) ||
          isPrescriptionFieldUncertain(updated.timing) ||
          isPrescriptionFieldUncertain(updated.frequencyAndDuration) ||
          isPrescriptionFieldUncertain(updated.printedInstructions);
        const keepLoc =
          field !== "medicineAndStrength" ||
          shouldKeepSourceLocation(row.medicineAndStrength, nextValue);

        const nextRow: ExtractedPrescriptionRow = {
          ...updated,
          needsReview: stillHasUncertain,
          confirmed: !stillHasUncertain,
          reviewReason: stillHasUncertain ? row.reviewReason : "",
        };
        if (!keepLoc) {
          delete nextRow.sourceLocation;
        }
        return nextRow;
      })
    );
  };

  const handleToggleConfirmPrescriptionRow = (id: string) => {
    setPrescriptionRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const nextConfirmed = !row.confirmed;
        return {
          ...row,
          confirmed: nextConfirmed,
          needsReview: !nextConfirmed,
        };
      })
    );
  };

  const handleAddPrescriptionRow = () => {
    setPrescriptionRows((prev) => [
      ...prev,
      {
        id: `rx-manual-${Date.now()}`,
        medicineAndStrength: "",
        doseOrPattern: "",
        timing: "",
        frequencyAndDuration: "",
        printedInstructions: "",
        originalExtracted: {
          medicineAndStrength: "",
          doseOrPattern: "",
          timing: "",
          frequencyAndDuration: "",
          printedInstructions: "",
        },
        uncertainFields: ["medicineAndStrength", "doseOrPattern"],
        needsReview: true,
        reviewReason:
          "Added manually. Enter at least medicine name and dose pattern to confirm for schedule.",
        confirmed: false,
      },
    ]);
  };

  const handleDeletePrescriptionRow = (id: string) => {
    setPrescriptionRows((prev) => prev.filter((row) => row.id !== id));
  };

  const handleContinueToExplain = async () => {
    setErrorMessage(null);
    setIsFallbackExplain(false);
    setSavedHistoryIdForSession(null);

    if (samplePreset !== null) {
      if (documentType === "prescription") {
        setPrescriptionExplanation(
          buildSamplePrescriptionExplanation(prescriptionRows)
        );
      } else {
        setExplanation(buildSampleExplanation(extractedRows));
      }
      setStep("explain");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setIsExplaining(true);

    try {
      if (documentType === "prescription") {
        const data = await postAiJob<PrescriptionExplanationResult>(
          "rx_explain",
          {
            rows: prescriptionRows,
          }
        );

        setPrescriptionExplanation(data);
        setStep("explain");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        const data = await postAiJob<ExplanationResult>("lab_explain", {
          rows: extractedRows,
        });

        setExplanation(data);
        setStep("explain");
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (err) {
      if (isServiceBusyOrQuotaError(err)) {
        if (documentType === "prescription") {
          setPrescriptionExplanation(
            buildSamplePrescriptionExplanation(prescriptionRows)
          );
        } else {
          setExplanation(buildSampleExplanation(extractedRows));
        }
        setIsFallbackExplain(true);
        setStep("explain");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "The AI service is temporarily busy. Please try again or use a sample."
        );
      }
    } finally {
      setIsExplaining(false);
    }
  };

  const handleReset = () => {
    setAppView("flow");
    setStep("upload");
    resetSessionData();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Follow-Up Reminder Handlers (only created/saved when user explicitly confirms)
  const handleCreateFollowUpReminder = (payload: {
    title: string;
    sourceInstruction: string;
    date: string;
    time: string;
    sourceDocumentType?: DocumentType;
  }) => {
    const now = new Date().toISOString();
    const newItem: FollowUpReminder = {
      id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: payload.title,
      sourceInstruction: payload.sourceInstruction,
      date: payload.date,
      time: payload.time,
      status: "active",
      sourceDocumentId:
        reopenedHistoryItem?.id ?? savedHistoryIdForSession ?? undefined,
      sourceDocumentType: payload.sourceDocumentType,
      sourceDocumentTitle: reopenedHistoryItem?.title,
      createdAt: now,
      updatedAt: now,
    };

    setReminders((prev) => {
      const next = [newItem, ...prev];
      saveReminders(next);
      return next;
    });
  };

  const handleUpdateReminder = (
    id: string,
    updates: { title: string; date: string; time: string }
  ) => {
    const now = new Date().toISOString();
    setReminders((prev) => {
      const next = prev.map((r) =>
        r.id === id ? { ...r, ...updates, updatedAt: now } : r
      );
      saveReminders(next);
      return next;
    });
  };

  const handleToggleDismissReminder = (id: string) => {
    const now = new Date().toISOString();
    setReminders((prev) => {
      const next = prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status:
                r.status === "active"
                  ? ("dismissed" as const)
                  : ("active" as const),
              updatedAt: now,
            }
          : r
      );
      saveReminders(next);
      return next;
    });
  };

  const handleDeleteReminder = (id: string) => {
    setReminders((prev) => {
      const next = prev.filter((r) => r.id !== id);
      saveReminders(next);
      return next;
    });
  };

  // Document History Handlers (explicit opt-in; original image only saved if user checked opt-in)
  const handleSaveToHistory = async (options: {
    title: string;
    printedDocumentDate: string;
    saveOriginalImage: boolean;
  }) => {
    const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    let imageSaved = false;
    if (options.saveOriginalImage && imageDataUrl) {
      imageSaved = await saveDocumentImage(id, imageDataUrl);
    }

    const entry: SavedDocumentHistoryItem = {
      id,
      documentType,
      title: options.title,
      uploadedAt: new Date().toISOString(),
      printedDocumentDate: options.printedDocumentDate || undefined,
      isSample: samplePreset !== null,
      hasSavedImage: imageSaved,
      documentNote,
      followUp,
      ...(documentType === "lab_report"
        ? {
            labRows: extractedRows,
            labExplanation: explanation ?? undefined,
          }
        : {
            prescriptionRows,
            prescriptionExplanation: prescriptionExplanation ?? undefined,
          }),
    };

    setHistoryItems((prev) => {
      const next = [entry, ...prev];
      saveHistory(next);
      return next;
    });
    setSavedHistoryIdForSession(id);
  };

  const handleReopenHistoryItem = async (item: SavedDocumentHistoryItem) => {
    resetSessionData();
    setDocumentType(item.documentType);
    setReopenedHistoryItem(item);
    setPrintedDocumentDate(item.printedDocumentDate || "");
    setFollowUp(item.followUp ?? null);
    setSamplePreset(item.isSample ? "standard" : null);

    if (item.documentType === "lab_report") {
      setExtractedRows(item.labRows ?? []);
      setExplanation(item.labExplanation ?? null);
    } else {
      setPrescriptionRows(item.prescriptionRows ?? []);
      setPrescriptionExplanation(item.prescriptionExplanation ?? null);
    }

    if (item.hasSavedImage) {
      const loadedImg = await loadDocumentImage(item.id);
      setReopenedImageUrl(loadedImg);
    }

    setAppView("flow");
    setStep("explain");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteHistoryItem = (id: string) => {
    void deleteDocumentImage(id);
    setHistoryItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveHistory(next);
      return next;
    });
    if (savedHistoryIdForSession === id) {
      setSavedHistoryIdForSession(null);
    }
    if (reopenedHistoryItem?.id === id) {
      setReopenedHistoryItem(null);
      setReopenedImageUrl(null);
    }
  };

  const handleDeleteSavedImageOnly = async (historyId: string) => {
    await deleteDocumentImage(historyId);
    setHistoryItems((prev) => {
      const next = prev.map((item) =>
        item.id === historyId ? { ...item, hasSavedImage: false } : item
      );
      saveHistory(next);
      return next;
    });
    if (reopenedHistoryItem?.id === historyId) {
      setReopenedImageUrl(null);
    }
  };

  const handleDeleteAllSavedData = async () => {
    await deleteAllSavedData();
    setReminders([]);
    setHistoryItems([]);
    setSavedHistoryIdForSession(null);
    setReopenedImageUrl(null);
    if (reopenedHistoryItem) {
      resetSessionData();
      setStep("upload");
    }
  };

  const canNavigateReview =
    !reopenedHistoryItem &&
    (documentType === "prescription"
      ? prescriptionRows.length > 0 || imageDataUrl !== null
      : extractedRows.length > 0 || imageDataUrl !== null);

  const canNavigateExplain =
    documentType === "prescription"
      ? prescriptionExplanation !== null
      : explanation !== null;

  const activeReminderCount = reminders.filter(
    (r) => r.status === "active"
  ).length;

  return (
    <div id="top" className="min-h-dvh flex flex-col text-[#0F2426]">
      <StepHeader
        appView={appView}
        currentStep={step}
        language={language}
        canNavigateReview={canNavigateReview}
        canNavigateExplain={canNavigateExplain}
        activeReminderCount={activeReminderCount}
        historyCount={historyItems.length}
        onChangeView={(view) => {
          setAppView(view);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onNavigate={(target) => {
          setAppView("flow");
          setErrorMessage(null);
          setStep(target);
        }}
        onChangeLanguage={setLanguage}
        onReset={handleReset}
        isBusy={isExtracting || isExplaining}
      />

      <main className="flex-1">
        {appView === "reminders" && (
          <RemindersView
            language={language}
            reminders={reminders}
            onCreateReminder={(payload) =>
              handleCreateFollowUpReminder({ ...payload })
            }
            onUpdateReminder={handleUpdateReminder}
            onToggleDismissReminder={handleToggleDismissReminder}
            onDeleteReminder={handleDeleteReminder}
            onBackToAnalyze={() => {
              setAppView("flow");
              setStep("upload");
            }}
          />
        )}

        {appView === "history" && (
          <HistoryView
            language={language}
            historyItems={historyItems}
            onReopenItem={handleReopenHistoryItem}
            onDeleteItem={handleDeleteHistoryItem}
            onGoToUpload={() => {
              setAppView("flow");
              setStep("upload");
            }}
          />
        )}

        {appView === "privacy" && (
          <PrivacyControlsView
            language={language}
            historyItems={historyItems}
            reminders={reminders}
            onDeleteHistoryItem={handleDeleteHistoryItem}
            onDeleteSavedImageOnly={handleDeleteSavedImageOnly}
            onDeleteReminder={handleDeleteReminder}
            onDeleteAllData={handleDeleteAllSavedData}
          />
        )}

        {appView === "flow" && step === "upload" && (
          <UploadStep
            documentType={documentType}
            language={language}
            imageDataUrl={imageDataUrl}
            canRetryUpload={lastUploadPayload !== null}
            isExtracting={isExtracting}
            errorMessage={errorMessage}
            onChangeDocumentType={handleChangeDocumentType}
            onSelectFile={handleSelectFile}
            onRetryUpload={handleRetryUpload}
            onSelectSample={handleSelectSample}
            onOpenPrivacy={() => setAppView("privacy")}
          />
        )}

        {appView === "flow" &&
          step === "review" &&
          documentType === "lab_report" && (
            <ReviewStep
              language={language}
              imageDataUrl={imageDataUrl}
              rows={extractedRows}
              documentNote={documentNote}
              isSampleMode={samplePreset !== null}
              isFallbackResult={isFallbackExtract}
              isExplaining={isExplaining}
              errorMessage={errorMessage}
              onUpdateRow={handleUpdateRow}
              onAddRow={handleAddRow}
              onDeleteRow={handleDeleteRow}
              onBack={() => {
                setErrorMessage(null);
                setStep("upload");
              }}
              onTrySample={() => handleSelectSample("standard")}
              onContinue={handleContinueToExplain}
            />
          )}

        {appView === "flow" &&
          step === "review" &&
          documentType === "prescription" && (
            <PrescriptionReviewStep
              language={language}
              imageDataUrl={imageDataUrl}
              rows={prescriptionRows}
              documentNote={documentNote}
              isSampleMode={samplePreset !== null}
              isFallbackResult={isFallbackExtract}
              isExplaining={isExplaining}
              errorMessage={errorMessage}
              onUpdateRow={handleUpdatePrescriptionRow}
              onToggleConfirmRow={handleToggleConfirmPrescriptionRow}
              onAddRow={handleAddPrescriptionRow}
              onDeleteRow={handleDeletePrescriptionRow}
              onBack={() => {
                setErrorMessage(null);
                setStep("upload");
              }}
              onTrySample={() => handleSelectSample("standard")}
              onContinue={handleContinueToExplain}
            />
          )}

        {appView === "flow" &&
          step === "explain" &&
          documentType === "lab_report" &&
          explanation && (
            <ExplainStep
              explanation={explanation}
              language={language}
              isSampleMode={samplePreset !== null}
              isFallbackResult={isFallbackExplain}
              followUp={followUp}
              printedDocumentDate={printedDocumentDate}
              canSaveOriginalImage={imageDataUrl !== null}
              documentImageUrl={imageDataUrl || reopenedImageUrl}
              isReopenedHistoryItem={reopenedHistoryItem !== null}
              reopenedTitle={reopenedHistoryItem?.title}
              reopenedUploadedAt={reopenedHistoryItem?.uploadedAt}
              reopenedImageUrl={reopenedImageUrl}
              alreadySavedHistoryId={savedHistoryIdForSession}
              onSaveFollowUpReminder={handleCreateFollowUpReminder}
              onSaveToHistory={handleSaveToHistory}
              onOpenReminders={() => setAppView("reminders")}
              onOpenHistory={() => setAppView("history")}
              onOpenPrivacy={() => setAppView("privacy")}
              onBackToReview={() => setStep("review")}
              onStartOver={handleReset}
            />
          )}

        {appView === "flow" &&
          step === "explain" &&
          documentType === "prescription" &&
          prescriptionExplanation && (
            <PrescriptionExplainStep
              explanation={prescriptionExplanation}
              language={language}
              isSampleMode={samplePreset !== null}
              isFallbackResult={isFallbackExplain}
              followUp={followUp}
              printedDocumentDate={printedDocumentDate}
              canSaveOriginalImage={imageDataUrl !== null}
              documentImageUrl={imageDataUrl || reopenedImageUrl}
              isReopenedHistoryItem={reopenedHistoryItem !== null}
              reopenedTitle={reopenedHistoryItem?.title}
              reopenedUploadedAt={reopenedHistoryItem?.uploadedAt}
              reopenedImageUrl={reopenedImageUrl}
              alreadySavedHistoryId={savedHistoryIdForSession}
              onSaveFollowUpReminder={handleCreateFollowUpReminder}
              onSaveToHistory={handleSaveToHistory}
              onOpenReminders={() => setAppView("reminders")}
              onOpenHistory={() => setAppView("history")}
              onOpenPrivacy={() => setAppView("privacy")}
              onBackToReview={() => setStep("review")}
              onStartOver={handleReset}
            />
          )}
      </main>
    </div>
  );
}
