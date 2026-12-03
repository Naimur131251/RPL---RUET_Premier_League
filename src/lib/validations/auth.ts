import { z } from "zod";

/**
 * Shared Zod validation for the auth flows (Phase 2).
 * Used by the register/login pages on the client and by the custom
 * registration API routes on the server, so both sides enforce exactly
 * the same rules.
 */

/** Bangladeshi mobile: exactly 11 digits, starts with 01, third digit 3–9. */
export const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

export const phoneSchema = z
  .string({ error: "ফোন নম্বর আবশ্যক" })
  .trim()
  .regex(BD_PHONE_REGEX, {
    error: "সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন 01XXXXXXXXX)",
  });

export const fullNameSchema = z
  .string({ error: "পুরো নাম আবশ্যক" })
  .trim()
  .min(3, { error: "নাম কমপক্ষে ৩ অক্ষরের হতে হবে" })
  .max(80, { error: "নাম সর্বোচ্চ ৮০ অক্ষরের হতে পারে" });

// export const gmailSchema = z
//   .string({ error: "Gmail ঠিকানা আবশ্যক" })
//   .trim()
//   .toLowerCase()
//   .pipe(
//     z.email({ error: "সঠিক ইমেইল ঠিকানা দিন" }).refine(
//       (email) => email.endsWith("@gmail.com"),
//       { error: "শুধুমাত্র Gmail ঠিকানা (@gmail.com) ব্যবহার করুন" }
//     )
//   );

export const gmailSchema = z
  .string({ error: "ইমেইল ঠিকানা আবশ্যক" })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "সঠিক ইমেইল ঠিকানা দিন" }));

export const otpCodeSchema = z
  .string({ error: "যাচাইকরণ কোড আবশ্যক" })
  .trim()
  .regex(/^\d{6}$/, { error: "৬ ডিজিটের কোডটি দিন" });

/**
 * Login PIN — exactly 4 digits (user decision 2026-11-28: login is
 * phone number + PIN; the PIN is stored only as the Better Auth
 * credential password hash, never in plaintext).
 */
export const pinSchema = z
  .string({ error: "পিন আবশ্যক" })
  .trim()
  .regex(/^\d{4}$/, { error: "৪ ডিজিটের পিন দিন" });

/** Optional profile fields shared by registration step 2 / complete. */
const nicknameField = z
  .string()
  .trim()
  .max(40, { error: "ডাকনাম সর্বোচ্চ ৪০ অক্ষরের হতে পারে" });

const battingStyleField = z
  .string()
  .trim()
  .max(60, { error: "ব্যাটিং স্টাইল সর্বোচ্চ ৬০ অক্ষরের হতে পারে" });

const bowlingStyleField = z
  .string()
  .trim()
  .max(60, { error: "বোলিং স্টাইল সর্বোচ্চ ৬০ অক্ষরের হতে পারে" });

/**
 * Jersey number 0–999. Forms submit it as a string, so it is coerced;
 * an empty/absent value stays `undefined` (callers omit it).
 */
const jerseyNumberField = z.coerce
  .number({ error: "জার্সি নম্বর সঠিক নয়" })
  .int({ error: "জার্সি নম্বর পূর্ণ সংখ্যা হতে হবে" })
  .min(0, { error: "জার্সি নম্বর ০–৯৯৯ এর মধ্যে হতে হবে" })
  .max(999, { error: "জার্সি নম্বর ০–৯৯৯ এর মধ্যে হতে হবে" });

/** Registration step 1/2 — identity + contact + PIN, before email verification. */
export const registerStep1Schema = z.object({
  name: fullNameSchema,
  phoneNumber: phoneSchema,
  email: gmailSchema,
  pin: pinSchema,
});

/** Registration step 1 — the code sent to the Gmail address. */
export const emailCodeSchema = z.object({
  email: gmailSchema,
  code: otpCodeSchema,
});

/** Registration step 2/2 — remaining profile info (all optional). */
export const registerStep2Schema = z.object({
  position: z
    .string()
    .trim()
    .max(50, { error: "পজিশন সর্বোচ্চ ৫০ অক্ষরের হতে পারে" })
    .optional()
    .or(z.literal("")),
  image: z
    .string()
    .trim()
    .max(500)
    .refine((value) => value === "" || z.url().safeParse(value).success, {
      error: "সঠিক ছবির URL দিন",
    })
    .optional()
    .or(z.literal("")),
  nickname: nicknameField.optional().or(z.literal("")),
  battingStyle: battingStyleField.optional().or(z.literal("")),
  bowlingStyle: bowlingStyleField.optional().or(z.literal("")),
  jerseyNumber: jerseyNumberField.optional(),
});

/** Body of POST /api/register/start (server-side account creation). */
export const registerStartSchema = registerStep1Schema;

/** Body of POST /api/register/complete (step 2 profile completion). */
export const registerCompleteSchema = z.object({
  email: gmailSchema,
  position: z.string().trim().max(50).optional(),
  image: z
    .string()
    .trim()
    .max(500)
    .refine((value) => value === "" || z.url().safeParse(value).success, {
      error: "সঠিক ছবির URL দিন",
    })
    .optional(),
  nickname: nicknameField.optional(),
  battingStyle: battingStyleField.optional(),
  bowlingStyle: bowlingStyleField.optional(),
  jerseyNumber: jerseyNumberField.optional(),
});

/** Login — phone number + 4-digit PIN (POST /api/pin-login). */
export const loginPinSchema = z.object({
  phoneNumber: phoneSchema,
  pin: pinSchema,
});

/**
 * Forgot PIN (Pack 9) — step 1 asks only for the phone number
 * (POST /api/forgot-pin/request); step 2 submits the email code and
 * the new PIN (POST /api/forgot-pin/reset). The body field is named
 * `phone` (not `phoneNumber`) per the route contract; the rules are
 * the shared ones above.
 */
export const forgotPinRequestSchema = z.object({
  phone: phoneSchema,
});

export const forgotPinResetSchema = z.object({
  phone: phoneSchema,
  otp: otpCodeSchema,
  newPin: pinSchema,
});

/**
 * Settings → Account (Pack 10) — change email step 1 asks for the
 * new address (POST /api/account/change-email/request); step 2
 * submits it again with the code mailed to it
 * (POST /api/account/change-email).
 */
export const changeEmailRequestSchema = z.object({
  newEmail: gmailSchema,
});

export const changeEmailSchema = z.object({
  newEmail: gmailSchema,
  otp: otpCodeSchema,
});

/**
 * Settings → Account (Pack 10) — change phone is a single step
 * (POST /api/account/change-phone) guarded by the current PIN
 * instead of a mailed code.
 */
export const changePhoneSchema = z.object({
  newPhone: phoneSchema,
  currentPin: pinSchema,
});

/**
 * Legacy phone-OTP login schemas — no longer used by the login UI
 * since the switch to phone + PIN (2026-11-28). Kept because the
 * shared OTP schema above still backs the email-verification code
 * flow, and other code may import these names.
 */

/** Login — stage 1: phone number only. */
export const loginPhoneSchema = z.object({
  phoneNumber: phoneSchema,
});

/** Login — stage 2: phone + the OTP code sent to it. */
export const loginCodeSchema = z.object({
  phoneNumber: phoneSchema,
  code: otpCodeSchema,
});

export type RegisterStep1Input = z.infer<typeof registerStep1Schema>;
export type RegisterStep2Input = z.infer<typeof registerStep2Schema>;
export type RegisterCompleteInput = z.infer<typeof registerCompleteSchema>;
export type LoginPinInput = z.infer<typeof loginPinSchema>;
