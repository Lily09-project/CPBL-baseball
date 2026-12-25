import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShareLink, shareUrl } from "./ShareLink";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("shareUrl", () => {
  it("points at the static share page beside the app, ignoring the hash route", () => {
    expect(shareUrl("player/batter/0000005549", "https://lily09-project.github.io/CPBL-baseball/#/player/batter/0000005549")).toBe(
      "https://lily09-project.github.io/CPBL-baseball/share/player/batter/0000005549/",
    );
    expect(shareUrl("/season/", "http://127.0.0.1:4173/index.html#/season")).toBe("http://127.0.0.1:4173/share/season/");
  });
});

describe("ShareLink", () => {
  it("copies the share link and says what the preview will show", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    render(<ShareLink path="season" />);
    fireEvent.click(screen.getByRole("button", { name: "複製分享連結" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("已複製"));
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/share\/season\/$/));
  });

  it("offers a selected field when the clipboard is unavailable", async () => {
    vi.stubGlobal("navigator", { ...navigator, clipboard: undefined });
    render(<ShareLink path="season" />);
    fireEvent.click(screen.getByRole("button", { name: "複製分享連結" }));
    const field = await screen.findByLabelText("無法自動複製，請手動複製這個網址");
    expect((field as HTMLInputElement).value).toMatch(/\/share\/season\/$/);
    expect(field).toHaveFocus();
  });

  it("copies the page's own address when the page has no prepared share page", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    render(<ShareLink hash="#/matchup?batter=1&pitcher=2" label="複製這組對戰的網址" />);
    fireEvent.click(screen.getByRole("button", { name: "複製這組對戰的網址" }));
    expect(await screen.findByText(/同一組對戰/)).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(new URL("#/matchup?batter=1&pitcher=2", window.location.href).href);
  });
});
