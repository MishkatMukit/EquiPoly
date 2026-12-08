import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC_CORE_DIR = path.resolve(process.cwd(), "src/core");
const CPP_SRC_DIR = path.resolve(process.cwd(), "cpp/src");
const CPP_INTERP_DIR = path.join(CPP_SRC_DIR, "interpolation");

function collectFiles(dir: string, ext: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(full, ext));
    } else if (entry.isFile() && entry.name.endsWith(ext)) {
      files.push(full);
    }
  }
  return files;
}

describe("C++ numerical core & TypeScript boundary", () => {
  it("keeps src/core/ restricted to shared JSON contract types only", () => {
    const files = collectFiles(SRC_CORE_DIR, ".ts");
    const rels = files.map((f) => path.relative(SRC_CORE_DIR, f));
    expect(rels).toEqual(["types.ts"]);
  });

  it("keeps all 6 interpolation formulas in separate C++ files isolated from reference verifier", () => {
    const interpFiles = collectFiles(CPP_INTERP_DIR, ".cpp").map((f) =>
      path.basename(f)
    );
    expect(interpFiles).toEqual(
      expect.arrayContaining([
        "newton_forward.cpp",
        "newton_backward.cpp",
        "gauss_forward.cpp",
        "gauss_backward.cpp",
        "stirling.cpp",
        "bessel.cpp",
      ])
    );

    for (const filePath of collectFiles(CPP_INTERP_DIR, ".cpp")) {
      const source = fs.readFileSync(filePath, "utf8");
      const rel = path.relative(process.cwd(), filePath);
      expect(source, `${rel} must not use reference verifier`).not.toMatch(
        /barycentric|reference/i
      );
      expect(source, `${rel} must not serialize JSON directly`).not.toMatch(
        /nlohmann|json\.hpp/i
      );
    }
  });
});
