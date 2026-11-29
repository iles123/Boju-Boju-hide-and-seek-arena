import { useEffect, useState } from "react";
import { getSfxEnabled, setSfxEnabled } from "../lib/sound";

const SFX_EVENT = "boju-boju-sfx-change";

export function SfxToggle() {
  const [enabled, setEnabled] = useState(getSfxEnabled());

  useEffect(() => {
    const sync = (event: Event) => setEnabled((event as CustomEvent<boolean>).detail);
    window.addEventListener(SFX_EVENT, sync);
    return () => window.removeEventListener(SFX_EVENT, sync);
  }, []);

  return (
    <button
      className={`sfx-toggle ${enabled ? "on" : ""}`}
      type="button"
      aria-pressed={enabled}
      aria-label={enabled ? "Turn sound effects off" : "Turn sound effects on"}
      onClick={() => {
        const next = !enabled;
        setEnabled(next);
        setSfxEnabled(next);
        window.dispatchEvent(new CustomEvent(SFX_EVENT, { detail: next }));
      }}
    >
      <span className="sfx-mark">{enabled ? "SFX" : "OFF"}</span>
      <span className="sfx-label">{enabled ? "SFX ON" : "SFX OFF"}</span>
    </button>
  );
}
