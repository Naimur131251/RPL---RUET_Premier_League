import { NextResponse } from "next/server";
import { APIError } from "better-auth";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { loginPinSchema } from "@/lib/validations/auth";

/**
 * POST /api/pin-login — login by phone number + 4-digit PIN
 * (user decision 2026-11-28, replacing the phone-OTP login).
 *
 * Better Auth has no phone+PIN sign-in, so this route resolves the
 * phone number to the account's email via the shared `user`
 * collection, then signs in through the core email-and-password
 * endpoint with the PIN as the password (registration stored the PIN
 * as the credential hash — see /api/register/start). The session
 * cookie(s) from that sign-in are forwarded onto this response, so
 * the browser ends up with a normal Better Auth session and the
 * login page can continue its usual post-login flow (JWT exchange /
 * device limit) unchanged.
 *
 * Failures are deliberately generic — unknown phone, wrong PIN, and
 * unverified email all return the same 401 message so the endpoint
 * does not reveal which part was wrong.
 */

const GENERIC_ERROR = "ফোন নম্বর বা পিন সঠিক নয়";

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

  const parsed = loginPinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "তথ্য যাচাইয়ে সমস্যা হয়েছে" },
      { status: 400 }
    );
  }
  const { phoneNumber, pin } = parsed.data;

  let db;
  try {
    db = await getDb();
  } catch {
    return NextResponse.json(
      { error: "ডাটাবেস কনফিগার করা নেই — সাইন ইন করা যাচ্ছে না" },
      { status: 503 }
    );
  }

  const user = await db.collection("user").findOne({ phoneNumber });
  if (!user?.email) {
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  try {
    const { headers } = await auth.api.signInEmail({
      body: { email: user.email, password: pin },
      headers: request.headers,
      returnHeaders: true,
    });

    const response = NextResponse.json({ success: true });
    // Forward the session cookie(s) Better Auth set on the sign-in.
    const setCookies =
      typeof headers.getSetCookie === "function"
        ? headers.getSetCookie()
        : [];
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
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
    }
    console.error("[pin-login] signInEmail failed:", error);
    return NextResponse.json(
      { error: "সাইন ইন করা যায়নি, আবার চেষ্টা করুন" },
      { status: 500 }
    );
  }
}
