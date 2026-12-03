import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DisplayLanguage } from "../types";
import { postJson } from "../utils/apiClient";

export interface ReadAlongSegment {
  id: string;
  itemId: string | null;
  label: string;
  knText: string;
  enText: string;
}

export type AudioPlaybackState = "idle" | "loading" | "playing" | "paused";
export type PlaybackMode = "idle" | "full" | "single";

interface UseReadAlongAudioOptions {
  segments: ReadAlongSegment[];
  displayLanguage: DisplayLanguage;
}

export function useReadAlongAudio({
  segments,
  displayLanguage,
}: UseReadAlongAudioOptions) {
  const [audioState, setAudioState] = useState<AudioPlaybackState>("idle");
  const [activeAudioLang, setActiveAudioLang] = useState<"kn" | "en">("kn");
  const [activeSegmentIndex, setActiveSegmentIndex] = useState<number | null>(
    null
  );
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [lastSpokenItemId, setLastSpokenItemId] = useState<string | null>(null);
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>("idle");
  const [hasPlayed, setHasPlayed] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeUrlRef = useRef<string | null>(null);
  const playbackRunIdRef = useRef(0);
  const playbackEngineRef = useRef<"html" | "speech" | null>(null);

  // In-memory session cache of base64 WAV audio keyed by lang + segment text
  const segmentCacheRef = useRef<Map<string, string>>(new Map());
  const inFlightRef = useRef<Map<string, Promise<string>>>(new Map());

  const segmentsRef = useRef(segments);
  segmentsRef.current = segments;

  const segmentsSignature = useMemo(
    () =>
      segments
        .map((s) => `${s.id}:${s.itemId ?? ""}:${s.knText}:${s.enText}`)
        .join("|"),
    [segments]
  );

  const cleanupAudioHardware = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    playbackEngineRef.current = null;
  }, []);

  const stop = useCallback(() => {
    playbackRunIdRef.current += 1;
    cleanupAudioHardware();
    setAudioState("idle");
    setActiveSegmentIndex(null);
    setActiveItemId(null);
    setLastSpokenItemId(null);
    setPlaybackMode("idle");
  }, [cleanupAudioHardware]);

  // Reset playback and clear audio cache if document explanation content changes
  useEffect(() => {
    playbackRunIdRef.current += 1;
    cleanupAudioHardware();
    segmentCacheRef.current.clear();
    inFlightRef.current.clear();
    setAudioState("idle");
    setActiveSegmentIndex(null);
    setActiveItemId(null);
    setLastSpokenItemId(null);
    setPlaybackMode("idle");
    setHasPlayed(false);
    setAudioError(null);
  }, [segmentsSignature, cleanupAudioHardware]);

  // Stop active playback when UI display language changes cleanly
  useEffect(() => {
    playbackRunIdRef.current += 1;
    cleanupAudioHardware();
    setAudioState("idle");
    setActiveSegmentIndex(null);
    setActiveItemId(null);
    setPlaybackMode("idle");
  }, [displayLanguage, cleanupAudioHardware]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      playbackRunIdRef.current += 1;
      cleanupAudioHardware();
    };
  }, [cleanupAudioHardware]);

  const getSegmentKey = (segment: ReadAlongSegment, lang: "kn" | "en") => {
    const text = lang === "kn" ? segment.knText : segment.enText;
    return `${lang}::${segment.id}::${text}`;
  };

  const fetchSegmentAudio = useCallback(
    async (segment: ReadAlongSegment, lang: "kn" | "en"): Promise<string> => {
      const text = (lang === "kn" ? segment.knText : segment.enText).trim();
      if (!text) {
        throw new Error("No speech text available for this item.");
      }

      const key = getSegmentKey(segment, lang);
      const cached = segmentCacheRef.current.get(key);
      if (cached) {
        return cached;
      }

      const existing = inFlightRef.current.get(key);
      if (existing) {
        return existing;
      }

      const promise = postJson<{ audioBase64?: string }>("/api/tts", {
        text,
        language: lang,
      })
        .then((data) => {
          if (!data.audioBase64) {
            throw new Error("Could not generate voice playback.");
          }
          segmentCacheRef.current.set(key, data.audioBase64);
          return data.audioBase64;
        })
        .finally(() => {
          inFlightRef.current.delete(key);
        });

      inFlightRef.current.set(key, promise);
      return promise;
    },
    []
  );

  const finishPlaybackRun = useCallback((lastItemId: string | null) => {
    setAudioState("idle");
    setActiveSegmentIndex(null);
    setActiveItemId(null);
    setPlaybackMode("idle");
    if (lastItemId) {
      setLastSpokenItemId(lastItemId);
    }
  }, []);

  const playSegmentAt = useCallback(
    async (
      index: number,
      lang: "kn" | "en",
      mode: "full" | "single",
      runId: number,
      lastTrackedItemId: string | null = null
    ) => {
      if (runId !== playbackRunIdRef.current) return;

      const list = segmentsRef.current;
      const segment = list[index];
      if (!segment) {
        finishPlaybackRun(lastTrackedItemId);
        return;
      }

      const nextTrackedItemId = segment.itemId ?? lastTrackedItemId;

      setActiveSegmentIndex(index);
      setActiveItemId(segment.itemId);
      if (segment.itemId) {
        setLastSpokenItemId(segment.itemId);
      }
      setPlaybackMode(mode);

      // Prefetch the next segment silently while the current one prepares/plays
      if (mode === "full" && index + 1 < list.length) {
        const nextSeg = list[index + 1];
        if (nextSeg) {
          void fetchSegmentAudio(nextSeg, lang).catch(() => {
            // Silent prefetch; fallback handles errors when that segment starts
          });
        }
      }

      const advanceOrFinish = () => {
        if (runId !== playbackRunIdRef.current) return;
        if (mode === "full" && index + 1 < segmentsRef.current.length) {
          void playSegmentAt(
            index + 1,
            lang,
            "full",
            runId,
            nextTrackedItemId
          );
        } else {
          finishPlaybackRun(nextTrackedItemId);
        }
      };

      const key = getSegmentKey(segment, lang);
      if (!segmentCacheRef.current.has(key)) {
        setAudioState("loading");
      }

      const trySpeechFallback = (): boolean => {
        if (
          typeof window === "undefined" ||
          !("speechSynthesis" in window) ||
          typeof SpeechSynthesisUtterance === "undefined"
        ) {
          return false;
        }
        const speechText = (
          lang === "kn" ? segment.knText : segment.enText
        ).trim();
        if (!speechText) return false;

        const voices = window.speechSynthesis.getVoices();
        const langPrefix = lang === "kn" ? "kn" : "en";
        const matchingVoice = voices.find((v) =>
          v.lang.toLowerCase().startsWith(langPrefix)
        );
        if (!matchingVoice && lang !== "en") {
          return false;
        }

        cleanupAudioHardware();
        playbackEngineRef.current = "speech";
        const utterance = new SpeechSynthesisUtterance(speechText);
        utterance.lang = lang === "kn" ? "kn-IN" : "en-IN";
        if (matchingVoice) {
          utterance.voice = matchingVoice;
        }
        utterance.onend = () => {
          advanceOrFinish();
        };
        utterance.onerror = () => {
          if (runId !== playbackRunIdRef.current) return;
          finishPlaybackRun(nextTrackedItemId);
        };
        window.speechSynthesis.speak(utterance);
        setHasPlayed(true);
        setAudioState("playing");
        return true;
      };

      try {
        const base64Audio = await fetchSegmentAudio(segment, lang);
        if (runId !== playbackRunIdRef.current) return;

        cleanupAudioHardware();

        const normalizedB64 = base64Audio
          .replace(/-/g, "+")
          .replace(/_/g, "/")
          .replace(/\s+/g, "");
        const binary = atob(normalizedB64);
        let bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }

        // Guard against headerless 24kHz mono 16-bit LE PCM
        const hasRiff =
          bytes.length >= 12 &&
          bytes[0] === 0x52 &&
          bytes[1] === 0x49 &&
          bytes[2] === 0x46 &&
          bytes[3] === 0x46;
        if (!hasRiff && bytes.length > 0) {
          const wavBytes = new Uint8Array(44 + bytes.length);
          const view = new DataView(wavBytes.buffer);
          wavBytes.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
          view.setUint32(4, 36 + bytes.length, true);
          wavBytes.set([0x57, 0x41, 0x56, 0x45], 8); // WAVE
          wavBytes.set([0x66, 0x6d, 0x74, 0x20], 12); // fmt 
          view.setUint32(16, 16, true);
          view.setUint16(20, 1, true);
          view.setUint16(22, 1, true);
          view.setUint32(24, 24000, true);
          view.setUint32(28, 48000, true);
          view.setUint16(32, 2, true);
          view.setUint16(34, 16, true);
          wavBytes.set([0x64, 0x61, 0x74, 0x61], 36); // data
          view.setUint32(40, bytes.length, true);
          wavBytes.set(bytes, 44);
          bytes = wavBytes;
        }

        const blob = new Blob([bytes], { type: "audio/wav" });
        const url = URL.createObjectURL(blob);
        activeUrlRef.current = url;

        const audio = new Audio(url);
        audio.preload = "auto";
        audioRef.current = audio;
        playbackEngineRef.current = "html";

        audio.onended = () => {
          advanceOrFinish();
        };
        audio.onerror = () => {
          if (runId !== playbackRunIdRef.current) return;
          if (trySpeechFallback()) return;
          setAudioError("Audio playback failed in this browser.");
          finishPlaybackRun(nextTrackedItemId);
        };

        await audio.play();
        if (runId !== playbackRunIdRef.current) {
          audio.pause();
          return;
        }
        setHasPlayed(true);
        setAudioState("playing");
      } catch (err) {
        if (runId !== playbackRunIdRef.current) return;

        if (trySpeechFallback()) {
          return;
        }

        setAudioError(
          err instanceof Error ? err.message : "Could not play audio."
        );
        finishPlaybackRun(nextTrackedItemId);
      }
    },
    [cleanupAudioHardware, fetchSegmentAudio, finishPlaybackRun]
  );

  const playFull = useCallback(
    async (lang: "kn" | "en") => {
      if (segmentsRef.current.length === 0) return;
      setAudioError(null);
      playbackRunIdRef.current += 1;
      const runId = playbackRunIdRef.current;
      cleanupAudioHardware();
      setActiveAudioLang(lang);
      await playSegmentAt(0, lang, "full", runId, null);
    },
    [cleanupAudioHardware, playSegmentAt]
  );

  const playSingleItem = useCallback(
    async (itemId: string, lang?: "kn" | "en") => {
      const targetIndex = segmentsRef.current.findIndex(
        (s) => s.itemId === itemId
      );
      if (targetIndex === -1) return;

      const resolvedLang = lang ?? activeAudioLang;
      setAudioError(null);
      playbackRunIdRef.current += 1;
      const runId = playbackRunIdRef.current;
      cleanupAudioHardware();
      setActiveAudioLang(resolvedLang);
      await playSegmentAt(targetIndex, resolvedLang, "single", runId, itemId);
    },
    [activeAudioLang, cleanupAudioHardware, playSegmentAt]
  );

  const pause = useCallback(() => {
    if (audioState !== "playing") return;
    if (playbackEngineRef.current === "html" && audioRef.current) {
      audioRef.current.pause();
      setAudioState("paused");
      return;
    }
    if (
      playbackEngineRef.current === "speech" &&
      typeof window !== "undefined" &&
      "speechSynthesis" in window
    ) {
      window.speechSynthesis.pause();
      setAudioState("paused");
    }
  }, [audioState]);

  const resume = useCallback(async () => {
    if (audioState !== "paused") return;
    setAudioError(null);

    if (playbackEngineRef.current === "html" && audioRef.current) {
      try {
        await audioRef.current.play();
        setAudioState("playing");
      } catch (err) {
        setAudioError(
          err instanceof Error ? err.message : "Could not resume audio."
        );
        setAudioState("idle");
      }
      return;
    }

    if (
      playbackEngineRef.current === "speech" &&
      typeof window !== "undefined" &&
      "speechSynthesis" in window
    ) {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        setAudioState("playing");
        return;
      }
      // Fallback if browser speechSynthesis does not support resume cleanly
      if (activeSegmentIndex !== null) {
        const mode = playbackMode === "single" ? "single" : "full";
        playbackRunIdRef.current += 1;
        await playSegmentAt(
          activeSegmentIndex,
          activeAudioLang,
          mode,
          playbackRunIdRef.current,
          lastSpokenItemId
        );
      }
    }
  }, [
    activeAudioLang,
    activeSegmentIndex,
    audioState,
    lastSpokenItemId,
    playSegmentAt,
    playbackMode,
  ]);

  const togglePlayPause = useCallback(
    async (targetLang: "kn" | "en") => {
      if (activeAudioLang === targetLang && audioState === "playing") {
        pause();
        return;
      }
      if (activeAudioLang === targetLang && audioState === "paused") {
        await resume();
        return;
      }
      await playFull(targetLang);
    },
    [activeAudioLang, audioState, pause, playFull, resume]
  );

  const replay = useCallback(
    async (lang?: "kn" | "en") => {
      await playFull(lang ?? activeAudioLang);
    },
    [activeAudioLang, playFull]
  );

  const activeSegment =
    activeSegmentIndex !== null ? segments[activeSegmentIndex] ?? null : null;

  const itemSegmentsCount = useMemo(
    () => segments.filter((s) => s.itemId !== null).length,
    [segments]
  );

  const activeItemPosition = useMemo(() => {
    if (!activeItemId) return null;
    const itemOnly = segments.filter((s) => s.itemId !== null);
    const idx = itemOnly.findIndex((s) => s.itemId === activeItemId);
    return idx >= 0 ? idx + 1 : null;
  }, [activeItemId, segments]);

  return {
    audioState,
    activeAudioLang,
    activeSegmentIndex,
    activeSegment,
    activeItemId,
    lastSpokenItemId,
    playbackMode,
    hasPlayed,
    audioError,
    itemSegmentsCount,
    activeItemPosition,
    playFull,
    playSingleItem,
    pause,
    resume,
    togglePlayPause,
    replay,
    stop,
  };
}
