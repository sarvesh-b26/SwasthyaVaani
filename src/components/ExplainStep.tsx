import { useEffect, useMemo, useRef } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Square,
  Volume2,
} from "lucide-react";
import {
  type ReadAlongSegment,
  useReadAlongAudio,
} from "../hooks/useReadAlongAudio";
import type {
  ComparisonStatus,
  DisplayLanguage,
  DocumentType,
  ExplanationResult,
  ExtractedFollowUp,
} from "../types";
import { DocumentHighlightViewer } from "./DocumentHighlightViewer";
import { FollowUpReminderCard } from "./FollowUpReminderCard";
import { SaveHistoryCard } from "./SaveHistoryCard";

interface ExplainStepProps {
  explanation: ExplanationResult;
  language: DisplayLanguage;
  isSampleMode: boolean;
  isFallbackResult: boolean;
  followUp: ExtractedFollowUp | null;
  printedDocumentDate?: string;
  canSaveOriginalImage: boolean;
  documentImageUrl?: string | null;
  isReopenedHistoryItem: boolean;
  reopenedTitle?: string;
  reopenedUploadedAt?: string;
  reopenedImageUrl?: string | null;
  alreadySavedHistoryId: string | null;
  onSaveFollowUpReminder: (payload: {
    title: string;
    sourceInstruction: string;
    date: string;
    time: string;
    sourceDocumentType: DocumentType;
  }) => void;
  onSaveToHistory: (options: {
    title: string;
    printedDocumentDate: string;
    saveOriginalImage: boolean;
  }) => Promise<void> | void;
  onOpenReminders: () => void;
  onOpenHistory: () => void;
  onOpenPrivacy: () => void;
  onBackToReview: () => void;
  onStartOver: () => void;
}

function getStatusDisplay(status: ComparisonStatus, lang: DisplayLanguage) {
  switch (status) {
    case "within_range":
      return {
        label: lang === "kn" ? "ಸಾಮಾನ್ಯ ಮಿತಿಯೊಳಗೆ" : "Within printed range",
        className: "text-emerald-900 bg-emerald-50 border-emerald-200",
        Icon: CheckCircle2,
      };
    case "outside_range":
      return {
        label:
          lang === "kn" ? "ಮುದ್ರಿತ ಮಿತಿಯಿಂದ ಹೊರಗಿದೆ" : "Outside printed range",
        className: "text-amber-950 bg-amber-50 border-amber-300",
        Icon: AlertTriangle,
      };
    case "below_range":
      return {
        label:
          lang === "kn" ? "ಮುದ್ರಿತ ಮಿತಿಗಿಂತ ಕಡಿಮೆ" : "Outside printed range",
        className: "text-amber-950 bg-amber-50 border-amber-300",
        Icon: ArrowDown,
      };
    case "above_range":
      return {
        label:
          lang === "kn" ? "ಮುದ್ರಿತ ಮಿತಿಗಿಂತ ಹೆಚ್ಚು" : "Outside printed range",
        className: "text-amber-950 bg-amber-50 border-amber-300",
        Icon: ArrowUp,
      };
    case "needs_review":
    default:
      return {
        label: lang === "kn" ? "ಪರಿಶೀಲನೆ ಅಗತ್ಯವಿದೆ" : "Needs review",
        className: "text-rose-950 bg-rose-50 border-rose-300",
        Icon: AlertTriangle,
      };
  }
}

