import { useState } from "react";
import { getSfxEnabled, setSfxEnabled } from "../lib/sound";

export function SfxToggle() {
  const [enabled, setEnabled] = useState(getSfxEnabled());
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
      }}
    >
      <span className="sfx-mark">{enabled ? "SFX" : "OFF"}</span>
      <span className="sfx-label">{enabled ? "SFX ON" : "SFX OFF"}</span>
    </button>
  );
}
