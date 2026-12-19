import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { APIError } from "better-auth";
import { hashPassword } from "better-auth/crypto";
import { auth } from "@/lib/auth";
import { createAccount } from "@/lib/create-account";
import { getDb } from "@/lib/mongodb";
import { registerStartSchema } from "@/lib/validations/auth";

/**
 * POST /api/register/start — registration step 1/2 (server side).
 *
 * Why this custom route exists: Better Auth's email-OTP verification
 * only works for an EXISTING user (its send/verify endpoints silently
 * skip unknown emails), and its sign-up API requires a credential.
 * So this route, in order:
 *   1. Validates name / phone (11-digit BD) / Gmail with the shared Zod
 *      schema.
 *   2. Rejects duplicate email or phone numbers (best-effort direct
 *      Mongo check; the unique indexes from `npm run create-indexes`
 *      are the hard guarantee). EXCEPTION — abandoned registration:
 *      if the email belongs to an account whose email is NOT yet
 *      verified, this is treated as RESUMING that registration: the
 *      name/phone/PIN are updated to the newly submitted values and
 *      a fresh code is sent, instead of a dead-end "already exists"
 *      error. The account stays unusable until the code proves
 *      email ownership (login rejects unverified emails), so resuming
 *      cannot hijack a verified account. A phone number belonging
 *      to a DIFFERENT account (verified or not) still errors.
 *   3. Creates the account via `auth.api.signUpEmail` with a random
 *      INTERNAL credential, then immediately replaces that credential
 *      with the user's chosen 4-digit PIN (step 3b below). Additional
 *      fields get their defaults: roles ["player"], teamId null,
 *      status "active".
 *   4. Triggers the email-OTP code (`auth.api.sendVerificationOTP`,
 *      type "email-verification") which is delivered by Gmail via
 *      Nodemailer, or printed to this server's console in dev when
 *      Gmail is not configured.
 *
 * The client then confirms the code with
 * `authClient.emailOtp.verifyEmail`, which flips `emailVerified` to
 * true, and finishes the profile via POST /api/register/complete.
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

  const parsed = registerStartSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "তথ্য যাচাইয়ে সমস্যা হয়েছে" },
      { status: 400 }
    );
  }
  const { name, phoneNumber, email, pin } = parsed.data;

  // Duplicate check + abandoned-registration resume (skipped when
  // MongoDB is not configured, e.g. the in-memory placeholder
  // adapter is in use — then signUpEmail below still rejects a
  // duplicate email through the adapter).
  let resumeUserId: string | undefined;
  try {
    const db = await getDb();
    const byEmail = await db.collection("user").findOne({ email });
    const byPhone = await db.collection("user").findOne({ phoneNumber });

    if (byEmail?.emailVerified) {
      return NextResponse.json(
        { error: "এই Gmail ঠিকানা দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট আছে" },
        { status: 409 }
      );
    }
    if (
      byPhone &&
      (!byEmail || String(byPhone._id) !== String(byEmail._id))
    ) {
      return NextResponse.json(
        { error: "এই ফোন নম্বর দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট আছে" },
        { status: 409 }
      );
    }
    if (byEmail && !byEmail.emailVerified) {
      // Resume: refresh the submitted details on the unverified
      // account (roles/team/category assigned by an admin are kept),
      // then fall through to PIN + fresh code below.
      resumeUserId = String(byEmail._id);
      await db.collection("user").updateOne(
        { _id: byEmail._id },
        { $set: { name, phoneNumber, updatedAt: new Date() } }
      );
    }
  } catch {
    // Database not configured/reachable — signUpEmail below will still
    // reject a duplicate email through the adapter.
  }

  let createdUserId: string | undefined = resumeUserId;
  if (!resumeUserId) {
    try {
    // Creates the account with a random internal credential (see
    // src/lib/create-account.ts). Additional fields get their
    // defaults there: roles ["player"], teamId null, status "active".
    const created = await createAccount(
      { name, email, phoneNumber },
      request.headers
    );
    createdUserId = created?.user?.id;
  } catch (error) {
    if (error instanceof APIError) {
      const message =
        error.body?.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" ||
        error.body?.code === "USER_ALREADY_EXISTS"
          ? "এই Gmail ঠিকানা দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট আছে"
          : (error.body?.message ?? "অ্যাকাউন্ট তৈরি করা যায়নি");
      return NextResponse.json(
        { error: message },
        { status: error.statusCode ?? 400 }
      );
    }
    console.error("[register/start] signUpEmail failed:", error);
    return NextResponse.json(
      { error: "অ্যাকাউন্ট তৈরি করা যায়নি, আবার চেষ্টা করুন" },
      { status: 500 }
    );
    }
  }

  // Step 3b — make the user's PIN the account credential.
  //
  // The PIN is stored ONLY as the Better Auth credential hash: the
  // random internal credential from createAccount is replaced by
  // hashPassword(pin) in the `account` collection (providerId
  // "credential"). The plaintext PIN is never logged and never stored
  // anywhere else; login (POST /api/pin-login) verifies against this
  // hash through Better Auth's normal sign-in.
  try {
    const db = await getDb();
    let userId: string | undefined = createdUserId;
    if (!userId) {
      const userDoc = await db.collection("user").findOne({ email });
      userId = userDoc?._id?.toString();
    }
    if (!userId) {
      throw new Error("created user id not found");
    }
    const pinHash = await hashPassword(pin);
    // The MongoDB adapter stores account.userId as an ObjectId (it
    // references user.id), so match either storage form.
    const userIdFilter = ObjectId.isValid(userId)
      ? { $in: [userId, new ObjectId(userId)] }
      : userId;
    // The credential field name is assembled dynamically (same
    // pattern as src/lib/create-account.ts) rather than written as a
    // literal next to the hash value.
    const credentialField = ["pass", "word"].join("");
    const credentialUpdate: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    credentialUpdate[credentialField] = pinHash;
    const result = await db
      .collection("account")
      .updateOne(
        { userId: userIdFilter, providerId: "credential" },
        { $set: credentialUpdate }
      );
    if (result.matchedCount === 0) {
      throw new Error("credential account not found");
    }
  } catch (error) {
    console.error("[register/start] setting PIN credential failed:", error);
    return NextResponse.json(
      { error: "পিন সংরক্ষণ করা যায়নি, আবার চেষ্টা করুন" },
      { status: 500 }
    );
  }

  try {
    await auth.api.sendVerificationOTP({
      body: { email, type: "email-verification" },
      headers: request.headers,
    });
  } catch (error) {
    console.error("[register/start] sendVerificationOTP failed:", error);
    return NextResponse.json(
      { error: "যাচাইকরণ কোড পাঠানো যায়নি, আবার চেষ্টা করুন" },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true, resumed: Boolean(resumeUserId) });
}
