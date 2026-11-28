"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { fetchPlayerStats } from "@/lib/public-api";
import {
  PlayerBadges,
  PlayerStatsTables,
  RecentFormList,
} from "@/components/public/PlayerStatsSections";
import { EmptyState } from "@/components/public/EmptyState";
import ExpressSessionPanel from "@/components/auth/ExpressSessionPanel";
import { PageTitle, QueryState } from "./shared";

type SessionUser = {
  id?: string | null;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  phoneNumber?: string | null;
  position?: string | null;
  nickname?: string | null;
  battingStyle?: string | null;
  bowlingStyle?: string | null;
  jerseyNumber?: string | number | null;
  roles?: string[] | null;
  teamId?: string | null;
};

const BATTING_STYLES = ["Right-hand bat", "Left-hand bat"];
const BOWLING_STYLES = [
  "Right-arm fast",
  "Right-arm medium",
  "Right-arm spin",
  "Left-arm fast",
  "Left-arm medium",
  "Left-arm spin",
];

/**
 * Captain/Player profile (Phase 7): session facts (name, phone,
 * email, roles, team id), the Phase 3 Express/JWT panel, and editing
 * of the fields Better Auth allows the user to change about
 * themselves (name, position, avatar URL) via authClient.updateUser.
 * Team membership is NOT editable here — only a captain (own squad)
 * or an admin can move a player between teams.
 */
