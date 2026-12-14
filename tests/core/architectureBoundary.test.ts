import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const CORE_DIR = path.resolve(process.cwd(), "src/core");
const INTERPOLATION_DIR = path.join(CORE_DIR, "interpolation");

const FORBIDDEN_PACKAGES = [
  "react",
  "react-dom",
  "next",
  "tailwindcss",
  "@radix-ui",
  "lucide-react",
  "plotly.js",
  "plotly.js-dist-min",
  "katex",
  "papaparse",
  "mathjs",
  "clsx",
  "class-variance-authority",
];

function collectTsFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".ts")) {
      files.push(full);
    }
  }
  return files;
}

describe("src/core architecture boundary", () => {
  it("contains zero forbidden UI, DOM, or external library imports", () => {
    const files = collectTsFiles(CORE_DIR);
    expect(files.length).toBeGreaterThan(0);

    for (const filePath of files) {
      const source = fs.readFileSync(filePath, "utf8");
      const rel = path.relative(process.cwd(), filePath);

      for (const pkg of FORBIDDEN_PACKAGES) {
        const importPattern = new RegExp(`from\\s+["']${pkg}(?:/|["'])`, "m");
        expect(source, `${rel} must not import ${pkg}`).not.toMatch(importPattern);
      }

      expect(source, `${rel} must not import @/components`).not.toMatch(
        /from\s+["']@\/components/
      );
      expect(source, `${rel} must not import @/lib`).not.toMatch(
        /from\s+["']@\/lib/
      );
      expect(source, `${rel} must not access window/document globals`).not.toMatch(
        /\b(?:window|document)\./
      );
    }
  });

  it("keeps interpolation algorithms isolated from the reference verifier", () => {
    const files = collectTsFiles(INTERPOLATION_DIR);
    for (const filePath of files) {
      const source = fs.readFileSync(filePath, "utf8");
      const rel = path.relative(process.cwd(), filePath);
      expect(source, `${rel} must not import reference verifier`).not.toMatch(
        /reference/
      );
    }
  });
});
