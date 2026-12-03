import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { forgotPinRequestSchema } from "@/lib/validations/auth";

/**
 * POST /api/forgot-pin/request — step 1 of Forgot PIN (Pack 9).
 *
 * Body: { phone }. The phone number is resolved to the account's
 * email through the shared `user` collection (the same lookup
 * /api/pin-login performs), and the Better Auth email-OTP plugin is
 * asked to mail a "forget-password" code to that email
 * (auth.api.requestPasswordResetEmailOTP → sendVerificationOTP with
 * type "forget-password" in src/lib/auth.ts, which sends the real
 * mail via the pin-reset template).
 *
 * The response NEVER reveals whether the phone number belongs to an
 * account: it is always { ok: true, maskedEmail } — maskedEmail is
 * the account's masked email when one was found, and null otherwise.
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
    return NextResponse.json(
      { error: "সঠিক তথ্য পাঠানো হয়নি" },
      { status: 400 }
    );
  }

  const parsed = forgotPinRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "তথ্য যাচাইয়ে সমস্যা হয়েছে" },
      { status: 400 }
    );
  }
  const { phone } = parsed.data;

  let db;
  try {
    db = await getDb();
  } catch {
    return NextResponse.json(
      { error: "ডাটাবেস কনফিগার করা নেই — কোড পাঠানো যাচ্ছে না" },
      { status: 503 }
    );
  }

  const user = await db.collection("user").findOne({ phoneNumber: phone });
  if (!user?.email) {
    // Unknown phone: the same success shape, just no masked email.
    return NextResponse.json({ ok: true, maskedEmail: null });
  }

  try {
    await auth.api.requestPasswordResetEmailOTP({
      body: { email: user.email },
    });
  } catch (error) {
    // A mail/plugin failure must not leak account existence either —
    // log it and still answer the generic success.
    console.error("[forgot-pin] requestPasswordResetEmailOTP failed:", error);
  }

  return NextResponse.json({ ok: true, maskedEmail: maskEmail(user.email) });
}
