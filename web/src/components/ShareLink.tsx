import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

/**
 * The address of the static share page for a route (built by scripts/share-pages.mjs).
 * Link previews ignore the "#/..." part of hash routes, so sharing the share page is what
 * makes LINE, Facebook or X show this page's own title, description and image.
 */
export function shareUrl(path: string, href: string = window.location.href): string {
  return new URL(`share/${path.replace(/^\/+|\/+$/g, "")}/`, href).toString();
}

/**
 * A button that copies the page's share link, with a selectable field when the clipboard is unavailable.
 * `path` names a prepared share page; `hash` copies the page's own address, for pages with too many
 * combinations to prepare one each.
 */
export function ShareLink({ path, hash, label = "複製分享連結", copied = "已複製。打開網址就會看到同一組對戰。" }: { path?: string; hash?: string; label?: string; copied?: string }) {
  const url = hash === undefined ? shareUrl(path ?? "") : new URL(hash, window.location.href).href;
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state === "manual") {
      field.current?.focus();
      field.current?.select();
    }
  }, [state]);

  const copy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("manual");
    }
  };

  return (
    <div className="share-link">
      <button type="button" className="btn" onClick={() => void copy()}>
        <Icon name="link" size={18} />
        {label}
      </button>
      <div role="status" className="share-status">
        {state === "copied" && <p className="muted small">{hash === undefined ? "已複製。貼到 LINE 或社群時，會顯示這一頁的標題與預覽圖。" : copied}</p>}
        {state === "manual" && (
          <div className="field">
            <label htmlFor="share-url">無法自動複製，請手動複製這個網址</label>
            <input ref={field} id="share-url" className="input" readOnly value={url} onFocus={(e) => e.target.select()} />
          </div>
        )}
      </div>
    </div>
  );
}
