"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getCaptainDashboard, updateTeam, type Team } from "@/lib/core-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { useLanguage } from "@/components/language/LanguageProvider";
import { PageTitle, QueryState, errorMessage } from "../shared";

/**
 * Captain "My Team" (Phase 7). The captain may edit ONLY the team
 * description and logo URL — the server enforces the same field rule
 * (403 FORBIDDEN_FIELD for anything else); name, captain and status
 * are shown read-only with the explanatory note.
 */
export default function CaptainTeamClient() {
  const { t } = useLanguage();
  const { data, isPending, error } = useQuery({
    queryKey: ["captain-dashboard"],
    queryFn: getCaptainDashboard,
  });

  return (
    <>
      <PageTitle>{t("myTeam")}</PageTitle>
      <QueryState isPending={isPending} error={error}>
        {data &&
          (data.team === null ? (
            <div className="mt-6">
              <EmptyState message={t("noTeamAssignedText")} />
            </div>
          ) : (
            <TeamEditor key={data.team.id} team={data.team} />
          ))}
      </QueryState>
    </>
  );
}

function TeamEditor({ team }: { team: Team }) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [description, setDescription] = useState(team.description ?? "");
  const [logoUrl, setLogoUrl] = useState(team.logoUrl ?? "");
  const [feedback, setFeedback] = useState<
    { kind: "ok" | "error"; text: string } | null
  >(null);

  const mutation = useMutation({
    mutationFn: () =>
      updateTeam(team.id, { description, logoUrl }),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("saved") });
      void queryClient.invalidateQueries({ queryKey: ["captain-dashboard"] });
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
    },
  });

  return (
    <div className="mt-6 space-y-5">
      <section className="rounded-2xl border border-border bg-card p-6 shadow">
        <h2 className="text-lg font-bold">{t("teamInfo")}</h2>
        <dl className="mt-4 divide-y divide-border">
          <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">{t("team")}</dt>
            <dd className="font-semibold">{team.name}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">{t("captain")}</dt>
            <dd className="font-medium">{team.captainName ?? "—"}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">{t("status")}</dt>
            <dd>
              <StatusBadge status={team.status} />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">{t("squadCount")}</dt>
            <dd className="font-medium">{team.playerCount}</dd>
          </div>
        </dl>
        <p className="mt-4 rounded-xl bg-card-elevated px-4 py-3 text-xs text-muted-foreground">
          {t("captainCannotChange")}
        </p>
      </section>

      <section className="rounded-2xl border border-border bg-card p-6 shadow">
        <h2 className="text-lg font-bold">{t("editTeam")}</h2>
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setFeedback(null);
            mutation.mutate();
          }}
        >
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">
              {t("description")}
            </span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">
              {t("logoUrl")}
            </span>
            <input
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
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
            disabled={mutation.isPending}
            className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
          >
            {t("save")}
          </button>
        </form>
      </section>
    </div>
  );
}
