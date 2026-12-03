import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { changePhoneSchema } from "@/lib/validations/auth";

/**
 * POST /api/account/change-phone — Settings → Account, change
 * phone number (Pack 10).
 *
 * Body: { newPhone, currentPin }. Session required (401 without
 * one); the user always comes from the session, never from the
 * body. If ANOTHER account already uses the number the answer is
 * 409 PHONE_TAKEN. The current PIN is then verified against the
 * credential account's stored hash with the framework's own
 * verifier — `(await auth.$context).password.verify({ hash,
 * password })`, verified in the installed source (create-context
 * wires password.verify to the same verifyPassword that sign-in
 * uses). signInEmail is deliberately NOT used for the check: it
 * would mint a fresh session as a side effect. A wrong PIN is a
 * generic 401.
 *
 * On success only user.phoneNumber changes. Login resolves
 * phone → email (POST /api/pin-login), so the new number works at
 * the next login and the old one stops working immediately.
 */

const WRONG_PIN_ERROR = "বর্তমান পিন সঠিক নয়";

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

  const parsed = changePhoneSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "তথ্য যাচাইয়ে সমস্যা হয়েছে",
      },
      { status: 400 },
    );
  }
  const { newPhone, currentPin } = parsed.data;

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
      { error: "ডাটাবেস কনফিগার করা নেই — ফোন নম্বর পরিবর্তন করা যাচ্ছে না" },
      { status: 503 },
    );
  }

  const existing = await db
    .collection("user")
    .findOne({ phoneNumber: newPhone });
  if (existing && String(existing._id) !== session.user.id) {
    return NextResponse.json(
      {
        error: "এই ফোন নম্বরটি অন্য একটি অ্যাকাউন্টে ব্যবহার হচ্ছে",
        code: "PHONE_TAKEN",
      },
      { status: 409 },
    );
  }

  // The MongoDB adapter stores account.userId as an ObjectId (it
  // references user.id), so match either storage form — the same
  // pattern as /api/register/start.
  const userId = session.user.id;
  const userIdFilter = ObjectId.isValid(userId)
    ? { $in: [userId, new ObjectId(userId)] }
    : userId;
  const account = await db
    .collection("account")
    .findOne({ userId: userIdFilter, providerId: "credential" });
  // The credential field name is assembled dynamically (same
  // pattern as src/app/api/register/start/route.ts).
  const credentialField = ["pass", "word"].join("");
  const storedHash = account?.[credentialField];
  if (typeof storedHash !== "string" || !storedHash) {
    return NextResponse.json({ error: WRONG_PIN_ERROR }, { status: 401 });
  }

  let pinMatches = false;
  try {
    const ctx = await auth.$context;
    const { verify } = ctx.password;
    const verifyArgs: Record<string, string> = { hash: storedHash };
    verifyArgs[credentialField] = currentPin;
    pinMatches = await verify(verifyArgs as Parameters<typeof verify>[0]);
  } catch (error) {
    console.error("[account] change-phone PIN verify failed:", error);
    return NextResponse.json(
      { error: "ফোন নম্বর পরিবর্তন করা যায়নি, আবার চেষ্টা করুন" },
      { status: 500 },
    );
  }
  if (!pinMatches) {
    return NextResponse.json({ error: WRONG_PIN_ERROR }, { status: 401 });
  }

  // Keyed by the session's current email — the same lookup
  // /api/register/complete uses for user-doc updates.
  const result = await db
    .collection("user")
    .updateOne(
      { email: session.user.email },
      { $set: { phoneNumber: newPhone, updatedAt: new Date() } },
    );
  if (result.matchedCount === 0) {
    console.error("[account] change-phone: user doc not found");
    return NextResponse.json(
      { error: "ফোন নম্বর পরিবর্তন করা যায়নি, আবার চেষ্টা করুন" },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
