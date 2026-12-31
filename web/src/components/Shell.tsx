import { DeskBoot } from "./Desk";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useDataset, useRoute } from "../app/hooks";
import { DATA_FROZEN } from "../lib/dataPolicy";
import { formatDate, formatDateTime, freshness } from "../lib/format";
import { favouriteKey } from "../lib/favourites";
import { MODEL_CARD_URL, REPO_URL } from "../lib/links";
import NAV from "../lib/nav.json";
import { routeToHash, type Route } from "../lib/router";
import { SEARCH_EVENT } from "../lib/search";
import { useStoredList } from "../lib/storedList";
import { setTheme, useTheme } from "../lib/theme";
import { CommandPalette } from "./CommandPalette";
import "./Shell.css";
import { Icon } from "./Icon";
import { InstallHint } from "./InstallHint";
import { PageTools } from "./PageTools";
import { PageGuide } from "./PageGuide";

type NavItem = (typeof NAV)[number];
/** The decision lab is a separate page next to this one; every other entry is a hash route. */
const navHref = (item: NavItem) => (item.href.startsWith("#") ? item.href : `${import.meta.env.BASE_URL}${item.href}`);

/**
 * One flat list from tablets up. Phones keep the five everyday pages in the bar and put the rest
 * under 更多, so no label has to break over two lines.
 */
