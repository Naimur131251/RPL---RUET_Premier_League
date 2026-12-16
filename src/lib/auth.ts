import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { memoryAdapter } from "better-auth/adapters/memory";
import { emailOTP } from "better-auth/plugins";
import type { Collection, CollectionOptions, Db, Document } from "mongodb";
import { dbName, getOrCreateMongoClient } from "./mongodb";
import { sendMail } from "./mail";
import {
  pinResetEmailHtml,
  verificationCodeEmailHtml,
  verificationLinkEmailHtml,
} from "./mail-templates";

/**
 * Better Auth server configuration (Phase 2 — auth foundation).
 *
 * How the approved spec maps onto Better Auth v1.7's real API:
 *
 * - Database: `mongodbAdapter` needs a concrete `Db` instance, so it
 *   is built on the shared client from lib/mongodb.ts (constructed
 *   synchronously, connects lazily on first use — importing this file
 *   never opens a connection), wrapped in the resilient proxy below
 *   so a dead client can never poison this instance. Both this app
 *   and the Express server use the same database (`rpl_db`).
 *   When MONGODB_URI is absent (e.g. production build in CI), the
 *   in-memory adapter is used as a placeholder so the build and the app
 *   shell keep working; data is then ephemeral and live auth testing
 *   requires a real MONGODB_URI.
 * - Login is phone number + 4-digit PIN (user decision 2026-11-28;
 *   the earlier phone-OTP login and its phoneNumber plugin were
 *   removed). The PIN the user picks in registration step 1 becomes
 *   the account's credential password — stored ONLY as the Better
 *   Auth credential hash (see src/app/api/register/start/route.ts) —
 *   and POST /api/pin-login resolves phone -> email and signs in with
 *   it via the core email-and-password endpoint. Because the
 *   phoneNumber plugin is gone, `phoneNumber` is declared as a plain
 *   user additionalField below so registration duplicate checks and
 *   the sign-up body keep working unchanged.
 * - Email verification is code-based (emailOTP plugin, kept for
 *   registration email verification), matching the registration step
 *   where the user types the code they received. The core link-based
 *   `emailVerification.sendVerificationEmail` is also wired to the
 *   same mail helper as a fallback.
 * - `emailAndPassword` is enabled because Better Auth's sign-up API
 *   requires a credential to create a user, and because the PIN login
 *   rides on it. Registration first creates that credential
 *   server-side with a random internal value, then immediately
 *   replaces its hash with the hash of the user's PIN (see
 *   src/lib/create-account.ts and src/app/api/register/start/route.ts).
 */

const mongoUri = process.env.MONGODB_URI;

/**
 * A Db that always talks through the CURRENT shared MongoClient.
 *
 * The adapter closes over the Db it is given and calls
 * `db.collection(model)` fresh on every operation (verified in the
 * installed @better-auth/mongo-adapter source). Handing it a plain
 * Db would bind it forever to whichever client existed at
 * construction — and when that client's topology closes (its first
 * connect landed during an Atlas outage), every session fetch on
 * this warm instance fails with MongoTopologyClosedError until
 * Vercel recycles the instance: the 2026-12-16 dashboard outage.
 *
 * These proxies re-resolve the collection from
 * getOrCreateMongoClient() on every method call instead, so once
 * lib/mongodb.ts evicts a dead client, the very next auth operation
 * transparently uses a fresh one. The proxy targets are real
 * Db/Collection objects, so shape checks and property reads behave
 * normally; cursors returned by find/aggregate are bound to the
 * client resolved at call time, like any driver call.
 */
function resilientCollection(
  name: string,
  options?: CollectionOptions,
): Collection<Document> {
  const target = getOrCreateMongoClient().db(dbName).collection(name, options);
  return new Proxy(target, {
    get(_target, prop) {
      const collection = getOrCreateMongoClient()
        .db(dbName)
        .collection(name, options);
      const value = Reflect.get(collection, prop, collection);
      return typeof value === "function" ? value.bind(collection) : value;
    },
  });
}