export function ExplainStep({
  explanation,
  language,
  isSampleMode,
  isFallbackResult,
  followUp,
  printedDocumentDate,
  canSaveOriginalImage,
  documentImageUrl,
  isReopenedHistoryItem,
  reopenedTitle,
  reopenedUploadedAt,
  reopenedImageUrl,
  alreadySavedHistoryId,
  onSaveFollowUpReminder,
  onSaveToHistory,
  onOpenReminders,
  onOpenHistory,
  onOpenPrivacy,
  onBackToReview,
  onStartOver,
}: ExplainStepProps) {
  const isKn = language === "kn";
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  const segments: ReadAlongSegment[] = useMemo(() => {
    const itemSegments: ReadAlongSegment[] = explanation.rows.map((row) => ({
      id: row.id,
      itemId: row.id,
      label: `${row.testName} (${row.value}${row.unit ? ` ${row.unit}` : ""})`,
      knText: row.kannadaSummary,
      enText: row.englishSummary,
    }));

    if (itemSegments.length > 0) {
      itemSegments.push({
        id: "__closing__",
        itemId: null,
        label: isKn ? "ವೈದ್ಯರ ಸಲಹೆ · Doctor Note" : "Doctor Consultation Note",
        knText:
          "ದಯವಿಟ್ಟು ಈ ವರದಿಯನ್ನು ನಿಮ್ಮ ವೈದ್ಯರೊಂದಿಗೆ ತೋರಿಸಿ ಸಂಪೂರ್ಣ ಸಲಹೆ ಪಡೆಯಿರಿ.",
        enText:
          "Please share and discuss these results with your doctor for medical guidance.",
      });
    }

    return itemSegments;
  }, [explanation.rows, isKn]);

  const {
    audioState,
    activeAudioLang,
    activeSegment,
    activeItemId,
    lastSpokenItemId,
    playbackMode,
    hasPlayed,
    audioError,
    itemSegmentsCount,
    activeItemPosition,
    playSingleItem,
    pause,
    resume,
    togglePlayPause,
    replay,
    stop,
  } = useReadAlongAudio({
    segments,
    displayLanguage: language,
  });

  // Gently keep the actively spoken card visible during full sequential playback
  useEffect(() => {
    if (!activeItemId || playbackMode !== "full") return;
    const el = cardRefs.current[activeItemId];
    if (!el) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "nearest",
    });
  }, [activeItemId, playbackMode]);

  const activeRow = useMemo(
    () => explanation.rows.find((r) => r.id === activeItemId) ?? null,
    [explanation.rows, activeItemId]
  );

  const handleItemTap = (rowId: string) => {
    if (activeItemId === rowId && audioState === "playing") {
      pause();
      return;
    }
    if (activeItemId === rowId && audioState === "paused") {
      void resume();
      return;
    }
    void playSingleItem(rowId);
  };

  const showSecondaryControls =
    hasPlayed ||
    audioState === "playing" ||
    audioState === "paused" ||
    audioState === "loading";

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-9">
      {/* Header Row */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-900/70">
            {isReopenedHistoryItem
              ? `Saved History Entry${reopenedTitle ? ` · ${reopenedTitle}` : ""}`
              : "Step 3 of 3 · Printed-Range Report Summary"}
          </p>
          <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-[#0F2426] leading-snug text-balance">
            {isKn
              ? "ನಿಮ್ಮ ವರದಿಯ ಸರಳ ವಿವರಣೆ"
              : "Simple Explanation of Your Report"}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            stop();
            onStartOver();
          }}
          className="self-start sm:self-auto min-h-[42px] px-4 py-2 rounded-xl bg-white/85 border border-teal-950/12 hover:bg-white text-sm font-medium text-[#0F2426] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>New Report</span>
        </button>
      </div>

      {isSampleMode && (
        <div
          role="status"
          className="mb-6 p-4 rounded-2xl bg-teal-50/90 border border-teal-200 text-slate-900 text-sm space-y-0.5"
        >
          <p className="font-semibold text-[#0B5E58]">
            Synthetic demo data — not a real patient report
          </p>
          <p className="text-xs text-slate-700">
            {isKn
              ? "ಕೃತಕ ಮಾದರಿ ವರದಿ — ಇದು ನಿಜವಾದ ರೋಗಿಯ ವರದಿಯಲ್ಲ. ಮುದ್ರಿತ ಮಿತಿಗಳ ಆಧಾರದ ಮೇಲೆ ಸರಳ ವಿವರಣೆಯನ್ನು ತೋರಿಸಲಾಗಿದೆ."
              : "Built-in synthetic report values and printed-range explanation are shown for demonstration."}
          </p>
        </div>
      )}

      {!isSampleMode && isFallbackResult && (
        <div
          role="status"
          className="mb-6 p-4 rounded-2xl bg-sky-50/90 border border-sky-200/90 text-slate-900 text-sm space-y-1"
        >
          <p className="font-semibold text-[#0F2426]">
            Fallback Demo Result · ತಾತ್ಕಾಲಿಕ ಡೆಮೊ ಫಲಿತಾಂಶ
          </p>
          <p className="text-slate-700">
            {isKn
              ? "AI ಸೇವೆ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲದ ಕಾರಣ ನಿಮ್ಮ ಪರಿಶೀಲಿಸಿದ ಮೌಲ್ಯಗಳ ಆಧಾರದ ಮೇಲೆ ತಾತ್ಕಾಲಿಕ ವಿವರಣೆಯನ್ನು ತೋರಿಸಲಾಗುತ್ತಿದೆ."
              : "The AI service is temporarily busy or over quota, so this fallback explanation based on your verified values is shown."}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[auto_1fr] gap-6 items-start">
        {/* Group A: Frosted Audio Controls & Original Document Viewer (top on mobile, top-left on desktop) */}
        <div className="lg:col-span-5 lg:col-start-1 lg:row-start-1 space-y-5">
          {/* Prominent Liquid-Glass Voice Playback Card */}
          <div className="glass-surface rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#0B5E58]/12 border border-[#0B5E58]/15 text-[#0B5E58] flex items-center justify-center shrink-0">
                <Volume2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-[#0F2426]">
                  ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿ · Listen Aloud
                </h2>
                <p className="text-sm text-slate-600 mt-0.5 leading-relaxed">
                  {isKn
                    ? "ಪ್ರತಿ ಪರೀಕ್ಷೆಯನ್ನು ಹೈಲೈಟ್ ಮಾಡುತ್ತಾ ಸರಳ ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿ. ಅಥವಾ ಯಾವುದೇ ಕಾರ್ಡ್ ಒತ್ತಿ."
                    : "Listen as each test highlights in sync, or tap any card to hear that test."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => void togglePlayPause("kn")}
                disabled={audioState === "loading" && activeAudioLang === "kn"}
                className="flex-1 min-w-[200px] min-h-[50px] px-4 py-3 rounded-xl bg-[#0B5E58] hover:bg-[#084A45] disabled:opacity-65 text-white text-sm sm:text-base font-semibold shadow-[0_6px_18px_-4px_rgba(11,94,88,0.45)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5E58]"
              >
                {audioState === "loading" && activeAudioLang === "kn" ? (
                  <>
                    <Loader2
                      className="w-5 h-5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>ಧ್ವನಿ ಸಿದ್ಧವಾಗುತ್ತಿದೆ...</span>
                  </>
                ) : audioState === "playing" && activeAudioLang === "kn" ? (
                  <>
                    <Pause className="w-5 h-5" aria-hidden="true" />
                    <span>ನಿಲ್ಲಿಸಿ · Pause</span>
                  </>
                ) : audioState === "paused" && activeAudioLang === "kn" ? (
                  <>
                    <Play className="w-5 h-5" aria-hidden="true" />
                    <span>ಮುಂದುವರಿಸಿ · Resume</span>
                  </>
                ) : (
                  <>
                    <Play className="w-5 h-5" aria-hidden="true" />
                    <span>ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿ · Play Kannada</span>
                  </>
                )}
              </button>

              {showSecondaryControls && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void replay(activeAudioLang)}
                    disabled={audioState === "loading"}
                    className="min-h-[50px] px-3.5 py-2.5 rounded-xl bg-white/90 border border-teal-950/15 hover:bg-white disabled:opacity-60 text-sm font-semibold text-[#0F2426] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    aria-label={isKn ? "ಮತ್ತೆ ಕೇಳಿ · Replay" : "Replay"}
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Replay</span>
                  </button>

                  <button
                    type="button"
                    onClick={stop}
                    className="min-h-[50px] px-3.5 py-2.5 rounded-xl bg-white/90 border border-teal-950/15 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-900 text-sm font-semibold text-[#0F2426] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    aria-label={isKn ? "ಸಂಪೂರ್ಣ ನಿಲ್ಲಿಸಿ · Stop" : "Stop audio"}
                  >
                    <Square className="w-4 h-4" aria-hidden="true" />
                    <span>Stop</span>
                  </button>
                </div>
              )}
            </div>

            {!isKn && (
              <button
                type="button"
                onClick={() => void togglePlayPause("en")}
                disabled={audioState === "loading" && activeAudioLang === "en"}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-teal-950/15 bg-white/90 hover:bg-white text-sm font-medium text-[#0F2426] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Volume2 className="w-4 h-4 text-[#0B5E58]" aria-hidden="true" />
                <span>
                  {audioState === "loading" && activeAudioLang === "en"
                    ? "Preparing English Audio..."
                    : audioState === "playing" && activeAudioLang === "en"
                      ? "Pause English Read-Along"
                      : audioState === "paused" && activeAudioLang === "en"
                        ? "Resume English Read-Along"
                        : "Play English Read-Along"}
                </span>
              </button>
            )}

            {/* Live Read-Along Status Strip */}
            {(audioState === "playing" ||
              audioState === "paused" ||
              audioState === "loading") &&
              activeSegment && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-xl bg-white/90 border border-[#0B5E58]/20 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[#0B5E58]">
                      {audioState === "paused"
                        ? isKn
                          ? "ವಿರಾಮಗೊಳಿಸಲಾಗಿದೆ"
                          : "Paused"
                        : audioState === "loading"
                          ? isKn
                            ? "ಸಿದ್ಧವಾಗುತ್ತಿದೆ"
                            : "Loading"
                          : isKn
                            ? "ಈಗ ಓದುತ್ತಿರುವುದು"
                            : "Now reading"}
                    </span>
                    <span className="text-slate-700 ml-1.5 truncate">
                      {activeSegment.label}
                    </span>
                  </div>
                  {activeItemPosition !== null && (
                    <span className="font-mono-tabular text-[11px] font-semibold text-slate-600 shrink-0">
                      {activeItemPosition} / {itemSegmentsCount}
                    </span>
                  )}
                </div>
              )}

            {audioError && (
              <p
                role="alert"
                className="text-xs text-rose-900 bg-rose-50 border border-rose-200 rounded-xl p-3"
              >
                {audioError}
              </p>
            )}
          </div>

          {/* Original Document Image Beside Explanation (highlights ONLY when location is reliable) */}
          {documentImageUrl && (
            <DocumentHighlightViewer
              imageUrl={documentImageUrl}
              documentType="lab_report"
              language={language}
              activeItemLabel={
                activeRow
                  ? `${activeRow.testName} (${activeRow.value}${
                      activeRow.unit ? ` ${activeRow.unit}` : ""
                    })`
                  : null
              }
              activeLocation={activeRow?.sourceLocation}
              isItemActive={Boolean(
                activeRow &&
                  (audioState === "playing" ||
                    audioState === "paused" ||
                    audioState === "loading")
              )}
              audioState={audioState}
            />
          )}
        </div>

        {/* Group B: Easy-to-Scan Lab Result Cards with Synchronized Read-Along Highlight */}
        <div className="lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:row-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <h2 className="text-base font-semibold text-[#0F2426]">
                {isKn ? "ಪ್ರತಿ ಪರೀಕ್ಷೆಯ ವಿವರ" : "Test-by-Test Comparison"}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {isKn
                  ? "ಯಾವುದೇ ಪರೀಕ್ಷೆಯನ್ನು ಕೇಳಲು ಮತ್ತು ಹೈಲೈಟ್ ಮಾಡಲು ಕಾರ್ಡ್ ಒತ್ತಿ."
                  : "Tap any item card to hear it read aloud and highlighted."}
              </p>
            </div>
            <span className="text-xs font-medium text-slate-600">
              {explanation.rows.length}{" "}
              {explanation.rows.length === 1 ? "test" : "tests"} checked
            </span>
          </div>

          {explanation.rows.map((row) => {
            const statusUI = getStatusDisplay(row.status, language);
            const StatusIcon = statusUI.Icon;
            const isActive = activeItemId === row.id;
            const isPausedHere = isActive && audioState === "paused";
            const isPlayingHere = isActive && audioState === "playing";
            const isLoadingHere = isActive && audioState === "loading";
            const isLastRead =
              !activeItemId &&
              audioState === "idle" &&
              lastSpokenItemId === row.id;

            return (
              <article
                key={row.id}
                ref={(el) => {
                  cardRefs.current[row.id] = el;
                }}
                onClick={() => handleItemTap(row.id)}
                className={`medical-surface rounded-2xl p-5 space-y-4 cursor-pointer transition-all ${
                  isActive
                    ? "ring-2 ring-[#0B5E58] bg-teal-50/45 shadow-[0_12px_28px_-10px_rgba(11,94,88,0.28)]"
                    : isLastRead
                      ? "ring-1 ring-[#0B5E58]/40 bg-teal-50/20"
                      : "hover:border-[#0B5E58]/30"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    {(isActive || isLastRead) && (
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0B5E58]">
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {isLoadingHere
                            ? isKn
                              ? "ಧ್ವನಿ ಸಿದ್ಧವಾಗುತ್ತಿದೆ..."
                              : "Preparing audio..."
                            : isPausedHere
                              ? isKn
                                ? "ವಿರಾಮಗೊಳಿಸಲಾಗಿದೆ"
                                : "Paused"
                              : isPlayingHere
                                ? isKn
                                  ? "ಈಗ ಓದುತ್ತಿದೆ"
                                  : "Now speaking"
                                : isKn
                                  ? "ಕೊನೆಯದಾಗಿ ಓದಿದ್ದು"
                                  : "Last read"}
                        </span>
                      </div>
                    )}
                    <h3
                      className={`text-base sm:text-lg font-semibold ${
                        isActive ? "text-[#084A45]" : "text-[#0F2426]"
                      }`}
                    >
                      {row.testName}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap ${statusUI.className}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{statusUI.label}</span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleItemTap(row.id);
                      }}
                      aria-pressed={isActive}
                      aria-label={
                        isPlayingHere
                          ? `Pause ${row.testName}`
                          : isPausedHere
                            ? `Resume ${row.testName}`
                            : `Listen to ${row.testName}`
                      }
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        isActive
                          ? "bg-[#0B5E58] border-[#0B5E58] text-white"
                          : "bg-white border-teal-950/15 hover:bg-teal-50/70 text-[#0B5E58]"
                      }`}
                    >
                      {isLoadingHere ? (
                        <Loader2
                          className="w-3.5 h-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : isPlayingHere ? (
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : isPausedHere ? (
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {isPlayingHere
                          ? isKn
                            ? "ನಿಲ್ಲಿಸಿ"
                            : "Pause"
                          : isPausedHere
                            ? isKn
                              ? "ಮುಂದುವರಿಸಿ"
                              : "Resume"
                            : isKn
                              ? "ಕೇಳಿ"
                              : "Listen"}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Structured Lab Metrics Strip */}
                <div
                  className={`grid grid-cols-2 gap-3 p-3.5 rounded-xl border ${
                    isActive
                      ? "bg-white border-[#0B5E58]/25"
                      : "bg-[#F5F9F8] border-teal-950/8"
                  }`}
                >
                  <div>
                    <p className="text-[11px] font-medium text-slate-500">
                      {isKn ? "ಪರೀಕ್ಷಾ ಮೌಲ್ಯ · Result" : "Observed Value"}
                    </p>
                    <p
                      className={`mt-0.5 text-base font-mono-tabular font-semibold ${
                        isActive ? "text-[#0B5E58]" : "text-[#0F2426]"
                      }`}
                    >
                      {row.value}
                      {row.unit ? (
                        <span className="ml-1 text-xs font-sans font-normal text-slate-600">
                          {row.unit}
                        </span>
                      ) : null}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium text-slate-500">
                      {isKn
                        ? "ವರದಿಯ ಸಾಮಾನ್ಯ ಮಿತಿ · Range"
                        : "Printed Reference Range"}
                    </p>
                    <p className="mt-0.5 text-sm sm:text-base font-mono-tabular font-medium text-slate-800">
                      {row.referenceRange}
                    </p>
                  </div>
                </div>

                <p className="text-sm sm:text-base text-slate-700 leading-[1.65]">
                  {isKn ? row.kannadaSummary : row.englishSummary}
                </p>
              </article>
            );
          })}
        </div>

        {/* Group C: Overall Summary, Follow-Up, Save History & Safety Note */}
        <div className="lg:col-span-5 lg:col-start-1 lg:row-start-2 space-y-5">
          {/* Overall Summary Card (High-contrast solid surface) */}
          <div className="medical-surface rounded-2xl p-5 space-y-2.5">
            <h3 className="text-xs font-semibold text-teal-900/70">
              {isKn ? "ಒಟ್ಟು ಸಾರಾಂಶ · Overall Summary" : "Overall Summary"}
            </h3>
            <p className="text-base text-[#0F2426] leading-[1.65]">
              {isKn
                ? explanation.overallKannadaSummary
                : explanation.overallEnglishSummary}
            </p>
          </div>

          {/* Follow-Up Reminder Confirmation Card */}
          <FollowUpReminderCard
            language={language}
            documentType="lab_report"
            followUp={followUp}
            onSaveReminder={onSaveFollowUpReminder}
            onOpenReminders={onOpenReminders}
          />

          {/* Explicit Opt-In Save to History Card */}
          <SaveHistoryCard
            language={language}
            documentType="lab_report"
            defaultTitle={`Lab Report · ${new Date().toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}`}
            initialPrintedDate={printedDocumentDate}
            canSaveOriginalImage={canSaveOriginalImage}
            isReopenedHistoryItem={isReopenedHistoryItem}
            reopenedUploadedAt={reopenedUploadedAt}
            reopenedImageUrl={reopenedImageUrl}
            alreadySavedId={alreadySavedHistoryId}
            onSaveToHistory={onSaveToHistory}
            onOpenHistory={onOpenHistory}
          />

          {/* Safety & Privacy Boundary Note */}
          <div className="medical-surface rounded-2xl p-4 sm:p-5 space-y-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
            <div className="flex items-center gap-2 font-semibold text-[#0F2426]">
              <ShieldCheck
                className="w-4 h-4 text-[#0B5E58] shrink-0"
                aria-hidden="true"
              />
              <span>
                {isKn
                  ? "ಮುಖ್ಯ ಸೂಚನೆ (Important Note)"
                  : "Important Safety Note"}
              </span>
            </div>
            <p>
              {isKn
                ? "ಈ ಮಾಹಿತಿ ನಿಮ್ಮ ವರದಿಯಲ್ಲಿ ಮುದ್ರಿತವಾಗಿರುವ ಸಾಮಾನ್ಯ ಮಿತಿಯ ಆಧಾರದ ಮೇಲೆ ಮಾತ್ರ ನೀಡಲಾಗಿದೆ. ಇದು ಯಾವುದೇ ರೋಗ ನಿರ್ಣಯ ಅಥವಾ ಔಷಧಿ ಬದಲಾವಣೆಯ ಸಲಹೆಯಲ್ಲ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ವೈದ್ಯರನ್ನು ಭೇಟಿ ಮಾಡಿ."
                : "This explanation only compares numbers with the ranges printed on your report. It does not diagnose medical conditions or recommend medicines or dosage changes. Please consult your doctor."}
            </p>
            <div className="text-xs text-slate-500 pt-1 border-t border-slate-100 space-y-1">
              <p>
                {isSampleMode
                  ? "Synthetic demo data — not a real patient report. Built-in sample values and explanation are used locally; audio playback uses Gemini TTS (or browser voice). Stored on this device only if you choose Save."
                  : "Uploaded image and text are sent to the Google Gemini API to read and explain. Nothing is saved on this device unless you choose Save."}
              </p>
              <button
                type="button"
                onClick={() => {
                  stop();
                  onOpenPrivacy();
                }}
                className="font-semibold text-[#0B5E58] hover:underline cursor-pointer"
              >
                {isKn ? "ಗೌಪ್ಯತೆ ನಿಯಂತ್ರಣಗಳು" : "Privacy & Data Controls"}
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            {!isReopenedHistoryItem && (
              <button
                type="button"
                onClick={() => {
                  stop();
                  onBackToReview();
                }}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-teal-950/15 bg-white/90 hover:bg-white text-sm font-medium text-[#0F2426] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Edit Values</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                stop();
                onStartOver();
              }}
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-teal-950/15 bg-white/90 hover:bg-white text-sm font-medium text-[#0F2426] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Check Another Report</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
