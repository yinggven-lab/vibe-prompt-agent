import { NextResponse } from "next/server";
import { requireMpUserId } from "@/server/mp/auth";
import { getSettings, updateSettings } from "@/server/mp/store";
import { defaultSystemPromptFor } from "@/lib/ai/prompts/defaultSystem";

export async function GET(request: Request) {
  const auth = await requireMpUserId(request);
  if (auth instanceof NextResponse) return auth;

  const settings = await getSettings(auth.userId);
  return NextResponse.json({
    systemPrompts: settings.systemPrompts,
    updatedAt: settings.updatedAt,
  });
}

export async function PUT(request: Request) {
  const auth = await requireMpUserId(request);
  if (auth instanceof NextResponse) return auth;

  const body = (await request.json()) as {
    systemPrompts?: { product?: string; ui?: string };
  };

  const current = await getSettings(auth.userId);
  const next = {
    product:
      typeof body.systemPrompts?.product === "string"
        ? body.systemPrompts.product
        : current.systemPrompts.product || defaultSystemPromptFor("product"),
    ui:
      typeof body.systemPrompts?.ui === "string"
        ? body.systemPrompts.ui
        : current.systemPrompts.ui || defaultSystemPromptFor("ui"),
  };

  const saved = await updateSettings(auth.userId, next);
  return NextResponse.json({
    systemPrompts: saved.systemPrompts,
    updatedAt: saved.updatedAt,
  });
}
