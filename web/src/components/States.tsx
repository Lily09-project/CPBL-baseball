import type { ReactNode } from "react";
import type { DatasetState } from "../app/hooks";
import { PageHead } from "./PageHead";

export function Loading({ label = "資料載入中" }: { label?: string }) {
  return (
    <div className="state state-loading" role="status" aria-live="polite">
      <span className="state-label">
        <span className="spinner" aria-hidden="true" />
        {label}…
      </span>
      {/* Static column placeholders: no shimmer, so nothing animates forever. */}
      <span className="state-skeleton" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
    </div>
  );
}

export function ErrorState({ error }: { error: Error }) {
  return (
    <div className="state state-error" role="alert">
      <span className="state-kicker">資料錯誤</span>
      <strong className="state-title">無法顯示這個頁面</strong>
      <p>{error.message}</p>
      <p className="muted">請確認網路連線後重試。若仍無法載入，請稍後再試。</p>
      <button className="btn" type="button" onClick={()=>window.dispatchEvent(new Event("retry-datasets"))}>只重試資料</button>
      <button className="btn" type="button" onClick={() => window.location.reload()}>重新載入頁面</button>
    </div>
  );
}

export function EmptyState({ title, kicker = "查無資料", children }: { title: string; kicker?: string; children?: ReactNode }) {
  return (
    <div className="state state-empty">
      <span className="state-kicker" aria-hidden="true">
        {kicker}
      </span>
      <strong className="state-title">{title}</strong>
      {children}
    </div>
  );
}

/** Render children only once every dataset is ready; otherwise show state. */
export function Gate<T extends unknown[]>({
  states,
  heading,
  children,
}: {
  states: { [K in keyof T]: DatasetState<T[K]> };
  /** Page title shown while loading or failed, for pages whose own <h1> is rendered from the data. */
  heading?: string;
  children: (...data: T) => ReactNode;
}) {
  const framed = (state: ReactNode) =>
    heading ? (
      <div className="stack">
        <PageHead title={heading} />
        {state}
      </div>
    ) : (
      state
    );
  const failed = states.find((s) => s.status === "error");
  if (failed && failed.status === "error") return framed(<ErrorState error={failed.error} />);
  if (states.some((s) => s.status === "loading")) return framed(<Loading />);
  const data = states.map((s) => (s.status === "ready" ? s.data : undefined)) as T;
  return <>{children(...data)}</>;
}
