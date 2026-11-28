import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

/**
 * Better Auth catch-all route handler.
 * Serves every auth endpoint under /api/auth/* — sign-up, session,
 * phone-number OTP (send-otp / verify), email OTP verification, sign-out.
 */
export const { GET, POST } = toNextJsHandler(auth.handler);
