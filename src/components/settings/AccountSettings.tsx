"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import RplIcon from "@/components/icons/RplIcon";
import { Reveal } from "@/components/motion/Reveal";
import { EASE_OUT } from "@/components/motion/motion";
import { useLanguage } from "@/components/language/LanguageProvider";
import { fetchMe, type ApiMe } from "@/lib/api";
import {
  gmailSchema,
  otpCodeSchema,
  phoneSchema,
  pinSchema,
} from "@/lib/validations/auth";

/**
 * Settings → Account section (Pack 10) — change email / phone /
 * PIN, rendered under the shared SettingsPanel on /settings and
 * every role's settings page.
 *
 * The current email + phone come from Express GET /auth/me
 * (fetchMe) — the one signed-in-user source that carries BOTH.
 * When there is no API session (fetchMe → null) the section
 * renders nothing.
 *
 * - PIN: new + confirm only (user decision 2026-12-03 — the
 *   session is the ownership proof) → POST /api/account/change-pin.
 * - Email: two steps → POST /api/account/change-email/request
 *   mails a code to the NEW address, POST /api/account/change-email
 *   confirms it.
 * - Phone: one step, guarded by the current PIN →
 *   POST /api/account/change-phone.
 */

/** {placeholder} substitution, same helper shape as NotificationList. */
function fill(
  template: string,
  data: Record<string, string | number | boolean | null>,
): string {
  return template.replace(/\{(\w+)\}/g, (_m, key: string) => {
    const value = data[key];
    return value == null || value === "" ? "—" : String(value);
  });
}

type AccountForm = "pin" | "email" | "phone";