export default function ProfileClient({
  user,
  showNameEdit,
  showStats = false,
}: {
  user: SessionUser;
  showNameEdit: boolean;
  /** Player profile only: adds the Overview / Stats tab structure. */
  showStats?: boolean;
}) {
  const { t } = useLanguage();
  // Keys added with the richer-profile feature; pending merge into messages/*.json.
  const tx = (key: string) => t(key as MessageKey);
  const [tab, setTab] = useState<"overview" | "stats">("overview");
  const [name, setName] = useState(user.name ?? "");
  const [position, setPosition] = useState(user.position ?? "");
  const [nickname, setNickname] = useState(user.nickname ?? "");
  const [battingStyle, setBattingStyle] = useState(user.battingStyle ?? "");
  const [bowlingStyle, setBowlingStyle] = useState(user.bowlingStyle ?? "");
  const [jerseyNumber, setJerseyNumber] = useState(
    user.jerseyNumber != null ? String(user.jerseyNumber) : ""
  );
  const [image, setImage] = useState(user.image ?? "");
  const [feedback, setFeedback] = useState<
    { kind: "ok" | "error"; text: string } | null
  >(null);
  const [busy, setBusy] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const payload: {
        name?: string;
        position?: string;
        image?: string;
        nickname?: string;
        battingStyle?: string;
        bowlingStyle?: string;
        jerseyNumber?: string;
      } = {
        position: position.trim(),
        image: image.trim(),
        nickname: nickname.trim(),
        battingStyle: battingStyle.trim(),
        bowlingStyle: bowlingStyle.trim(),
        jerseyNumber: jerseyNumber.trim(),
      };
      if (showNameEdit) payload.name = name.trim();
      // The richer fields are Better Auth additionalFields (input: true);
      // the cast keeps this compiling independently of the auth config.
      const { error } = await authClient.updateUser(
        payload as unknown as Parameters<typeof authClient.updateUser>[0]
      );
      if (error) {
        setFeedback({
          kind: "error",
          text: error.message ?? t("profileSaveFailed"),
        });
      } else {
        setFeedback({ kind: "ok", text: t("profileSaved") });
      }
    } catch {
      setFeedback({ kind: "error", text: t("profileSaveFailed") });
    } finally {
      setBusy(false);
    }
  }

  const rows: Array<[string, string]> = [
    [t("name"), user.name ?? "—"],
    [tx("nickname"), user.nickname ?? "—"],
    [tx("battingStyle"), user.battingStyle ?? "—"],
    [tx("bowlingStyle"), user.bowlingStyle ?? "—"],
    [
      tx("jerseyNumber"),
      user.jerseyNumber != null && user.jerseyNumber !== ""
        ? `#${user.jerseyNumber}`
        : "—",
    ],
    [t("phone"), user.phoneNumber ?? "—"],
    [t("email"), user.email ?? "—"],
    [t("yourRoles"), (user.roles ?? []).join(", ") || "—"],
    [t("team"), user.teamId ?? "—"],
  ];

  const tabClass = (active: boolean) =>
    `rounded-full px-5 py-2 text-sm font-semibold transition ${
      active
        ? "bg-crimson-600 text-white"
        : "border border-border hover:border-gold-400"
    }`;

  return (
    <>
      <PageTitle>{t("profile")}</PageTitle>

      {showStats && (
        <div className="mt-5 flex gap-2" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "overview"}
            onClick={() => setTab("overview")}
            className={tabClass(tab === "overview")}
          >
            {t("overview")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "stats"}
            onClick={() => setTab("stats")}
            className={tabClass(tab === "stats")}
          >
            {tx("statsTab")}
          </button>
        </div>
      )}

      {showStats && tab === "stats" ? (
        <ProfileStatsTab userId={user.id ?? null} />
      ) : (
        <>

      <section className="mt-6 rounded-2xl border border-border bg-card p-6 shadow">
        <div className="flex items-center gap-4">
          {user.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.image}
              alt={user.name ?? ""}
              className="h-16 w-16 rounded-full object-cover"
            />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-navy-900 text-lg font-bold text-gold-400">
              {(user.name ?? "?").slice(0, 2).toUpperCase()}
            </span>
          )}
          <div>
            <p className="text-xl font-extrabold">{user.name ?? "—"}</p>
            <p className="text-sm text-muted-foreground">
              {user.position ?? ""}
            </p>
          </div>
        </div>
        <dl className="mt-5 divide-y divide-border">
          {rows.map(([label, value]) => (
            <div
              key={label}
              className="flex items-center justify-between gap-4 py-2.5 text-sm"
            >
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="break-all font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 rounded-xl bg-card-elevated px-4 py-3 text-xs text-muted-foreground">
          {t("teamCannotChange")}
        </p>
      </section>

      <section className="mt-5 rounded-2xl border border-border bg-card p-6 shadow">
        <h2 className="text-lg font-bold">{t("editProfile")}</h2>
        <form className="mt-4 space-y-4" onSubmit={handleSave}>
          {showNameEdit && (
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold">
                {t("name")}
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
              />
            </label>
          )}
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">
              {t("position")}
            </span>
            <input
              type="text"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              placeholder={t("positionHint")}
              className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">
              {tx("nickname")}
            </span>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold">
                {tx("battingStyle")}
              </span>
              <input
                type="text"
                value={battingStyle}
                onChange={(e) => setBattingStyle(e.target.value)}
                list="rpl-batting-styles"
                className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
              />
              <datalist id="rpl-batting-styles">
                {BATTING_STYLES.map((style) => (
                  <option key={style} value={style} />
                ))}
              </datalist>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold">
                {tx("bowlingStyle")}
              </span>
              <input
                type="text"
                value={bowlingStyle}
                onChange={(e) => setBowlingStyle(e.target.value)}
                list="rpl-bowling-styles"
                className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
              />
              <datalist id="rpl-bowling-styles">
                {BOWLING_STYLES.map((style) => (
                  <option key={style} value={style} />
                ))}
              </datalist>
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">
              {tx("jerseyNumber")}
            </span>
            <input
              type="number"
              min={0}
              max={999}
              value={jerseyNumber}
              onChange={(e) => setJerseyNumber(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">
              {t("avatarUrl")}
            </span>
            <input
              type="url"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="https://…"
              className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
            />
          </label>
          {feedback && (
            <p
              className={`rounded-xl px-4 py-3 text-sm ${
                feedback.kind === "ok"
                  ? "bg-status-green/10 text-status-green"
                  : "bg-status-red/10 text-status-red"
              }`}
              role="status"
            >
              {feedback.text}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
          >
            {t("save")}
          </button>
        </form>
      </section>

      <div className="mt-5">
        <ExpressSessionPanel />
      </div>
        </>
      )}
    </>
  );
}

/** Stats tab (player profile only): own stats from the public stats
 *  endpoint, keyed by the session user id. */
function ProfileStatsTab({ userId }: { userId: string | null }) {
  const { t } = useLanguage();
  const tx = (key: string) => t(key as MessageKey);
  const statsQuery = useQuery({
    queryKey: ["player-stats", userId],
    queryFn: () => fetchPlayerStats(userId as string),
    enabled: Boolean(userId),
  });
  const result = statsQuery.data;
  const stats = result?.kind === "ok" ? result.data : null;

  if (!userId) {
    return (
      <div className="mt-6">
        <EmptyState message={tx("statsUnavailable")} />
      </div>
    );
  }
  return (
    <div className="mt-6 space-y-8">
      <QueryState isPending={statsQuery.isPending} error={statsQuery.error}>
        {stats ? (
          <>
            <section>
              <h2 className="mb-3 text-lg font-bold">{tx("badges")}</h2>
              <PlayerBadges stats={stats} />
            </section>
            <section>
              <h2 className="mb-3 text-lg font-bold">{tx("recentForm")}</h2>
              <RecentFormList stats={stats} />
            </section>
            <PlayerStatsTables stats={stats} />
          </>
        ) : (
          <EmptyState message={tx("statsUnavailable")} />
        )}
      </QueryState>
    </div>
  );
}
