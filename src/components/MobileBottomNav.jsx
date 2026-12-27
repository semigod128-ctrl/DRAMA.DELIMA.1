import { Bookmark, Clock, Compass, Search } from "lucide-react";
function MobileBottomNav({
  activeTab,
  watchlistCount,
  searchOpen = false,
  onSelectTab,
  onOpenSearch
}) {
  const tabs = [
    { id: "discover", label: "Discover", icon: Compass },
    { id: "search", label: "Search", icon: Search, isAction: true },
    { id: "feed", label: "Daily Feed", icon: Clock },
    { id: "watchlist", label: "Watchlist", icon: Bookmark, count: watchlistCount }
  ];
  return <nav
    aria-label="Mobile navigation"
    data-testid="mobile-bottom-nav"
    className="sm:hidden fixed bottom-0 inset-x-0 z-40 border-t border-stone-200 dark:border-stone-800 bg-[#F9F8F4]/95 dark:bg-[#111214]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
  >
      <div className="grid h-14 grid-cols-4">
        {tabs.map((tab) => {
    const Icon = tab.icon;
    const isActive = tab.isAction ? searchOpen : activeTab === tab.id;
    return <button
      key={tab.id}
      type="button"
      data-testid={`mobile-nav-${tab.id}`}
      aria-current={!tab.isAction && isActive ? "page" : void 0}
      aria-label={tab.isAction ? "Open quick search" : tab.label}
      onClick={() => (tab.isAction ? onOpenSearch?.() : onSelectTab(tab.id))}
      className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium tracking-tight transition-all active:scale-95 ${isActive ? "text-[#1D3A72] dark:text-[#8AB0F4]" : "text-stone-500 dark:text-stone-400"}`}
    >
              {isActive && <span
      aria-hidden="true"
      className="absolute top-0 inset-x-5 h-[2px] rounded-full bg-[#1D3A72] dark:bg-[#8AB0F4]"
    />}
              <span className="relative inline-flex items-center justify-center">
                <Icon
      className="h-5 w-5"
      strokeWidth={isActive ? 2.25 : 1.75}
      aria-hidden="true"
    />
                {typeof tab.count === "number" && tab.count > 0 && <span className="ml-0.5 font-mono text-[10px] tabular-nums">
                    ({tab.count})
                  </span>}
              </span>
              <span className="whitespace-nowrap">{tab.label}</span>
            </button>;
  })}
      </div>
    </nav>;
}
export {
  MobileBottomNav
};
