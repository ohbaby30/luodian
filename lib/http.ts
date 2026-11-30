import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ProviderError } from "./llm";
import { ProviderSelectionRequiredError } from "./provider";
import { WorkflowConflictError } from "./workflow";

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof ProviderSelectionRequiredError) {
    return NextResponse.json({
      error: error.message,
      code: error.code,
      providerKinds: error.availableProviderKinds,
    }, { status: error.status });
  }
  if (error instanceof WorkflowConflictError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error instanceof ProviderError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error instanceof ZodError) {
    const detail = error.issues.map((issue) => issue.message).filter(Boolean).join("；");
    return NextResponse.json({ error: detail || "提交的参数格式不正确。" }, { status: 400 });
  }
  if (error instanceof Error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ error: "发生了无法识别的错误。" }, { status: 500 });
}
