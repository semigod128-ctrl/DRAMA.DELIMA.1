import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Wrench,
  X
} from "lucide-react";
import {
  buildDebugReport,
  clearDiagnostics,
  getDiagnostics,
  inspectRuntimeEnvironment,
  recordDiagnostic,
  subscribeDiagnostics
} from "../utils/selfHealing";

const SEVERITY_FILTERS = [
  { id: "all", label: "All" },
  { id: "error", label: "Errors" },
  { id: "warn", label: "Warnings" },
  { id: "healed", label: "Healed" },
  { id: "info", label: "Info" }
];

function formatBytes(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

function getSeverityClasses(severity) {
  switch (severity) {
    case "error":
      return "text-red-700 dark:text-red-400";
    case "warn":
      return "text-amber-700 dark:text-amber-400";
    case "healed":
      return "text-emerald-700 dark:text-emerald-400";
    default:
      return "text-[#1D3A72] dark:text-[#8AB0F4]";
  }
}

function triggerJsonDownload(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8"
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function MaintenanceDialog({
  open,
  onClose,
  onRunScan,
  onAutoHeal,
  onResetCaches,
  getDebugContext
}) {
  const closeBtnRef = useRef(null);
  const [activeTab, setActiveTab] = useState("scan");
  const [scanning, setScanning] = useState(false);
  const [swChecking, setSwChecking] = useState(false);
  const [report, setReport] = useState(null);
  const [actionMessage, setActionMessage] = useState("");
  const [events, setEvents] = useState(() => getDiagnostics());
  const [severityFilter, setSeverityFilter] = useState("all");
  const [envSnapshot, setEnvSnapshot] = useState(() => inspectRuntimeEnvironment());
  const [copiedBundle, setCopiedBundle] = useState(false);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    setEvents([...getDiagnostics()]);
    setEnvSnapshot(inspectRuntimeEnvironment());
    const unsubscribe = subscribeDiagnostics(() => {
      setEvents([...getDiagnostics()]);
    });
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      unsubscribe();
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || report || scanning) return;
    setScanning(true);
    onRunScan()
      .then((res) => {
        setReport(res);
        setEnvSnapshot(inspectRuntimeEnvironment());
      })
      .finally(() => setScanning(false));
  }, [open, report, scanning, onRunScan]);

  const filteredEvents = useMemo(() => {
    if (severityFilter === "all") return events;
    return events.filter((ev) => ev.severity === severityFilter);
  }, [events, severityFilter]);

  const errorCount = useMemo(
    () => events.filter((ev) => ev.severity === "error").length,
    [events]
  );

  if (!open) return null;

  const handleRunScan = async () => {
    setScanning(true);
    setActionMessage("");
    try {
      const next = await onRunScan();
      setReport(next);
      setEnvSnapshot(inspectRuntimeEnvironment());
      setActionMessage(
        next.repairedCount > 0
          ? `Scan complete — automatically repaired ${next.repairedCount} item(s).`
          : "Scan complete — all security, catalog, and sync checks verified."
      );
    } finally {
      setScanning(false);
    }
  };

  const handleAutoHeal = () => {
    const res = onAutoHeal();
    setEnvSnapshot(inspectRuntimeEnvironment());
    setActionMessage(
      res.repairedCount > 0
        ? `Self-healing repaired ${res.repairedCount} storage issue(s): ${res.notes.join(" ")}`
        : "Self-healing verified watchlist, theme, grid layout, and cache — no issues found."
    );
  };

  const handleResetCaches = () => {
    const res = onResetCaches();
    setEnvSnapshot(inspectRuntimeEnvironment());
    setActionMessage(
      `Cleared web archive cache and reset ${res.clearedPosters} poster recovery record(s).`
    );
  };

  const handleCheckSwUpdate = async () => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      setActionMessage("Service worker updates are not supported in this browser.");
      return;
    }
    setSwChecking(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) {
        setActionMessage("No active service worker registration found yet.");
        recordDiagnostic("pwa", "info", "Checked for updates: no service worker registered.");
        return;
      }
      await reg.update();
      const hasWaiting = Boolean(reg.waiting);
      const msg = hasWaiting
        ? "An updated offline bundle is ready — reload when convenient."
        : "Offline service worker is up to date.";
      setActionMessage(msg);
      recordDiagnostic("pwa", "info", msg);
      setEnvSnapshot(inspectRuntimeEnvironment());
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Service worker update check failed.";
      setActionMessage(msg);
      recordDiagnostic("pwa", "warn", msg);
    } finally {
      setSwChecking(false);
    }
  };

  const createBundle = () =>
    buildDebugReport({
      environment: inspectRuntimeEnvironment(),
      scanReport: report,
      events: getDiagnostics(),
      appContext: typeof getDebugContext === "function" ? getDebugContext() : {}
    });

  const handleCopyDebugBundle = async () => {
    const bundle = createBundle();
    const jsonText = JSON.stringify(bundle, null, 2);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(jsonText);
      } else {
        const input = document.createElement("textarea");
        input.value = jsonText;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      setCopiedBundle(true);
      setActionMessage("Copied redacted debug JSON bundle to clipboard.");
      window.setTimeout(() => setCopiedBundle(false), 2200);
    } catch {
      setActionMessage("Clipboard blocked — use Download JSON instead.");
    }
  };

  const handleDownloadDebugBundle = () => {
    const bundle = createBundle();
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    triggerJsonDownload(`dramadelima-debug-${stamp}.json`, bundle);
    setActionMessage("Downloaded redacted debug JSON report.");
  };

  const tabs = [
    { id: "scan", label: "Health Scan", icon: ShieldCheck },
    {
      id: "log",
      label: `Debug Log (${events.length})`,
      icon: Terminal,
      hasError: errorCount > 0
    },
    { id: "env", label: "Environment", icon: Activity }
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="maintenance-dialog-title"
        data-testid="maintenance-dialog"
        className="relative sm:my-auto w-full max-w-2xl max-h-[92vh] sm:max-h-[88vh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-[#F9F8F4] dark:bg-[#141619] text-stone-900 dark:text-stone-100 shadow-2xl"
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <span className="h-1 w-10 rounded-full bg-stone-300 dark:bg-stone-700" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between gap-4 border-b border-stone-200 dark:border-stone-800 bg-[#F9F8F4]/95 dark:bg-[#141619]/95 backdrop-blur-sm px-5 sm:px-6 py-3.5 sm:py-4 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#1D3A72] dark:text-[#8AB0F4]" aria-hidden="true" />
            <h2
              id="maintenance-dialog-title"
              className="font-serif text-lg sm:text-xl font-semibold text-stone-950 dark:text-stone-100 truncate"
            >
              Self-Healing &amp; Debug Console
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close maintenance panel"
            className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-xl sm:rounded-md border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800 transition-colors shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Section Tabs */}
        <div
          role="tablist"
          aria-label="Maintenance and debugging sections"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-stone-200 dark:border-stone-800 bg-[#F4F2EC] dark:bg-[#111214] px-4 sm:px-6 py-2 shrink-0"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                data-testid={`maintenance-tab-${tab.id}`}
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id === "env") {
                    setEnvSnapshot(inspectRuntimeEnvironment());
                  }
                }}
                className={`min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 rounded-lg sm:rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? "bg-[#1D3A72] text-white dark:bg-[#8AB0F4] dark:text-[#0E131D]"
                    : "text-stone-700 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.hasError && !active && (
                  <span className="h-2 w-2 rounded-full bg-red-600 dark:bg-red-400" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {actionMessage && (
            <p
              role="status"
              data-testid="maintenance-action-status"
              className="rounded-xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] px-3.5 py-2.5 text-xs text-[#1D3A72] dark:text-[#8AB0F4]"
            >
              {actionMessage}
            </p>
          )}

          {activeTab === "scan" && (
            <>
              <p className="text-xs sm:text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                Verify catalog integrity, HTTPS poster allowlists, watchlist &amp; layout storage health, service worker readiness, and cloud sync connectivity.
              </p>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  data-testid="run-security-scan-btn"
                  onClick={handleRunScan}
                  disabled={scanning}
                  className="col-span-2 sm:col-span-1 min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1D3A72] hover:bg-[#162D59] dark:bg-[#8AB0F4] dark:text-[#0E131D] rounded-xl sm:rounded-md transition-colors disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${scanning ? "animate-spin" : ""}`} aria-hidden="true" />
                  <span>{scanning ? "Scanning..." : "Run scan"}</span>
                </button>

                <button
                  type="button"
                  data-testid="auto-heal-storage-btn"
                  onClick={handleAutoHeal}
                  className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-800 dark:text-stone-200 border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl sm:rounded-md transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Auto-heal</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetCaches}
                  className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-800 dark:text-stone-200 border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl sm:rounded-md transition-colors"
                >
                  <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Reset cache</span>
                </button>

                <button
                  type="button"
                  onClick={handleCheckSwUpdate}
                  disabled={swChecking}
                  className="col-span-2 sm:col-span-1 min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-800 dark:text-stone-200 border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl sm:rounded-md transition-colors disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${swChecking ? "animate-spin" : ""}`} aria-hidden="true" />
                  <span>Check SW update</span>
                </button>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                  <span className="font-mono uppercase tracking-[0.12em]">
                    Verification Checklist
                  </span>
                  {report && (
                    <span className="font-mono tabular-nums">
                      Last run: {new Date(report.scannedAtIso).toLocaleTimeString()}
                    </span>
                  )}
                </div>

                {report ? (
                  <ul
                    data-testid="security-scan-results"
                    className="divide-y divide-stone-200 dark:divide-stone-800 rounded-xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E]"
                  >
                    {report.checks.map((item) => (
                      <li key={item.id} className="p-3.5 flex items-start gap-3">
                        {item.status === "warn" ? (
                          <AlertTriangle
                            className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs sm:text-sm font-medium text-stone-900 dark:text-stone-100">
                              {item.area}
                            </p>
                            <span className="font-mono text-[10px] uppercase tracking-wider text-stone-500 dark:text-stone-400">
                              [{item.status}]
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                            {item.detail}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Running diagnostic verification...
                  </p>
                )}
              </div>
            </>
          )}

          {activeTab === "log" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="group"
                  aria-label="Filter debug log by severity"
                  className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
                >
                  {SEVERITY_FILTERS.map((flt) => {
                    const active = severityFilter === flt.id;
                    return (
                      <button
                        key={flt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSeverityFilter(flt.id)}
                        className={`min-h-[36px] px-2.5 py-1 text-xs font-medium rounded-lg sm:rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? "border-[#1D3A72] bg-[#1D3A72]/10 text-[#1D3A72] dark:border-[#8AB0F4] dark:bg-[#8AB0F4]/15 dark:text-[#8AB0F4]"
                            : "border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] text-stone-600 dark:text-stone-400"
                        }`}
                      >
                        {flt.label}
                      </button>
                    );
                  })}
                </div>

                {events.length > 0 && (
                  <button
                    type="button"
                    onClick={() => clearDiagnostics()}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 text-xs text-stone-600 hover:text-stone-950 dark:text-stone-400 dark:hover:text-stone-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear log</span>
                  </button>
                )}
              </div>

              {filteredEvents.length > 0 ? (
                <ul
                  data-testid="debug-log-list"
                  className="divide-y divide-stone-200 dark:divide-stone-800 rounded-xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] text-xs"
                >
                  {filteredEvents.map((ev) => (
                    <li key={ev.id} className="p-3.5 space-y-1.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span
                            className={`font-mono uppercase text-[10px] tracking-wider mr-2 ${getSeverityClasses(
                              ev.severity
                            )}`}
                          >
                            {ev.category} · {ev.severity}
                          </span>
                          <p className="mt-0.5 text-stone-800 dark:text-stone-200 break-words">
                            {ev.message}
                          </p>
                        </div>
                        <span className="font-mono text-[10px] tabular-nums text-stone-400 shrink-0">
                          {new Date(ev.timestampIso).toLocaleTimeString()}
                        </span>
                      </div>

                      {ev.meta && (
                        <details className="pt-1">
                          <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-wider text-stone-500 hover:text-stone-800 dark:hover:text-stone-200">
                            Metadata
                          </summary>
                          <pre className="mt-1.5 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded border border-stone-200 dark:border-stone-800 bg-[#F9F8F4] dark:bg-[#111214] p-2 font-mono text-[10px] text-stone-700 dark:text-stone-300">
                            {JSON.stringify(ev.meta, null, 2)}
                          </pre>
                        </details>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] px-4 py-6 text-center text-xs text-stone-500 dark:text-stone-400">
                  {events.length === 0
                    ? "No diagnostic events recorded yet in this session."
                    : `No ${severityFilter} events recorded in this session.`}
                </p>
              )}
            </div>
          )}

          {activeTab === "env" && (
            <div className="space-y-4">
              <dl
                data-testid="environment-snapshot"
                className="grid grid-cols-2 gap-3 text-xs"
              >
                <div className="rounded-xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Network
                  </dt>
                  <dd className="mt-1 font-medium text-stone-900 dark:text-stone-100">
                    {envSnapshot.online ? "Online" : "Offline"}
                  </dd>
                </div>

                <div className="rounded-xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Viewport
                  </dt>
                  <dd className="mt-1 font-mono tabular-nums text-stone-900 dark:text-stone-100">
                    {envSnapshot.viewport} ({envSnapshot.devicePixelRatio}x)
                  </dd>
                </div>

                <div className="rounded-xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Local Storage
                  </dt>
                  <dd className="mt-1 font-mono tabular-nums text-stone-900 dark:text-stone-100">
                    {formatBytes(envSnapshot.storageBytes)} · {envSnapshot.storageKeyCount} keys
                  </dd>
                </div>

                <div className="rounded-xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Service Worker
                  </dt>
                  <dd className="mt-1 font-medium capitalize text-stone-900 dark:text-stone-100">
                    {envSnapshot.serviceWorker}
                  </dd>
                </div>

                <div className="col-span-2 rounded-xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Client &amp; Route
                  </dt>
                  <dd className="mt-1 text-stone-800 dark:text-stone-200 break-words">
                    {envSnapshot.userAgentSummary}
                  </dd>
                  <dd className="mt-1 font-mono text-[11px] text-stone-500 dark:text-stone-400">
                    {envSnapshot.protocol} · {envSnapshot.hash}
                  </dd>
                </div>
              </dl>

              {envSnapshot.failedPosterUrls.length > 0 && (
                <div className="rounded-xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] p-3.5 text-xs">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#7C5620] dark:text-[#D4A96A]">
                    Fallback Poster URLs ({envSnapshot.failedPosterUrls.length})
                  </p>
                  <ul className="mt-2 space-y-1 font-mono text-[11px] text-stone-600 dark:text-stone-400 break-all">
                    {envSnapshot.failedPosterUrls.map((url) => (
                      <li key={url}>{url}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="copy-debug-bundle-btn"
                  onClick={handleCopyDebugBundle}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-md bg-[#1D3A72] hover:bg-[#162D59] dark:bg-[#8AB0F4] dark:text-[#0E131D] px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors"
                >
                  {copiedBundle ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Copied debug JSON</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>Copy debug JSON</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="download-debug-bundle-btn"
                  onClick={handleDownloadDebugBundle}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181A1E] px-4 py-2 text-xs sm:text-sm font-medium text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Download debug JSON</span>
                </button>
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Exported debug bundles automatically omit account emails, auth tokens, and personal watchlist notes.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export { MaintenanceDialog };
