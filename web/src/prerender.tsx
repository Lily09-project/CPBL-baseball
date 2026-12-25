/**
 * The front page as static HTML, made at build time by scripts/prerender.mjs from the same
 * components and the same data files the browser uses. index.html shows it until the app has
 * loaded and verified the data, so a slow connection reads the page instead of a spinner.
 */
import { renderToStaticMarkup } from "react-dom/server";
import App from "./App";
import type { Loader } from "./lib/data";
import type { DataFiles } from "./lib/types";

export type HomeFiles = Pick<DataFiles, "league.json" | "provenance.json">;

export function renderHome(files: HomeFiles): string {
  const loader: Loader = {
    load: () => new Promise(() => undefined),
    peek: (name) => (files as Partial<DataFiles>)[name],
    manifest: () => new Promise(() => undefined),
    subscribe: () => () => undefined,
    hasDeploymentChanged: () => false,
    verifiedFiles: () => [],
  };
  return renderToStaticMarkup(<App loader={loader} />);
}
