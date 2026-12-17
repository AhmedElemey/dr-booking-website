import { describe, expect, it } from "vitest";

import {
  brandCss,
  contrastRatio,
  darkTokens,
  lightTokens,
  mix,
  parseHex,
  readableOn,
  toHex,
} from "./colors";

const channelDistance = (a: string, b: string) =>
  Math.max(...parseHex(a).map((c, i) => Math.abs(c - parseHex(b)[i])));

// The default brand: the Dr. logo's teal, and the clinic's accent beside it.
const PRIMARY = "#0F766E";
const ACCENT = "#0F766E";
const LIGHT_PAGE = "#f8f8fc";
const DARK_PAGE = "#0b1220";

describe("hex helpers", () => {
  it("round-trips and mixes", () => {
    expect(parseHex("#0F766E")).toEqual([15, 118, 110]);
    expect(toHex([15, 118, 110])).toBe("#0f766e");
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mix("#123456", "#ffffff", 0)).toBe("#123456");
  });

  it("rejects malformed colours", () => {
    expect(() => parseHex("#abc")).toThrow(/Invalid hex/);
  });

  it("chooses a readable foreground", () => {
    expect(readableOn("#0f766e")).toBe("#ffffff");
    expect(readableOn("#ffe082")).not.toBe("#ffffff");
  });
});

describe("brand tokens", () => {
  it("derives the light palette from the configured colours", () => {
    const t = lightTokens(PRIMARY, ACCENT);
    expect(t["--primary"]).toBe("#0f766e");
    expect(t["--accent"]).toBe("#0f766e");
    expect(t["--primary-foreground"]).toBe("#ffffff");
    expect(t["--primary-hover"]).toBe("#0c625b");
    expect(t["--accent-soft"]).toBe("#e0edec");
  });

  it("lifts the primary for the dark palette", () => {
    const t = darkTokens(PRIMARY, ACCENT);
    expect(t["--primary"]).toBe("#6fada8");
    expect(t["--accent"]).toBe("#63a6a1");
    expect(t["--primary-foreground"]).toBe("#0b1220");
    expect(t["--primary-hover"]).toBe("#8cbdb9");
  });

  it("makes hover darker and soft lighter than the base colour", () => {
    const t = lightTokens("#1d6fa5", "#c2410c");
    const sum = (hex: string) => parseHex(hex).reduce((a, b) => a + b, 0);
    expect(sum(t["--primary-hover"])).toBeLessThan(sum(t["--primary"]));
    expect(sum(t["--accent-soft"])).toBeGreaterThan(sum(t["--accent"]));
  });

  it("emits light and dark CSS", () => {
    const css = brandCss(PRIMARY, ACCENT);
    expect(css).toMatch(/^:root\{--primary:#0f766e;/);
    expect(css).toContain("@media (prefers-color-scheme: dark)");
    for (const name of ["--primary-hover", "--accent", "--accent-soft", "--primary-foreground"]) {
      expect(css).toContain(name);
    }
  });
});

describe("WCAG AA for the default brand", () => {
  const light = lightTokens(PRIMARY, ACCENT);
  const dark = darkTokens(PRIMARY, ACCENT);

  it("reads button text on the primary in both schemes", () => {
    expect(contrastRatio(light["--primary-foreground"], light["--primary"])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(light["--primary-foreground"], light["--primary-hover"])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(dark["--primary-foreground"], dark["--primary"])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(dark["--primary-foreground"], dark["--primary-hover"])).toBeGreaterThanOrEqual(4.5);
  });

  it("reads primary links on the page background in both schemes", () => {
    expect(contrastRatio(light["--primary"], LIGHT_PAGE)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(dark["--primary"], DARK_PAGE)).toBeGreaterThanOrEqual(4.5);
  });

  it("reads the accent text and focus ring at AA once it is the primary", () => {
    // One teal only: the accent is the primary, so the small accent labels are body text and need 4.5.
    expect(contrastRatio(light["--accent"], LIGHT_PAGE)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(dark["--accent"], DARK_PAGE)).toBeGreaterThanOrEqual(4.5);
  });

  it("reads the night band's text at AA in both schemes", () => {
    expect(contrastRatio("#f1f5f9", "#0f172a")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#f1f5f9", "#020617")).toBeGreaterThanOrEqual(4.5);
  });
});