function resilientDb(): Db {
  const target = getOrCreateMongoClient().db(dbName);
  return new Proxy(target, {
    get(_target, prop) {
      if (prop === "collection") {
        return (name: string, options?: CollectionOptions) =>
          resilientCollection(name, options);
      }
      const db = getOrCreateMongoClient().db(dbName);
      const value = Reflect.get(db, prop, db);
      return typeof value === "function" ? value.bind(db) : value;
    },
  });
}

function createDatabase() {
  if (!mongoUri) {
    console.warn(
      "[auth] MONGODB_URI is not set — using the in-memory adapter as a " +
        "placeholder. Auth data will NOT persist. Set a real MONGODB_URI " +
        "in client/.env.local for live testing.",
    );
    return memoryAdapter({
      user: [],
      session: [],
      account: [],
      verification: [],
    });
  }
  // The resilient proxy over the ONE shared client from
  // lib/mongodb.ts (see resilientDb above): if that client's
  // topology ever closes, it is evicted there and the next auth
  // operation gets a fresh client instead of failing forever.
  return mongodbAdapter(resilientDb(), {
    // No `client` option: the adapter only uses it to open
    // transaction sessions, transactions are off (below), and a
    // client captured here would go stale when the shared client
    // is replaced during recovery.
    // Standalone local MongoDB instances do not support transactions;
    // run adapter operations sequentially so dev works everywhere.
    transaction: false,
  });
}

