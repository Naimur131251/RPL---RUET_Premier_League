"use client";

import { useState } from "react";
import RplIcon from "@/components/icons/RplIcon";
import { useLanguage } from "@/components/language/LanguageProvider";
import { formatTaka } from "./PlayerCard";

/**
 * Pack 19 — the amount picker shared by the captain's per-member
 * amount editor and the player's "টাকা দিয়েছি জানান" request form:
 * quick chips 100/200/300/400/500 plus a custom numeric input.
 * Amounts are whole taka, 0..100000 (the server validates too).
 */

export const PAYMENT_QUICK_AMOUNTS = [100, 200, 300, 400, 500];
export const PAYMENT_AMOUNT_MAX = 100000;

/** Parse the picker text → a valid amount, or null when invalid. */
export function parseAmountInput(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const amount = Number(trimmed);
  return amount <= PAYMENT_AMOUNT_MAX ? amount : null;
}

export function AmountPicker({
  id,
  value,
  onChange,
  disabled,
}: {
  id: string;
  /** The amount text ("" while nothing is chosen/typed). */
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap gap-2">
        {PAYMENT_QUICK_AMOUNTS.map((amount) => {
          const active = value.trim() === String(amount);
          return (
            <button
              key={amount}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => onChange(String(amount))}
              className={`rpl-chip tabular-nums ${active ? "rpl-chip-active" : ""}`}
            >
              {active && <RplIcon name="check" size={16} />}
              {formatTaka(amount)}
            </button>
          );
        })}
      </div>
      <div>
        <label htmlFor={id} className="rpl-label">
          {t("customAmount")}
        </label>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          max={PAYMENT_AMOUNT_MAX}
          step={1}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder="300"
          className="rpl-input max-w-44 tabular-nums"
        />
      </div>
    </div>
  );
}

/**
 * A complete amount form (picker + submit + inline validation).
 * onSubmit receives the parsed amount; the caller owns the mutation
 * and its success/error feedback.
 */
export function AmountForm({
  idPrefix,
  initialAmount,
  submitLabel,
  busy,
  onSubmit,
  onCancel,
}: {
  idPrefix: string;
  /** Prefill (the currently recorded amount; 0/undefined = empty). */
  initialAmount?: number;
  submitLabel: string;
  busy?: boolean;
  onSubmit: (amount: number) => void;
  onCancel?: () => void;
}) {
  const { t } = useLanguage();
  const [value, setValue] = useState(
    initialAmount && initialAmount > 0 ? String(initialAmount) : "",
  );
  const [invalid, setInvalid] = useState(false);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const amount = parseAmountInput(value);
        if (amount === null) {
          setInvalid(true);
          return;
        }
        setInvalid(false);
        onSubmit(amount);
      }}
      className="space-y-3"
    >
      <AmountPicker
        id={`${idPrefix}-amount`}
        value={value}
        disabled={busy}
        onChange={(next) => {
          setValue(next);
          setInvalid(false);
        }}
      />
      {invalid && (
        <p
          role="alert"
          className="rounded-2xl border border-status-red/40 bg-status-red/10 px-4 py-3 text-sm font-medium leading-relaxed text-status-red"
        >
          {t("invalidAmount")}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={busy}
          className="rpl-btn rpl-btn-primary px-4"
        >
          <RplIcon name="save" size={16} />
          {submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rpl-btn rpl-btn-outline px-4"
          >
            {t("cancel")}
          </button>
        )}
      </div>
    </form>
  );
}
