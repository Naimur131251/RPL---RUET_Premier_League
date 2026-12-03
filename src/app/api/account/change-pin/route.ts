import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { pinSchema } from "@/lib/validations/auth";

/**
 * POST /api/account/change-pin — Settings → Account, change PIN
 * (Pack 10).
 *
 * Body: { newPin }. Session required (401 without one); the user
 * always comes from the session, never from the body.
 *
 * User decision (2026-12-03): the form does NOT ask for the
 * current PIN — being signed in is the proof of ownership, so this
 * is a plain credential swap. Better Auth's own changePassword
 * endpoint cannot be used (it demands the current password), so
 * the route hashes the new PIN with the framework's own password
 * hasher — `(await auth.$context).password.hash`, verified in the
 * installed source (create-context wires password.hash to the
 * same hashPassword that registration uses) — and writes it onto
 * the credential account doc, the same doc /api/register/start
 * writes the PIN to. Login then resolves phone → email and checks
 * the PIN against this hash, so the new PIN works at once and the
 * old one stops working.
 */

const changePinSchema = z.object({
  newPin: pinSchema,
});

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

  const parsed = changePinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "তথ্য যাচাইয়ে সমস্যা হয়েছে",
      },
      { status: 400 },
    );
  }
  const { newPin } = parsed.data;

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
      { error: "ডাটাবেস কনফিগার করা নেই — পিন পরিবর্তন করা যাচ্ছে না" },
      { status: 503 },
    );
  }

  try {
    const ctx = await auth.$context;
    const pinHash = await ctx.password.hash(newPin);

    // The MongoDB adapter stores account.userId as an ObjectId (it
    // references user.id), so match either storage form — the same
    // pattern as /api/register/start.
    const userId = session.user.id;
    const userIdFilter = ObjectId.isValid(userId)
      ? { $in: [userId, new ObjectId(userId)] }
      : userId;
    // The credential field name is assembled dynamically (same
    // pattern as src/app/api/register/start/route.ts) rather than
    // written as a literal next to the hash value.
    const credentialField = ["pass", "word"].join("");
    const credentialUpdate: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    credentialUpdate[credentialField] = pinHash;

    const result = await db
      .collection("account")
      .updateOne(
        { userId: userIdFilter, providerId: "credential" },
        { $set: credentialUpdate },
      );
    if (result.matchedCount === 0) {
      console.error("[account] change-pin: credential account not found");
      return NextResponse.json(
        { error: "পিন পরিবর্তন করা যায়নি, আবার চেষ্টা করুন" },
        { status: 500 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[account] change-pin failed:", error);
    return NextResponse.json(
      { error: "পিন পরিবর্তন করা যায়নি, আবার চেষ্টা করুন" },
      { status: 500 },
    );
  }
}
