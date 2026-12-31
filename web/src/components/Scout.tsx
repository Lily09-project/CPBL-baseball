import { useState } from "react";
import type { MetricDefinition, PlayerSummary, PlayerDetail } from "../lib/types";
import { routeToHash } from "../lib/router";
import { useShelf, strings } from "./useShelf";

export function Scout({
  players,
  metrics,
  focus,
}: {
  players: (PlayerSummary | PlayerDetail)[];
  metrics: MetricDefinition[];
  focus?: PlayerDetail;
}) {
  const [weights, set] = useState<Record<string, number>>({});
  const [min, limit] = useState(0);
  const [active, show] = useState(false);
  const enabled = metrics.map((m) => ({ ...m, w: weights[m.key] ?? 1 })).filter((m) => m.w > 0);
  const total = enabled.reduce((s, m) => s + m.w, 0);
  const ranked = (active ? players : [])
    .flatMap((p) => {
      if (
        !total ||
        p.trials <= 0 || p.trials < min ||
        focus?.player_id === p.player_id ||
        enabled.some((m) => p.percentiles[m.key] == null || (focus && focus.percentiles[m.key] == null))
      )
        return [];
      const score =
        enabled.reduce(
          (s, m) => s + m.w * (focus ? 100 - Math.abs(p.percentiles[m.key]! - focus.percentiles[m.key]!) : p.percentiles[m.key]!),
          0,
        ) / total;
      return [{ p, score }];
    })
    .sort((a, b) => b.score - a.score);
  return (
    <section className="card stack" aria-label="球探工作台">
      {focus && (
        <p>
          能力徽章 ·{" "}
          {metrics
            .filter((m) => (focus.percentiles[m.key] ?? 0) >= 80)
            .map((m) => "◆ " + m.label)
            .join("　") || "目前沒有達標項目"}
          （聯盟 PR 80 以上）
        </p>
      )}
      <details onToggle={e=>show(e.currentTarget.open)}>
        <summary className="workbench-title">{focus ? "探索相似球風" : "自訂能力排行"}</summary>
        <div className="workbench">
          <p>
            {focus ? "以 100 減去加權平均百分位差距" : "依聯盟百分位加權平均"}，只列出指標完整的前十名。權重設為零可排除該項。
          </p>
          <label>
            最低樣本數
            <input
              className="input"
              type="number"
              min="0"
              value={min}
              onChange={(e) => limit(Math.max(0, Number(e.target.value)))}
            />
          </label>
          {metrics.map((m) => (
            <label key={m.key}>
              {m.label} × {weights[m.key] ?? 1}
              <input
                type="range"
                min="0"
                max="5"
                value={weights[m.key] ?? 1}
                onChange={(e) => set({ ...weights, [m.key]: Number(e.target.value) })}
              />
            </label>
          ))}
          <ol>
            {ranked.slice(0, 10).map(({ p, score }) => (
              <li key={p.player_id}>
                <a href={routeToHash({ name: "player", id: p.player_id, type: p.type })}>{p.name}</a> · {p.team} ·{" "}
                {score.toFixed(1)} 分
              </li>
            ))}
          </ol>
          {!ranked.length && <p>沒有符合條件的球員，請檢查權重和樣本數。</p>}
        </div>
      </details>
    </section>
  );
}

export function MatchShelf({ hash }: { hash: string }) {
  const [list, save, msg] = useShelf("duels", strings, []);
  const [name, edit] = useState("");
  const entries = list.map((s) => s.split("|")).filter(([, url]) => url?.startsWith("#/duel?"));
  return (
    <details>
      <summary className="workbench-title">儲存雙方陣容</summary>
      <div className="workbench">
        <label>
          對戰名稱
          <input className="input" maxLength={30} value={name} onChange={(e) => edit(e.target.value.replaceAll("|", ""))} />
        </label>
        <button
          className="btn"
          disabled={!name.trim()}
          onClick={() => save([name.trim() + "|" + hash, ...list.filter((x) => !x.startsWith(name.trim() + "|"))].slice(0, 12))}
        >
          保存對戰
        </button>
        <p>最多十二組，同名會取代。{msg}</p>
        {entries.map(([n, url], i) => (
          <div key={i}>
            <a href={url}>{n}</a>{" "}
            <button className="btn" onClick={() => save(list.filter((x) => x !== n + "|" + url))}>
              移除對戰
            </button>
          </div>
        ))}
      </div>
    </details>
  );
}

export function Coach({ choices }: { choices: { name: string; value: number }[] }) {
  const [pick, choose] = useState<number>();
  const best = Math.max(...choices.map((c) => c.value));
  if (choices.length < 2) return null;
  return (
    <details className="card">
      <summary className="workbench-title">臨場代打挑戰</summary>
      <div className="workbench">
        <p>面對目前投手，選出估計上壘機率最高的代打。以現有對戰估算評分。</p>
        {choices.map((c, i) => (
          <button type="button" className="btn" key={i} disabled={pick !== undefined} onClick={() => choose(i)}>
            {c.name}
            {pick !== undefined ? " · " + (100 * c.value).toFixed(1) + "%" : ""}
          </button>
        ))}
        {pick !== undefined && (
          <p role="status">
            {choices[pick]?.value === best
              ? "選中最高機率"
              : "最高機率為 " +
                choices
                  .filter((c) => c.value === best)
                  .map((c) => c.name)
                  .join("、")}{" "}
            · 估計值不代表實際打席結果。
            <button className="btn" onClick={() => choose(undefined)}>
              重新挑選
            </button>
          </p>
        )}
      </div>
    </details>
  );
}