function SiteNav({ route }: { route: Route }) {
  const more = useRef<HTMLDetailsElement>(null);
  const isCurrent = (item: NavItem) => (item.match as string[]).includes(route.name);
  const link = (item: NavItem) => <a href={navHref(item)} aria-current={isCurrent(item) ? "page" : undefined}>{item.label}</a>;
  const rest = NAV.filter((item) => !item.phone);

  useEffect(() => {
    const close = (focus: boolean) => {
      if (!more.current?.open) return;
      more.current.open = false;
      if (focus) more.current.querySelector("summary")?.focus();
    };
    const onPointer = (event: PointerEvent) => { if (!more.current?.contains(event.target as Node)) close(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(true); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const onChoose = (event: MouseEvent) => {
    const chosen = (event.target as Element).closest("a");
    if (!chosen || !more.current) return;
    more.current.open = false;
    // Choosing the page you are on goes nowhere, so focus returns to the button instead of being lost.
    if (chosen.href === window.location.href && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      more.current.querySelector("summary")?.focus();
    }
  };

  return (
    <nav aria-label="主要頁面" className="site-nav">
      <ul>
        {NAV.map((item) => <li key={item.label} className={item.phone ? undefined : "nav-wide"}>{link(item)}</li>)}
        <li className="nav-more">
          <details key={route.name} ref={more}>
            <summary data-current={rest.some(isCurrent) || undefined}>更多</summary>
            <ul onClick={onChoose}>{rest.map((item) => <li key={item.label}>{link(item)}</li>)}</ul>
          </details>
        </li>
      </ul>
    </nav>
  );
}

/** Light and dark; the icon shows what a press switches to. */
function ThemeButton() {
  const next = useTheme() === "dark" ? "light" : "dark";
  return (
    <button type="button" className="btn tool-search tool-theme" aria-label={next === "dark" ? "切換成深色" : "切換成淺色"} onClick={() => setTheme(next)}>
      <Icon name={next === "dark" ? "moon" : "sun"} size={18} />
    </button>
  );
}

// Both Ctrl+K and ⌘K open search; show the one this platform's keyboard has.
const SHORTCUT_HINT = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘K" : "Ctrl K";

export function Shell({ children }: { children: ReactNode }) {
  const [route] = useRoute();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const provenance = useDataset("provenance.json");
  const favourites = useStoredList(favouriteKey("batter")).ids.length + useStoredList(favouriteKey("pitcher")).ids.length;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "SELECT" || target.tagName === "TEXTAREA");
      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        setPaletteOpen(true);
      }
    };
    const onAsk = () => setPaletteOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(SEARCH_EVENT, onAsk);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(SEARCH_EVENT, onAsk);
    };
  }, []);

  const age = provenance.status === "ready" ? freshness(provenance.data.generated_at, new Date()) : null;

  return (
    <>
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>
        跳到主要內容
      </a>
      <header className="site-header">
        <div className="site-header-inner">
          <a className="brand" href={routeToHash({ name: "home" })}>
            <svg className="brand-mark" viewBox="0 0 44 44" aria-hidden="true">
              <circle cx="22" cy="22" r="20" className="ball" />
              <path d="M10 8c5.5 7.5 5.5 20.5 0 28M34 8c-5.5 7.5-5.5 20.5 0 28" className="seam" />
            </svg>
            <span className="brand-text">
              <strong>中職數據實驗室</strong>
              <span>CPBL Scouting Lab</span>
            </span>
          </a>
          <SiteNav route={route} />
          <div className="site-tools">
            <a className="btn tool-search tool-favourites" href={routeToHash({ name: "favorites" })} aria-current={route.name === "favorites" ? "page" : undefined}>
              <Icon name="star" size={17} /> <span className="tool-search-text">收藏球員</span> {favourites > 0 && <span className="tool-count">{favourites}</span>}
            </a>
            <button type="button" className="btn tool-search" onClick={() => setPaletteOpen(true)} aria-keyshortcuts="Control+K Meta+K /">
              <Icon name="search" size={17} /> <span className="tool-search-text">搜尋球員</span> <kbd aria-hidden="true">{SHORTCUT_HINT}</kbd>
            </button>
            <ThemeButton />
          </div>
        </div>
        {/* Status bar: the edition (snapshot) date and the freeze notice, full width. */}
        <div className="dateline-bar">
          <p className="dateline">
            {/* The slot keeps its height while provenance loads. */}
            <span className="dateline-edition" data-testid="edition-date">
              {provenance.status === "ready" ? (
                <>
                  <span className="dateline-mark" aria-hidden="true" />
                  <time dateTime={provenance.data.generated_at}>{formatDate(provenance.data.generated_at)}</time> 快照版
                  {DATA_FROZEN && <span className="dateline-frozen">・資料已凍結</span>}
                </>
              ) : (
                <span aria-hidden="true">&nbsp;</span>
              )}
            </span>
            <span className="dateline-ear">非官方分析示範・不是即時戰績</span>
          </p>
        </div>
      </header>
      <main id="main" data-route={route.name} tabIndex={-1}>
        {children}
      </main>
      <footer className="site-footer">
        <div className="site-footer-inner">
          <p className="footer-note">
            資料來自 CPBL 官方公開頁面的已驗證快照
            {provenance.status === "ready" && (
              <>
                （擷取於 {formatDateTime(provenance.data.generated_at)} 台北時間，
                <span data-testid="data-age" data-level={DATA_FROZEN ? "frozen" : age?.level}>
                  {DATA_FROZEN
                    ? "資料已凍結，不再更新"
                    : age?.level === "stale"
                      ? `距今 ${age.days} 天；之後的比賽尚未納入`
                      : "近期更新"}
                </span>
                ）
              </>
            )}
            。非 CPBL 官方服務、不是即時戰績；所有估計與模擬皆為分析示範，不構成任何預測保證。
          </p>
          <p className="muted footer-links">
            <span className="footer-links-label">延伸閱讀</span>
            <a href={routeToHash({ name: "data" })}>方法、限制與資料完整性</a>
            <a href={MODEL_CARD_URL} target="_blank" rel="noopener noreferrer">
              模型卡<span className="visually-hidden">（在新分頁開啟 GitHub）</span>
            </a>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
              原始碼<span className="visually-hidden">（在新分頁開啟 GitHub）</span>
            </a>
          </p>
          <DeskBoot /><InstallHint />
          <PageTools key={"tools"+routeToHash(route)} href={routeToHash(route)} />
          <PageGuide key={routeToHash(route)} />
        </div>
      </footer>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
}
