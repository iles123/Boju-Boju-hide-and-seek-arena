import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getArenaStats } from "../lib/api";
import type { ArenaStats, User } from "../lib/api";

const EMPTY_ARENA_STATS: ArenaStats = {
  live_hunts: 0,
  open_lobbies: 0,
  players_online: 0,
  chameleons_hidden: 0,
  hunters_active: 0,
  registered_players: 0,
};

function CopyContact({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      window.prompt("Copy support contact", value);
    }
  }

  return (
    <button className="btn secondary" type="button" onClick={() => void copy()} aria-label={`Copy ${label}`}>
      {copied ? `Copied: ${label}` : label}
    </button>
  );
}

export function AnimatedGameBg({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`landing-bg ${compact ? "auth-bg" : ""}`} aria-hidden="true">
      <div className="bg-gradient" />
      <div className="bg-grid" />
      <div className="bg-orb orb-a" />
      <div className="bg-orb orb-b" />
      <div className="bg-orb orb-c" />
      <div className="scan-beam" />
      <div className="bg-prop prop1" />
      <div className="bg-prop prop2" />
      <div className="bg-prop prop3" />
      <div className="bg-prop prop4" />
      <div className="bg-prop prop5" />
      <div className="bg-prop prop6" />
      <div className="bg-actor chameleon cham1">
        <svg viewBox="0 0 120 120" className="actor-svg">
          <ellipse cx="60" cy="70" rx="34" ry="22" className="cham-body" />
          <circle cx="82" cy="54" r="16" className="cham-head" />
          <circle cx="88" cy="50" r="5" className="cham-eye" />
          <circle cx="90" cy="50" r="2.2" className="cham-pupil" />
          <path d="M30 78 C10 78, 8 98, 22 100 C34 102, 40 90, 38 82" className="cham-tail" />
          <rect x="40" y="84" width="8" height="16" rx="3" className="cham-leg" />
          <rect x="58" y="84" width="8" height="16" rx="3" className="cham-leg" />
        </svg>
        <span className="actor-tag good">Blending</span>
      </div>
      <div className="bg-actor chameleon cham2 blend">
        <svg viewBox="0 0 120 120" className="actor-svg">
          <rect x="36" y="38" width="48" height="48" rx="8" className="cham-body" />
          <rect x="52" y="24" width="18" height="18" rx="4" className="cham-head" />
          <circle cx="61" cy="33" r="3.5" className="cham-eye" />
        </svg>
        <span className="actor-tag good">Camouflaged</span>
      </div>
      <div className="bg-actor hunter hunt1">
        <svg viewBox="0 0 120 140" className="actor-svg">
          <rect x="42" y="48" width="36" height="42" rx="8" className="hunt-body" />
          <rect x="48" y="20" width="24" height="24" rx="6" className="hunt-head" />
          <rect x="50" y="28" width="20" height="6" rx="3" className="hunt-vis" />
          <rect x="30" y="56" width="10" height="28" rx="4" className="hunt-arm" />
          <rect x="80" y="56" width="10" height="28" rx="4" className="hunt-arm" />
          <rect x="46" y="90" width="10" height="28" rx="4" className="hunt-leg" />
          <rect x="64" y="90" width="10" height="28" rx="4" className="hunt-leg" />
        </svg>
        <span className="actor-tag bad">Hunting</span>
      </div>
      <div className="spark s1" /><div className="spark s2" /><div className="spark s3" /><div className="spark s4" /><div className="spark s5" />
    </div>
  );
}

