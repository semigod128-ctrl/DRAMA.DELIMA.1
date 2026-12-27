import { useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../utils/pwa";

export function PWAInstallButton({ variant = "secondary" }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        data-testid="pwa-install-btn"
        onClick={install}
        className={
          variant === "primary"
            ? "min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#1D3A72] hover:bg-[#162D59] text-white dark:bg-[#8AB0F4] dark:text-[#0E131D] dark:hover:bg-[#A6C4F8] transition-colors whitespace-nowrap shrink-0"
            : "min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#1D3A72] dark:border-[#8AB0F4] text-[#1D3A72] dark:text-[#8AB0F4] hover:bg-[#1D3A72] hover:text-white dark:hover:bg-[#8AB0F4] dark:hover:text-[#0E131D] transition-colors whitespace-nowrap shrink-0"
        }
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Install app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          data-testid="pwa-ios-install-btn"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Install on iOS</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-title"
              className="w-full max-w-sm rounded-md border border-stone-200 dark:border-stone-800 bg-[#F9F8F4] dark:bg-[#141619] p-6 text-stone-900 dark:text-stone-100 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 id="ios-install-title" className="font-serif text-lg font-semibold">
                  Install DRAMA.DELIMA on iOS
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close iOS install instructions"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-stone-600 dark:text-stone-300 list-decimal pl-5">
                <li>
                  Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong>Add</strong> for full-screen offline catalog access.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[42px] rounded-md bg-[#1D3A72] text-white dark:bg-[#8AB0F4] dark:text-[#0E131D] text-sm font-medium transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
