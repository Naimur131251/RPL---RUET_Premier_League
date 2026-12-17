"use client";

import { useSyncExternalStore } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import RplIcon, { type RplIconName } from "@/components/icons/RplIcon";
import { EASE_OUT } from "@/components/motion/motion";
import {
  deleteNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from "@/lib/notification-api";
import { CoreApiError } from "@/lib/core-api";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { roleLabel, type Role } from "@/lib/roles";
import {
  DbNotConfiguredNotice,
  EmptyState,
  ErrorState,
} from "@/components/public/EmptyState";
import { TableSkeleton } from "@/components/public/LoadingSkeleton";
import { errorMessage, isDbNotConfigured } from "./shared";

/**
 * Phase 11 — the shared notifications list behind every role's
 * /notifications page (admin, captain, player, moderator).
 *
 * The server stores STRUCTURED notifications ({ type, data }); the
 * text is rendered HERE from bn/en dictionary templates keyed by
 * type, substituting data values into {placeholders}. Two value
 * kinds are translated before substitution: application decisions
 * and report statuses arrive as enums and are mapped through the
 * status_* dictionary keys, and role_changed's role list is mapped
 * through lib/roles' roleLabel. The one content exception is type
 * "announcement": its title IS the announcement's real title.
 *
 * Behaviour: unread rows are highlighted with a gold dot; clicking a
 * row marks it read and follows its link (when it has one); each row
 * has a delete button; "Mark all read" sits above the list; older
 * rows load with a Load More button (20 per page).
 */

const PAGE_SIZE = 20;

const TYPE_ICONS: Record<string, RplIconName> = {
  application_submitted: "clipboard",
  application_decision: "clipboard",
  announcement: "megaphone",
  match_scheduled: "calendar",
  match_live: "radio",
  result_submitted: "results",
  result_verified: "trophy",
  result_rejected: "alert",
  report_status: "flag",
  role_changed: "user",
  team_joined: "shield",
  team_switched: "shield",
  team_removed: "shield",
  team_created: "shield",
  team_decision: "shield",
  squad_request_submitted: "users",
  squad_request_decision: "users",
  // Pack 19 — team payment status.
  payment_updated: "check",
  payment_request: "inbox",
  payment_approved: "checkCheck",
  payment_rejected: "alert",
};

const TYPE_TITLE_KEYS: Record<string, MessageKey> = {
  application_submitted: "notifApplicationSubmittedTitle",
  application_decision: "notifApplicationDecisionTitle",
  announcement: "notifAnnouncementTitle",
  match_scheduled: "notifMatchScheduledTitle",
  match_live: "notifMatchLiveTitle",
  result_submitted: "notifResultSubmittedTitle",
  result_verified: "notifResultVerifiedTitle",
  result_rejected: "notifResultRejectedTitle",
  report_status: "notifReportStatusTitle",
  role_changed: "notifRoleChangedTitle",
  team_joined: "notifTeamJoinedTitle",
  team_switched: "notifTeamSwitchedTitle",
  team_removed: "notifTeamRemovedTitle",
  team_created: "notifTeamCreatedTitle",
  team_decision: "notifTeamDecisionTitle",
  squad_request_submitted: "notifSquadRequestSubmittedTitle",
  squad_request_decision: "notifSquadRequestDecisionTitle",
  payment_updated: "notifPaymentUpdatedTitle",
  payment_request: "notifPaymentRequestTitle",
  payment_approved: "notifPaymentApprovedTitle",
  payment_rejected: "notifPaymentRejectedTitle",
};

const TYPE_BODY_KEYS: Record<string, MessageKey> = {
  application_submitted: "notifApplicationSubmittedBody",
  application_decision: "notifApplicationDecisionBody",
  announcement: "notifAnnouncementBody",
  match_scheduled: "notifMatchScheduledBody",
  match_live: "notifMatchLiveBody",
  result_submitted: "notifResultSubmittedBody",
  result_verified: "notifResultVerifiedBody",
  result_rejected: "notifResultRejectedBody",
  report_status: "notifReportStatusBody",
  role_changed: "notifRoleChangedBody",
  team_joined: "notifTeamJoinedBody",
  team_switched: "notifTeamSwitchedBody",
  team_removed: "notifTeamRemovedBody",
  team_created: "notifTeamCreatedBody",
  team_decision: "notifTeamDecisionBody",
  squad_request_submitted: "notifSquadRequestSubmittedBody",
  squad_request_decision: "notifSquadRequestDecisionBody",
  payment_updated: "notifPaymentUpdatedBody",
  payment_request: "notifPaymentRequestBody",
  payment_approved: "notifPaymentApprovedBody",
  payment_rejected: "notifPaymentRejectedBody",
};

/** Enum values that must be localized before template substitution. */
const STATUS_KEYS: Record<string, MessageKey> = {
  approved: "status_approved",
  rejected: "status_rejected",
  pending: "status_pending",
  in_review: "status_in_review",
  resolved: "status_resolved",
  dismissed: "status_dismissed",
};

function fill(
  template: string,
  data: Record<string, string | number | boolean | null>,
): string {
  return template.replace(/\{(\w+)\}/g, (_m, key: string) => {
    const value = data[key];
    return value == null || value === "" ? "—" : String(value);
  });
}

/**
 * A minute-resolution clock for the relative timestamps, read via
 * useSyncExternalStore (the codebase idiom): the snapshot is the
 * current minute bucket, a 60s interval notifies subscribers, and
 * the server snapshot is 0 (labels render after hydration).
 */
function subscribeMinute(onChange: () => void) {
  const id = setInterval(onChange, 60_000);
  return () => clearInterval(id);
}

export default function NotificationList() {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const queryClient = useQueryClient();
  const nowMinute = useSyncExternalStore(
    subscribeMinute,
    () => Math.floor(Date.now() / 60_000),
    () => 0,
  );

  const query = useInfiniteQuery({
    queryKey: ["notifications"],
    queryFn: ({ pageParam }) =>
      listNotifications({ page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.limit < last.total ? last.page + 1 : undefined,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    void queryClient.invalidateQueries({
      queryKey: ["notifications-unread-count"],
    });
  };

  const readMutation = useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: invalidate,
  });
  const readAllMutation = useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: invalidate,
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteNotification(id),
    onSuccess: invalidate,
  });

  const renderText = (n: AppNotification): { title: string; body: string } => {
    const data: Record<string, string | number | boolean | null> = {
      ...n.data,
    };
    // Localize enum values before substitution.
    const rawDecision =
      typeof data.decision === "string" ? data.decision : null;
    if (n.type === "application_decision" && rawDecision) {
      const key = STATUS_KEYS[rawDecision];
      if (key) data.decision = t(key);
    }
    if (
      (n.type === "team_decision" || n.type === "squad_request_decision") &&
      typeof data.decision === "string"
    ) {
      const key = STATUS_KEYS[data.decision];
      if (key) data.decision = t(key);
    }
    if (n.type === "report_status" && typeof data.status === "string") {
      const key = STATUS_KEYS[data.status];
      if (key) data.status = t(key);
    }
    if (n.type === "role_changed" && typeof data.roles === "string") {
      data.roles = data.roles
        .split(",")
        .map((r) => roleLabel(r.trim() as Role, lang))
        .join(", ");
    }
    const titleKey = TYPE_TITLE_KEYS[n.type];
    // Round 3: an APPROVED application gets its own body — it tells
    // the captain he is in and should wait for fixtures.
    const bodyKey =
      n.type === "application_decision" && rawDecision === "approved"
        ? "notifApplicationDecisionApprovedBody"
        : TYPE_BODY_KEYS[n.type];
    // Announcement: the title is content (the announcement's own
    // title), not a template. Everything else renders from templates.
    const title =
      n.type === "announcement" && typeof data.title === "string" && data.title
        ? data.title
        : titleKey
          ? t(titleKey)
          : t("notifGenericTitle");
    const body = bodyKey ? fill(t(bodyKey), data) : t("notifGenericBody");
    return { title, body };
  };

  const relativeTime = (iso: string | null): string => {
    if (!iso || nowMinute === 0) return "";
    const then = new Date(iso).getTime();
    if (Number.isNaN(then)) return "";
    const minutes = nowMinute - Math.floor(then / 60_000);
    if (minutes < 1) return t("notifJustNow");
    if (minutes < 60) return fill(t("notifMinutesAgo"), { count: minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return fill(t("notifHoursAgo"), { count: hours });
    return fill(t("notifDaysAgo"), { count: Math.floor(hours / 24) });
  };

  const onItemClick = (n: AppNotification) => {
    if (!n.isRead) readMutation.mutate(n.id);
    if (n.link) router.push(n.link);
  };

  if (query.isPending) return <TableSkeleton rows={4} />;
  if (query.error) {
    if (isDbNotConfigured(query.error)) return <DbNotConfiguredNotice />;
    return (
      <ErrorState>
        {query.error instanceof CoreApiError
          ? errorMessage(t, query.error)
          : t("errorText")}
      </ErrorState>
    );
  }

  const items = query.data.pages.flatMap((p) => p.notifications);
  const anyUnread = items.some((n) => !n.isRead);

  return (
    <div>
      {anyUnread && (
        <div className="mb-4 flex justify-end">
          <button
            type="button"
            onClick={() => readAllMutation.mutate()}
            disabled={readAllMutation.isPending}
            className="rpl-btn rpl-btn-outline px-4"
          >
            <RplIcon name="checkCheck" size={18} />
            {t("notifMarkAllRead")}
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState message={t("notifEmpty")} />
      ) : (
        <ul className="space-y-3">
          {items.map((n, itemIndex) => {
            const iconName = TYPE_ICONS[n.type] ?? "bell";
            const { title, body } = renderText(n);
            return (
              <motion.li
                key={n.id}
                initial={itemIndex < 12 ? { opacity: 0, y: 8 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.22,
                  delay: Math.min(itemIndex, 8) * 0.03,
                  ease: EASE_OUT,
                }}
                className={`flex items-start gap-3 rounded-[20px] border shadow-(--shadow-card) transition-colors ${
                  n.isRead
                    ? "border-border bg-card"
                    : "border-gold-400/60 bg-gold-400/6"
                } ${n.link ? "hover:border-gold-400/70 hover:bg-muted/50" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => onItemClick(n)}
                  className="flex min-w-0 flex-1 items-start gap-3 rounded-[20px] py-4 pr-0 pl-4 text-left"
                >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                    n.isRead
                      ? "bg-muted text-muted-foreground"
                      : "bg-gold-400 text-navy-950 shadow-sm shadow-gold-400/30"
                  }`}
                >
                  <RplIcon name={iconName} size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span
                      className={`min-w-0 truncate text-sm leading-snug text-foreground ${
                        n.isRead ? "font-semibold" : "font-extrabold"
                      }`}
                    >
                      {title}
                    </span>
                    {!n.isRead && (
                      <span
                        aria-hidden
                        className="h-2.5 w-2.5 shrink-0 rounded-full bg-gold-400 ring-2 ring-gold-400/25"
                      />
                    )}
                  </span>
                  <span className="mt-1 block wrap-break-word text-sm leading-relaxed text-muted-foreground">
                    {body}
                  </span>
                  <span className="mt-1.5 block text-xs tabular-nums text-muted-foreground">
                    {relativeTime(n.createdAt)}
                  </span>
                </span>
                </button>
                <button
                  type="button"
                  aria-label={t("delete")}
                  disabled={deleteMutation.isPending}
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteMutation.mutate(n.id);
                  }}
                  className="rpl-icon-btn mt-3 mr-2 shrink-0 text-muted-foreground transition hover:bg-status-red/10 hover:text-status-red disabled:opacity-50"
                >
                  <RplIcon name="trash" size={18} />
                </button>
              </motion.li>
            );
          })}
        </ul>
      )}

      {query.hasNextPage && (
        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => void query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
            className="rpl-btn rpl-btn-outline min-w-44 px-5"
          >
            {t("notifLoadMore")}
          </button>
        </div>
      )}
    </div>
  );
}
