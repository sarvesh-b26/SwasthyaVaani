import { useEffect, useRef, useState } from "react";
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
  Volume2,
} from "lucide-react";
import type {
  DisplayLanguage,
  DocumentType,
  ExtractedFollowUp,
  PrescriptionExplanationResult,
} from "../types";
import { postJson } from "../utils/apiClient";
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

      audio.onended = () => setAudioState("idle");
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
            stopAudio();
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Audio Playback, Summary & Confirmed Reminders */}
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
                    ? "ದೃಢಪಡಿಸಿದ ಔಷಧಿ ಸೂಚನೆಗಳನ್ನು ಸರಳ ಕನ್ನಡ ಧ್ವನಿಯಲ್ಲಿ ಕೇಳಿ."
                    : "Hear the confirmed prescription instructions in simple Kannada."}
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
                {explanation.reminders.map((rem) => (
                  <li key={rem.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-[#0F2426]">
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
                ))}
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
                      stopAudio();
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
                <span>Edit Medicines</span>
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
              <span>Check Another</span>
            </button>
          </div>
        </div>

        {/* Right Column: Medicine-by-Medicine Confirmed Instructions */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base font-semibold text-[#0F2426]">
              {isKn
                ? "ಪ್ರತಿ ಔಷಧಿಯ ಮುದ್ರಿತ ವಿವರ"
                : "Printed Instructions by Medicine"}
            </h2>
            <span className="text-xs font-medium text-slate-600">
              {explanation.rows.length}{" "}
              {explanation.rows.length === 1 ? "medicine" : "medicines"}
            </span>
          </div>

          {explanation.rows.map((row) => {
            const isConfirmed = row.status === "confirmed";
            return (
              <article
                key={row.id}
                className={`medical-surface rounded-2xl p-5 space-y-4 ${
                  isConfirmed ? "" : "border-amber-300"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h3 className="text-base sm:text-lg font-semibold text-[#0F2426]">
                    {row.medicineAndStrength}
                  </h3>

                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 ${
                      isConfirmed
                        ? "text-emerald-900 bg-emerald-50 border-emerald-200"
                        : "text-amber-950 bg-amber-50 border-amber-300"
                    }`}
                  >
                    {isConfirmed ? (
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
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
                </div>

                {/* Structured Prescription Metadata Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#F5F9F8] border border-teal-950/8">
                  <div>
                    <p className="text-[11px] font-medium text-slate-500">
                      {isKn ? "ಮುದ್ರಿತ ಪ್ರಮಾಣ · Dose" : "Printed Dose"}
                    </p>
                    <p className="mt-0.5 text-sm sm:text-base font-mono-tabular font-semibold text-[#0F2426]">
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
      </div>
    </section>
  );
}
