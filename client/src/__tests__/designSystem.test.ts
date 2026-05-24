/**
 * Design System Contract Test
 *
 * Source of truth: DESIGN_SYSTEM.md, ARCHITECTURE.md "UI 设计系统" section,
 * and (locally) `.planning/phases/01-frontend-experience-rebuild-docker-runtime/01-UI-SPEC.md`.
 *
 * Purpose: lock in the visual / structural decisions made during Phase 1 so a
 * future PR cannot silently regress them. If any of these fail, read the
 * matching section in DESIGN_SYSTEM.md before changing the test.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");
const CLIENT_SRC = path.resolve(REPO_ROOT, "client", "src");

function readRepoFile(rel: string): string {
  return readFileSync(path.resolve(REPO_ROOT, rel), "utf8");
}

function walkSourceFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      // Skip vendored shadcn primitives — they ship with their own conventions.
      if (entry === "node_modules" || entry === "dist") continue;
      walkSourceFiles(full, acc);
    } else if (
      st.isFile() &&
      (entry.endsWith(".tsx") || entry.endsWith(".ts")) &&
      !entry.endsWith(".test.tsx") &&
      !entry.endsWith(".test.ts") &&
      !entry.endsWith(".spec.tsx") &&
      !entry.endsWith(".spec.ts")
    ) {
      acc.push(full);
    }
  }
  return acc;
}

describe("design system / tokens (client/src/index.css)", () => {
  const css = readRepoFile("client/src/index.css");

  it("declares the locked color tokens in :root", () => {
    for (const token of [
      "--background:",
      "--foreground:",
      "--primary:",
      "--primary-foreground:",
      "--card:",
      "--muted:",
      "--muted-foreground:",
      "--border:",
      "--input:",
      "--ring:",
      "--destructive:",
      "--success:",
      "--warning:",
      "--chart-1:",
    ]) {
      expect(css, `index.css must declare ${token}`).toContain(token);
    }
  });

  it("declares the dark variants too", () => {
    expect(css).toMatch(/^\.dark\s*{/m);
  });

  it("uses Inter as the primary sans font and drops DM Sans", () => {
    expect(css).toMatch(/--font-sans:\s*"Inter Variable"/);
    expect(css).not.toMatch(/DM Sans/);
  });

  it("removed deprecated glassmorphism / glow utility classes", () => {
    expect(css).not.toMatch(/\.glass-card\b/);
    expect(css).not.toMatch(/\.glow-(indigo|emerald|amber)\b/);
  });

  it("respects prefers-reduced-motion", () => {
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/);
  });
});

describe("design system / Inter wiring (client/src/main.tsx)", () => {
  it("imports the Inter variable font package", () => {
    const main = readRepoFile("client/src/main.tsx");
    expect(main).toMatch(/@fontsource-variable\/inter/);
  });
});

describe("design system / no source-level violations", () => {
  const sources = walkSourceFiles(CLIENT_SRC);

  it("scanned a non-trivial number of source files", () => {
    expect(sources.length).toBeGreaterThan(100);
  });

  it("no source file uses the deprecated .glass-card / .glow-* classes", () => {
    const offenders: string[] = [];
    for (const file of sources) {
      const content = readFileSync(file, "utf8");
      if (/\bglass-card\b/.test(content)) offenders.push(file);
      if (/\bglow-(indigo|emerald|amber)\b/.test(content)) offenders.push(file);
    }
    expect(
      offenders,
      `These files still reference deprecated visual classes — see DESIGN_SYSTEM.md "反模式":\n${offenders.join("\n")}`
    ).toEqual([]);
  });

  it("no source file references DM Sans", () => {
    const offenders: string[] = [];
    for (const file of sources) {
      const content = readFileSync(file, "utf8");
      if (/DM Sans/.test(content)) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });
});

describe("design system / app shell (client/src/components/AppLayout.tsx)", () => {
  const layout = readRepoFile("client/src/components/AppLayout.tsx");

  it("declares exactly 6 primary nav entries", () => {
    // Count items in the PRIMARY_NAV array literal — match each leading `{ path:`.
    const primaryBlock = /const\s+PRIMARY_NAV\s*:\s*NavItem\[\]\s*=\s*\[([\s\S]*?)\];/m.exec(
      layout
    );
    expect(primaryBlock, "PRIMARY_NAV array must exist").not.toBeNull();
    const body = primaryBlock![1] ?? "";
    const itemCount = (body.match(/\{\s*path:/g) ?? []).length;
    expect(itemCount).toBe(6);
  });

  it("collapses advanced routes into ADVANCED_NAV (≥4 entries)", () => {
    const advancedBlock = /const\s+ADVANCED_NAV\s*:\s*NavItem\[\]\s*=\s*\[([\s\S]*?)\];/m.exec(
      layout
    );
    expect(advancedBlock, "ADVANCED_NAV array must exist").not.toBeNull();
    const body = advancedBlock![1] ?? "";
    const itemCount = (body.match(/\{\s*path:/g) ?? []).length;
    expect(itemCount).toBeGreaterThanOrEqual(4);
  });

  it("persists sidebar collapsed state under a stable localStorage key", () => {
    expect(layout).toMatch(/yurri\.sidebar\.collapsed/);
  });

  it("uses opacity-only page transition (no vertical/horizontal slide)", () => {
    // Old behavior had `initial={{ opacity: 0, y: 8 }}` etc. New shell uses
    // opacity-only motion on the main content. We assert the absence of the
    // forbidden pattern in the page-transition block.
    expect(layout).not.toMatch(/initial=\{\{\s*opacity:\s*0,\s*y:\s*\d/);
    expect(layout).toMatch(/initial=\{\{\s*opacity:\s*0\s*\}\}/);
  });

  it("mounts the global command palette", () => {
    expect(layout).toMatch(/<GlobalCommandPalette/);
  });
});

describe("design system / theme provider (client/src/contexts/ThemeContext.tsx)", () => {
  const themeCtx = readRepoFile("client/src/contexts/ThemeContext.tsx");

  it("supports system + light + dark modes", () => {
    expect(themeCtx).toMatch(/AppThemeMode/);
    expect(themeCtx).toMatch(/system/);
    expect(themeCtx).toMatch(/setMode/);
  });

  it("syncs html class and data-theme", () => {
    expect(themeCtx).toMatch(/classList\.(add|remove)\(['"]dark['"]\)/);
    expect(themeCtx).toMatch(/dataset\.theme/);
  });

  it("listens to prefers-color-scheme changes", () => {
    expect(themeCtx).toMatch(/matchMedia\(['"]\(prefers-color-scheme: dark\)['"]\)/);
  });
});
