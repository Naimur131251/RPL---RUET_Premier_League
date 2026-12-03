import { NextResponse } from "next/server";
import { APIError } from "better-auth";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { forgotPinResetSchema } from "@/lib/validations/auth";

/**
 * POST /api/forgot-pin/reset — step 2 of Forgot PIN (Pack 9).
 *
 * Body: { phone, otp, newPin }. The email is resolved from the phone
 * number server-side (never trusted from the client), then the
 * email-OTP plugin verifies the code and replaces the credential
 * password hash with the new PIN (auth.api.resetPasswordEmailOTP —
 * the PIN is the credential password in this app, see
 * /api/pin-login). Failures are generic: a wrong code, an expired
 * code, too many attempts, and an unknown phone number all return
 * the same 400 message.
 */

const GENERIC_ERROR = "কোডটি সঠিক নয় বা মেয়াদ শেষ হয়ে গেছে";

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

  const parsed = forgotPinResetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "তথ্য যাচাইয়ে সমস্যা হয়েছে" },
      { status: 400 }
    );
  }
  const { phone, otp, newPin } = parsed.data;

  let db;
  try {
    db = await getDb();
  } catch {
    return NextResponse.json(
      { error: "ডাটাবেস কনফিগার করা নেই — পিন রিসেট করা যাচ্ছে না" },
      { status: 503 }
    );
  }

  const user = await db.collection("user").findOne({ phoneNumber: phone });
  if (!user?.email) {
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 400 });
  }

  try {
    await auth.api.resetPasswordEmailOTP({
      body: { email: user.email, otp, password: newPin },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof APIError) {
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 400 });
    }
    console.error("[forgot-pin] resetPasswordEmailOTP failed:", error);
    return NextResponse.json(
      { error: "পিন রিসেট করা যায়নি, আবার চেষ্টা করুন" },
      { status: 500 }
    );
  }
}
