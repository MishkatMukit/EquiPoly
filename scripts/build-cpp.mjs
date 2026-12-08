import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const binDir = path.join(rootDir, "cpp", "bin");
const ext = process.platform === "win32" ? ".exe" : "";
const cliOut = path.join(binDir, `equipoly${ext}`);
const testOut = path.join(binDir, `equipoly_tests${ext}`);

function findCompiler() {
  if (process.env.CXX) {
    return process.env.CXX;
  }

  if (process.platform === "win32") {
    const localAppData = process.env.LOCALAPPDATA ?? "";
    const wingetBase = path.join(localAppData, "Microsoft", "WinGet", "Packages");
    if (fs.existsSync(wingetBase)) {
      const entries = fs.readdirSync(wingetBase);
      for (const entry of entries) {
        if (entry.startsWith("BrechtSanders.WinLibs")) {
          const candidate = path.join(wingetBase, entry, "mingw64", "bin", "g++.exe");
          if (fs.existsSync(candidate)) {
            return candidate;
          }
        }
      }
    }
  }

  return "g++";
}

function collectCppFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectCppFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".cpp")) {
      results.push(full);
    }
  }
  return results;
}

fs.mkdirSync(binDir, { recursive: true });

const cxx = findCompiler();
const srcFiles = collectCppFiles(path.join(rootDir, "cpp", "src"));
const coreLibs = srcFiles.filter((f) => path.basename(f) !== "main.cpp");
const mainFile = srcFiles.find((f) => path.basename(f) === "main.cpp");
const testFiles = collectCppFiles(path.join(rootDir, "cpp", "tests"));

if (!mainFile && !process.argv.includes("--run-tests")) {
  console.log("cpp/src/main.cpp not present yet; skipping binary build.");
  process.exit(0);
}

const baseFlags = [
  "-std=c++17",
  "-O2",
  "-Wall",
  "-Wextra",
  `-I${path.join(rootDir, "cpp", "include")}`,
  `-I${path.join(rootDir, "cpp", "third_party")}`,
];

if (process.platform === "win32") {
  baseFlags.push("-static");
}

if (mainFile) {
  console.log(`Building ${path.relative(rootDir, cliOut)} with ${cxx}...`);
  execFileSync(cxx, [...baseFlags, mainFile, ...coreLibs, "-o", cliOut], {
    stdio: "inherit",
  });
}

if (testFiles.length > 0) {
  console.log(`Building ${path.relative(rootDir, testOut)} with ${cxx}...`);
  execFileSync(cxx, [...baseFlags, ...testFiles, ...coreLibs, "-o", testOut], {
    stdio: "inherit",
  });
  if (process.argv.includes("--run-tests")) {
    const res = spawnSync(testOut, [], { stdio: "inherit" });
    process.exit(res.status ?? 1);
  }
}
