"use client";

import { useState } from "react";
import Link from "next/link";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  createTournament,
  deleteTournament,
  listTournaments,
  setTournamentStatus,
  updateTournament,
  type Tournament,
  type TournamentStatusTarget,
} from "@/lib/core-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { formatDate } from "@/components/public/public-utils";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import {
  ConfirmDialog,
  PageTitle,
  QueryState,
  errorMessage,
} from "../shared";
import { FeedbackBanner, inputClass, type Feedback } from "./dialogs";

/**
 * Admin Tournament Management (Phase 8) on the Phase 6 tournament
 * endpoints: search + status + category filters, Create/Edit forms
 * with every plan field, status buttons that mirror the server's
 * transition map (the server stays the authority — an illegal move
 * still comes back 409 INVALID_TRANSITION) and Delete with
 * confirmation (TOURNAMENT_IN_USE is surfaced when blocked).
 */

/** Client mirror of the server's TOURNAMENT_TRANSITIONS map. */
const TRANSITIONS: Record<
  string,
  { status: TournamentStatusTarget; labelKey: MessageKey; confirm?: boolean }[]
> = {
  draft: [
    { status: "published", labelKey: "publish" },
    { status: "cancelled", labelKey: "cancelTournament", confirm: true },
  ],
  published: [
    { status: "unpublished", labelKey: "unpublish" },
    { status: "registration_open", labelKey: "openRegistration" },
    { status: "cancelled", labelKey: "cancelTournament", confirm: true },
  ],
  unpublished: [
    { status: "published", labelKey: "publish" },
    { status: "cancelled", labelKey: "cancelTournament", confirm: true },
  ],
  registration_open: [
    { status: "registration_closed", labelKey: "closeRegistration" },
    { status: "cancelled", labelKey: "cancelTournament", confirm: true },
  ],
  registration_closed: [
    { status: "registration_open", labelKey: "openRegistration" },
    { status: "completed", labelKey: "completeTournament" },
    { status: "cancelled", labelKey: "cancelTournament", confirm: true },
  ],
  completed: [],
  cancelled: [],
};

