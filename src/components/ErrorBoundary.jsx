import React from "react";
import { DRAMAS } from "../data/dramas.js";
import { GRID_PREFS_STORAGE_KEY } from "../utils/gridPreferences.js";
import { WEB_ARCHIVE_CACHE_KEY } from "../utils/webArchive.js";
import { autoHealBrowserStorage, recordDiagnostic } from "../utils/selfHealing.js";

const WATCHLIST_STORAGE_KEY = "dramadelima-watchlist-v1";
const THEME_STORAGE_KEY = "dramadelima-theme";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      message: "",
      stack: "",
      componentStack: "",
      repairNote: "",
      copied: false
    };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "An unexpected display error occurred.",
      stack: typeof error?.stack === "string" ? error.stack.split("\n").slice(0, 8).join("\n") : ""
    };
  }

  componentDidCatch(error, info) {
    const componentStack =
      typeof info?.componentStack === "string"
        ? info.componentStack.split("\n").slice(0, 8).join("\n")
        : "";
    this.setState({ componentStack });
    recordDiagnostic("runtime", "error", error?.message || "React render error", {
      name: error?.name || "RenderError",
      stack: typeof error?.stack === "string" ? error.stack.split("\n").slice(0, 6).join("\n") : undefined,
      componentStack: componentStack || undefined
    });
    console.error("DRAMA.DELIMA error boundary:", error);
  }

  handleRepairAndRetry = () => {
    try {
      const catalogMap = new Map(DRAMAS.map((d) => [d.id, d]));
      const result = autoHealBrowserStorage(
        catalogMap,
        WATCHLIST_STORAGE_KEY,
        THEME_STORAGE_KEY,
        WEB_ARCHIVE_CACHE_KEY,
        GRID_PREFS_STORAGE_KEY
      );
      this.setState({
        hasError: false,
        message: "",
        stack: "",
        componentStack: "",
        repairNote:
          result.repairedCount > 0
            ? `Repaired ${result.repairedCount} storage item(s).`
            : "Storage verified clean."
      });
    } catch {
      window.location.reload();
    }
  };

  handleCopyDetails = async () => {
    const payload = JSON.stringify(
      {
        app: "DRAMA.DELIMA",
        timestampIso: new Date().toISOString(),
        message: this.state.message,
        stack: this.state.stack,
        componentStack: this.state.componentStack
      },
      null,
      2
    );
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(payload);
      }
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 2200);
    } catch {
      this.setState({ repairNote: "Select and copy the debug details block below." });
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F9F8F4] dark:bg-[#111214] px-4 py-10">
          <div className="max-w-lg w-full border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] p-6 sm:p-8 rounded-xl sm:rounded-md shadow-sm">
            <p className="text-xs font-mono tracking-widest uppercase text-stone-500 dark:text-stone-400">
              DRAMA.DELIMA · Self-Healing Recovery
            </p>
            <h1 className="mt-3 font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100">
              Something interrupted the reading room
            </h1>
            <p className="mt-3 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              {this.state.message}
            </p>

            {this.state.repairNote && (
              <p className="mt-3 text-xs font-medium text-[#1D3A72] dark:text-[#8AB0F4]">
                {this.state.repairNote}
              </p>
            )}

            <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={this.handleRepairAndRetry}
                className="min-h-[44px] flex-1 px-4 py-2.5 text-sm font-medium bg-[#1D3A72] text-white dark:bg-[#8AB0F4] dark:text-[#0E131D] rounded-xl sm:rounded-md hover:opacity-90 transition-opacity"
              >
                Repair storage &amp; retry
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] px-4 py-2.5 text-sm font-medium border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 rounded-xl sm:rounded-md hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                Reload edition
              </button>
            </div>

            {(this.state.stack || this.state.componentStack) && (
              <details className="mt-5 rounded-md border border-stone-200 dark:border-stone-800 bg-[#F9F8F4] dark:bg-[#111214] p-3 text-xs">
                <summary className="cursor-pointer font-mono uppercase tracking-wider text-stone-600 dark:text-stone-400">
                  Debug details
                </summary>
                <pre className="mt-2.5 max-h-44 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] text-stone-700 dark:text-stone-300">
                  {this.state.stack || ""}
                  {this.state.componentStack ? `\n\nComponent stack:\n${this.state.componentStack}` : ""}
                </pre>
                <button
                  type="button"
                  onClick={this.handleCopyDetails}
                  className="mt-3 min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-800"
                >
                  {this.state.copied ? "Copied debug details" : "Copy debug details"}
                </button>
              </details>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export { ErrorBoundary };
