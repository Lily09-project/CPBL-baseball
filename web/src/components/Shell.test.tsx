import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import NAV from "../lib/nav.json";
import { parseRoute } from "../lib/router";
import { Shell } from "./Shell";

beforeEach(() => { window.location.hash = "#/season"; });
afterEach(() => {
  cleanup();
  window.location.hash = "";
  document.documentElement.removeAttribute("data-theme");
});

const more = () => screen.getByText("更多").closest("details")!;

describe("the site menu", () => {
  it("only lists pages the router knows, and marks each of them as current", () => {
    for (const item of NAV.filter((i) => i.href.startsWith("#"))) expect(item.match as string[]).toContain(parseRoute(item.href).name);
    expect(NAV.filter((i) => i.phone)).toHaveLength(5);
  });

  it("keeps every page reachable on phones: four in the bar, the rest under 更多", () => {
    render(<Shell>x</Shell>);
    const listed = within(more()).getAllByRole("link", { hidden: true }).map((a) => a.textContent);
    expect(listed).toEqual(NAV.filter((i) => !i.phone).map((i) => i.label));
    // The current page is inside, so the button itself carries the mark.
    expect(screen.getByText("更多")).toHaveAttribute("data-current", "true");
  });

  it("closes on Escape with focus back on the button, on a press outside, and on choosing the current page", () => {
    render(<Shell><button type="button">page</button></Shell>);
    const button = screen.getByText("更多");
    more().open = true;
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(more().open).toBe(false);
    expect(button).toHaveFocus();

    more().open = true;
    fireEvent.pointerDown(within(more()).getByText("季末模擬"));
    expect(more().open).toBe(true);
    screen.getByText("page").focus();
    fireEvent.pointerDown(screen.getByText("page"));
    expect(more().open).toBe(false);
    expect(button).not.toHaveFocus();

    more().open = true;
    fireEvent.click(within(more()).getByText("季末模擬"));
    expect(more().open).toBe(false);
    expect(button).toHaveFocus();
  });
});

describe("the theme button", () => {
  it("says what a press will do", () => {
    render(<Shell>x</Shell>);
    fireEvent.click(screen.getByRole("button", { name: "切換成深色" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    fireEvent.click(screen.getByRole("button", { name: "切換成淺色" }));
    expect(document.documentElement).not.toHaveAttribute("data-theme");
  });
});
