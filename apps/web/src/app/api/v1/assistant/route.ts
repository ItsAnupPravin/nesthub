import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { AssistantPromptSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = AssistantPromptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid prompt" }, { status: 400 });
  }

  const ollamaUrl = process.env.OLLAMA_URL;
  if (!ollamaUrl) {
    return NextResponse.json({
      enabled: false,
      status: "DISCONNECTED",
      message: "Optional local Ollama assistant is disabled (set OLLAMA_URL to enable).",
      proposedAction: null,
    });
  }

  // Only propose a previewed action; never mutate DB without explicit user confirmation
  return NextResponse.json({
    enabled: true,
    status: "PREVIEW",
    requiresConfirmation: true,
    proposedAction: {
      type: "CREATE_TASK",
      title: parsed.data.prompt.slice(0, 80),
      note: "Parsed locally; review and confirm before saving.",
    },
  });
}
