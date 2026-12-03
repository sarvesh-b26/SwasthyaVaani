import { useEffect, useRef, useState } from "react";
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
  Volume2,
} from "lucide-react";
import type {
  ComparisonStatus,
  DisplayLanguage,
  DocumentType,
  ExplanationResult,
  ExtractedFollowUp,
} from "../types";
import { postJson } from "../utils/apiClient";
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
  const [audioState, setAudioState] = useState<
    "idle" | "loading" | "playing" | "paused"
  >("idle");
  const [hasPlayed, setHasPlayed] = useState(false);
  const [activeAudioLang, setActiveAudioLang] = useState<"kn" | "en">("kn");
  const [audioError, setAudioError] = useState<string | null>(null);
  const [cachedAudio, setCachedAudio] = useState<{
    kn?: string;
    en?: string;
  }>({});

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeUrlRef = useRef<string | null>(null);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setAudioState("idle");
  };

  useEffect(() => {
    stopAudio();
  }, [language]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
      }
    };
  }, []);

  const startFreshPlayback = async (targetLang: "kn" | "en") => {
    setAudioError(null);
    stopAudio();
    setActiveAudioLang(targetLang);

    try {
      let base64Audio = cachedAudio[targetLang];

      if (!base64Audio) {
        setAudioState("loading");
        const speechText =
          targetLang === "kn"
            ? explanation.overallKannadaSpeech
            : explanation.overallEnglishSummary;

        const data = await postJson<{ audioBase64?: string }>("/api/tts", {
          text: speechText,
          language: targetLang,
        });

        if (!data.audioBase64) {
          throw new Error("Could not generate voice playback.");
        }

        base64Audio = data.audioBase64;
        setCachedAudio((prev) => ({ ...prev, [targetLang]: base64Audio }));
      }

      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
      }

      const binary = atob(base64Audio);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: "audio/wav" });
      const url = URL.createObjectURL(blob);
      activeUrlRef.current = url;

      const audio = new Audio(url);
      audioRef.current = audio;

      audio.onended = () => {
        setAudioState("idle");
      };
      audio.onerror = () => {
        setAudioState("idle");
        setAudioError("Audio playback failed in this browser.");
      };

      await audio.play();
      setHasPlayed(true);
      setAudioState("playing");
    } catch (err) {
      if (
        typeof window !== "undefined" &&
        "speechSynthesis" in window &&
        typeof SpeechSynthesisUtterance !== "undefined"
      ) {
        const speechText =
          targetLang === "kn"
            ? explanation.overallKannadaSpeech
            : explanation.overallEnglishSummary;
        const voices = window.speechSynthesis.getVoices();
        const langPrefix = targetLang === "kn" ? "kn" : "en";
        const matchingVoice = voices.find((v) =>
          v.lang.toLowerCase().startsWith(langPrefix)
        );
        if (matchingVoice || targetLang === "en") {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(speechText);
          utterance.lang = targetLang === "kn" ? "kn-IN" : "en-IN";
          if (matchingVoice) {
            utterance.voice = matchingVoice;
          }
          utterance.onend = () => setAudioState("idle");
          utterance.onerror = () => setAudioState("idle");
          window.speechSynthesis.speak(utterance);
          setHasPlayed(true);
          setAudioState("playing");
          return;
        }
      }
      setAudioState("idle");
      setAudioError(
        err instanceof Error ? err.message : "Could not play audio."
      );
    }
  };

  const handlePrimaryPlayToggle = async (targetLang: "kn" | "en") => {
    setAudioError(null);

    if (
      activeAudioLang === targetLang &&
      audioState === "playing" &&
      audioRef.current
    ) {
      audioRef.current.pause();
      setAudioState("paused");
      return;
    }

    if (
      activeAudioLang === targetLang &&
      audioState === "paused" &&
      audioRef.current
    ) {
      await audioRef.current.play();
      setAudioState("playing");
      return;
    }

    await startFreshPlayback(targetLang);
  };

  const isKn = language === "kn";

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
            stopAudio();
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Prominent Frosted Audio Controls & Overall Summary */}
        <div className="lg:col-span-5 space-y-5">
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
                    ? "ನಿಮ್ಮ ವರದಿಯ ಸಾರಾಂಶವನ್ನು ಸರಳ ಕನ್ನಡ ಧ್ವನಿಯಲ್ಲಿ ಕೇಳಿ."
                    : "Listen to the simple Kannada voice explanation, or play in English."}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => handlePrimaryPlayToggle("kn")}
                disabled={audioState === "loading"}
                className="flex-1 min-h-[52px] px-5 py-3 rounded-xl bg-[#0B5E58] hover:bg-[#084A45] disabled:opacity-60 text-white text-sm sm:text-base font-semibold shadow-[0_6px_18px_-4px_rgba(11,94,88,0.45)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5E58]"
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

              {(hasPlayed ||
                audioState === "playing" ||
                audioState === "paused") && (
                <button
                  type="button"
                  onClick={() => startFreshPlayback("kn")}
                  disabled={audioState === "loading"}
                  className="min-h-[52px] px-4 py-3 rounded-xl bg-white/90 border border-teal-950/15 hover:bg-white text-sm font-semibold text-[#0F2426] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Replay</span>
                </button>
              )}
            </div>

            {!isKn && (
              <button
                type="button"
                onClick={() => handlePrimaryPlayToggle("en")}
                disabled={audioState === "loading"}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-teal-950/15 bg-white/90 hover:bg-white text-sm font-medium text-[#0F2426] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Volume2 className="w-4 h-4 text-[#0B5E58]" aria-hidden="true" />
                <span>
                  {audioState === "playing" && activeAudioLang === "en"
                    ? "Pause English Summary"
                    : audioState === "paused" && activeAudioLang === "en"
                      ? "Resume English Summary"
                      : "Play English Summary Aloud"}
                </span>
              </button>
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
                  stopAudio();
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
                  stopAudio();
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
                stopAudio();
                onStartOver();
              }}
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-teal-950/15 bg-white/90 hover:bg-white text-sm font-medium text-[#0F2426] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Check Another Report</span>
            </button>
          </div>
        </div>

        {/* Right Column: Easy-to-Scan Lab Result Cards */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base font-semibold text-[#0F2426]">
              {isKn ? "ಪ್ರತಿ ಪರೀಕ್ಷೆಯ ವಿವರ" : "Test-by-Test Comparison"}
            </h2>
            <span className="text-xs font-medium text-slate-600">
              {explanation.rows.length}{" "}
              {explanation.rows.length === 1 ? "test" : "tests"} checked
            </span>
          </div>

          {explanation.rows.map((row) => {
            const statusUI = getStatusDisplay(row.status, language);
            const StatusIcon = statusUI.Icon;

            return (
              <article
                key={row.id}
                className="medical-surface rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h3 className="text-base sm:text-lg font-semibold text-[#0F2426]">
                    {row.testName}
                  </h3>

                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 ${statusUI.className}`}
                  >
                    <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{statusUI.label}</span>
                  </div>
                </div>

                {/* Structured Lab Metrics Strip */}
                <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#F5F9F8] border border-teal-950/8">
                  <div>
                    <p className="text-[11px] font-medium text-slate-500">
                      {isKn ? "ಪರೀಕ್ಷಾ ಮೌಲ್ಯ · Result" : "Observed Value"}
                    </p>
                    <p className="mt-0.5 text-base font-mono-tabular font-semibold text-[#0F2426]">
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
      </div>
    </section>
  );
}
