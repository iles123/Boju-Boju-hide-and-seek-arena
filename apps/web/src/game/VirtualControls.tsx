import { useEffect, useRef, useState } from "react";
import { useGameStore, type HiderPose } from "./store";
import { getDisguises, POSES } from "./paint";

type TouchLayout = "hider" | "seeker" | "sandbox";
type IconName = "jump" | "sprint" | "crouch" | "prone" | "paint" | "pose" | "sample" | "lock" | "decoy" | "taunt" | "fire" | "spot" | "reload" | "tag" | "cam" | "rotate";

const POSE_CYCLE: HiderPose[] = POSES.filter((p) => p.camoShape !== "disguise").map((p) => p.id as HiderPose);

function isTouchLike() {
  if (typeof window === "undefined") return false;
  return navigator.maxTouchPoints > 0
    || window.matchMedia("(any-pointer: coarse)").matches
    || window.matchMedia("(max-width: 1024px)").matches
    || window.matchMedia("(max-height: 600px)").matches;
}

function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, React.ReactNode> = {
    jump: <><path d="M12 20V5" /><path d="m6 11 6-6 6 6" /></>,
    sprint: <><path d="M3 18h4l3-11 4 7 2-4 5 8" /><path d="M3 6h5" /></>,
    crouch: <><path d="M12 4v12" /><path d="m7 11 5 5 5-5" /><path d="M5 21h14" /></>,
    prone: <><path d="M3 19h18" /><path d="M7 14h10" /><path d="m9 9 3-3 3 3" /></>,
    paint: <><path d="M4 20h7" /><path d="m9 18 10-10-3-3-10 10-1 4 4-1Z" /></>,
    pose: <><circle cx="12" cy="5" r="2" /><path d="M12 7v8" /><path d="m12 15-3 6" /><path d="m12 15 3 6" /><path d="M8 11h8" /></>,
    sample: <><circle cx="12" cy="12" r="5" /><path d="M12 2v3" /><path d="M12 19v3" /><path d="M2 12h3" /><path d="M19 12h3" /></>,
    lock: <><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /><path d="M12 14v2" /></>,
    decoy: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="M12 3v18" /><path d="m4 7.5 8 4.5 8-4.5" /></>,
    taunt: <><path d="M4 10v4" /><path d="M8 7v10" /><path d="M12 4v16" /><path d="M16 8v8" /><path d="M20 10v4" /></>,
    fire: <><circle cx="12" cy="12" r="6" /><path d="M12 2v4" /><path d="M12 18v4" /><path d="M2 12h4" /><path d="M18 12h4" /></>,
    spot: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.5" /></>,
    reload: <><path d="M20 11a8 8 0 1 0-2 6" /><path d="M20 5v6h-6" /></>,
    tag: <><circle cx="12" cy="12" r="8" /><path d="m8 12 3 3 5-6" /></>,
    cam: <><rect x="3" y="7" width="13" height="10" rx="2" /><path d="m16 10 5-3v10l-5-3" /></>,
    rotate: <><path d="M4 16a8 8 0 0 0 14 2" /><path d="M20 8A8 8 0 0 0 6 6" /><path d="M4 6v5h5" /><path d="M20 18v-5h-5" /></>,
  };
  return (
    <svg className="touch-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  );
}

function TouchAction({
  icon,
  label,
  className = "",
  active = false,
  onDown,
  onUp,
  onCancel,
}: {
  icon: IconName;
  label: string;
  className?: string;
  active?: boolean;
  onDown: () => void;
  onUp?: () => void;
  onCancel?: () => void;
}) {
  return (
    <button
      className={`touch-btn ${className} ${active ? "active" : ""}`}
      aria-label={label}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={onCancel ?? onUp}
      onPointerLeave={onUp}
    >
      <Icon name={icon} />
      <span className="touch-btn-label">{label}</span>
    </button>
  );
}

