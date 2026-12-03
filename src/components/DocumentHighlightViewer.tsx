import { useEffect, useState } from "react";
import { FileText, Info, Maximize2, X } from "lucide-react";
import type {
  DisplayLanguage,
  DocumentTextLocation,
  DocumentType,
} from "../types";

interface DocumentHighlightViewerProps {
  imageUrl: string;
  documentType: DocumentType;
  language: DisplayLanguage;
  activeItemLabel: string | null;
  activeLocation: DocumentTextLocation | null | undefined;
  isItemActive: boolean;
  audioState: "idle" | "loading" | "playing" | "paused";
}

function isReliableLocation(
  loc: DocumentTextLocation | null | undefined
): loc is DocumentTextLocation {
  if (!loc) return false;
  return (
    Number.isFinite(loc.ymin) &&
    Number.isFinite(loc.xmin) &&
    Number.isFinite(loc.ymax) &&
    Number.isFinite(loc.xmax) &&
    loc.ymin >= 0 &&
    loc.xmin >= 0 &&
    loc.ymax <= 1000 &&
    loc.xmax <= 1000 &&
    loc.xmax - loc.xmin >= 40 &&
    loc.ymax - loc.ymin >= 14
  );
}

export function DocumentHighlightViewer({
  imageUrl,
  documentType,
  language,
  activeItemLabel,
  activeLocation,
  isItemActive,
  audioState,
}: DocumentHighlightViewerProps) {
  const [isEnlarged, setIsEnlarged] = useState(false);

  useEffect(() => {
    if (!isEnlarged) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsEnlarged(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isEnlarged]);

  const isKn = language === "kn";
  const hasReliableBox = isItemActive && isReliableLocation(activeLocation);
  const title =
    documentType === "prescription"
      ? isKn
        ? "ಮೂಲ ಔಷಧಿ ಚೀಟಿ · Original Prescription"
        : "Original Prescription"
      : isKn
        ? "ಮೂಲ ವರದಿ · Original Lab Report"
        : "Original Lab Report";

  const renderAnnotatedImage = (maxHeightClass: string) => (
    <div className="relative rounded-xl overflow-hidden border border-teal-950/10 bg-slate-50">
      <img
        src={imageUrl}
        alt={
          documentType === "prescription"
            ? "Uploaded or sample prescription document"
            : "Uploaded or sample lab report document"
        }
        className={`w-full h-auto block select-none object-contain ${maxHeightClass}`}
      />
      {hasReliableBox && activeLocation && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-lg border-2 border-[#0B5E58] bg-[#0B5E58]/16 shadow-[0_0_0_2px_rgba(255,255,255,0.88),0_6px_16px_rgba(11,94,88,0.24)] transition-all duration-200 ${
            audioState === "playing" ? "ring-2 ring-[#0B5E58]/35" : ""
          }`}
          style={{
            top: `${activeLocation.ymin / 10}%`,
            left: `${activeLocation.xmin / 10}%`,
            width: `${(activeLocation.xmax - activeLocation.xmin) / 10}%`,
            height: `${(activeLocation.ymax - activeLocation.ymin) / 10}%`,
          }}
        />
      )}
    </div>
  );

  return (
    <>
      <div className="medical-surface rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileText
              className="w-4 h-4 text-[#0B5E58] shrink-0"
              aria-hidden="true"
            />
            <h3 className="text-xs sm:text-sm font-semibold text-[#0F2426] truncate">
              {title}
            </h3>
          </div>

          <button
            type="button"
            onClick={() => setIsEnlarged(true)}
            className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50/70 border border-teal-950/10 text-xs font-medium text-[#0F2426] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            aria-label={isKn ? "ಚಿತ್ರವನ್ನು ದೊಡ್ಡದಾಗಿ ನೋಡಿ" : "Enlarge document image"}
          >
            <Maximize2 className="w-3.5 h-3.5 text-[#0B5E58]" aria-hidden="true" />
            <span>{isKn ? "ದೊಡ್ಡದಾಗಿ ನೋಡಿ" : "Enlarge"}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setIsEnlarged(true)}
          className="block w-full text-left rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5E58] cursor-zoom-in"
          aria-label={
            isKn
              ? "ದಾಖಲೆಯ ಚಿತ್ರವನ್ನು ದೊಡ್ಡದಾಗಿ ತೆರೆಯಿರಿ"
              : "Open larger view of document"
          }
        >
          {renderAnnotatedImage("max-h-[420px]")}
        </button>

        {/* Honest, deterministic highlight status */}
        {isItemActive && activeItemLabel ? (
          hasReliableBox ? (
            <p className="text-xs text-[#0B5E58] font-medium bg-teal-50/85 border border-teal-200/80 rounded-xl px-3 py-2 leading-relaxed">
              {isKn
                ? `ದಾಖಲೆಯಲ್ಲಿ ಗುರುತಿಸಲಾಗಿದೆ: ${activeItemLabel}`
                : `Highlighted on document: ${activeItemLabel}`}
            </p>
          ) : (
            <div className="flex items-start gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200/90 rounded-xl px-3 py-2 leading-relaxed">
              <Info
                className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                {isKn
                  ? `ಈಗ ಓದುತ್ತಿರುವುದು: ${activeItemLabel}. ಚಿತ್ರದಲ್ಲಿ ನಿಖರ ಸ್ಥಾನ ಖಚಿತವಿಲ್ಲದ ಕಾರಣ ಪರಿಶೀಲಿಸಿದ ಕಾರ್ಡ್ ಅನ್ನು ಹೈಲೈಟ್ ಮಾಡಲಾಗಿದೆ.`
                  : `Reading: ${activeItemLabel}. Exact position on the image is uncertain, so the reviewed item card is highlighted instead.`}
              </span>
            </div>
          )
        ) : (
          <p className="text-xs text-slate-500 leading-relaxed">
            {isKn
              ? "ಧ್ವನಿ ಕೇಳುವಾಗ ಅಥವಾ ಯಾವುದೇ ಕಾರ್ಡ್ ಒತ್ತಿದಾಗ ಹೊಂದಾಣಿಕೆಯಾಗುವ ಸಾಲು ಇಲ್ಲಿ ತೋರಿಸಲ್ಪಡುತ್ತದೆ (ಸ್ಥಾನ ಖಚಿತವಾಗಿದ್ದಾಗ)."
              : "Matching printed lines highlight here during playback when their position on the image is clear."}
          </p>
        )}
      </div>

      {/* Enlarged Lightbox Modal */}
      {isEnlarged && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm p-4 sm:p-6 flex items-center justify-center"
          onClick={() => setIsEnlarged(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[92dvh] bg-white rounded-3xl shadow-2xl border border-teal-950/15 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-100">
              <div className="min-w-0">
                <h4 className="text-sm sm:text-base font-semibold text-[#0F2426] truncate">
                  {title}
                </h4>
                {isItemActive && activeItemLabel && (
                  <p className="text-xs text-[#0B5E58] font-medium truncate">
                    {hasReliableBox
                      ? isKn
                        ? `ಹೈಲೈಟ್: ${activeItemLabel}`
                        : `Highlighted: ${activeItemLabel}`
                      : isKn
                        ? `ಓದುತ್ತಿರುವುದು: ${activeItemLabel} (ಕಾರ್ಡ್ ಹೈಲೈಟ್)`
                        : `Reading: ${activeItemLabel} (card highlighted)`}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsEnlarged(false)}
                className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 inline-flex items-center justify-center gap-1.5 text-sm font-medium cursor-pointer"
                aria-label={isKn ? "ಮುಚ್ಚಿ" : "Close enlarged document"}
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {isKn ? "ಮುಚ್ಚಿ" : "Close"}
                </span>
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-auto">
              {renderAnnotatedImage("max-h-[75dvh] mx-auto")}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
