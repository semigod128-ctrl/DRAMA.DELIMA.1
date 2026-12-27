import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "../utils/pwa";

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-indicator"
      className="fixed bottom-16 sm:bottom-5 left-4 z-40 inline-flex items-center gap-2 rounded-md border border-[#7C5620]/40 dark:border-[#D4A96A]/40 bg-[#F9F8F4]/95 dark:bg-[#181A1E]/95 px-3 py-1.5 text-xs font-medium text-[#7C5620] dark:text-[#D4A96A] shadow-md backdrop-blur-sm"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Offline mode — cached archive &amp; watchlist active</span>
    </div>
  );
}
