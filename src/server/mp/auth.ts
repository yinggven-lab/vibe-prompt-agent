import { SignJWT, jwtVerify } from "jose";
import { NextResponse } from "next/server";

const DEFAULT_EXPIRES_IN = 7200;

function getSecret() {
  const secret =
    process.env.MP_JWT_SECRET?.trim() ||
    process.env.LLM_API_KEY?.trim() ||
    "dev-mp-jwt-secret-change-me";
  return new TextEncoder().encode(secret);
}

export async function signAccessToken(userId: string, expiresIn = DEFAULT_EXPIRES_IN) {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${expiresIn}s`)
    .sign(getSecret());

  return { accessToken: token, expiresIn };
}

export async function verifyAccessToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    const sub = payload.sub;
    return typeof sub === "string" && sub.length > 0 ? sub : null;
  } catch {
    return null;
  }
}

export function getBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

export async function requireMpUserId(
  request: Request
): Promise<{ userId: string } | NextResponse> {
  const token = getBearerToken(request);
  if (!token) {
    return NextResponse.json(
      { error: "unauthorized", message: "未登录或令牌无效" },
      { status: 401 }
    );
  }
  const userId = await verifyAccessToken(token);
  if (!userId) {
    return NextResponse.json(
      { error: "unauthorized", message: "未登录或令牌无效" },
      { status: 401 }
    );
  }
  return { userId };
}
