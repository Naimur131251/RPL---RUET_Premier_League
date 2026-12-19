"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  LocalTrack,
  LocalVideoTrack,
  RemoteTrack,
  Room,
} from "livekit-client";
import RplIcon from "@/components/icons/RplIcon";
import { OpsModal, OpsModalHead } from "@/components/dashboard/admin/ops-ui";
import { useLanguage } from "@/components/language/LanguageProvider";
import { fetchMe, type ApiMe } from "@/lib/api";
import type { PublicMatch } from "@/lib/public-api";
import {
  deleteStream,
  fetchStreams,
  fetchViewToken,
  startStream,
  stopStream,
  streamHeartbeat,
  type MatchStream,
  type StreamList,
} from "@/lib/stream-api";

/**
 * Live match video (Coder's spec, 2026-12-20).
 *
 * Sketch: video on top, score strip overlay at the bottom. A
 * logged-in user taps the corner "Live করুন" button, previews their
 * camera, and goes live from inside the website; viewers watch in
 * the same page and swipe between streamers (2-3 may stream the
 * same match). Video is carried by LiveKit Cloud (hosted WebRTC),
 * so the site itself stays light — this component only connects
 * when the user explicitly taps Watch or Go Live (which also saves
 * free-tier participant minutes).
 *
 * No video / LiveKit not configured -> the normal match page UI is
 * unchanged apart from the slim corner bar. Rendered only while
 * the match is live (the page guards that).
 */

interface RemoteVideo {
  identity: string;
  name: string;
  track: RemoteTrack;
}

type Mode = "idle" | "watching" | "preview" | "live";

function VideoTrackView({
  track,
  muted = false,
  mirror = false,
}: {
  track: RemoteTrack | LocalVideoTrack;
  muted?: boolean;
  mirror?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={`h-full w-full object-cover ${mirror ? "-scale-x-100" : ""}`}
    />
  );
}

function AudioTrackView({ track }: { track: RemoteTrack }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);
  return <audio ref={ref} autoPlay />;
}

