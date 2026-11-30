import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { api, getWsBase, type Room, type RoomPlayer } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { RoomArena } from "../game/RoomArena";
import { useGameStore } from "../game/store";
import { RoomVoice, type VoiceSignal } from "../components/RoomVoice";
import { MusicToggle } from "../components/MusicToggle";
import { SfxToggle } from "../components/SfxToggle";
import { playSfx } from "../lib/sound";

type WsMsg = { type?: string; roomId?: string; from?: string; payload?: unknown };
type RemotePlayerState = { user_id?: string; username?: string; team?: string; alive?: boolean; is_spectator?: boolean; x?: number; y?: number; z?: number; yaw?: number; pitch?: number; mode?: string; locked?: boolean; paintColor?: string; tintColor?: string; camoScore?: number; pose?: string; size?: string };
type DecoyState = { id?: string; owner_id?: string; username?: string; x?: number; y?: number; z?: number; yaw?: number; paintColor?: string; tintColor?: string; camoScore?: number; pose?: string; size?: string; locked?: boolean; dataUrl?: string };

function playWhistle() {
  playSfx("whistle");
}

export default function RoomPage() {
  const { roomId } = useParams();
  const location = useLocation();
  const nav = useNavigate();
  const { user } = useAuth();
  const [room, setRoom] = useState<Room | null>(null);
  const [status, setStatus] = useState<string>("Preparing room...");
  const [error, setError] = useState<string | null>(null);
  const [inArena, setInArena] = useState(false);
  const inArenaRef = useRef(false);
  const [remoteStates, setRemoteStates] = useState<Record<string, RemotePlayerState>>({});
  const [remotePaintTextures, setRemotePaintTextures] = useState<Record<string, string>>({});
  const [scores, setScores] = useState<Record<string, number>>({});
  const [shimmerIds, setShimmerIds] = useState<Record<string, number>>({});
  const [shots, setShots] = useState<Array<{ id: number; at: number; origin: number[]; direction: number[]; hit: boolean }>>([]);
  const [decoys, setDecoys] = useState<DecoyState[]>([]);
  const [roundEvent, setRoundEvent] = useState<string | null>(null);
  const [voiceSignals, setVoiceSignals] = useState<VoiceSignal[]>([]);
  const [connectionEpoch, setConnectionEpoch] = useState(0);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const pingSentRef = useRef(0);
  const voiceSeqRef = useRef(0);
  const [joinPassword, setJoinPassword] = useState("");
  const [joining, setJoining] = useState(false);
  const [copyMsg, setCopyMsg] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const closingRef = useRef(false);
  const mountedRef = useRef(true);
  const lastPhaseRef = useRef<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const arenaShellRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    inArenaRef.current = inArena;
    if (!inArena) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [inArena]);

  const myPlayer = useMemo(() => room?.players.find((p) => p.user_id === user?.id) ?? null, [room, user?.id]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (reconnectTimerRef.current !== null) window.clearTimeout(reconnectTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const t = window.setInterval(() => {
      const cutoff = Date.now() - 700;
      setShots((prev) => prev.filter((s) => s.at > cutoff));
    }, 250);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const t = window.setInterval(() => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && !pingSentRef.current) {
        pingSentRef.current = performance.now();
        ws.send(JSON.stringify({ type: "ping" }));
      }
    }, 4000);
    return () => window.clearInterval(t);
  }, []);

  const closeWs = () => {
    const ws = wsRef.current;
    wsRef.current = null;
    if (ws) {
      try { ws.close(); } catch { /* ignore */ }
    }
  };

  const connectRoom = async (opts?: { password?: string | null; spectator?: boolean }) => {
    if (!roomId || !user) return;
    setJoining(true);
    setError(null);
    setStatus("Joining room...");
    closeWs();
    try {
      try {
        await api.joinRoom(roomId, { password: opts?.password ?? null, as_spectator: !!opts?.spectator });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        // If already a member/reconnecting, continue to WS; otherwise surface important errors.
        if (msg.includes("Invalid room password") || msg.includes("Room not found") || msg.includes("Room is full") || msg.includes("Round already in progress") || msg.includes("User already in another room")) {
          throw e;
        }
      }
      if (!mountedRef.current) return;
      setStatus("Requesting ticket...");
      const { ticket } = await api.wsTicket();
      if (!mountedRef.current) return;
      const url = `${getWsBase()}/ws/rooms/${roomId}?ticket=${encodeURIComponent(ticket)}`;
      const ws = new WebSocket(url);
      wsRef.current = ws;
      setStatus("Connecting WebSocket...");

      ws.onopen = () => {
        reconnectAttemptsRef.current = 0;
        if (mountedRef.current) {
          setStatus("Connected");
          setConnectionEpoch((value) => value + 1);
        }
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as WsMsg;
          const payload = msg.payload as Record<string, unknown> | undefined;
          if (msg.type === "room.state" && payload) {
            const nextRoom = payload as unknown as Room;
            setRoom(nextRoom);
            const ph = nextRoom?.phase;
            if (ph === "hiding" || ph === "seeking") {
              if (!inArenaRef.current) enterArena();
              else setInArena(true);
            }
            if (ph === "lobby") {
              setInArena(false);
              if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
            }
            if (ph && ph !== lastPhaseRef.current && (ph === "lobby" || ph === "hiding")) {
              setRemotePaintTextures({});
              setShots([]);
              setDecoys([]);
              setScores({});
              useGameStore.getState().setScore(0);
              useGameStore.getState().setGunState({ ammo: 12, reloading: false, reload_remaining: 0, slow_remaining: 0, cooldown_remaining: 0 });
            }
            if (ph && ph !== lastPhaseRef.current) {
              if (ph === "hiding") playSfx("hiding");
              if (ph === "seeking") playSfx("seeking");
            }
            lastPhaseRef.current = ph ?? null;
          }
          if (msg.type === "player.snapshot") {
            const players = Array.isArray(payload?.players) ? (payload.players as RemotePlayerState[]) : [];
            const map: Record<string, RemotePlayerState> = {};
            for (const p of players) if (p?.user_id) map[p.user_id] = p;
            setRemoteStates(map);
            const tex = payload?.paint_textures;
            if (tex && typeof tex === "object") {
              const next: Record<string, string> = {};
              for (const [uid, url] of Object.entries(tex)) if (typeof url === "string") next[uid] = url;
              setRemotePaintTextures(next);
            }
            if (Array.isArray(payload?.decoys)) setDecoys(payload.decoys as DecoyState[]);
          }
          if (msg.type === "player.state") {
            const p = payload as RemotePlayerState | undefined;
            if (p?.user_id) setRemoteStates((prev) => ({ ...prev, [p.user_id as string]: p }));
          }
          if (msg.type === "paint.applied") {
            const uid = typeof payload?.user_id === "string" ? payload.user_id : null;
            const url = typeof payload?.dataUrl === "string" ? payload.dataUrl : null;
            if (uid && url) setRemotePaintTextures((prev) => ({ ...prev, [uid]: url }));
          }
          if (msg.type === "decoy.placed" && payload) {
            const decoy = payload as DecoyState;
            if (decoy.id) setDecoys((prev) => [...prev.filter((d) => d.id !== decoy.id), decoy]);
            if (decoy.owner_id === user?.id) setRoundEvent("Decoy placed. It looks like you, but hunters can shoot it apart.");
          }
          if (msg.type === "decoy.destroyed") {
            const id = typeof payload?.id === "string" ? payload.id : null;
            if (id) setDecoys((prev) => prev.filter((d) => d.id !== id));
            if (payload?.by_id === user?.id) setRoundEvent("Decoy destroyed — no hider was caught.");
          }
          if (msg.type === "hider.whistle") {
            const uid = typeof payload?.user_id === "string" ? payload.user_id : null;
            const forced = payload?.forced === true;
            playWhistle();
            setRoundEvent(forced ? "A chameleon's whistle gave them away!" : uid === user?.id ? "Whistle sent — forced-taunt timer reset." : "A chameleon whistled nearby.");
          }
          if (msg.type === "gun.state") {
            if (payload) useGameStore.getState().setGunState(payload as { ammo?: number; reloading?: boolean; reload_remaining?: number; slow_remaining?: number; cooldown_remaining?: number });
          }
          if (msg.type === "gun.fired") {
            const origin = Array.isArray(payload?.origin) ? (payload.origin as number[]).map(Number) : null;
            const direction = Array.isArray(payload?.direction) ? (payload.direction as number[]).map(Number) : null;
            if (origin?.length === 3 && direction?.length === 3) {
              const at = Date.now();
              const id = at + Math.random();
              setShots((prev) => [...prev.filter((s) => at - s.at < 700), { id, at, origin, direction, hit: !!payload?.hit }]);
              if (payload?.shooter_id === user?.id) playSfx(payload?.hit ? "hit" : "miss");
              else if (payload?.hit) playSfx("eliminate");
              if (payload?.shooter_id === user?.id && !payload?.hit) setRoundEvent("Missed! Ammo penalty applied.");
              if (payload?.shooter_id === user?.id && payload?.hit) setRoundEvent("Hit confirmed!");
            }
          }
          if (msg.type === "score.update") {
            const next = (payload?.scores && typeof payload.scores === "object" ? payload.scores : {}) as Record<string, number>;
            setScores(next);
            if (user?.id && typeof next[user.id] === "number") useGameStore.getState().setScore(next[user.id]);
          }
          if (msg.type === "hider.shimmer") {
            const uid = typeof payload?.user_id === "string" ? payload.user_id : null;
            if (uid) setShimmerIds((prev) => ({ ...prev, [uid]: Date.now() + 2000 }));
          }
          if (msg.type === "player.ping") {
            const target = typeof payload?.target_id === "string" ? payload.target_id : null;
            playSfx("spot");
            setRoundEvent(payload?.first === true ? `Spot ping confirmed: ${target?.slice(0, 6) || "hider"} (+25)` : "Spot ping shared with hunters.");
          }
          if (msg.type === "player.eliminated") {
            const t = typeof payload?.target_id === "string" ? payload.target_id : null;
            playSfx(t === user.id ? "lose" : "eliminate");
            setRoundEvent(t === user.id ? "You were eliminated. You are now spectating." : "A hider was eliminated.");
            if (t) setRemoteStates((prev) => ({ ...prev, [t]: { ...(prev[t] || {}), team: "spectator", alive: false, is_spectator: true } }));
          }
          if (msg.type === "round.ended") {
            const w = typeof payload?.winner_team === "string" ? payload.winner_team : null;
            const myTeam = room?.players.find((p) => p.user_id === user?.id)?.team;
            const won = w === "seekers" ? myTeam === "seeker" : w === "hiders" ? myTeam === "hider" : false;
            playSfx(won ? "win" : "lose");
            setRoundEvent(w ? `Round ended: ${w} win!` : "Round ended.");
          }
          if (msg.type === "round.phase") {
            const ph = typeof payload?.phase === "string" ? payload.phase : null;
            if (ph) setRoundEvent(`Phase: ${ph}`);
          }
          if (msg.type === "pong" && pingSentRef.current) {
            setLatencyMs(Math.round(performance.now() - pingSentRef.current));
            pingSentRef.current = 0;
          }
          if (typeof msg.type === "string" && msg.type.startsWith("voice.") && msg.from) {
            const signal: VoiceSignal = {
              seq: ++voiceSeqRef.current,
              type: msg.type as VoiceSignal["type"],
              from: msg.from,
              payload: (payload ?? {}) as Record<string, unknown>,
            };
            setVoiceSignals((prev) => [...prev.slice(-60), signal]);
          }
          if (msg.type === "error") {
            const p = payload as { message?: string } | undefined;
            if (mountedRef.current) setError(p?.message ?? "Room error");
          }
        } catch {
          // ignore malformed ws message
        }
      };
      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null;
        if (!mountedRef.current || closingRef.current) return;
        setStatus("Disconnected");
        if (reconnectAttemptsRef.current < 4) {
          const attempt = ++reconnectAttemptsRef.current;
          const delay = Math.min(6000, 600 * 2 ** (attempt - 1));
          reconnectTimerRef.current = window.setTimeout(() => {
            if (mountedRef.current && !closingRef.current) void connectRoom();
          }, delay);
        } else {
          setStatus("Disconnected — reconnect failed");
        }
      };
      ws.onerror = () => {
        if (mountedRef.current) setError("WebSocket connection error");
      };
    } catch (e) {
      if (mountedRef.current) {
        setError(e instanceof Error ? e.message : "Failed to connect to room");
        setStatus("Error");
      }
    } finally {
      if (mountedRef.current) setJoining(false);
    }
  };

  useEffect(() => {
    if (!roomId || !user) return;
    void connectRoom();
    return () => {
      closeWs();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, user?.id]);

  function send(type: string, payload?: unknown) {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type, payload }));
    }
  }

  async function leave() {
    closingRef.current = true;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    try {
      send("room.leave");
      if (roomId) await api.leaveRoom(roomId).catch(() => undefined);
    } finally {
      closeWs();
      nav("/lobby");
    }
  }

  function toggleReady() {
    if (!myPlayer) return;
    send("room.ready", { ready: !myPlayer.is_ready });
  }

  function startGame() { send("room.start", {}); }

  function enterArena() {
    setInArena(true);
    window.requestAnimationFrame(() => {
      const el = arenaShellRef.current;
      if (el && !document.fullscreenElement) void el.requestFullscreen?.().catch(() => undefined);
    });
  }

  function exitArena() {
    setInArena(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }

  function setTeamPref(team: "auto" | "seeker" | "hider") {
    send("room.team_pref", { team });
  }

  function roleLabel(p: RoomPlayer) {
    if (p.is_spectator) return "Spectating";
    return p.team === "seeker" ? "Hunter" : p.team === "hider" ? "Chameleon" : (p.team || "Chameleon");
  }

  function prefLabel(p: RoomPlayer) {
    return !p.preferred_team || p.preferred_team === "auto" ? "Auto" : p.preferred_team === "seeker" ? "Hunter" : "Chameleon";
  }

  async function copyInvite() {
    const link = `${window.location.origin}/rooms/${roomId}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopyMsg("Invite link copied.");
    } catch {
      setCopyMsg(link);
    }
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopyMsg(null);
      copyTimerRef.current = null;
    }, 4000);
  }

  if (!roomId) return <div className="page"><p>Missing room id.</p></div>;

  const phase = room?.phase || "lobby";
  const roundActive = phase === "hiding" || phase === "seeking" || phase === "ended" || (room?.status === "starting");
  const needsPasswordRetry = error?.toLowerCase().includes("password");
  const voicePanel = room && user ? (
    <RoomVoice
      roomId={roomId}
      selfId={user.id}
      username={user.username}
      userIds={room.players.filter((p) => p.connected).map((p) => p.user_id)}
      send={send}
      signals={voiceSignals}
      epoch={connectionEpoch}
    />
  ) : null;

  return (
    <div className="page">
      <section className="card stack">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <h2>{room ? room.name : "Room"}</h2>
            <div className="muted small">{status}{room ? ` · ${room.status} · ${phase}` : ""}</div>
            <div className="muted small">Code: <span className="code">{roomId}</span></div>
          </div>
          <div className="row">
            <button className="btn secondary" onClick={() => void copyInvite()}>Copy Invite</button>
            <Link className="btn secondary" to="/lobby">Back to Lobby</Link>
            <button className="btn secondary" onClick={() => void leave()}>Leave</button>
          </div>
        </div>
        {error && <p className="error">{error}</p>}
        {copyMsg && <p className="info">{copyMsg}</p>}
        {roundEvent && <p className="info">{roundEvent}</p>}
        {!inArena && voicePanel}

        {needsPasswordRetry && (
          <div className="row">
            <input value={joinPassword} onChange={(e) => setJoinPassword(e.target.value)} placeholder="Room password" />
            <button className="btn" disabled={joining} onClick={() => void connectRoom({ password: joinPassword })}>Join with password</button>
          </div>
        )}

        {!room ? (
          <div className="stack">
            <p className="muted">Waiting for room state...</p>
            {location.state && <p className="muted small">Joining from invite/lobby.</p>}
            <div className="row">
              <button className="btn secondary" disabled={joining} onClick={() => void connectRoom()}>Retry Join</button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid-2">
              <div><strong>Players:</strong> {room.player_count}/{room.capacity}</div>
              <div><strong>Ready (active):</strong> {room.ready_count}</div>
              <div><strong>Visibility:</strong> {room.is_public ? "Public" : "Private"} {room.has_password ? "(password)" : ""}</div>
              <div><strong>Host:</strong> {room.players.find(p => p.is_host)?.username ?? "-"}</div>
              <div><strong>Phase:</strong> {phase}{room.winner_team ? ` (winner: ${room.winner_team === "seekers" ? "Hunters" : room.winner_team === "hiders" ? "Chameleons" : room.winner_team})` : ""}{room.phase_ends_at ? ` (until ${new Date(room.phase_ends_at).toLocaleTimeString()})` : ""}</div>
              <div><strong>Your role:</strong> {myPlayer ? `${roleLabel(myPlayer)} · prefers ${prefLabel(myPlayer)}` : "-"}{myPlayer && myPlayer.alive === false ? " (caught)" : ""}</div>
            </div>
            <div className="row">
              {myPlayer && !myPlayer.is_spectator && room.status === "lobby" && phase === "lobby" && (
                <>
                  <button className="btn" onClick={toggleReady}>{myPlayer.is_ready ? "Unready" : "Ready Up"}</button>
                  <span className="muted small">Preferred role:</span>
                  <button className={`btn secondary ${(!myPlayer.preferred_team || myPlayer.preferred_team === "auto") ? "active" : ""}`} onClick={() => setTeamPref("auto")}>Auto</button>
                  <button className={`btn secondary ${myPlayer.preferred_team === "hider" ? "active" : ""}`} onClick={() => setTeamPref("hider")}>Chameleon</button>
                  <button className={`btn secondary ${myPlayer.preferred_team === "seeker" ? "active" : ""}`} onClick={() => setTeamPref("seeker")}>Hunter</button>
                </>
              )}
              {myPlayer?.is_host && room.status === "lobby" && phase === "lobby" && (
                <button className="btn secondary" onClick={startGame}>Start Hunt & Seek (host)</button>
              )}
              {roundActive && !inArena && (
                <button className="btn" onClick={() => { playSfx("join"); enterArena(); }}>Enter Arena · Full Screen</button>
              )}
              {inArena && <button className="btn secondary" onClick={exitArena}>Exit Arena View</button>}
              {inArena && <button className="btn secondary" onClick={() => { const el = arenaShellRef.current; if (el && !document.fullscreenElement) void el.requestFullscreen?.().catch(() => undefined); }}>Full Screen</button>}
              <Link className="btn secondary" to="/play">Greybox Sandbox</Link>
            </div>
            <p className="muted small">Two players to start.</p>

            {inArena && (
              <div ref={arenaShellRef} className="arena-shell mobile-arena">
                <button className="arena-exit" aria-label="Exit arena" onClick={exitArena}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5" /><path d="m11 6-6 6 6 6" /></svg></button>
                <div className="arena-audio-dock"><MusicToggle /><SfxToggle /></div>
                <div className="arena-voice-dock">{voicePanel}</div>
                <RoomArena room={room} meId={user?.id || ""} myPlayer={myPlayer} remoteStates={remoteStates} remotePaintTextures={remotePaintTextures} decoys={decoys} scores={scores} shimmerIds={shimmerIds} shots={shots} notice={roundEvent} latency={latencyMs} send={send} />
              </div>
            )}

            <h3>Players</h3>
            <div className="stack">
              {room.players.map((p) => (
                <div key={p.user_id} className="room-row">
                  <div>
                    <strong>{p.username}</strong>
                    <div className="muted small">
                      {p.is_host ? "Host" : "Player"} · {p.is_spectator ? "Spectating" : (p.is_ready ? "Ready" : "Waiting")} · {roleLabel(p)} · prefers {prefLabel(p)}{p.alive === false ? " · out" : ""}
                    </div>
                  </div>
                  <div className="muted small">{p.user_id === user?.id ? "You" : ""}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
