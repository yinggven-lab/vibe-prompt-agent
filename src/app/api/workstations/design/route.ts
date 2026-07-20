import { NextResponse } from "next/server";
import { designWorkstationFromDescription } from "@/lib/ai/designWorkstation";
import { LLMError } from "@/lib/ai/client";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { description?: string };
    const description = body.description?.trim();
    if (!description) {
      return NextResponse.json({ error: "请描述工作站要做什么" }, { status: 400 });
    }
    const design = await designWorkstationFromDescription(description);
    return NextResponse.json({ design });
  } catch (error) {
    const message =
      error instanceof LLMError
        ? error.message
        : error instanceof Error
          ? error.message
          : "设计失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