export default function MatchLiveVideo({
  match,
  refreshKey = 0,
}: {
  match: PublicMatch;
  refreshKey?: number;
}) {
  const { t } = useLanguage();
  const [me, setMe] = useState<ApiMe | null>(null);
  const [list, setList] = useState<StreamList>({
    configured: false,
    streams: [],
  });
  const [mode, setMode] = useState<Mode>("idle");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remoteVideos, setRemoteVideos] = useState<RemoteVideo[]>([]);
  const [remoteAudios, setRemoteAudios] = useState<
    { identity: string; track: RemoteTrack }[]
  >([]);
  const [index, setIndex] = useState(0);
  const [viewers, setViewers] = useState(0);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [previewTrack, setPreviewTrack] = useState<LocalVideoTrack | null>(
    null,
  );

  const roomRef = useRef<Room | null>(null);
  const localTracksRef = useRef<LocalTrack[]>([]);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const touchXRef = useRef<number | null>(null);
  const modeRef = useRef<Mode>("idle");
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const matchId = match.id;
  const streams = list.streams;
  const myStream = me
    ? streams.find((s) => s.userId === me.id)
    : undefined;
  const canOversee = Boolean(
    me && (me.roles.includes("admin") || me.roles.includes("moderator")),
  );

  const refreshList = useCallback(async () => {
    setList(await fetchStreams(matchId));
  }, [matchId]);

  useEffect(() => {
    fetchMe().then(setMe).catch(() => setMe(null));
  }, []);

  useEffect(() => {
    const kick = setTimeout(refreshList, 0);
    const timer = setInterval(refreshList, 10_000);
    return () => {
      clearTimeout(kick);
      clearInterval(timer);
    };
  }, [refreshList, refreshKey]);

  const teardownRoom = useCallback(() => {
    if (heartbeatRef.current) {
      clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }
    localTracksRef.current.forEach((track) => track.stop());
    localTracksRef.current = [];
    setPreviewTrack(null);
    roomRef.current?.disconnect().catch(() => null);
    roomRef.current = null;
    setRemoteVideos([]);
    setRemoteAudios([]);
    setViewers(0);
    setIndex(0);
  }, []);

  // Leaving the page while live: stop the registry row (best effort;
  // the server also expires streams whose heartbeat goes stale).
  useEffect(() => {
    return () => {
      if (modeRef.current === "live") stopStream(matchId);
      teardownRoom();
    };
  }, [matchId, teardownRoom]);

  const wireRoom = useCallback(async (room: Room) => {
    const { RoomEvent, Track } = await import("livekit-client");
    const syncParticipants = () => setViewers(room.numParticipants);
    room.on(RoomEvent.ParticipantConnected, syncParticipants);
    room.on(RoomEvent.ParticipantDisconnected, (participant) => {
      syncParticipants();
      setRemoteVideos((prev) =>
        prev.filter((v) => v.identity !== participant.identity),
      );
      setRemoteAudios((prev) =>
        prev.filter((a) => a.identity !== participant.identity),
      );
    });
    room.on(RoomEvent.TrackSubscribed, (track, _pub, participant) => {
      if (track.kind === Track.Kind.Video) {
        setRemoteVideos((prev) => [
          ...prev.filter((v) => v.identity !== participant.identity),
          {
            identity: participant.identity,
            name: participant.name || participant.identity,
            track,
          },
        ]);
      } else if (track.kind === Track.Kind.Audio) {
        setRemoteAudios((prev) => [
          ...prev.filter((a) => a.identity !== participant.identity),
          { identity: participant.identity, track },
        ]);
      }
    });
    room.on(RoomEvent.TrackUnsubscribed, (track, _pub, participant) => {
      if (track.kind === Track.Kind.Video) {
        setRemoteVideos((prev) =>
          prev.filter((v) => v.identity !== participant.identity),
        );
      } else if (track.kind === Track.Kind.Audio) {
        setRemoteAudios((prev) =>
          prev.filter((a) => a.identity !== participant.identity),
        );
      }
    });
    room.on(RoomEvent.Disconnected, () => {
      if (modeRef.current === "watching") setMode("idle");
    });
    syncParticipants();
  }, []);

  const watch = async () => {
    setBusy(true);
    setError(null);
    try {
      const tokenData = await fetchViewToken(matchId);
      if (!tokenData) throw new Error("no token");
      const { Room } = await import("livekit-client");
      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;
      await wireRoom(room);
      await room.connect(tokenData.url, tokenData.token);
      setViewers(room.numParticipants);
      setMode("watching");
    } catch {
      teardownRoom();
      setError(t("liveStartFailed"));
    } finally {
      setBusy(false);
    }
  };

  const stopWatching = () => {
    teardownRoom();
    setMode("idle");
  };

  const openPreview = async () => {
    setBusy(true);
    setError(null);
    try {
      const { createLocalTracks } = await import("livekit-client");
      const tracks = await createLocalTracks({
        video: { facingMode: facing, resolution: { width: 1280, height: 720 } },
        audio: true,
      });
      localTracksRef.current = tracks;
      const video = tracks.find(
        (track) => track.kind === "video",
      ) as LocalVideoTrack | undefined;
      setPreviewTrack(video ?? null);
      setMode("preview");
    } catch {
      teardownRoom();
      setError(t("cameraDenied"));
    } finally {
      setBusy(false);
    }
  };

  const flipCamera = async () => {
    const next = facing === "environment" ? "user" : "environment";
    setFacing(next);
    const video = localTracksRef.current.find(
      (track) => track.kind === "video",
    ) as LocalVideoTrack | undefined;
    try {
      await video?.restartTrack({ facingMode: next });
    } catch {
      // Some devices have one camera only — keep the current one.
    }
  };

  const goLive = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await startStream(matchId);
      if (!result.ok) {
        setError(
          result.code === "STREAM_LIMIT"
            ? t("streamLimitReached")
            : result.code === "LIVE_NOT_CONFIGURED"
              ? t("liveNotConfigured")
              : t("liveStartFailed"),
        );
        return;
      }
      const { Room } = await import("livekit-client");
      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;
      await wireRoom(room);
      await room.connect(result.data.url, result.data.token);
      for (const track of localTracksRef.current) {
        await room.localParticipant.publishTrack(track);
      }
      setViewers(room.numParticipants);
      heartbeatRef.current = setInterval(
        () => streamHeartbeat(matchId),
        30_000,
      );
      setMode("live");
      refreshList();
    } catch {
      await stopStream(matchId);
      teardownRoom();
      setMode("idle");
      setError(t("liveStartFailed"));
    } finally {
      setBusy(false);
    }
  };

  const endLive = async () => {
    setBusy(true);
    await stopStream(matchId);
    teardownRoom();
    setMode("idle");
    setBusy(false);
    refreshList();
  };

  const cancelPreview = () => {
    teardownRoom();
    setMode("idle");
  };

  const removeStream = async (stream: MatchStream) => {
    await deleteStream(matchId, stream.id);
    refreshList();
  };

  // Carousel: my own preview first while live, then remote streamers.
  const slides: {
    key: string;
    name: string;
    node: React.ReactNode;
    stream?: MatchStream;
  }[] = [];
  if (mode === "live" && previewTrack) {
    slides.push({
      key: "me",
      name: me?.name ?? t("youAreLive"),
      node: (
        <VideoTrackView
          track={previewTrack}
          muted
          mirror={facing === "user"}
        />
      ),
    });
  }
  for (const video of remoteVideos) {
    const userId = video.identity.replace(/^streamer-/, "");
    const stream = streams.find((s) => s.userId === userId);
    slides.push({
      key: video.identity,
      name: stream?.userName ?? video.name,
      node: <VideoTrackView track={video.track} />,
      stream,
    });
  }
  const safeIndex = Math.min(index, Math.max(slides.length - 1, 0));
  const current = slides[safeIndex];

  const onTouchStart = (e: React.TouchEvent) => {
    touchXRef.current = e.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchXRef.current;
    touchXRef.current = null;
    if (start == null || slides.length < 2) return;
    const dx = (e.changedTouches[0]?.clientX ?? start) - start;
    if (dx < -40) setIndex((i) => Math.min(i + 1, slides.length - 1));
    if (dx > 40) setIndex((i) => Math.max(i - 1, 0));
  };

  const score = match.liveScore;
  const battingIsA = score?.battingTeamId === match.teamA?.id;
  const battingScore = score ? (battingIsA ? score.teamA : score.teamB) : null;
  const firstScore = score ? (battingIsA ? score.teamB : score.teamA) : null;
  const needed =
    score?.currentInnings === 2 && battingScore && firstScore
      ? firstScore.runs + 1 - battingScore.runs
      : null;

  const showPlayer = mode === "watching" || mode === "live";

  return (
    <section className="rpl-section" aria-label={t("liveVideo")}>
      <div className="relative overflow-hidden rounded-3xl border border-border bg-navy-950 shadow-sm">
        {showPlayer ? (
          <div
            className="relative aspect-video w-full bg-black"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            {current ? (
              current.node
            ) : (
              <div className="flex h-full items-center justify-center text-sm font-semibold text-white/70">
                {t("connectingVideo")}
              </div>
            )}
            {remoteAudios.map((audio) => (
              <AudioTrackView key={audio.identity} track={audio.track} />
            ))}

            {/* Top-left: LIVE + streamer; top-right: viewers */}
            <div className="absolute top-3 left-3 flex max-w-[70%] items-center gap-2">
              <span className="rpl-badge rpl-badge-live shrink-0">
                <span className="rpl-live-dot" aria-hidden />
                LIVE
              </span>
              {current && (
                <span className="truncate rounded-full bg-black/55 px-2.5 py-1 text-xs font-bold text-white">
                  {mode === "live" && current.key === "me"
                    ? t("youAreLive")
                    : t("streamingBy").replace("{name}", current.name)}
                </span>
              )}
            </div>
            <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-xs font-bold text-white">
              <RplIcon name="eye" size={14} />
              {t("viewersWatching").replace("{n}", String(viewers))}
            </span>

            {/* Swipe arrows */}
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label={t("swipeForNextVideo")}
                  disabled={safeIndex === 0}
                  onClick={() => setIndex((i) => Math.max(i - 1, 0))}
                  className="absolute top-1/2 left-2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white disabled:opacity-30"
                >
                  <RplIcon name="chevronLeft" size={20} />
                </button>
                <button
                  type="button"
                  aria-label={t("swipeForNextVideo")}
                  disabled={safeIndex >= slides.length - 1}
                  onClick={() =>
                    setIndex((i) => Math.min(i + 1, slides.length - 1))
                  }
                  className="absolute top-1/2 right-2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white disabled:opacity-30"
                >
                  <RplIcon name="chevronRight" size={20} />
                </button>
              </>
            )}

            {/* Score strip overlay (Coder's sketch: bottom strip) */}
            {score && (
              <div className="absolute inset-x-0 bottom-0 bg-navy-950/85 px-4 py-2.5 backdrop-blur-[6px]">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-white">
                  {(
                    [
                      [match.teamA, score.teamA],
                      [match.teamB, score.teamB],
                    ] as const
                  ).map(([team, ts], i) => (
                    <span
                      key={i}
                      className="inline-flex min-w-0 items-center gap-2 text-sm font-bold"
                    >
                      <span className="max-w-32 truncate sm:max-w-48">
                        {team?.name ?? "—"}
                      </span>
                      {score.battingTeamId === team?.id && (
                        <span className="rounded-full bg-gold-400 px-1.5 py-0.5 text-[10px] font-extrabold text-navy-950">
                          {t("batting")}
                        </span>
                      )}
                      <span className="tabular-nums text-gold-400">
                        {ts.runs}/{ts.wickets}
                        <span className="ml-1 text-xs font-semibold text-white/70">
                          ({ts.overs.toFixed(1)})
                        </span>
                      </span>
                    </span>
                  ))}
                  <span className="text-xs font-semibold text-white/75">
                    {t("innings")} {score.currentInnings}
                    {needed != null && needed > 0
                      ? ` · ${t("runsNeededToWin").replace("{n}", String(needed))}`
                      : ""}
                  </span>
                </div>
                {slides.length > 1 && (
                  <div className="mt-1.5 flex items-center justify-center gap-1.5">
                    {slides.map((slide, i) => (
                      <button
                        key={slide.key}
                        type="button"
                        aria-label={slide.name}
                        onClick={() => setIndex(i)}
                        className={`h-2 rounded-full transition-all ${
                          i === safeIndex
                            ? "w-6 bg-gold-400"
                            : "w-2 bg-white/40"
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
            <span className="inline-flex items-center gap-2 text-sm font-extrabold text-white">
              <RplIcon name="video" size={18} />
              {t("liveVideo")}
              {streams.length > 0 && (
                <span className="rpl-badge rpl-badge-live">
                  <span className="rpl-live-dot" aria-hidden />
                  LIVE · {streams.length}
                </span>
              )}
            </span>
            <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white/65">
              {streams.length > 0
                ? streams
                    .map((s) => s.userName ?? "")
                    .filter(Boolean)
                    .join(" · ")
                : list.configured
                  ? ""
                  : t("liveNotConfigured")}
            </span>
            {streams.length > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={watch}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-crimson-600 px-4 text-sm font-extrabold text-white transition-colors hover:bg-crimson-500 disabled:opacity-50"
              >
                <RplIcon name="eye" size={16} />
                {busy ? t("connectingVideo") : t("watchLiveVideo")}
              </button>
            )}
            {me && (
              <button
                type="button"
                disabled={busy || !list.configured}
                title={!list.configured ? t("liveNotConfigured") : undefined}
                onClick={openPreview}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-gold-400 px-4 text-sm font-extrabold text-navy-950 shadow-sm transition-colors hover:bg-gold-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RplIcon name="video" size={16} />
                {t("goLive")}
              </button>
            )}
          </div>
        )}

        {/* Corner Go Live / Stop controls */}
        {me && showPlayer && (
          <div className="flex flex-wrap items-center justify-end gap-2 bg-navy-950 px-4 py-3">
            {mode === "live" ? (
              <button
                type="button"
                disabled={busy}
                onClick={endLive}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-crimson-600 px-4 text-sm font-extrabold text-white hover:bg-crimson-500 disabled:opacity-50"
              >
                <RplIcon name="videoOff" size={16} />
                {t("stopLive")}
              </button>
            ) : mode === "watching" ? (
              <>
                {canOversee && current?.stream && (
                  <button
                    type="button"
                    onClick={() => removeStream(current.stream!)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 px-4 text-sm font-bold text-white hover:bg-white/10"
                  >
                    <RplIcon name="videoOff" size={16} />
                    {t("stopThisStream")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={stopWatching}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 px-4 text-sm font-bold text-white hover:bg-white/10"
                >
                  {t("stopWatching")}
                </button>
                {!myStream && list.configured && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      stopWatching();
                      openPreview();
                    }}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-gold-400 px-4 text-sm font-extrabold text-navy-950 hover:bg-gold-500 disabled:opacity-50"
                  >
                    <RplIcon name="video" size={16} />
                    {t("goLive")}
                  </button>
                )}
              </>
            ) : null}
          </div>
        )}
      </div>

      {error && (
        <p className="mt-2 text-sm font-semibold text-crimson-600 dark:text-crimson-400">
          {error}
        </p>
      )}

      {/* Camera preview dialog */}
      {mode === "preview" && (
        <OpsModal labelledBy="live-preview-title">
          <OpsModalHead
            title={t("cameraPreview")}
            titleId="live-preview-title"
            onClose={cancelPreview}
            closeLabel={t("close")}
          />
          <div className="relative mt-3 aspect-video w-full overflow-hidden rounded-2xl bg-black">
            {previewTrack && (
              <VideoTrackView
                track={previewTrack}
                muted
                mirror={facing === "user"}
              />
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={flipCamera}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-border px-4 text-sm font-bold hover:bg-muted"
            >
              <RplIcon name="switchCamera" size={16} />
              {t("flipCamera")}
            </button>
            <button
              type="button"
              onClick={cancelPreview}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-border px-4 text-sm font-bold hover:bg-muted"
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={goLive}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-crimson-600 px-4 text-sm font-extrabold text-white hover:bg-crimson-500 disabled:opacity-50"
            >
              <RplIcon name="video" size={16} />
              {busy ? t("connectingVideo") : t("startLiveNow")}
            </button>
          </div>
        </OpsModal>
      )}
    </section>
  );
}
