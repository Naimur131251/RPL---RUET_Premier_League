import { createAuthClient } from "better-auth/react";
import {
  emailOTPClient,
  inferAdditionalFields,
} from "better-auth/client/plugins";
import type { auth } from "./auth";

/**
 * Browser auth client. No baseURL is set, so requests go to the same
 * origin's /api/auth — where the Better Auth route handler lives.
 *
 * Plugins mirror the server config in src/lib/auth.ts:
 * - emailOTPClient     -> authClient.emailOtp.sendVerificationOtp / .verifyEmail
 * - inferAdditionalFields -> session user is typed with roles, teamId,
 *   status, position, phoneNumber and the richer profile fields.
 *
 * Login (phone + PIN, 2026-11-28) does not go through this client: it
 * POSTs to the custom /api/pin-login route, which creates the Better
 * Auth session server-side and forwards its cookie.
 */
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<typeof auth>(), emailOTPClient()],
});

export const { useSession, signOut } = authClient;
