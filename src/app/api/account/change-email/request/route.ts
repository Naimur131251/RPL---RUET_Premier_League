import { NextResponse } from "next/server";
import { APIError } from "better-auth";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { changeEmailRequestSchema } from "@/lib/validations/auth";

/**
 * POST /api/account/change-email/request — Settings → Account,
 * change email step 1 (Pack 10).
 *
 * Body: { newEmail }. Session required (401 without one); the user
 * always comes from the session, never from the body. If ANOTHER
 * account already uses the address the answer is 409 EMAIL_TAKEN.
 * Otherwise the Better Auth email-OTP plugin is asked to mail a
 * code to the NEW address.
 *
 * Why the plugin's dedicated change-email endpoints are used here
 * (verified in the installed better-auth source, the same check
 * that caught the minPasswordLength trap in Pack 9): the generic
 * pair cannot do this job — sendVerificationOTP with type
 * "email-verification" silently returns success WITHOUT sending
 * when the address has no account yet, and verifyEmailOTP /
 * checkVerificationOTP both throw USER_NOT_FOUND for such an
 * address after the code check. The change-email endpoints are
 * session-bound, key the code to (userId + newEmail), and are
 * enabled via `changeEmail: { enabled: true }` in src/lib/auth.ts;
 * their codes arrive in sendVerificationOTP with type
 * "change-email", which auth.ts mails with the branded template.
 *
 * The plugin itself also stays silent when the address is taken —
 * the explicit 409 above is this route's own pre-check, which is
 * safe to show because the caller is signed in and asking about an
 * address they typed.
 */

const GENERIC_ERROR = "কোড পাঠানো যায়নি, আবার চেষ্টা করুন";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "সঠিক তথ্য পাঠানো হয়নি" },
      { status: 400 },
    );
  }

  const parsed = changeEmailRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "তথ্য যাচাইয়ে সমস্যা হয়েছে",
      },
      { status: 400 },
    );
  }
  const { newEmail } = parsed.data;

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json(
      { error: "সাইন ইন করা নেই — আবার সাইন ইন করুন" },
      { status: 401 },
    );
  }

  if (newEmail === session.user.email.toLowerCase()) {
    return NextResponse.json(
      { error: "এটি আপনার বর্তমান ইমেইলই" },
      { status: 400 },
    );
  }

  let db;
  try {
    db = await getDb();
  } catch {
    return NextResponse.json(
      { error: "ডাটাবেস কনফিগার করা নেই — কোড পাঠানো যাচ্ছে না" },
      { status: 503 },
    );
  }

  const existing = await db.collection("user").findOne({ email: newEmail });
  if (existing && String(existing._id) !== session.user.id) {
    return NextResponse.json(
      {
        error: "এই ইমেইলটি অন্য একটি অ্যাকাউন্টে ব্যবহার হচ্ছে",
        code: "EMAIL_TAKEN",
      },
      { status: 409 },
    );
  }

  try {
    await auth.api.requestEmailChangeEmailOTP({
      body: { newEmail },
      headers: request.headers,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof APIError) {
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 400 });
    }
    console.error("[account] requestEmailChangeEmailOTP failed:", error);
    return NextResponse.json(
      { error: "কোড পাঠানো যায়নি, আবার চেষ্টা করুন" },
      { status: 500 },
    );
  }
}