export default function AdminTournamentsClient() {
  const { t, lang } = useLanguage();
  const queryClient = useQueryClient();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editTournament, setEditTournament] = useState<Tournament | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    | { kind: "status"; tournament: Tournament; status: TournamentStatusTarget }
    | { kind: "delete"; tournament: Tournament }
    | null
  >(null);

  const { data, isPending, error } = useQuery({
    queryKey: ["tournaments", { q, status, category }],
    queryFn: () =>
      listTournaments({
        q: q || undefined,
        status: status || undefined,
        category: category || undefined,
      }),
  });
  const tournaments = data?.tournaments ?? [];
  const categories = Array.from(
    new Set(tournaments.map((x) => x.category).filter(Boolean))
  ) as string[];

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["tournaments"] });

  const statusMutation = useMutation({
    mutationFn: (input: { id: string; status: TournamentStatusTarget }) =>
      setTournamentStatus(input.id, input.status),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("tournamentSaved") });
      setConfirmAction(null);
      void invalidate();
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
      setConfirmAction(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTournament(id),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("tournamentDeleted") });
      setConfirmAction(null);
      void invalidate();
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
      setConfirmAction(null);
    },
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>{t("tournamentManagement")}</PageTitle>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500"
        >
          {t("createTournament")}
        </button>
      </div>

      {showCreate && (
        <TournamentForm
          onDone={() => {
            setShowCreate(false);
            setFeedback({ kind: "ok", text: t("tournamentSaved") });
            void invalidate();
          }}
        />
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("searchTournaments")}
          aria-label={t("search")}
          className={inputClass}
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label={t("status")}
          className={inputClass}
        >
          <option value="">{t("allStatuses")}</option>
          {(
            [
              "draft",
              "published",
              "unpublished",
              "registration_open",
              "registration_closed",
              "completed",
              "cancelled",
            ] as const
          ).map((s) => (
            <option key={s} value={s}>
              {t(`status_${s}` as MessageKey)}
            </option>
          ))}
        </select>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label={t("category")}
          className={inputClass}
        >
          <option value="">{t("allCategories")}</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4">
        <FeedbackBanner feedback={feedback} />
      </div>

      <QueryState isPending={isPending} error={error}>
        {tournaments.length ? (
          <div className="mt-5 space-y-3">
            {tournaments.map((tournament) => (
              <article
                key={tournament.id}
                className="rounded-2xl border border-border bg-card p-5 shadow"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-bold">{tournament.name}</h2>
                      <StatusBadge status={tournament.status} />
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {tournament.category ?? ""} ·{" "}
                      {formatDate(tournament.startDate, lang)} —{" "}
                      {formatDate(tournament.endDate, lang)} ·{" "}
                      {t("maxTeams")}: {tournament.maxTeams ?? "—"}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Link
                    href={`/admin/tournaments/${tournament.id}`}
                    className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold transition hover:border-gold-400"
                  >
                    {t("viewDetails")}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setEditTournament(tournament)}
                    className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold transition hover:border-gold-400"
                  >
                    {t("edit")}
                  </button>
                  {(TRANSITIONS[tournament.status ?? ""] ?? []).map((tr) => (
                    <button
                      key={tr.status}
                      type="button"
                      onClick={() => {
                        setFeedback(null);
                        if (tr.confirm) {
                          setConfirmAction({
                            kind: "status",
                            tournament,
                            status: tr.status,
                          });
                        } else {
                          statusMutation.mutate({
                            id: tournament.id,
                            status: tr.status,
                          });
                        }
                      }}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        tr.status === "cancelled"
                          ? "border-status-red/50 text-status-red hover:bg-status-red hover:text-white"
                          : "border-border hover:border-gold-400"
                      }`}
                    >
                      {t(tr.labelKey)}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmAction({ kind: "delete", tournament })
                    }
                    className="rounded-full border border-status-red/50 px-3 py-1.5 text-xs font-semibold text-status-red transition hover:bg-status-red hover:text-white"
                  >
                    {t("delete")}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-5">
            <EmptyState message={t("emptyTournaments")} />
          </div>
        )}
      </QueryState>

      {editTournament && (
        <TournamentForm
          tournament={editTournament}
          onDone={() => {
            setEditTournament(null);
            setFeedback({ kind: "ok", text: t("tournamentSaved") });
            void invalidate();
          }}
          onCancel={() => setEditTournament(null)}
        />
      )}

      <ConfirmDialog
        open={confirmAction !== null}
        message={
          confirmAction?.kind === "delete"
            ? t("deleteTournamentConfirm")
            : `${t("cancelTournament")}?`
        }
        busy={statusMutation.isPending || deleteMutation.isPending}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (!confirmAction) return;
          if (confirmAction.kind === "delete") {
            deleteMutation.mutate(confirmAction.tournament.id);
          } else {
            statusMutation.mutate({
              id: confirmAction.tournament.id,
              status: confirmAction.status,
            });
          }
        }}
      />
    </>
  );
}

function dateInputValue(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : "";
}

/** Create (no `tournament` prop) or Edit tournament form — all plan fields. */
function TournamentForm({
  tournament,
  onDone,
  onCancel,
}: {
  tournament?: Tournament;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState(tournament?.name ?? "");
  const [bannerUrl, setBannerUrl] = useState(tournament?.bannerUrl ?? "");
  const [category, setCategory] = useState(tournament?.category ?? "");
  const [description, setDescription] = useState(tournament?.description ?? "");
  const [startDate, setStartDate] = useState(dateInputValue(tournament?.startDate));
  const [endDate, setEndDate] = useState(dateInputValue(tournament?.endDate));
  const [registrationStart, setRegistrationStart] = useState(
    dateInputValue(tournament?.registrationStart)
  );
  const [registrationDeadline, setRegistrationDeadline] = useState(
    dateInputValue(tournament?.registrationDeadline)
  );
  const [maxTeams, setMaxTeams] = useState(
    tournament?.maxTeams != null ? String(tournament.maxTeams) : ""
  );
  const [format, setFormat] = useState(tournament?.format ?? "");
  const [entryRequirements, setEntryRequirements] = useState(
    tournament?.entryRequirements ?? ""
  );
  const [rules, setRules] = useState(tournament?.rules ?? "");
  const [status, setStatus] = useState<"draft" | "published">("draft");
  // Round 3: captains may apply only while this is on (and the
  // tournament is published / registration_open server-side).
  const [applicationsOpen, setApplicationsOpen] = useState(
    tournament?.applicationsOpen ?? false
  );
  const [feedback, setFeedback] = useState<Feedback>(null);

  const mutation = useMutation({
    mutationFn: () => {
      const common = {
        name: name.trim(),
        bannerUrl: bannerUrl.trim() || undefined,
        category: category.trim(),
        description: description.trim() || undefined,
        startDate,
        endDate,
        registrationStart: registrationStart || undefined,
        registrationDeadline: registrationDeadline || undefined,
        maxTeams: Number(maxTeams),
        format: format.trim() || undefined,
        entryRequirements: entryRequirements.trim() || undefined,
        rules: rules.trim() || undefined,
        applicationsOpen,
      };
      return tournament
        ? updateTournament(tournament.id, common)
        : createTournament({ ...common, status });
    },
    onSuccess: onDone,
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const form = (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setFeedback(null);
        mutation.mutate();
      }}
    >
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">{t("name")}</span>
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">
          {t("bannerUrl")}
        </span>
        <input
          type="url"
          value={bannerUrl}
          onChange={(e) => setBannerUrl(e.target.value)}
          placeholder="https://…"
          className={inputClass}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            {t("category")}
          </span>
          <input
            type="text"
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            {t("maxTeams")}
          </span>
          <input
            type="number"
            required
            min={1}
            value={maxTeams}
            onChange={(e) => setMaxTeams(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            {t("startDate")}
          </span>
          <input
            type="date"
            required
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            {t("endDate")}
          </span>
          <input
            type="date"
            required
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            {t("registrationStart")}
          </span>
          <input
            type="date"
            value={registrationStart}
            onChange={(e) => setRegistrationStart(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            {t("registrationDeadline")}
          </span>
          <input
            type="date"
            value={registrationDeadline}
            onChange={(e) => setRegistrationDeadline(e.target.value)}
            className={inputClass}
          />
        </label>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">{t("format")}</span>
        <input
          type="text"
          value={format}
          onChange={(e) => setFormat(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">
          {t("description")}
        </span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          className={inputClass}
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">
          {t("entryRequirements")}
        </span>
        <textarea
          value={entryRequirements}
          onChange={(e) => setEntryRequirements(e.target.value)}
          rows={2}
          className={inputClass}
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">{t("rules")}</span>
        <textarea
          value={rules}
          onChange={(e) => setRules(e.target.value)}
          rows={3}
          className={inputClass}
        />
      </label>
      {!tournament && (
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            {t("status")}
          </span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as "draft" | "published")}
            className={inputClass}
          >
            <option value="draft">{t("status_draft")}</option>
            <option value="published">{t("status_published")}</option>
          </select>
        </label>
      )}
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold">{t("applications")}</span>
        <button
          type="button"
          role="switch"
          aria-checked={applicationsOpen}
          aria-label={t("applications")}
          onClick={() => setApplicationsOpen((v) => !v)}
          className={`relative h-7 w-12 shrink-0 rounded-full transition ${
            applicationsOpen ? "bg-status-green" : "bg-muted"
          }`}
        >
          <span
            className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
              applicationsOpen ? "left-6" : "left-1"
            }`}
          />
        </button>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">
        {applicationsOpen ? t("applicationsOpen") : t("applicationsClosed")}
      </p>
      <FeedbackBanner feedback={feedback} />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-border px-4 py-2 text-sm font-semibold transition hover:border-gold-400"
          >
            {t("cancel")}
          </button>
        )}
        <button
          type="submit"
          disabled={
            mutation.isPending ||
            !name.trim() ||
            !category.trim() ||
            !startDate ||
            !endDate ||
            !maxTeams
          }
          className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
        >
          {t("save")}
        </button>
      </div>
    </form>
  );

  if (!tournament) {
    return (
      <section className="mt-5 rounded-2xl border border-border bg-card p-6 shadow">
        <h2 className="mb-4 text-lg font-bold">{t("createTournament")}</h2>
        {form}
      </section>
    );
  }
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
        <h2 className="mb-4 text-lg font-bold">{t("editTournament")}</h2>
        {form}
      </div>
    </div>
  );
}
