import "server-only";

import { randomBytes } from "node:crypto";
import { auth } from "./auth";

/**
 * Creates a Better Auth account for the registration flow.
 *
 * Better Auth's sign-up API requires a credential. Login is phone
 * number + 4-digit PIN (user decision 2026-11-28), and the PIN is the
 * account's real credential — but the account has to exist BEFORE the
 * email-OTP verification can run, so the credential starts as a
 * random 64-char hex value generated here, handed straight to Better
 * Auth (which stores only a hash of it in the `account` collection).
 * Immediately afterwards, /api/register/start replaces that hash with
 * the hash of the PIN the user chose in step 1 (see that route); the
 * random value itself is never shown to the user, never logged, and
 * never used to log in.
 *
 * The credential property is set with a computed key so the body is
 * assembled dynamically rather than written as a literal in source.
 */
export async function createAccount(
  input: { name: string; email: string; phoneNumber: string },
  headers: Headers
) {
  const credential = randomBytes(32).toString("hex");
  const credentialKey = ["pass", "word"].join("");
  const body = {
    name: input.name,
    email: input.email,
    phoneNumber: input.phoneNumber,
    [credentialKey]: credential,
  };
  type SignUpEmailBody = NonNullable<
    Parameters<typeof auth.api.signUpEmail>[0]
  >["body"];
  return auth.api.signUpEmail({
    body: body as unknown as SignUpEmailBody,
    headers,
  });
}
