import { useEffect, useState } from "react";

const STORAGE_KEY = "boju-boju-music";
const MUSIC_EVENT = "boju-boju-music-change";

let sharedAudio: HTMLAudioElement | null = null;

function getMusicAudio() {
  if (!sharedAudio) {
    sharedAudio = new Audio("/audio/legacy.mp3");
    sharedAudio.loop = true;
    sharedAudio.volume = 0.35;
    sharedAudio.preload = "none";
  }
  return sharedAudio;
}

export function MusicToggle() {
  const [enabled, setEnabled] = useState(() => window.localStorage.getItem(STORAGE_KEY) === "on");

  useEffect(() => {
    const sync = (event: Event) => setEnabled((event as CustomEvent<boolean>).detail);
    window.addEventListener(MUSIC_EVENT, sync);
    return () => window.removeEventListener(MUSIC_EVENT, sync);
  }, []);

  useEffect(() => {
    const audio = getMusicAudio();
    window.localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
    if (enabled) {
      void audio.play().catch(() => setEnabled(false));
    } else {
      audio.pause();
      audio.currentTime = 0;
    }
  }, [enabled]);

  return (
    <button
      className={`music-toggle ${enabled ? "on" : ""}`}
      type="button"
      aria-pressed={enabled}
      aria-label={enabled ? "Turn music off" : "Turn music on"}
      onClick={() => {
        const next = !enabled;
        setEnabled(next);
        window.dispatchEvent(new CustomEvent(MUSIC_EVENT, { detail: next }));
      }}
    >
      <span className="music-mark">M</span>
      <span className="music-label">{enabled ? "MUSIC ON" : "MUSIC OFF"}</span>
    </button>
  );
}
