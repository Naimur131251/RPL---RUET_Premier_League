"use client";

import { TableSkeleton } from "@/components/public/LoadingSkeleton";
import {
  MatchesPageView,
  QueryState,
  ResultsPageView,
  StandingsPageView,
  useCaptainTeamId,
  usePlayerTeamId,
} from "./shared";

/**
 * Thin adapters between the role dashboard aggregate (which knows
 * the user's team id) and the shared read-only views. While the
 * aggregate loads — or when the API reports the database is not
 * configured — the views show the established skeleton / 503 notice
 * instead of guessing a team.
 */

function CaptainMatches() {
  const { teamId, isPending, error } = useCaptainTeamId();
  if (isPending) return <TableSkeleton rows={3} />;
  if (error) return <QueryState isPending={false} error={error}>{null}</QueryState>;
  return <MatchesPageView teamId={teamId} />;
}

function CaptainResults() {
  const { teamId, isPending, error } = useCaptainTeamId();
  if (isPending) return <TableSkeleton rows={3} />;
  if (error) return <QueryState isPending={false} error={error}>{null}</QueryState>;
  return <ResultsPageView teamId={teamId} />;
}

function CaptainStandings() {
  const { teamId } = useCaptainTeamId();
  return <StandingsPageView highlightTeamId={teamId} />;
}

function PlayerMatches() {
  const { teamId, isPending, error } = usePlayerTeamId();
  if (isPending) return <TableSkeleton rows={3} />;
  if (error) return <QueryState isPending={false} error={error}>{null}</QueryState>;
  return <MatchesPageView teamId={teamId} />;
}

function PlayerResults() {
  const { teamId, isPending, error } = usePlayerTeamId();
  if (isPending) return <TableSkeleton rows={3} />;
  if (error) return <QueryState isPending={false} error={error}>{null}</QueryState>;
  return <ResultsPageView teamId={teamId} />;
}

function PlayerStandings() {
  const { teamId } = usePlayerTeamId();
  return <StandingsPageView highlightTeamId={teamId} />;
}

export {
  CaptainMatches,
  CaptainResults,
  CaptainStandings,
  PlayerMatches,
  PlayerResults,
  PlayerStandings,
};
