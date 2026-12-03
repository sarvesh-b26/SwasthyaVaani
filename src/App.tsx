/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { ExplainStep } from "./components/ExplainStep";
import { PrescriptionExplainStep } from "./components/PrescriptionExplainStep";
import { PrescriptionReviewStep } from "./components/PrescriptionReviewStep";
import { ReviewStep } from "./components/ReviewStep";
import { StepHeader } from "./components/StepHeader";
import { UploadStep } from "./components/UploadStep";
import type {
  DemoStep,
  DisplayLanguage,
  DocumentType,
  ExplanationResult,
  ExtractedLabRow,
  ExtractedPrescriptionRow,
  PrescriptionExplanationResult,
  PrescriptionFieldKey,
} from "./types";
import { postJson } from "./utils/apiClient";
import {
  buildSamplePrescriptionExplanation,
  generateSamplePrescriptionImage,
  getSamplePrescriptionRows,
  type PrescriptionSamplePreset,
} from "./utils/samplePrescriptions";
import {
  buildSampleExplanation,
  generateSampleReportImage,
  getSampleExtractedRows,
  type SamplePreset,
} from "./utils/sampleReports";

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
      const maxDim = 1400;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      if (scale === 1 && dataUrl.length < 500_000) {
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
      const compressed = canvas.toDataURL("image/jpeg", 0.85);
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

  const resetSessionData = () => {
    setImageDataUrl(null);
    setLastUploadPayload(null);
    setSamplePreset(null);
    setIsFallbackExtract(false);
    setIsFallbackExplain(false);
    setExtractedRows([]);
    setExplanation(null);
    setPrescriptionRows([]);
    setPrescriptionExplanation(null);
    setDocumentNote(null);
    setErrorMessage(null);
    setIsExtracting(false);
    setIsExplaining(false);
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
    setStep("upload");
    setSamplePreset(activePreset);
    setIsFallbackExtract(false);
    setIsFallbackExplain(false);
    setImageDataUrl(dataUrl);
    setLastUploadPayload(activePreset ? null : { dataUrl, mimeType });
    setDocumentNote(null);
    setErrorMessage(null);
    setIsExtracting(true);
    setExplanation(null);
    setPrescriptionExplanation(null);

    try {
      if (targetType === "prescription") {
        const data = await postJson<{
          rows?: ExtractedPrescriptionRow[];
          documentNote?: string;
        }>("/api/prescription/extract", {
          imageBase64: dataUrl,
          mimeType,
        });

        setPrescriptionRows(data.rows ?? []);
        setDocumentNote(data.documentNote || null);
        setStep("review");
      } else {
        const data = await postJson<{
          rows?: ExtractedLabRow[];
          documentNote?: string;
        }>("/api/extract", {
          imageBase64: dataUrl,
          mimeType,
        });

        setExtractedRows(data.rows ?? []);
        setDocumentNote(data.documentNote || null);
        setStep("review");
      }
    } catch (err) {
      if (activePreset && isServiceBusyOrQuotaError(err)) {
        if (targetType === "prescription") {
          const rxPreset: PrescriptionSamplePreset =
            activePreset === "standard" ? "standard" : "unclear";
          setPrescriptionRows(getSamplePrescriptionRows(rxPreset));
        } else {
          setExtractedRows(getSampleExtractedRows(activePreset));
        }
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

  const handleSelectSample = async (preset: SamplePreset) => {
    try {
      if (documentType === "prescription") {
        const rxPreset: PrescriptionSamplePreset =
          preset === "standard" ? "standard" : "unclear";
        const sampleUrl = generateSamplePrescriptionImage(rxPreset);
        await runExtraction(sampleUrl, "image/png", preset, "prescription");
      } else {
        const sampleUrl = generateSampleReportImage(preset);
        await runExtraction(sampleUrl, "image/png", preset, "lab_report");
      }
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
        return {
          ...updated,
          needsReview: stillNeedsReview,
          reviewReason: stillNeedsReview ? row.reviewReason : "",
        };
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

        return {
          ...updated,
          needsReview: stillHasUncertain,
          confirmed: !stillHasUncertain,
          reviewReason: stillHasUncertain ? row.reviewReason : "",
        };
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
          "Added manually. Enter at least medicine name and dose pattern to confirm for reminders.",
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
    setIsExplaining(true);

    try {
      if (documentType === "prescription") {
        const data = await postJson<PrescriptionExplanationResult>(
          "/api/prescription/explain",
          {
            rows: prescriptionRows,
          }
        );

        setPrescriptionExplanation(data);
        setStep("explain");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        const data = await postJson<ExplanationResult>("/api/explain", {
          rows: extractedRows,
        });

        setExplanation(data);
        setStep("explain");
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (err) {
      if (samplePreset && isServiceBusyOrQuotaError(err)) {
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
    setStep("upload");
    resetSessionData();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const canNavigateReview =
    documentType === "prescription"
      ? prescriptionRows.length > 0 || imageDataUrl !== null
      : extractedRows.length > 0 || imageDataUrl !== null;

  const canNavigateExplain =
    documentType === "prescription"
      ? prescriptionExplanation !== null
      : explanation !== null;

  return (
    <div id="top" className="min-h-dvh flex flex-col text-[#0F2426]">
      <StepHeader
        currentStep={step}
        language={language}
        canNavigateReview={canNavigateReview}
        canNavigateExplain={canNavigateExplain}
        onNavigate={(target) => {
          setErrorMessage(null);
          setStep(target);
        }}
        onChangeLanguage={setLanguage}
        onReset={handleReset}
        isBusy={isExtracting || isExplaining}
      />

      <main className="flex-1">
        {step === "upload" && (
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
          />
        )}

        {step === "review" && documentType === "lab_report" && (
          <ReviewStep
            language={language}
            imageDataUrl={imageDataUrl}
            rows={extractedRows}
            documentNote={documentNote}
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

        {step === "review" && documentType === "prescription" && (
          <PrescriptionReviewStep
            language={language}
            imageDataUrl={imageDataUrl}
            rows={prescriptionRows}
            documentNote={documentNote}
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

        {step === "explain" &&
          documentType === "lab_report" &&
          explanation && (
            <ExplainStep
              explanation={explanation}
              language={language}
              isSampleMode={samplePreset !== null}
              isFallbackResult={isFallbackExplain}
              onBackToReview={() => setStep("review")}
              onStartOver={handleReset}
            />
          )}

        {step === "explain" &&
          documentType === "prescription" &&
          prescriptionExplanation && (
            <PrescriptionExplainStep
              explanation={prescriptionExplanation}
              language={language}
              isSampleMode={samplePreset !== null}
              isFallbackResult={isFallbackExplain}
              onBackToReview={() => setStep("review")}
              onStartOver={handleReset}
            />
          )}
      </main>
    </div>
  );
}
