import { useEffect } from "react";

export function SplashScreen({ onDone }: { onDone?: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDone?.(), 2600);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div className="splash-screen" role="status" aria-label="Loading BOJU BOJU">
      <div className="splash-glow" />
      <div className="splash-ring ring-one" />
      <div className="splash-ring ring-two" />
      <div className="splash-mark">
        <span className="splash-eyebrow">HIDE &amp; SEEK</span>
        <strong className="splash-title">bojuboju</strong>
        <span className="splash-subtitle">BLEND IN. HUNT. REPEAT.</span>
      </div>
      <div className="splash-progress"><i /></div>
      <span className="splash-credit">- xplor games</span>
    </div>
  );
}