function LiveCard({ user }: { user?: User | null }) {
  const [stats, setStats] = useState<ArenaStats>(EMPTY_ARENA_STATS);
  const [syncedAt, setSyncedAt] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const next = await getArenaStats();
        if (active) {
          setStats(next);
          setSyncedAt(Date.now());
        }
      } catch {
        if (active) setSyncedAt(null);
      }
    };
    void load();
    const timer = window.setInterval(load, 10000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const fmt = (value: number) => value.toLocaleString("en-US");
  const games = user?.stats.games_played ?? 0;
  const wins = (user?.stats.wins_as_hider ?? 0) + (user?.stats.wins_as_seeker ?? 0);
  const winRate = games ? Math.round((wins / games) * 100) : 0;

  return (
    <section className="live-card" aria-label="Live arena stats">
      <div className="live-card-top">
        <span className="live-title"><span className="live-pulse" />LIVE ARENA</span>
        <span className="live-sync">{syncedAt ? "SYNCED" : "CONNECTING"}</span>
      </div>
      <div className="live-grid">
        <div className="live-metric">
          <small>HUNTS</small>
          <strong>{fmt(stats.live_hunts)}</strong>
        </div>
        <div className="live-metric">
          <small>ONLINE</small>
          <strong>{fmt(stats.players_online)}</strong>
        </div>
        <div className="live-metric">
          <small>HIDDEN</small>
          <strong>{fmt(stats.chameleons_hidden)}</strong>
        </div>
        <div className="live-metric">
          <small>ROOMS</small>
          <strong>{fmt(stats.open_lobbies)}</strong>
        </div>
      </div>
      <div className="live-foot">
        <span>{user ? `${games} games · ${winRate}% wins` : "Sign in to track your run"}</span>
        <Link to="/lobby">Open lobby</Link>
      </div>
    </section>
  );
}

export default function LandingPage() {
  const { user } = useAuth();
  return (
    <div className="landing-wrap">
      <AnimatedGameBg />
      <div className="landing-content">
        <section className="hero card huntseek-hero landing-hero">
          <div className="hero-copy">
            <div className="hero-badge">Hide &amp; seek</div>
            <h1>BOJU BOJU</h1>
            <p className="hero-lead">Blend in. Hunt friends. Own the city.</p>
            <div className="feature-pills">
              <span className="pill">PAINT</span>
              <span className="pill">POSE</span>
              <span className="pill">HUNT</span>
              <span className="pill">TEAM UP</span>
            </div>
            <div className="stack hero-actions">
              <div className="row">
                <Link className="btn" to={user ? "/lobby" : "/signup"}>{user ? "Play now" : "Create account"}</Link>
                <Link className="btn secondary" to="/play">Practice</Link>
                {!user && <Link className="btn secondary" to="/signin">Sign in</Link>}
              </div>
              <span className="muted small">{user ? `Signed in as ${user.username}.` : "No account needed for practice."}</span>
            </div>
          </div>
          <div className="hero-poster" aria-hidden="true">
            <div className="poster-kicker">PLAY IN YOUR CITY</div>
            <div className="poster-title">HUNT<br />THE<br />UNSEEN</div>
            <svg viewBox="0 0 240 220" className="poster-svg">
              <circle cx="120" cy="104" r="82" className="poster-ring" />
              <path d="M64 132 C56 110 72 84 104 78 C136 72 164 88 172 112 C180 136 164 158 134 164 C104 170 74 156 64 132Z" className="poster-cham-body" />
              <circle cx="166" cy="96" r="24" className="poster-cham-head" />
              <circle cx="173" cy="91" r="6" className="poster-cham-eye" />
              <path d="M68 140 C38 140 34 172 54 178 C72 184 84 166 80 150" className="poster-cham-tail" />
              <path d="M92 162 L92 184 M124 166 L124 188" className="poster-cham-legs" />
              <circle cx="58" cy="54" r="5" className="poster-spark" />
              <circle cx="188" cy="158" r="4" className="poster-spark" />
            </svg>
            <div className="poster-foot">30s hide · 3m seek · 2 players</div>
          </div>
        </section>
        <LiveCard user={user} />
        <section className="card support-card" aria-label="Support contact">
          <div className="hero-copy">
            <div className="hero-badge">Support</div>
            <p className="hero-lead">Need help with your account, a room, or gameplay?</p>
          </div>
          <div className="row">
            <CopyContact label="dejotammy@gmail.com" value="dejotammy@gmail.com" />
            <CopyContact label="+234 707315126" value="+234 707315126" />
          </div>
        </section>
      </div>
    </div>
  );
}