export default function AccountSettings() {
  const { t } = useLanguage();
  const [me, setMe] = useState<ApiMe | null>(null);
  const [openForm, setOpenForm] = useState<AccountForm | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Change PIN
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinBusy, setPinBusy] = useState(false);

  // Change email
  const [emailStep, setEmailStep] = useState<"enter" | "code">("enter");
  const [newEmail, setNewEmail] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailBusy, setEmailBusy] = useState(false);
  // Guards auto-verify so a complete code submits exactly once.
  const emailVerifyingRef = useRef(false);

  // Change phone
  const [newPhone, setNewPhone] = useState("");
  const [phonePin, setPhonePin] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneBusy, setPhoneBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchMe().then((user) => {
      if (!cancelled) setMe(user);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!me) return null;

  const inputClass = "rpl-input bg-background";
  const labelClass = "rpl-label";
  const errorClass =
    "flex items-start gap-2 rounded-2xl border border-status-red/30 bg-status-red/10 px-4 py-3 text-sm font-medium leading-relaxed text-status-red";
  const submitClass = "rpl-btn rpl-btn-primary rpl-btn-block sm:w-auto sm:self-start sm:px-7";

  function toggleForm(form: AccountForm) {
    setNotice(null);
    setPinError(null);
    setEmailError(null);
    setPhoneError(null);
    setOpenForm((current) => (current === form ? null : form));
  }

  async function postJson(
    url: string,
    payload: Record<string, string>,
  ): Promise<{ response: Response; data: { error?: string; code?: string } }> {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await response.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
    };
    return { response, data };
  }

  async function handleChangePin(event: FormEvent) {
    event.preventDefault();
    setPinError(null);
    const parsed = pinSchema.safeParse(newPin);
    if (!parsed.success) {
      setPinError(parsed.error.issues[0]?.message ?? t("accountError"));
      return;
    }
    if (newPin !== confirmPin) {
      setPinError(t("forgotPinPinMismatch"));
      return;
    }
    setPinBusy(true);
    try {
      const { response, data } = await postJson("/api/account/change-pin", {
        newPin,
      });
      if (!response.ok) {
        setPinError(data.error ?? t("accountError"));
        return;
      }
      setNewPin("");
      setConfirmPin("");
      setOpenForm(null);
      setNotice(t("accountPinChanged"));
    } catch {
      setPinError(t("accountError"));
    } finally {
      setPinBusy(false);
    }
  }

  async function handleEmailRequest(event: FormEvent) {
    event.preventDefault();
    setEmailError(null);
    const parsed = gmailSchema.safeParse(newEmail);
    if (!parsed.success) {
      setEmailError(parsed.error.issues[0]?.message ?? t("accountError"));
      return;
    }
    setEmailBusy(true);
    try {
      const { response, data } = await postJson(
        "/api/account/change-email/request",
        { newEmail: parsed.data },
      );
      if (!response.ok) {
        setEmailError(
          data.code === "EMAIL_TAKEN"
            ? t("accountEmailTaken")
            : (data.error ?? t("accountError")),
        );
        return;
      }
      setNewEmail(parsed.data);
      setEmailCode("");
      setEmailStep("code");
    } catch {
      setEmailError(t("accountError"));
    } finally {
      setEmailBusy(false);
    }
  }

  async function handleEmailConfirm(event: FormEvent) {
    event.preventDefault();
    await confirmEmailCode(emailCode);
  }

  // Runs on the button AND automatically the moment the 6th digit is
  // typed/pasted — no button press needed (Coder, 2026-12-19).
  async function confirmEmailCode(codeValue: string) {
    if (emailVerifyingRef.current) return;
    setEmailError(null);
    const parsed = otpCodeSchema.safeParse(codeValue);
    if (!parsed.success) {
      setEmailError(parsed.error.issues[0]?.message ?? t("accountError"));
      return;
    }
    emailVerifyingRef.current = true;
    setEmailBusy(true);
    try {
      const { response, data } = await postJson("/api/account/change-email", {
        newEmail,
        otp: parsed.data,
      });
      if (!response.ok) {
        setEmailError(
          data.code === "EMAIL_TAKEN"
            ? t("accountEmailTaken")
            : response.status === 400
              ? t("accountWrongCode")
              : (data.error ?? t("accountError")),
        );
        // Wrong code: clear the boxes so it can be retyped straight away.
        setEmailCode("");
        document.getElementById("acct-code-0")?.focus();
        return;
      }
      setMe((current) => (current ? { ...current, email: newEmail } : current));
      setNewEmail("");
      setEmailCode("");
      setEmailStep("enter");
      setOpenForm(null);
      setNotice(t("accountEmailChanged"));
    } catch {
      setEmailError(t("accountError"));
    } finally {
      emailVerifyingRef.current = false;
      setEmailBusy(false);
    }
  }

  async function handleChangePhone(event: FormEvent) {
    event.preventDefault();
    setPhoneError(null);
    const parsedPhone = phoneSchema.safeParse(newPhone);
    if (!parsedPhone.success) {
      setPhoneError(parsedPhone.error.issues[0]?.message ?? t("accountError"));
      return;
    }
    const parsedPin = pinSchema.safeParse(phonePin);
    if (!parsedPin.success) {
      setPhoneError(parsedPin.error.issues[0]?.message ?? t("accountError"));
      return;
    }
    setPhoneBusy(true);
    try {
      const { response, data } = await postJson("/api/account/change-phone", {
        newPhone: parsedPhone.data,
        currentPin: parsedPin.data,
      });
      if (!response.ok) {
        setPhoneError(
          data.code === "PHONE_TAKEN"
            ? t("accountPhoneTaken")
            : response.status === 401
              ? t("accountWrongPin")
              : (data.error ?? t("accountError")),
        );
        return;
      }
      setMe((current) =>
        current ? { ...current, phoneNumber: parsedPhone.data } : current,
      );
      setNewPhone("");
      setPhonePin("");
      setOpenForm(null);
      setNotice(t("accountPhoneChanged"));
    } catch {
      setPhoneError(t("accountError"));
    } finally {
      setPhoneBusy(false);
    }
  }

  function rowHeader(
    icon: React.ReactNode,
    label: string,
    value: string,
    form: AccountForm,
  ) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-crimson-600/10 text-crimson-600 dark:text-gold-400">
            {icon}
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold leading-snug">{label}</span>
            <span className="block truncate text-xs leading-snug text-muted-foreground">
              {value}
            </span>
          </span>
        </span>
        <button
          type="button"
          onClick={() => toggleForm(form)}
          aria-expanded={openForm === form}
          className="rpl-btn rpl-btn-outline ml-auto min-h-11 shrink-0 px-4 text-xs"
        >
          {openForm === form ? t("cancel") : t("accountChange")}
        </button>
      </div>
    );
  }

  return (
    <Reveal>
    <section className="rpl-card rpl-card-pad text-foreground">
      <h2 className="rpl-section-title flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-gold-400 ring-1 ring-inset ring-navy-700">
          <RplIcon name="user" size={20} />
        </span>
        {t("accountSection")}
      </h2>

      {notice && (
        <motion.p
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          className="mt-4 flex items-start gap-2 rounded-2xl border border-status-green/35 bg-status-green/10 px-4 py-3 text-sm font-semibold leading-relaxed text-[#15803d] dark:text-status-green"
        >
          <span className="mt-0.5 shrink-0">
            <RplIcon name="check" size={16} />
          </span>
          {notice}
        </motion.p>
      )}

      <div className="mt-5 flex flex-col gap-3">
        {/* Email */}
        <div className="rounded-2xl border border-border/70 bg-muted/50 px-4 py-3.5">
          {rowHeader(
            <RplIcon name="mail" size={18} />,
            t("email"),
            me.email ?? "—",
            "email",
          )}
          {openForm === "email" && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="mt-4 border-t border-border/80 pt-4"
            >
              <p className="mb-3 text-sm font-semibold text-foreground">
                {t("accountChangeEmail")}
              </p>
              {emailStep === "enter" ? (
                <form
                  onSubmit={handleEmailRequest}
                  className="flex flex-col gap-3.5"
                >
                  <div>
                    <label htmlFor="acct-new-email" className={labelClass}>
                      {t("accountNewEmail")}
                    </label>
                    <input
                      id="acct-new-email"
                      type="email"
                      autoComplete="email"
                      value={newEmail}
                      onChange={(event) => setNewEmail(event.target.value)}
                      className={inputClass}
                    />
                  </div>
                  {emailError && (
                    <p className={errorClass}>
                      <span className="mt-0.5 shrink-0">
                        <RplIcon name="alert" size={16} />
                      </span>
                      {emailError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={emailBusy}
                    className={submitClass}
                  >
                    {emailBusy ? t("forgotPinSending") : t("forgotPinSendCode")}
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={handleEmailConfirm}
                  className="flex flex-col gap-3.5"
                >
                  <div className="flex items-start gap-3 rounded-2xl border border-gold-500/50 bg-gold-400/10 px-4 py-3.5 dark:border-gold-400/40">
                    <span className="mt-0.5 shrink-0 text-gold-500 dark:text-gold-400">
                      <RplIcon name="mail" size={18} />
                    </span>
                    <p className="min-w-0 wrap-break-word text-sm font-medium leading-relaxed text-foreground">
                      {fill(t("codeSentToEmail"), { email: newEmail })}
                    </p>
                  </div>
                  <div>
                    <label htmlFor="acct-code-0" className={labelClass}>
                      {t("forgotPinCodeLabel")}
                    </label>
                    <CodeBoxes
                      idPrefix="acct-code"
                      label={t("forgotPinCodeLabel")}
                      value={emailCode}
                      onChange={(next) => {
                        setEmailCode(next);
                        if (/^\d{6}$/.test(next)) {
                          void confirmEmailCode(next);
                        }
                      }}
                    />
                  </div>
                  {emailError && (
                    <p className={errorClass}>
                      <span className="mt-0.5 shrink-0">
                        <RplIcon name="alert" size={16} />
                      </span>
                      {emailError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={emailBusy}
                    className={submitClass}
                  >
                    {emailBusy ? t("accountSaving") : t("confirm")}
                  </button>
                </form>
              )}
            </motion.div>
          )}
        </div>

        {/* Phone */}
        <div className="rounded-2xl border border-border/70 bg-muted/50 px-4 py-3.5">
          {rowHeader(
            <RplIcon name="phone" size={18} />,
            t("phone"),
            me.phoneNumber ?? "—",
            "phone",
          )}
          {openForm === "phone" && (
            <motion.form
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              onSubmit={handleChangePhone}
              className="mt-4 flex flex-col gap-3.5 border-t border-border/80 pt-4"
            >
              <p className="text-sm font-semibold text-foreground">
                {t("accountChangePhone")}
              </p>
              <div>
                <label htmlFor="acct-new-phone" className={labelClass}>
                  {t("accountNewPhone")}
                </label>
                <input
                  id="acct-new-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="01XXXXXXXXX"
                  value={newPhone}
                  onChange={(event) => setNewPhone(event.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="acct-phone-pin" className={labelClass}>
                  {t("accountCurrentPin")}
                </label>
                <input
                  id="acct-phone-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="current-password"
                  maxLength={4}
                  value={phonePin}
                  onChange={(event) => setPhonePin(event.target.value)}
                  className={inputClass}
                />
              </div>
              {phoneError && (
                    <p className={errorClass}>
                      <span className="mt-0.5 shrink-0">
                        <RplIcon name="alert" size={16} />
                      </span>
                      {phoneError}
                    </p>
                  )}
              <button
                type="submit"
                disabled={phoneBusy}
                className={submitClass}
              >
                {phoneBusy ? t("accountSaving") : t("accountChangePhone")}
              </button>
            </motion.form>
          )}
        </div>

        {/* PIN */}
        <div className="rounded-2xl border border-border/70 bg-muted/50 px-4 py-3.5">
          {rowHeader(
            <RplIcon name="keyRound" size={18} />,
            t("accountPin"),
            "••••",
            "pin",
          )}
          {openForm === "pin" && (
            <motion.form
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              onSubmit={handleChangePin}
              className="mt-4 flex flex-col gap-3.5 border-t border-border/80 pt-4"
            >
              <p className="text-sm font-semibold text-foreground">
                {t("accountChangePin")}
              </p>
              <div>
                <label htmlFor="acct-new-pin" className={labelClass}>
                  {t("forgotPinNewPin")}
                </label>
                <input
                  id="acct-new-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  maxLength={4}
                  value={newPin}
                  onChange={(event) => setNewPin(event.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="acct-confirm-pin" className={labelClass}>
                  {t("forgotPinConfirmPin")}
                </label>
                <input
                  id="acct-confirm-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  maxLength={4}
                  value={confirmPin}
                  onChange={(event) => setConfirmPin(event.target.value)}
                  className={inputClass}
                />
              </div>
              {pinError && (
                    <p className={errorClass}>
                      <span className="mt-0.5 shrink-0">
                        <RplIcon name="alert" size={16} />
                      </span>
                      {pinError}
                    </p>
                  )}
              <button type="submit" disabled={pinBusy} className={submitClass}>
                {pinBusy ? t("accountSaving") : t("accountChangePin")}
              </button>
            </motion.form>
          )}
        </div>
      </div>
    </section>
    </Reveal>
  );
}

/**
 * The 6-box code input from the register / forgot-PIN pages (paste,
 * auto-advance and backspace navigation included), parameterized
 * by id prefix so it can live inside the settings card too.
 */
function CodeBoxes({
  idPrefix,
  label,
  value,
  onChange,
}: {
  idPrefix: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <div
      className="mt-2 grid grid-cols-6 gap-1.5 sm:gap-2.5"
      onPaste={(e) => {
        e.preventDefault();
        const pasted = e.clipboardData
          .getData("text")
          .replace(/\D/g, "")
          .slice(0, 6);
        if (pasted) {
          onChange(pasted);
          const focusIdx = Math.min(pasted.length, 5);
          document.getElementById(`${idPrefix}-${focusIdx}`)?.focus();
        }
      }}
    >
      {Array.from({ length: 6 }).map((_, idx) => {
        const digit = value[idx] ?? "";
        return (
          <input
            key={idx}
            id={`${idPrefix}-${idx}`}
            type="text"
            inputMode="numeric"
            autoComplete={idx === 0 ? "one-time-code" : "off"}
            maxLength={1}
            aria-label={`${label} ${idx + 1}`}
            value={digit}
            onChange={(e) => {
              const val = e.target.value.replace(/\D/g, "").slice(-1);
              const chars = value.padEnd(6, " ").split("");
              chars[idx] = val || " ";
              onChange(chars.join("").trimEnd());
              if (val && idx < 5) {
                document.getElementById(`${idPrefix}-${idx + 1}`)?.focus();
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Backspace") {
                if (digit) {
                  const chars = value.padEnd(6, " ").split("");
                  chars[idx] = " ";
                  onChange(chars.join("").trimEnd());
                } else if (idx > 0) {
                  document.getElementById(`${idPrefix}-${idx - 1}`)?.focus();
                }
              } else if (e.key === "ArrowLeft" && idx > 0) {
                document.getElementById(`${idPrefix}-${idx - 1}`)?.focus();
              } else if (e.key === "ArrowRight" && idx < 5) {
                document.getElementById(`${idPrefix}-${idx + 1}`)?.focus();
              }
            }}
            className={`h-14 w-full min-w-0 rounded-2xl border-2 bg-background text-center font-mono text-xl font-extrabold tabular-nums text-foreground outline-none transition-colors sm:text-2xl ${
              digit
                ? "border-gold-500 bg-gold-400/10 dark:border-gold-400"
                : "border-border focus:border-crimson-500 focus:ring-[3px] focus:ring-crimson-500/25"
            }`}
          />
        );
      })}
    </div>
  );
}
