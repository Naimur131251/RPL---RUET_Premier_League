import { NextResponse } from "next/server";
import { APIError } from "better-auth";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { changeEmailSchema } from "@/lib/validations/auth";

/**
 * POST /api/account/change-email — Settings → Account, change
 * email step 2 (Pack 10).
 *
 * Body: { newEmail, otp }. Session required (401 without one); the
 * user always comes from the session, never from the body.
 * Uniqueness is re-checked here (409 EMAIL_TAKEN) because the
 * address could have been taken between the code request and this
 * confirm. The plugin's changeEmailEmailOTP then verifies the code
 * (keyed to this user + the new address) and performs the user-doc
 * update itself — verified in the installed source: it calls
 * internalAdapter.updateUser(userId, { email: newEmail,
 * emailVerified: true }) and refreshes the session cookie, whose
 * Set-Cookie headers are forwarded onto this response exactly like
 * /api/pin-login forwards its sign-in cookies. Every code failure
 * (wrong, expired, too many attempts) maps to the same generic 400.
 */

const GENERIC_ERROR = "কোডটি সঠিক নয় বা মেয়াদ শেষ হয়ে গেছে";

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

  const parsed = changeEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "তথ্য যাচাইয়ে সমস্যা হয়েছে",
      },
      { status: 400 },
    );
  }
  const { newEmail, otp } = parsed.data;

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json(
      { error: "সাইন ইন করা নেই — আবার সাইন ইন করুন" },
      { status: 401 },
    );
  }

  let db;
  try {
    db = await getDb();
  } catch {
    return NextResponse.json(
      { error: "ডাটাবেস কনফিগার করা নেই — ইমেইল পরিবর্তন করা যাচ্ছে না" },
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
    const { headers } = await auth.api.changeEmailEmailOTP({
      body: { newEmail, otp },
      headers: request.headers,
      returnHeaders: true,
    });

    const response = NextResponse.json({ ok: true });
    // Forward the refreshed session cookie(s) the plugin set.
    const setCookies =
      typeof headers.getSetCookie === "function" ? headers.getSetCookie() : [];
    if (setCookies.length > 0) {
      for (const cookie of setCookies) {
        response.headers.append("set-cookie", cookie);
      }
    } else {
      const setCookie = headers.get("set-cookie");
      if (setCookie) {
        response.headers.set("set-cookie", setCookie);
      }
    }
    return response;
  } catch (error) {
    if (error instanceof APIError) {
      // The plugin's own last-line uniqueness guard (it runs after
      // the code check) — surface it as the same 409.
      if (/already in use/i.test(error.message ?? "")) {
        return NextResponse.json(
          {
            error: "এই ইমেইলটি অন্য একটি অ্যাকাউন্টে ব্যবহার হচ্ছে",
            code: "EMAIL_TAKEN",
          },
          { status: 409 },
        );
      }
      return NextResponse.json(
        { error: GENERIC_ERROR, code: "INVALID_CODE" },
        { status: 400 },
      );
    }
    console.error("[account] changeEmailEmailOTP failed:", error);
    return NextResponse.json(
      { error: "ইমেইল পরিবর্তন করা যায়নি, আবার চেষ্টা করুন" },
      { status: 500 },
    );
  }
}
