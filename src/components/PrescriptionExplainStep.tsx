import { useEffect, useMemo, useRef } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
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
  DisplayLanguage,
  DocumentType,
  ExtractedFollowUp,
  PrescriptionExplanationResult,
} from "../types";
import { DocumentHighlightViewer } from "./DocumentHighlightViewer";
import { FollowUpReminderCard } from "./FollowUpReminderCard";
import { SaveHistoryCard } from "./SaveHistoryCard";

interface PrescriptionExplainStepProps {
  explanation: PrescriptionExplanationResult;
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

export function PrescriptionExplainStep({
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
}: PrescriptionExplainStepProps) {
  const isKn = language === "kn";
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  const segments: ReadAlongSegment[] = useMemo(() => {
    const itemSegments: ReadAlongSegment[] = explanation.rows.map((row) => ({
      id: row.id,
      itemId: row.id,
      label: `${row.medicineAndStrength} · ${row.doseOrPattern}`,
      knText: row.kannadaSummary,
      enText: row.englishSummary,
    }));

    if (itemSegments.length > 0) {
      itemSegments.push({
        id: "__closing__",
        itemId: null,
        label: isKn ? "ವೈದ್ಯರ ಸಲಹೆ · Safety Note" : "Doctor & Pharmacist Note",
        knText:
          "ಯಾವುದೇ ಸಂದೇಹವಿದ್ದರೆ ದಯವಿಟ್ಟು ನಿಮ್ಮ ವೈದ್ಯರು ಅಥವಾ ಔಷಧ ವಿಕ್ರೇತರನ್ನು ಕೇಳಿ.",
        enText:
          "Please ask your doctor or pharmacist if any printed instruction is unclear.",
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

  // Gently keep the actively spoken medicine card visible during full playback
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
              : "Step 3 of 3 · Prescription Summary & Printed Dose Schedule"}
          </p>
          <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-[#0F2426] leading-snug text-balance">
            {isKn
              ? "ನಿಮ್ಮ ಔಷಧಿ ಚೀಟಿಯ ಸರಳ ವಿವರಣೆ"
              : "Simple Explanation of Your Prescription"}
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
          <span>New Prescription</span>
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
              ? "ಕೃತಕ ಮಾದರಿ ಚೀಟಿ — ಇದು ನಿಜವಾದ ರೋಗಿಯ ದಾಖಲೆಯಲ್ಲ. ದೃಢಪಡಿಸಿದ ಮುದ್ರಿತ ಸೂಚನೆಗಳ ಆಧಾರದ ಮೇಲೆ ವಿವರಣೆಯನ್ನು ತೋರಿಸಲಾಗಿದೆ."
              : "Built-in fictional prescription instructions and explanation are shown for demonstration."}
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
              ? "AI ಸೇವೆ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲದ ಕಾರಣ ನಿಮ್ಮ ದೃಢಪಡಿಸಿದ ಸೂಚನೆಗಳ ಆಧಾರದ ಮೇಲೆ ತಾತ್ಕಾಲಿಕ ವಿವರಣೆಯನ್ನು ತೋರಿಸಲಾಗುತ್ತಿದೆ."
              : "The AI service is temporarily busy or over quota, so this fallback explanation based on your confirmed instructions is shown."}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[auto_1fr] gap-6 items-start">
        {/* Group A: Audio Playback & Original Image Viewer (top on mobile, top-left on desktop) */}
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
                    ? "ಪ್ರತಿ ಔಷಧಿಯನ್ನು ಹೈಲೈಟ್ ಮಾಡುತ್ತಾ ಸರಳ ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿ. ಅಥವಾ ಯಾವುದೇ ಕಾರ್ಡ್ ಒತ್ತಿ."
                    : "Listen as each medicine highlights in sync, or tap any medicine card."}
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

          {/* Original Prescription Image Beside Explanation (highlights ONLY when location is reliable) */}
          {documentImageUrl && (
            <DocumentHighlightViewer
              imageUrl={documentImageUrl}
              documentType="prescription"
              language={language}
              activeItemLabel={
                activeRow
                  ? `${activeRow.medicineAndStrength} (${activeRow.doseOrPattern})`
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

        {/* Group B: Medicine-by-Medicine Confirmed Instructions with Read-Along Highlight */}
        <div className="lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:row-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <h2 className="text-base font-semibold text-[#0F2426]">
                {isKn
                  ? "ಪ್ರತಿ ಔಷಧಿಯ ಮುದ್ರಿತ ವಿವರ"
                  : "Printed Instructions by Medicine"}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {isKn
                  ? "ಯಾವುದೇ ಔಷಧಿಯನ್ನು ಕೇಳಲು ಮತ್ತು ಹೈಲೈಟ್ ಮಾಡಲು ಕಾರ್ಡ್ ಒತ್ತಿ."
                  : "Tap any medicine card to hear it read aloud and highlighted."}
              </p>
            </div>
            <span className="text-xs font-medium text-slate-600">
              {explanation.rows.length}{" "}
              {explanation.rows.length === 1 ? "medicine" : "medicines"}
            </span>
          </div>

          {explanation.rows.map((row) => {
            const isConfirmed = row.status === "confirmed";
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
                      : isConfirmed
                        ? "hover:border-[#0B5E58]/30"
                        : "border-amber-300 hover:border-amber-400"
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
                      {row.medicineAndStrength}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap ${
                        isConfirmed
                          ? "text-emerald-900 bg-emerald-50 border-emerald-200"
                          : "text-amber-950 bg-amber-50 border-amber-300"
                      }`}
                    >
                      {isConfirmed ? (
                        <CheckCircle2
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {isConfirmed
                          ? isKn
                            ? "ದೃಢಪಡಿಸಲಾಗಿದೆ"
                            : "Confirmed"
                          : isKn
                            ? "ಪರಿಶೀಲನೆ ಅಗತ್ಯವಿದೆ"
                            : "Needs review"}
                      </span>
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
                          ? `Pause ${row.medicineAndStrength}`
                          : isPausedHere
                            ? `Resume ${row.medicineAndStrength}`
                            : `Listen to ${row.medicineAndStrength}`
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

                {/* Structured Prescription Metadata Strip */}
                <div
                  className={`grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl border ${
                    isActive
                      ? "bg-white border-[#0B5E58]/25"
                      : "bg-[#F5F9F8] border-teal-950/8"
                  }`}
                >
                  <div>
                    <p className="text-[11px] font-medium text-slate-500">
                      {isKn ? "ಮುದ್ರಿತ ಪ್ರಮಾಣ · Dose" : "Printed Dose"}
                    </p>
                    <p
                      className={`mt-0.5 text-sm sm:text-base font-mono-tabular font-semibold ${
                        isActive ? "text-[#0B5E58]" : "text-[#0F2426]"
                      }`}
                    >
                      {row.doseOrPattern}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium text-slate-500">
                      {isKn ? "ಸಮಯ · Food Timing" : "Timing"}
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-slate-800">
                      {row.timing || (isKn ? "ಉಲ್ಲೇಖಿಸಿಲ್ಲ" : "Not stated")}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium text-slate-500">
                      {isKn ? "ಅವಧಿ · Duration" : "Frequency & Duration"}
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-slate-800">
                      {row.frequencyAndDuration ||
                        (isKn ? "ಉಲ್ಲೇಖಿಸಿಲ್ಲ" : "Not stated")}
                    </p>
                  </div>
                </div>

                {row.printedInstructions && (
                  <p className="text-xs text-slate-600">
                    {isKn ? "ಮುದ್ರಿತ ಸೂಚನೆ:" : "Printed note:"}{" "}
                    <span className="text-slate-800 font-medium">
                      {row.printedInstructions}
                    </span>
                  </p>
                )}

                <p className="text-sm sm:text-base text-slate-700 leading-[1.65]">
                  {isKn ? row.kannadaSummary : row.englishSummary}
                </p>
              </article>
            );
          })}
        </div>

        {/* Group C: Summary, Schedule, Follow-Up, Save History & Safety Note */}
        <div className="lg:col-span-5 lg:col-start-1 lg:row-start-2 space-y-5">
          {/* Overall Summary Card */}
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

          {/* Confirmed Printed Dose Schedule (Preview Only — never auto-saved as reminders) */}
          <div className="medical-surface rounded-2xl p-5 space-y-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#0B5E58]" aria-hidden="true" />
                  <h3 className="text-base font-semibold text-[#0F2426]">
                    {isKn
                      ? "ದೃಢಪಡಿಸಿದ ಔಷಧಿ ವೇಳಾಪಟ್ಟಿ · Printed Schedule"
                      : "Confirmed Printed Dose Schedule"}
                  </h3>
                </div>
                <span className="text-xs font-medium text-slate-500">
                  {explanation.reminders.length} confirmed
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {isKn
                  ? "ಇದು ಕೇವಲ ಚೀಟಿಯಲ್ಲಿ ಮುದ್ರಿತವಾದ ಸಮಯದ ಪಟ್ಟಿ; ಯಾವುದೇ ಔಷಧಿ ಜ್ಞಾಪನೆಗಳನ್ನು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಉಳಿಸಲಾಗಿಲ್ಲ."
                  : "Session preview only — no medication reminders are saved automatically."}
              </p>
            </div>

            {explanation.reminders.length > 0 ? (
              <ul className="divide-y divide-slate-100">
                {explanation.reminders.map((rem) => {
                  const isScheduleActive = activeItemId === rem.rowId;
                  return (
                    <li
                      key={rem.id}
                      className={`py-3 first:pt-2 last:pb-2 px-2.5 -mx-2.5 rounded-xl space-y-1 transition-colors ${
                        isScheduleActive
                          ? "bg-teal-50/90 ring-1 ring-[#0B5E58]/35"
                          : ""
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={`text-sm font-semibold ${
                            isScheduleActive
                              ? "text-[#084A45]"
                              : "text-[#0F2426]"
                          }`}
                        >
                          {rem.medicineAndStrength}
                        </span>
                        <span className="font-mono-tabular text-xs font-semibold text-[#0B5E58] shrink-0">
                          {rem.doseOrPattern}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {isKn ? rem.scheduleLabelKn : rem.scheduleLabelEn}
                      </p>
                      {rem.frequencyAndDuration && (
                        <p className="text-xs text-slate-500">
                          {rem.frequencyAndDuration}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-slate-600">
                {isKn
                  ? "ದೃಢಪಡಿಸಿದ ಔಷಧಿ ಸಾಲುಗಳು ಇಲ್ಲದಿರುವುದರಿಂದ ವೇಳಾಪಟ್ಟಿ ತಯಾರಿಸಲಾಗಿಲ್ಲ."
                  : "No confirmed medicine lines are ready for the schedule preview yet."}
              </p>
            )}

            {explanation.skippedForReviewCount > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-2">
                <p className="font-semibold">
                  {explanation.skippedForReviewCount}{" "}
                  {explanation.skippedForReviewCount === 1
                    ? "medicine excluded from schedule"
                    : "medicines excluded from schedule"}
                </p>
                <p className="leading-relaxed">
                  {isKn
                    ? "ಪರಿಶೀಲನೆ ಬಾಕಿ ಇರುವ (Needs review) ಸಾಲುಗಳನ್ನು ನೀವು ದೃಢಪಡಿಸುವವರೆಗೆ ವೇಳಾಪಟ್ಟಿಗೆ ಸೇರಿಸಲಾಗಿಲ್ಲ."
                    : "Lines marked Needs review are excluded until you verify and confirm them."}
                </p>
                {!isReopenedHistoryItem && (
                  <button
                    type="button"
                    onClick={() => {
                      stop();
                      onBackToReview();
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100/60 font-semibold text-amber-950 cursor-pointer"
                  >
                    Edit &amp; Confirm in Step 2
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Follow-Up Reminder Confirmation Card */}
          <FollowUpReminderCard
            language={language}
            documentType="prescription"
            followUp={followUp}
            onSaveReminder={onSaveFollowUpReminder}
            onOpenReminders={onOpenReminders}
          />

          {/* Explicit Opt-In Save to History Card */}
          <SaveHistoryCard
            language={language}
            documentType="prescription"
            defaultTitle={`Prescription · ${new Date().toLocaleDateString(
              undefined,
              {
                month: "short",
                day: "numeric",
                year: "numeric",
              }
            )}`}
            initialPrintedDate={printedDocumentDate}
            canSaveOriginalImage={canSaveOriginalImage}
            isReopenedHistoryItem={isReopenedHistoryItem}
            reopenedUploadedAt={reopenedUploadedAt}
            reopenedImageUrl={reopenedImageUrl}
            alreadySavedId={alreadySavedHistoryId}
            onSaveToHistory={onSaveToHistory}
            onOpenHistory={onOpenHistory}
          />

          {/* Medical Boundary & Privacy Note */}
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
                ? "ಈ ವಿವರಣೆ ನೀವು ದೃಢಪಡಿಸಿದ ಮುದ್ರಿತ ಚೀಟಿಯ ಸೂಚನೆಗಳ ಆಧಾರದ ಮೇಲೆ ಮಾತ್ರ ಇದೆ. ಇದು ರೋಗ ನಿರ್ಣಯ ಮಾಡುವುದಿಲ್ಲ, ಔಷಧಿ ಅಥವಾ ಪ್ರಮಾಣವನ್ನು ಬದಲಾಯಿಸುವುದಿಲ್ಲ, ಮತ್ತು ಔಷಧಿಗಳ ಪರಸ್ಪರ ಪ್ರತಿಕ್ರಿಯೆಗಳನ್ನು ಪರಿಶೀಲಿಸುವುದಿಲ್ಲ."
                : "This summary uses only your confirmed printed instructions. It does not diagnose conditions, recommend or change medicines or doses, or check for drug interactions. Please ask your doctor or pharmacist if anything is unclear."}
            </p>
            <div className="text-xs text-slate-500 pt-1 border-t border-slate-100 space-y-1">
              <p>
                {isSampleMode
                  ? "Synthetic demo data — not a real patient report. Built-in sample instructions and explanation are used locally; audio playback uses Gemini TTS (or browser voice). Stored on this device only if you choose Save."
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
                <span>Edit Medicines</span>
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
              <span>Check Another</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