export function VirtualControls({
  showTag,
  canTag,
  onTag,
  showCombat,
  showPaint,
  showTricks,
  onDecoy,
  onWhistle,
  layout = "sandbox",
  mapId,
}: {
  showTag?: boolean;
  canTag?: boolean;
  onTag?: () => void;
  showCombat?: boolean;
  showPaint?: boolean;
  showTricks?: boolean;
  onDecoy?: () => void;
  onWhistle?: () => void;
  layout?: TouchLayout;
  mapId?: string;
}) {
  const [enabled, setEnabled] = useState(false);
  const [landscape, setLandscape] = useState(true);
  const sprintOn = useGameStore((s) => s.virtual.sprint);
  const crouchOn = useGameStore((s) => s.virtual.crouch);
  const proneOn = useGameStore((s) => s.virtual.prone);
  const lockedOn = useGameStore((s) => s.locked);
  const pose = useGameStore((s) => s.pose);
  const activeSheet = useGameStore((s) => s.activeSheet);
  const paintOpen = useGameStore((s) => s.paintOpen);
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const lookId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const update = () => {
      setEnabled(isTouchLike());
      setLandscape(window.innerWidth >= window.innerHeight);
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  useEffect(() => {
    if (!enabled || !landscape || activeSheet || paintOpen) useGameStore.getState().resetVirtual();
  }, [enabled, landscape, activeSheet, paintOpen]);

  if (!enabled || activeSheet || paintOpen) return null;

  if (!landscape) {
    return (
      <div className="rotate-gate" role="dialog" aria-label="Rotate your device">
        <div className="rotate-ring ring-one" />
        <div className="rotate-ring ring-two" />
        <div className="rotate-visual">
          <Icon name="rotate" />
          <div className="rotate-phone"><span /></div>
        </div>
        <strong>TURN SIDEWAYS</strong>
        <span>ROTATE TO PLAY</span>
        <div className="rotate-credit">- xplor games</div>
      </div>
    );
  }

  const hiderMode = layout === "hider" || (layout === "sandbox" && !!showPaint && !showCombat);
  const seekerMode = layout === "seeker" || (layout === "sandbox" && (!!showCombat || !!showTag));

  const updateMove = (dx: number, dy: number) => {
    const max = 42;
    const mag = Math.hypot(dx, dy);
    const clampedMag = Math.min(mag, max);
    const nx = mag > 0 ? (dx / mag) * clampedMag : 0;
    const ny = mag > 0 ? (dy / mag) * clampedMag : 0;
    setKnob({ x: nx, y: ny });
    const dead = 10;
    const fx = mag < dead ? 0 : nx / max;
    const fy = mag < dead ? 0 : ny / max;
    useGameStore.getState().setVirtual({
      forward: fy < -0.25,
      backward: fy > 0.25,
      left: fx < -0.25,
      right: fx > 0.25,
    });
  };

  const endMove = () => {
    joyId.current = null;
    setKnob({ x: 0, y: 0 });
    useGameStore.getState().setVirtual({ forward: false, backward: false, left: false, right: false });
  };

  const onJoyDown = (e: React.PointerEvent) => {
    if (joyId.current != null) return;
    joyId.current = e.pointerId;
    const rect = joyRef.current?.getBoundingClientRect();
    const cx = rect ? rect.left + rect.width / 2 : e.clientX;
    const cy = rect ? rect.top + rect.height / 2 : e.clientY;
    joyOrigin.current = { x: cx, y: cy };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    updateMove(e.clientX - cx, e.clientY - cy);
  };

  const onJoyMove = (e: React.PointerEvent) => {
    if (joyId.current !== e.pointerId) return;
    updateMove(e.clientX - joyOrigin.current.x, e.clientY - joyOrigin.current.y);
  };

  const onJoyUp = (e: React.PointerEvent) => {
    if (joyId.current !== e.pointerId) return;
    endMove();
  };

  const onLookDown = (e: React.PointerEvent) => {
    if (lookId.current != null || joyId.current === e.pointerId) return;
    lookId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onLookMove = (e: React.PointerEvent) => {
    if (lookId.current !== e.pointerId) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    const st = useGameStore.getState();
    st.setVirtual({ lookDeltaX: st.virtual.lookDeltaX + dx, lookDeltaY: st.virtual.lookDeltaY + dy });
  };

  const onLookUp = (e: React.PointerEvent) => {
    if (lookId.current !== e.pointerId) return;
    lookId.current = null;
  };

  const poseCycle: HiderPose[] = [...POSE_CYCLE, ...getDisguises(mapId).map((d) => d.id as HiderPose)];
  const cyclePose = () => {
    const i = poseCycle.indexOf(pose);
    useGameStore.getState().setPose(poseCycle[(i + 1) % poseCycle.length]);
  };

  const cycleCamera = () => {
    const cur = useGameStore.getState().cameraMode;
    useGameStore.getState().setCameraMode(cur === "first" ? "third" : cur === "third" ? "spectator" : "first");
  };

  const stanceButtons = (
    <div className="touch-stance">
      <TouchAction
        icon="jump"
        label="JUMP"
        className="mini jump"
        onDown={() => useGameStore.getState().setVirtual({ jump: true })}
        onUp={() => useGameStore.getState().setVirtual({ jump: false })}
      />
      <TouchAction icon="sprint" label="SPRINT" className="mini" active={sprintOn} onDown={() => useGameStore.getState().setVirtual({ sprint: !sprintOn })} />
      <TouchAction icon="crouch" label="CROUCH" className="mini" active={crouchOn} onDown={() => useGameStore.getState().setVirtual({ crouch: !crouchOn })} />
      <TouchAction icon="prone" label="PRONE" className="mini" active={proneOn} onDown={() => useGameStore.getState().setVirtual({ prone: !proneOn })} />
    </div>
  );

  return (
    <div
      className={`touch-ui ${hiderMode ? "hider-layout" : seekerMode ? "seeker-layout" : ""}`}
      aria-hidden="false"
      onPointerDownCapture={() => useGameStore.getState().setActiveSheet(null)}
    >
      <div
        className="touch-look"
        onPointerDown={onLookDown}
        onPointerMove={onLookMove}
        onPointerUp={onLookUp}
        onPointerCancel={onLookUp}
      >
        <span className="touch-look-label">DRAG TO AIM</span>
        <span className="touch-look-cross"><Icon name="spot" /></span>
      </div>
      <div className="touch-left">
        {stanceButtons}
        <div
          ref={joyRef}
          className="touch-joystick"
          onPointerDown={onJoyDown}
          onPointerMove={onJoyMove}
          onPointerUp={onJoyUp}
          onPointerCancel={onJoyUp}
        >
          <div className="touch-joystick-base" />
          <div className="touch-joystick-label">MOVE</div>
          <div className="touch-joystick-knob" style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }} />
        </div>
      </div>
      <div className="touch-right">
        <div className="touch-actions">
          {hiderMode && showPaint && (
            <>
              <TouchAction icon="paint" label="PAINT" className="primary" onDown={() => useGameStore.getState().setPaintOpen(!useGameStore.getState().paintOpen)} />
              <TouchAction icon="pose" label="POSE" onDown={cyclePose} />
              <TouchAction icon="sample" label="SCAN" onDown={() => {
                useGameStore.getState().requestWorldSample();
                useGameStore.getState().setHoldUpHelper(true);
              }} />
              <TouchAction icon="lock" label="LOCK" active={lockedOn} onDown={() => useGameStore.getState().setLocked(!lockedOn)} />
            </>
          )}
          {hiderMode && showTricks && (
            <>
              <TouchAction icon="decoy" label="DECOY" onDown={() => onDecoy?.()} />
              <TouchAction icon="taunt" label="TAUNT" className="accent" onDown={() => onWhistle?.()} />
            </>
          )}
          {seekerMode && showCombat && (
            <>
              <TouchAction icon="fire" label="FIRE" className="fire primary" onDown={() => useGameStore.getState().triggerCombatAction("shoot")} />
              <TouchAction icon="spot" label="PING" onDown={() => useGameStore.getState().triggerCombatAction("spot")} />
              <TouchAction icon="reload" label="RELOAD" onDown={() => useGameStore.getState().triggerCombatAction("reload")} />
            </>
          )}
          {showTag && <TouchAction icon="tag" label="TAG" className={canTag ? "accent" : ""} onDown={() => { if (canTag) onTag?.(); }} />}
          {!hiderMode && !seekerMode && (
            <>
              {showPaint && <TouchAction icon="paint" label="PAINT" onDown={() => useGameStore.getState().setPaintOpen(!useGameStore.getState().paintOpen)} />}
              {showTricks && <TouchAction icon="decoy" label="DECOY" onDown={() => onDecoy?.()} />}
              {showTricks && <TouchAction icon="taunt" label="TAUNT" onDown={() => onWhistle?.()} />}
              {showCombat && <TouchAction icon="fire" label="FIRE" className="fire" onDown={() => useGameStore.getState().triggerCombatAction("shoot")} />}
              {showCombat && <TouchAction icon="reload" label="RELOAD" onDown={() => useGameStore.getState().triggerCombatAction("reload")} />}
              {showCombat && <TouchAction icon="spot" label="PING" onDown={() => useGameStore.getState().triggerCombatAction("spot")} />}
            </>
          )}
          <TouchAction icon="cam" label="CAM" onDown={cycleCamera} />
        </div>
      </div>
    </div>
  );
}
