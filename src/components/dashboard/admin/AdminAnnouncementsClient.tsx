"use client";

import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { listTournaments } from "@/lib/core-api";
import {
  createAnnouncement,
  deleteAnnouncement,
  listAdminAnnouncements,
  setAnnouncementStatus,
  updateAnnouncement,
  type AdminAnnouncement,
} from "@/lib/admin-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { formatDate } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import {
  ConfirmDialog,
  PageTitle,
  QueryState,
  errorMessage,
} from "../shared";
import { FeedbackBanner, inputClass, type Feedback } from "./dialogs";

/**
 * Admin Announcements (Phase 8): the full list (all statuses —
 * drafts included, unlike the public read), Create/Edit forms,
 * Publish/Unpublish, Delete with confirmation, and a Preview that
 * renders the announcement the way public visitors see it. Only
 * "published" rows ever reach /public/announcements.
 */
export default function AdminAnnouncementsClient() {
  const { t, lang } = useLanguage();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editItem, setEditItem] = useState<AdminAnnouncement | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [deleteItem, setDeleteItem] = useState<AdminAnnouncement | null>(null);

  const { data, isPending, error } = useQuery({
    queryKey: ["admin-announcements", { status }],
    queryFn: () =>
      listAdminAnnouncements({ status: status || undefined }),
  });
  const needle = search.trim().toLowerCase();
  const announcements = (data?.announcements ?? []).filter(
    (a) =>
      !needle || String(a.title ?? "").toLowerCase().includes(needle)
  );

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["admin-announcements"] });

  const statusMutation = useMutation({
    mutationFn: (input: {
      id: string;
      status: "published" | "unpublished" | "draft";
    }) => setAnnouncementStatus(input.id, input.status),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("announcementSaved") });
      void invalidate();
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAnnouncement(id),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("announcementDeleted") });
      setDeleteItem(null);
      void invalidate();
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
      setDeleteItem(null);
    },
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>{t("announcements")}</PageTitle>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500"
        >
          {t("createAnnouncement")}
        </button>
      </div>

      {showCreate && (
        <AnnouncementForm
          onDone={() => {
            setShowCreate(false);
            setFeedback({ kind: "ok", text: t("announcementSaved") });
            void invalidate();
          }}
        />
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("search")}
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
          <option value="draft">{t("status_draft")}</option>
          <option value="published">{t("status_published")}</option>
          <option value="unpublished">{t("status_unpublished")}</option>
        </select>
      </div>

      <div className="mt-4">
        <FeedbackBanner feedback={feedback} />
      </div>

      <QueryState isPending={isPending} error={error}>
        {announcements.length ? (
          <div className="mt-5 space-y-3">
            {announcements.map((a) => (
              <article
                key={a.id}
                className="rounded-2xl border border-border bg-card p-5 shadow"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-bold">{a.title}</h2>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {a.category ?? ""} ·{" "}
                      {formatDate(a.publishDate ?? a.createdAt, lang)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewId(previewId === a.id ? null : a.id)
                    }
                    className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold transition hover:border-gold-400"
                  >
                    {t("preview")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditItem(a)}
                    className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold transition hover:border-gold-400"
                  >
                    {t("edit")}
                  </button>
                  {a.status !== "published" ? (
                    <button
                      type="button"
                      onClick={() =>
                        statusMutation.mutate({ id: a.id, status: "published" })
                      }
                      className="rounded-full border border-status-green/50 px-3 py-1.5 text-xs font-semibold text-status-green transition hover:bg-status-green hover:text-white"
                    >
                      {t("publish")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        statusMutation.mutate({
                          id: a.id,
                          status: "unpublished",
                        })
                      }
                      className="rounded-full border border-status-amber/60 px-3 py-1.5 text-xs font-semibold text-status-amber transition hover:bg-status-amber hover:text-white"
                    >
                      {t("unpublish")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteItem(a)}
                    className="rounded-full border border-status-red/50 px-3 py-1.5 text-xs font-semibold text-status-red transition hover:bg-status-red hover:text-white"
                  >
                    {t("delete")}
                  </button>
                </div>

                {previewId === a.id && (
                  <div className="mt-4 border-t border-border pt-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {t("preview")}
                    </p>
                    {/* Exactly how the public announcements list renders it. */}
                    <article className="rounded-2xl border border-border bg-background p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        {a.category && (
                          <span className="rounded-full bg-crimson-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                            {a.category}
                          </span>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {a.publishDate ?? a.createdAt ?? ""}
                        </span>
                      </div>
                      <h3 className="mt-2 font-bold">{a.title}</h3>
                      {a.content && (
                        <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                          {a.content}
                        </p>
                      )}
                    </article>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-5">
            <EmptyState message={t("emptyAnnouncementsAdmin")} />
          </div>
        )}
      </QueryState>

      {editItem && (
        <AnnouncementForm
          announcement={editItem}
          onDone={() => {
            setEditItem(null);
            setFeedback({ kind: "ok", text: t("announcementSaved") });
            void invalidate();
          }}
          onCancel={() => setEditItem(null)}
        />
      )}

      <ConfirmDialog
        open={deleteItem !== null}
        message={t("deleteAnnouncementConfirm")}
        busy={deleteMutation.isPending}
        onCancel={() => setDeleteItem(null)}
        onConfirm={() => deleteItem && deleteMutation.mutate(deleteItem.id)}
      />
    </>
  );
}

function AnnouncementForm({
  announcement,
  onDone,
  onCancel,
}: {
  announcement?: AdminAnnouncement;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const { t } = useLanguage();
  const [title, setTitle] = useState(announcement?.title ?? "");
  const [content, setContent] = useState(announcement?.content ?? "");
  const [category, setCategory] = useState(announcement?.category ?? "");
  const [tournamentId, setTournamentId] = useState(
    announcement?.tournamentId ?? ""
  );
  const [publishDate, setPublishDate] = useState(
    announcement?.publishDate ? announcement.publishDate.slice(0, 10) : ""
  );
  const [visibility, setVisibility] = useState<"public" | "all">(
    announcement?.visibility === "all" ? "all" : "public"
  );
  const [status, setStatus] = useState<"draft" | "published">("draft");
  const [feedback, setFeedback] = useState<Feedback>(null);

  const { data: tournamentsData } = useQuery({
    queryKey: ["tournaments", "for-announcement"],
    queryFn: () => listTournaments({}),
  });
  const tournaments = tournamentsData?.tournaments ?? [];

  const mutation = useMutation({
    mutationFn: () =>
      announcement
        ? updateAnnouncement(announcement.id, {
            title: title.trim(),
            content: content.trim(),
            category: category.trim() || undefined,
            tournamentId: tournamentId || null,
            publishDate: publishDate || null,
            visibility,
          })
        : createAnnouncement({
            title: title.trim(),
            content: content.trim(),
            category: category.trim() || undefined,
            tournamentId: tournamentId || undefined,
            publishDate: publishDate || undefined,
            visibility,
            status,
          }),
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
        <span className="mb-1.5 block text-sm font-semibold">{t("title")}</span>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">
          {t("content")}
        </span>
        <textarea
          required
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={4}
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
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            {t("relatedTournament")}
          </span>
          <select
            value={tournamentId}
            onChange={(e) => setTournamentId(e.target.value)}
            className={inputClass}
          >
            <option value="">{t("none")}</option>
            {tournaments.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            {t("publishDate")}
          </span>
          <input
            type="date"
            value={publishDate}
            onChange={(e) => setPublishDate(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            {t("visibility")}
          </span>
          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as "public" | "all")}
            className={inputClass}
          >
            <option value="public">{t("visibilityPublic")}</option>
            <option value="all">{t("visibilityAll")}</option>
          </select>
        </label>
      </div>
      {!announcement && (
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
          disabled={mutation.isPending || !title.trim() || !content.trim()}
          className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
        >
          {t("save")}
        </button>
      </div>
    </form>
  );

  if (!announcement) {
    return (
      <section className="mt-5 rounded-2xl border border-border bg-card p-6 shadow">
        <h2 className="mb-4 text-lg font-bold">{t("createAnnouncement")}</h2>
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
        <h2 className="mb-4 text-lg font-bold">{t("editAnnouncement")}</h2>
        {form}
      </div>
    </div>
  );
}
