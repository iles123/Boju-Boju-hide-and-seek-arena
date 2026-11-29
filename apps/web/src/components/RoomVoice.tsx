import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceSignal = {
  seq: number;
  type: "voice.join" | "voice.leave" | "voice.offer" | "voice.answer" | "voice.ice";
  from: string;
  payload: Record<string, unknown>;
};

type Props = {
  roomId: string;
  selfId: string;
  username?: string;
  userIds: string[];
  send: (type: string, payload?: unknown) => void;
  signals: VoiceSignal[];
  epoch?: number;
};

type VoiceState = "idle" | "connecting" | "live" | "error";

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

function candidatePayload(candidate: RTCIceCandidate): Record<string, unknown> {
  if (typeof candidate.toJSON === "function") return candidate.toJSON() as Record<string, unknown>;
  return {
    candidate: candidate.candidate,
    sdpMid: candidate.sdpMid,
    sdpMLineIndex: candidate.sdpMLineIndex,
  };
}

export function RoomVoice({ roomId, selfId, username, userIds, send, signals, epoch = 0 }: Props) {
  const [state, setState] = useState<VoiceState>("idle");
  const [muted, setMuted] = useState(false);
  const [pttMode, setPttMode] = useState(false);
  const [talking, setTalking] = useState(false);
  const [peerCount, setPeerCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const localRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterRef = useRef<number | null>(null);
  const talkingRef = useRef(false);
  const joinedRef = useRef(false);
  const startingRef = useRef(false);
  const startRef = useRef<() => Promise<void>>(async () => undefined);
  const mutedRef = useRef(false);
  const pttModeRef = useRef(false);
  const pttHeldRef = useRef(false);
  const sendRef = useRef(send);
  const lastSeqRef = useRef(0);
  const selfIdRef = useRef("");
  const roomIdRef = useRef(roomId);

  sendRef.current = send;
  roomIdRef.current = roomId;
  selfIdRef.current = selfId;
  mutedRef.current = muted;
  pttModeRef.current = pttMode;

  const applyMic = useCallback(() => {
    const enabled = !mutedRef.current && (!pttModeRef.current || pttHeldRef.current);
    localRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }, []);

  const closePeer = useCallback((peerId: string) => {
    const pc = pcsRef.current.get(peerId);
    if (pc) {
      pc.ontrack = null;
      pc.onicecandidate = null;
      pc.close();
      pcsRef.current.delete(peerId);
    }
    const el = audioRef.current.get(peerId);
    if (el) {
      el.pause();
      el.srcObject = null;
      el.remove();
      audioRef.current.delete(peerId);
    }
    setPeerCount(pcsRef.current.size);
  }, []);

  useEffect(() => {
    if (!joinedRef.current) return;
    const allowed = new Set(userIds.filter((id) => id !== selfId));
    for (const peerId of Array.from(pcsRef.current.keys())) {
      if (!allowed.has(peerId)) closePeer(peerId);
    }
  }, [userIds, selfId, closePeer]);

  const makePeer = useCallback((peerId: string): RTCPeerConnection | null => {
    const existing = pcsRef.current.get(peerId);
    if (existing) return existing;
    if (!localRef.current) return null;
    const pc = new RTCPeerConnection(RTC_CONFIG);
    localRef.current.getTracks().forEach((track) => pc.addTrack(track, localRef.current as MediaStream));
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendRef.current("voice.ice", { to: peerId, candidate: candidatePayload(event.candidate) });
      }
    };
    pc.ontrack = (event) => {
      let el = audioRef.current.get(peerId);
      if (!el) {
        el = document.createElement("audio");
        el.autoplay = true;
        el.setAttribute("playsinline", "");
        el.setAttribute("data-voice-peer", peerId);
        document.body.appendChild(el);
        audioRef.current.set(peerId, el);
      }
      el.srcObject = event.streams[0] ?? new MediaStream([event.track]);
      void el.play().catch(() => undefined);
    };
    pcsRef.current.set(peerId, pc);
    setPeerCount(pcsRef.current.size);
    return pc;
  }, []);

  const start = useCallback(async () => {
    if (joinedRef.current || startingRef.current) return;
    startingRef.current = true;
    setState("connecting");
    setError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone needs HTTPS or localhost in a modern browser");
      }
      const AudioContextCtor =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextCtor) throw new Error("Web Audio is not supported in this browser");
      const ctx = new AudioContextCtor();
      void ctx.resume().catch(() => undefined);
      audioCtxRef.current = ctx;

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      localRef.current = stream;
      applyMic();

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (const value of data) {
          const normalized = (value - 128) / 128;
          sum += normalized * normalized;
        }
        const rms = Math.sqrt(sum / data.length);
        const isTalking = rms > 0.035;
        if (isTalking !== talkingRef.current) {
          talkingRef.current = isTalking;
          setTalking(isTalking);
        }
        meterRef.current = window.requestAnimationFrame(tick);
      };
      tick();

      joinedRef.current = true;
      sendRef.current("voice.join", { muted: mutedRef.current });
      setState("live");
    } catch (e) {
      joinedRef.current = false;
      setState("error");
      setError(e instanceof Error ? e.message : "Could not open the microphone");
    } finally {
      startingRef.current = false;
    }
  }, [applyMic]);

  const stop = useCallback(() => {
    sendRef.current("voice.leave", {});
    for (const id of Array.from(pcsRef.current.keys())) closePeer(id);
    localRef.current?.getTracks().forEach((track) => track.stop());
    localRef.current = null;
    if (meterRef.current !== null) window.cancelAnimationFrame(meterRef.current);
    meterRef.current = null;
    void audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    joinedRef.current = false;
    talkingRef.current = false;
    setTalking(false);
    setState("idle");
  }, [closePeer]);

  const handleSignal = useCallback(async (signal: VoiceSignal) => {
    const from = signal.from;
    if (!from || from === selfIdRef.current) return;
    const payload = signal.payload || {};
    if (signal.type === "voice.leave") {
      closePeer(from);
      return;
    }
    if (signal.type === "voice.join") {
      if (!joinedRef.current) return;
      makePeer(from);
      sendRef.current("voice.join", { muted: mutedRef.current });
      if (from < selfIdRef.current) {
        const pc = makePeer(from);
        if (pc && pc.localDescription?.type !== "offer") {
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            sendRef.current("voice.offer", { to: from, sdp: pc.localDescription?.sdp });
          } catch {
            setError("Voice peer failed. Retrying...");
          }
        }
      }
      return;
    }
    if (!joinedRef.current) return;
    if (signal.type === "voice.offer") {
      const sdp = typeof payload.sdp === "string" ? payload.sdp : "";
      if (!sdp) return;
      const pc = makePeer(from);
      if (!pc) return;
      try {
        await pc.setRemoteDescription({ type: "offer", sdp });
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendRef.current("voice.answer", { to: from, sdp: pc.localDescription?.sdp });
      } catch {
        setError("Voice offer failed. Retrying...");
      }
      return;
    }
    if (signal.type === "voice.answer") {
      const sdp = typeof payload.sdp === "string" ? payload.sdp : "";
      const pc = pcsRef.current.get(from);
      if (pc && sdp) {
        try {
          await pc.setRemoteDescription({ type: "answer", sdp });
        } catch {
          setError("Voice answer failed. Retrying...");
        }
      }
      return;
    }
    if (signal.type === "voice.ice") {
      const pc = pcsRef.current.get(from);
      const candidate = payload.candidate as RTCIceCandidateInit | undefined;
      if (pc && candidate) {
        try {
          await pc.addIceCandidate(candidate);
        } catch {
          setError("Voice connection dropped. Retrying...");
        }
      }
    }
  }, [closePeer, makePeer]);

  useEffect(() => {
    for (const signal of signals) {
      if (signal.seq <= lastSeqRef.current) continue;
      lastSeqRef.current = signal.seq;
      void handleSignal(signal);
    }
  }, [signals, handleSignal]);

  startRef.current = start;
  useEffect(() => {
    const t = window.setTimeout(() => {
      void startRef.current();
    }, 350);
    return () => window.clearTimeout(t);
  }, [roomId]);

  useEffect(() => {
    if (epoch > 0 && joinedRef.current) {
      sendRef.current("voice.join", { muted: mutedRef.current });
    }
  }, [epoch]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (e.code === "KeyT" && pttModeRef.current && !e.repeat) {
        pttHeldRef.current = true;
        applyMic();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "KeyT" && pttModeRef.current) {
        pttHeldRef.current = false;
        applyMic();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [applyMic]);

  useEffect(() => {
    const peers = pcsRef.current;
    return () => {
      sendRef.current("voice.leave", {});
      for (const id of Array.from(peers.keys())) closePeer(id);
      localRef.current?.getTracks().forEach((track) => track.stop());
      if (meterRef.current !== null) window.cancelAnimationFrame(meterRef.current);
      void audioCtxRef.current?.close().catch(() => undefined);
    };
  }, [closePeer]);

  async function toggleMute() {
    const next = !muted;
    setMuted(next);
    mutedRef.current = next;
    applyMic();
    if (joinedRef.current) sendRef.current("voice.join", { muted: next });
  }

  const label = state === "live" ? "VOICE LIVE" : state === "connecting" ? "CONNECTING" : state === "error" ? "MIC BLOCKED" : "VOICE OFF";

  return (
    <div className={`voice-bar ${state}`} aria-label="Live voice chat">
      <span className={`voice-pill ${state}`}>
        <span className={`voice-dot ${talking ? "talking" : ""}`} />
        {label}
      </span>
      <span className="voice-caption">
        {username ?? "You"} · {peerCount} connected · open mic, everyone hears everyone
      </span>
      {state !== "live" && (
        <button className="btn secondary" onClick={() => void start()}>Enable Mic</button>
      )}
      {state === "live" && (
        <>
          <button className={`btn secondary ${muted ? "active" : ""}`} onClick={() => void toggleMute()}>
            {muted ? "Unmute" : "Mute"}
          </button>
          <button
            className={`btn secondary ${pttMode ? "active" : ""}`}
            onClick={() => {
              const next = !pttMode;
              setPttMode(next);
              pttModeRef.current = next;
              pttHeldRef.current = false;
              applyMic();
            }}
          >
            {pttMode ? "Push-to-talk (T)" : "Open Mic"}
          </button>
          <button className="btn secondary" onClick={stop}>Leave Voice</button>
        </>
      )}
      {error && <span className="voice-error">{error}</span>}
    </div>
  );
}
