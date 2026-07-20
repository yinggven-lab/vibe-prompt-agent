import { NextResponse } from "next/server";
import { signAccessToken } from "@/server/mp/auth";
import { findOrCreateUserByOpenid } from "@/server/mp/store";
import { exchangeCodeForSession } from "@/server/mp/wechat";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { code?: string };
    const code = body.code?.trim();
    if (!code) {
      return NextResponse.json(
        { error: "bad_request", message: "code 不能为空" },
        { status: 400 }
      );
    }

    const session = await exchangeCodeForSession(code);
    const user = await findOrCreateUserByOpenid(session.openid);
    const { accessToken, expiresIn } = await signAccessToken(user.id);

    return NextResponse.json({
      accessToken,
      expiresIn,
      user: { id: user.id },
      mockLogin: session.mock,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "login_failed",
        message: error instanceof Error ? error.message : "登录失败",
      },
      { status: 500 }
    );
  }
}
