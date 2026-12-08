import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type {
  EvaluateWorkspaceRequest,
  EvaluateWorkspaceResponse,
} from "@/core/types";

export function getCppBinaryPath(): string {
  const ext = process.platform === "win32" ? ".exe" : "";
  return path.join(process.cwd(), "cpp", "bin", `equipoly${ext}`);
}

/**
 * Executes the compiled C++ numerical engine binary with a JSON workspace request on stdin.
 */
export function runCppEvaluation(
  payload: EvaluateWorkspaceRequest,
  timeoutMs = 10000
): Promise<EvaluateWorkspaceResponse> {
  const binaryPath = getCppBinaryPath();
  if (!fs.existsSync(binaryPath)) {
    return Promise.reject(
      new Error(
        `Compiled C++ binary not found at ${binaryPath}. Run "npm run build:cpp" first.`
      )
    );
  }

  return new Promise((resolve, reject) => {
    const child = spawn(binaryPath, [], {
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill();
      reject(new Error(`C++ evaluation timed out after ${timeoutMs}ms.`));
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer | string) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk: Buffer | string) => {
      stderr += chunk.toString();
    });

    child.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });

    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      if (code !== 0) {
        reject(
          new Error(
            `C++ binary exited with code ${code}: ${stderr.trim() || stdout.trim()}`
          )
        );
        return;
      }

      try {
        const parsed = JSON.parse(stdout) as EvaluateWorkspaceResponse;
        resolve(parsed);
      } catch (err) {
        reject(
          new Error(
            `Failed to parse C++ output JSON: ${
              err instanceof Error ? err.message : String(err)
            }`
          )
        );
      }
    });

    child.stdin.write(JSON.stringify(payload));
    child.stdin.end();
  });
}
