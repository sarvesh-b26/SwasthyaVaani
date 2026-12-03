import { ChevronRight } from "lucide-react";
import type { DemoStep, DisplayLanguage } from "../types";

interface StepHeaderProps {
  currentStep: DemoStep;
  language: DisplayLanguage;
  canNavigateReview: boolean;
  canNavigateExplain: boolean;
  onNavigate: (step: DemoStep) => void;
  onChangeLanguage: (lang: DisplayLanguage) => void;
  onReset: () => void;
  isBusy: boolean;
}

const STEPS: Array<{ key: DemoStep; labelEn: string; labelKn: string }> = [
  { key: "upload", labelEn: "Upload", labelKn: "ಅಪ್‌ಲೋಡ್" },
  { key: "review", labelEn: "Review", labelKn: "ಪರಿಶೀಲನೆ" },
  { key: "explain", labelEn: "Explain", labelKn: "ವಿವರಣೆ" },
];

export function StepHeader({
  currentStep,
  language,
  canNavigateReview,
  canNavigateExplain,
  onNavigate,
  onChangeLanguage,
  onReset,
  isBusy,
}: StepHeaderProps) {
  return (
    <>
      <header className="sticky top-0 z-30 h-14 bg-white/75 backdrop-blur-xl border-b border-teal-950/10 shadow-[0_1px_12px_rgba(11,79,74,0.05)]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Title */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              if (!isBusy) onReset();
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-[#0F2426] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            SwasthyaVaani
          </a>

          {/* Zone 2: Desktop Step Progression (Upload -> Review -> Explain) */}
          <nav
            aria-label="Steps"
            className="hidden md:flex items-center gap-1.5 text-sm font-medium"
          >
            {STEPS.map((step, index) => {
              const isActive = currentStep === step.key;
              const isEnabled =
                step.key === "upload" ||
                (step.key === "review" && canNavigateReview) ||
                (step.key === "explain" && canNavigateExplain);

              return (
                <div key={step.key} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!isEnabled || isBusy}
                    onClick={() => isEnabled && onNavigate(step.key)}
                    className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                      isActive
                        ? "bg-teal-900/8 text-[#0B5E58] font-semibold"
                        : isEnabled
                          ? "text-slate-700 hover:text-[#0F2426] hover:bg-teal-950/5 cursor-pointer"
                          : "text-slate-400 cursor-not-allowed"
                    }`}
                  >
                    {index + 1}.{" "}
                    {language === "kn" ? step.labelKn : step.labelEn}
                  </button>
                  {index < STEPS.length - 1 && (
                    <ChevronRight
                      className="w-3.5 h-3.5 text-slate-400 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </nav>

          {/* Zone 3: Language Switcher */}
          <div
            role="group"
            aria-label="Language choice"
            className="inline-flex items-center p-0.5 bg-teal-950/6 border border-teal-950/10 rounded-xl shrink-0"
          >
            <button
              type="button"
              onClick={() => onChangeLanguage("kn")}
              className={`min-h-[36px] px-3 py-1 text-xs sm:text-sm font-semibold rounded-[10px] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                language === "kn"
                  ? "bg-white text-[#0B5E58] shadow-sm"
                  : "text-slate-600 hover:text-[#0F2426]"
              }`}
            >
              ಕನ್ನಡ
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage("en")}
              className={`min-h-[36px] px-3 py-1 text-xs sm:text-sm font-semibold rounded-[10px] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                language === "en"
                  ? "bg-white text-[#0B5E58] shadow-sm"
                  : "text-slate-600 hover:text-[#0F2426]"
              }`}
            >
              English
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Step Strip (non-sticky so fixed/sticky mobile height stays <= 15%) */}
      <nav
        aria-label="Mobile steps"
        className="md:hidden border-b border-teal-950/8 bg-white/55 backdrop-blur-md"
      >
        <div className="max-w-6xl mx-auto px-4 py-2 flex items-center justify-between gap-1 text-xs font-medium">
          {STEPS.map((step, index) => {
            const isActive = currentStep === step.key;
            const isEnabled =
              step.key === "upload" ||
              (step.key === "review" && canNavigateReview) ||
              (step.key === "explain" && canNavigateExplain);

            return (
              <div key={step.key} className="flex items-center gap-1 min-w-0">
                <button
                  type="button"
                  disabled={!isEnabled || isBusy}
                  onClick={() => isEnabled && onNavigate(step.key)}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? "bg-white text-[#0B5E58] font-semibold shadow-xs border border-teal-950/10"
                      : isEnabled
                        ? "text-slate-700 cursor-pointer"
                        : "text-slate-400 cursor-not-allowed"
                  }`}
                >
                  {index + 1}.{" "}
                  {language === "kn" ? step.labelKn : step.labelEn}
                </button>
                {index < STEPS.length - 1 && (
                  <ChevronRight
                    className="w-3.5 h-3.5 text-slate-400 shrink-0"
                    aria-hidden="true"
                  />
                )}
              </div>
            );
          })}
        </div>
      </nav>
    </>
  );
}
