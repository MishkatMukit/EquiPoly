import type { EvaluateWorkspaceRequest } from "@/core/types";
import { runCppEvaluation } from "@/lib/cppRunner";

export async function POST(request: Request) {
  let body: EvaluateWorkspaceRequest;
  try {
    body = (await request.json()) as EvaluateWorkspaceRequest;
  } catch {
    return Response.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  if (!body || !Array.isArray(body.rawPoints)) {
    return Response.json(
      { error: "Request must include rawPoints array." },
      { status: 400 }
    );
  }

  try {
    const result = await runCppEvaluation(body);
    return Response.json(result);
  } catch (err) {
    return Response.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "C++ numerical evaluation failed.",
      },
      { status: 500 }
    );
  }
}
