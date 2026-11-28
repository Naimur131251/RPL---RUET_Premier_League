import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { registerCompleteSchema } from "@/lib/validations/auth";

/**
 * POST /api/register/complete — registration step 2/2 (server side).
 *
 * The account itself was created in step 1 (see /api/register/start) so
 * that the Gmail address could be verified with Better Auth's email-OTP
 * flow. This route finishes the registration: it only writes the step-2
 * profile fields (`position`, `image`/avatar URL, `nickname`,
 * `battingStyle`, `bowlingStyle`, `jerseyNumber`) and only when the
 * account exists AND its email is already verified. The
 * /complete-profile page (2026-11-28) saves through this same route
 * right after registration.
 *
 * Known Phase-2 limitation: this endpoint is not session-authenticated
 * (the user has no session yet — login happens after registration).
 * It can only touch the cosmetic profile fields of an already
 * email-verified, not-yet-logged-in account. This will be revisited
 * when profile editing gets its own authenticated flow in later phases.
 */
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

  const parsed = registerCompleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "তথ্য যাচাইয়ে সমস্যা হয়েছে" },
      { status: 400 }
    );
  }
  const { email, position, image, nickname, battingStyle, bowlingStyle } =
    parsed.data;
  const { jerseyNumber } = parsed.data;

  const updates: Record<string, string | number> = {};
  if (position) updates.position = position;
  if (image) updates.image = image;
  if (nickname) updates.nickname = nickname;
  if (battingStyle) updates.battingStyle = battingStyle;
  if (bowlingStyle) updates.bowlingStyle = bowlingStyle;
  if (jerseyNumber !== undefined) updates.jerseyNumber = jerseyNumber;

  // Nothing to save — registration is already complete.
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ success: true });
  }

  let db;
  try {
    db = await getDb();
  } catch {
    return NextResponse.json(
      {
        error:
          "ডাটাবেস কনফিগার করা নেই — প্রোফাইলের তথ্য সংরক্ষণ করা যাচ্ছে না",
      },
      { status: 503 }
    );
  }

  const user = await db.collection("user").findOne({ email });
  if (!user) {
    return NextResponse.json(
      { error: "অ্যাকাউন্ট পাওয়া যায়নি" },
      { status: 404 }
    );
  }
  if (!user.emailVerified) {
    return NextResponse.json(
      { error: "আগে Gmail যাচাইকরণ সম্পন্ন করুন" },
      { status: 403 }
    );
  }

  await db
    .collection("user")
    .updateOne({ email }, { $set: { ...updates, updatedAt: new Date() } });

  return NextResponse.json({ success: true });
}
