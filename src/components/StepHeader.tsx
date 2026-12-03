import { Bell, ChevronRight, FileSearch, History, Shield } from "lucide-react";
import type { AppView, DemoStep, DisplayLanguage } from "../types";

interface StepHeaderProps {
  appView: AppView;
  currentStep: DemoStep;
  language: DisplayLanguage;
  canNavigateReview: boolean;
  canNavigateExplain: boolean;
  activeReminderCount: number;
  historyCount: number;
  onChangeView: (view: AppView) => void;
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
  appView,
  currentStep,
  language,
  canNavigateReview,
  canNavigateExplain,
  activeReminderCount,
  historyCount,
  onChangeView,
  onNavigate,
  onChangeLanguage,
  onReset,
  isBusy,
}: StepHeaderProps) {
  const isKn = language === "kn";

  return (
    <>
      <header className="sticky top-0 z-30 h-14 bg-white/75 backdrop-blur-xl border-b border-teal-950/10 shadow-[0_1px_12px_rgba(11,79,74,0.05)]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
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

          {/* Zone 2: Desktop Step Progression OR Active View Indicator + Utility Tabs */}
          <div className="hidden md:flex items-center gap-3 min-w-0">
            {appView === "flow" ? (
              <nav
                aria-label="Steps"
                className="flex items-center gap-1 text-xs lg:text-sm font-medium pr-2 border-r border-teal-950/10"
              >
                {STEPS.map((step, index) => {
                  const isActive = currentStep === step.key;
                  const isEnabled =
                    step.key === "upload" ||
                    (step.key === "review" && canNavigateReview) ||
                    (step.key === "explain" && canNavigateExplain);

                  return (
                    <div key={step.key} className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={!isEnabled || isBusy}
                        onClick={() => isEnabled && onNavigate(step.key)}
                        className={`px-2 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                          isActive
                            ? "bg-teal-900/8 text-[#0B5E58] font-semibold"
                            : isEnabled
                              ? "text-slate-700 hover:text-[#0F2426] hover:bg-teal-950/5 cursor-pointer"
                              : "text-slate-400 cursor-not-allowed"
                        }`}
                      >
                        {index + 1}. {isKn ? step.labelKn : step.labelEn}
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
            ) : (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onChangeView("flow")}
                className="px-2.5 py-1.5 rounded-lg text-xs lg:text-sm font-medium text-slate-700 hover:text-[#0F2426] hover:bg-teal-950/5 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <FileSearch className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isKn ? "ದಾಖಲೆ ಓದಿ" : "Analyze"}</span>
              </button>
            )}

            <nav aria-label="App sections" className="flex items-center gap-1">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onChangeView("reminders")}
                aria-current={appView === "reminders" ? "page" : undefined}
                className={`px-2.5 py-1.5 rounded-lg text-xs lg:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  appView === "reminders"
                    ? "bg-teal-900/10 text-[#0B5E58] font-semibold"
                    : "text-slate-700 hover:text-[#0F2426] hover:bg-teal-950/5"
                }`}
              >
                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isKn ? "ಜ್ಞಾಪನೆ" : "Reminders"}</span>
                {activeReminderCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-[#0B5E58] text-white text-[10px] font-semibold leading-none">
                    {activeReminderCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => onChangeView("history")}
                aria-current={appView === "history" ? "page" : undefined}
                className={`px-2.5 py-1.5 rounded-lg text-xs lg:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  appView === "history"
                    ? "bg-teal-900/10 text-[#0B5E58] font-semibold"
                    : "text-slate-700 hover:text-[#0F2426] hover:bg-teal-950/5"
                }`}
              >
                <History className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isKn ? "ಇತಿಹಾಸ" : "History"}</span>
                {historyCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-teal-900/12 text-[#0B5E58] text-[10px] font-semibold leading-none">
                    {historyCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => onChangeView("privacy")}
                aria-current={appView === "privacy" ? "page" : undefined}
                className={`px-2.5 py-1.5 rounded-lg text-xs lg:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  appView === "privacy"
                    ? "bg-teal-900/10 text-[#0B5E58] font-semibold"
                    : "text-slate-700 hover:text-[#0F2426] hover:bg-teal-950/5"
                }`}
              >
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isKn ? "ಗೌಪ್ಯತೆ" : "Privacy"}</span>
              </button>
            </nav>
          </div>

          {/* Zone 3: Language Switcher */}
          <div
            role="group"
            aria-label="Language choice"
            className="inline-flex items-center p-0.5 bg-teal-950/6 border border-teal-950/10 rounded-xl shrink-0"
          >
            <button
              type="button"
              onClick={() => onChangeLanguage("kn")}
              className={`min-h-[36px] px-2.5 sm:px-3 py-1 text-xs sm:text-sm font-semibold rounded-[10px] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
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
              className={`min-h-[36px] px-2.5 sm:px-3 py-1 text-xs sm:text-sm font-semibold rounded-[10px] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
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

      {/* Mobile Navigation Strip (non-sticky) */}
      <div className="md:hidden border-b border-teal-950/8 bg-white/60 backdrop-blur-md">
        <nav
          aria-label="Mobile sections"
          className="max-w-6xl mx-auto px-3 py-1.5 flex items-center justify-between gap-1 text-xs font-medium overflow-x-auto"
        >
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onChangeView("flow")}
            aria-current={appView === "flow" ? "page" : undefined}
            className={`min-h-[36px] px-2.5 py-1 rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
              appView === "flow"
                ? "bg-white text-[#0B5E58] font-semibold shadow-xs border border-teal-950/10"
                : "text-slate-700"
            }`}
          >
            <FileSearch className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isKn ? "ದಾಖಲೆ" : "Analyze"}</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onChangeView("reminders")}
            aria-current={appView === "reminders" ? "page" : undefined}
            className={`min-h-[36px] px-2.5 py-1 rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
              appView === "reminders"
                ? "bg-white text-[#0B5E58] font-semibold shadow-xs border border-teal-950/10"
                : "text-slate-700"
            }`}
          >
            <Bell className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isKn ? "ಜ್ಞಾಪನೆ" : "Reminders"}</span>
            {activeReminderCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-[#0B5E58] text-white text-[10px] leading-none">
                {activeReminderCount}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onChangeView("history")}
            aria-current={appView === "history" ? "page" : undefined}
            className={`min-h-[36px] px-2.5 py-1 rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
              appView === "history"
                ? "bg-white text-[#0B5E58] font-semibold shadow-xs border border-teal-950/10"
                : "text-slate-700"
            }`}
          >
            <History className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isKn ? "ಇತಿಹಾಸ" : "History"}</span>
            {historyCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-teal-900/12 text-[#0B5E58] text-[10px] leading-none">
                {historyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onChangeView("privacy")}
            aria-current={appView === "privacy" ? "page" : undefined}
            className={`min-h-[36px] px-2.5 py-1 rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
              appView === "privacy"
                ? "bg-white text-[#0B5E58] font-semibold shadow-xs border border-teal-950/10"
                : "text-slate-700"
            }`}
          >
            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isKn ? "ಗೌಪ್ಯತೆ" : "Privacy"}</span>
          </button>
        </nav>

        {appView === "flow" && (
          <nav
            aria-label="Mobile steps"
            className="max-w-6xl mx-auto px-4 pb-1.5 pt-0.5 border-t border-teal-950/6 flex items-center justify-between gap-1 text-xs font-medium"
          >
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
                    className={`min-h-[32px] px-2 py-0.5 rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                      isActive
                        ? "bg-white text-[#0B5E58] font-semibold shadow-xs border border-teal-950/10"
                        : isEnabled
                          ? "text-slate-700 cursor-pointer"
                          : "text-slate-400 cursor-not-allowed"
                    }`}
                  >
                    {index + 1}. {isKn ? step.labelKn : step.labelEn}
                  </button>
                  {index < STEPS.length - 1 && (
                    <ChevronRight
                      className="w-3 h-3 text-slate-400 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </nav>
        )}
      </div>
    </>
  );
}
