import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { forgotPinRequestSchema } from "@/lib/validations/auth";

/**
 * POST /api/forgot-pin/lookup — Forgot PIN step 1 helper (user
 * request 2026-12-03): as soon as a full phone number is typed, the
 * page shows WHICH email the code will go to, before "Send code" is
 * pressed.
 *
 * Display-only: it never sends a code and never exposes the full
 * address — the answer is only { maskedEmail } ("na***@gmail.com")
 * or null when the number has no account, so typing someone else's
 * number reveals at most the masked form. Any failure also answers
 * null; the hint simply stays hidden.
 */

function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  const head = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${head}***@${domain}`;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ maskedEmail: null });
  }

  const parsed = forgotPinRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ maskedEmail: null });
  }

  try {
    const db = await getDb();
    const user = await db
      .collection("user")
      .findOne({ phoneNumber: parsed.data.phone });
    return NextResponse.json({
      maskedEmail: user?.email ? maskEmail(user.email) : null,
    });
  } catch {
    return NextResponse.json({ maskedEmail: null });
  }
}