export const auth = betterAuth({
  appName: "RPL Tournament Management System",
  baseURL: process.env.BETTER_AUTH_URL,
  // No explicit secret option: Better Auth itself falls back to the
  // BETTER_AUTH_SECRET environment variable (verified in v1.7's
  // create-context: options.secret || env.BETTER_AUTH_SECRET).
  database: createDatabase(),

  emailAndPassword: {
    enabled: true,
    // A session is only created once the email is verified. In the
    // registration flow the email is verified by OTP code in step 1
    // before the user ever signs in with phone + PIN, so this never
    // blocks a legitimate user.
    requireEmailVerification: true,
    // The credential in this app IS the 4-digit PIN (see the header
    // comment), so the minimum length is 4 — Better Auth's default
    // of 8 would make the email-OTP password reset reject every PIN
    // (resetPasswordEmailOTP asserts this minimum). Sign-up is
    // unaffected: it uses a 64-char random internal credential.
    minPasswordLength: 4,
  },

  emailVerification: {
    // Registration sends the code-based (OTP) verification explicitly;
    // do not also send a link email automatically on sign-up.
    sendOnSignUp: false,
    autoSignInAfterVerification: false,
    expiresIn: 60 * 60, // 1 hour
    async sendVerificationEmail({ user, url }) {
      await sendMail({
        to: user.email,
        subject: "RPL — আপনার ইমেইল যাচাই করুন",
        text:
          `স্বাগতম ${user.name}!\n\n` +
          `RPL Tournament Management System-এ আপনার ইমেইল যাচাই করতে নিচের লিংকে যান:\n${url}\n\n` +
          `লিংকটি ১ ঘণ্টা পর্যন্ত কার্যকর থাকবে।`,
        html: verificationLinkEmailHtml({ name: user.name, url }),
      });
    },
  },

  user: {
    additionalFields: {
      // Every user is always a Player; Admin may add extra roles later
      // (Phase 4+). Not user-editable.
      roles: {
        type: "string[]",
        required: false,
        defaultValue: ["player"],
        input: false,
      },
      // Assigned team; null = free player. Managed by Captain/Admin
      // flows in later phases, never by the user.
      teamId: {
        type: "string",
        required: false,
        defaultValue: null,
        input: false,
      },
      // Account status: "active" | "blocked" | "suspended".
      status: {
        type: "string",
        required: false,
        defaultValue: "active",
        input: false,
      },
      // Player position (e.g. Batsman, Bowler, All-rounder) — collected
      // in registration step 2, editable in the profile later.
      position: {
        type: "string",
        required: false,
        input: true,
      },
      // Phone number — previously supplied by the phoneNumber plugin;
      // declared here since the plugin was removed (2026-11-28) so the
      // field, its duplicate checks, and the sign-up body keep working.
      // Login looks the user up by this field (POST /api/pin-login).
      phoneNumber: {
        type: "string",
        required: false,
        input: true,
      },
      // Richer player profile (2026-11-28) — collected in registration
      // step 2 / the complete-profile page, all optional.
      nickname: {
        type: "string",
        required: false,
        input: true,
      },
      battingStyle: {
        type: "string",
        required: false,
        input: true,
      },
      bowlingStyle: {
        type: "string",
        required: false,
        input: true,
      },
      jerseyNumber: {
        type: "number",
        required: false,
        input: true,
      },
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh once a day
  },

  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 300, // 5 minutes
      allowedAttempts: 3,
      storeOTP: "hashed",
      // Settings → change email (Pack 10) rides the plugin's
      // dedicated change-email endpoints
      // (auth.api.requestEmailChangeEmailOTP / changeEmailEmailOTP),
      // which stay disabled unless this flag is on (verified in the
      // installed plugin source: both endpoints throw
      // "Change email with OTP is disabled" without it).
      changeEmail: {
        enabled: true,
      },
      // Any core email-verification trigger also becomes code-based,
      // consistent with the registration UX.
      overrideDefaultEmailVerification: true,
      async sendVerificationOTP({ email, otp, type }) {
        if (type === "email-verification") {
          await sendMail({
            to: email,
            subject: "RPL — ইমেইল যাচাইকরণ কোড",
            text:
              `RPL Tournament Management System-এ নিবন্ধনের জন্য আপনার ইমেইল যাচাইকরণ কোড:\n\n` +
              `${otp}\n\nকোডটি ৫ মিনিট পর্যন্ত কার্যকর থাকবে।`,
            html: verificationCodeEmailHtml(otp),
          });
        } else if (type === "change-email") {
          // Settings → change email (Pack 10): the plugin's
          // change-email flow sends its code with this type — mail
          // it for real with the branded code template, like the
          // registration code.
          await sendMail({
            to: email,
            subject: "RPL — ইমেইল পরিবর্তনের যাচাইকরণ কোড",
            text:
              `RPL Tournament Management System-এ আপনার ইমেইল পরিবর্তনের যাচাইকরণ কোড:\n\n` +
              `${otp}\n\nকোডটি ৫ মিনিট পর্যন্ত কার্যকর থাকবে।\n` +
              `আপনি এই পরিবর্তনের অনুরোধ না করে থাকলে এই মেইলটি উপেক্ষা করুন।`,
            html: verificationCodeEmailHtml(otp),
          });
        } else if (type === "forget-password") {
          // Forgot PIN (Pack 9): POST /api/forgot-pin/request asked
          // the plugin for a reset code — mail it for real, with the
          // same 5-minute validity the plugin enforces (expiresIn).
          await sendMail({
            to: email,
            subject: "RPL — পিন রিসেট কোড",
            text:
              `RPL Tournament Management System-এ আপনার পিন রিসেট কোড:\n\n` +
              `${otp}\n\nকোডটি ৫ মিনিট পর্যন্ত কার্যকর থাকবে।\n` +
              `আপনি পিন রিসেটের অনুরোধ না করে থাকলে এই মেইলটি উপেক্ষা করুন।`,
            html: pinResetEmailHtml(otp),
          });
        } else {
          console.log(
            `[DEV EMAIL OTP] type=${type} email=${email} code=${otp}`,
          );
        }
      },
    }),
  ],
});
