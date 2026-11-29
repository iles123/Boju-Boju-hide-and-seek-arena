import { useCallback, useEffect, useState } from "react";
import { api, type AdminReport, type AdminUser } from "../lib/api";

type Action = "ban" | "unban" | "mute" | "unmute";

function formatDate(value: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function shortId(value: string) {
  return value.length > 8 ? `${value.slice(0, 8)}...` : value;
}

export default function AdminPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [reason, setReason] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    try {
      if (!silent) setError(null);
      const [nextUsers, nextReports] = await Promise.all([api.listAdminUsers(), api.listAdminReports()]);
      setUsers(nextUsers);
      setReports(nextReports);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load admin data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(true), 15000);
    return () => clearInterval(timer);
  }, [load]);

  const filteredUsers = users.filter((user) =>
    `${user.email} ${user.username} ${user.role}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const bannedCount = users.filter((user) => user.is_banned).length;
  const mutedCount = users.filter((user) => user.is_muted).length;
  const staffCount = users.filter((user) => user.role === "admin" || user.role === "moderator").length;

  async function act(user: AdminUser, action: Action) {
    const key = `${user.id}:${action}`;
    setBusyId(key);
    setError(null);
    setNotice(null);
    try {
      const response = await ({
        ban: api.banUser,
        unban: api.unbanUser,
        mute: api.muteUser,
        unmute: api.unmuteUser,
      })[action](user.id, reason.trim());
      setNotice(response.message);
      await load(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  }

  function reportTarget(report: AdminReport) {
    const target = users.find((user) => user.id === report.target_user_id);
    return target ? `@${target.username}` : shortId(report.target_user_id);
  }

  function reporter(report: AdminReport) {
    const user = users.find((item) => item.id === report.reporter_id);
    return user ? `@${user.username}` : shortId(report.reporter_id);
  }

  return (
    <div className="page admin-page">
      <section className="card stack">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <div className="auth-badge">MODERATION</div>
            <h2>Admin console</h2>
            <p className="muted small">Monitor accounts and handle player reports.</p>
          </div>
          <button className="btn secondary" onClick={() => void load()} disabled={loading}>Refresh</button>
        </div>

        {error && <p className="error">{error}</p>}
        {notice && <p className="info">{notice}</p>}

        <div className="stat-grid admin-stats">
          <div><strong>{users.length}</strong><span>Players</span></div>
          <div><strong>{bannedCount}</strong><span>Banned</span></div>
          <div><strong>{mutedCount}</strong><span>Muted</span></div>
          <div><strong>{staffCount}</strong><span>Staff</span></div>
          <div><strong>{reports.length}</strong><span>Reports</span></div>
        </div>

        <label>
          Action reason (optional)
          <input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder="Added to moderation notes" />
        </label>

        <div className="admin-grid">
          <section className="card stack admin-panel">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h3>Accounts</h3>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search username, email, or role"
                className="admin-search"
              />
            </div>
            {loading ? (
              <p className="muted">Loading accounts...</p>
            ) : filteredUsers.length === 0 ? (
              <p className="muted">No matching accounts.</p>
            ) : (
              <div className="admin-list">
                {filteredUsers.map((user) => (
                  <div key={user.id} className="admin-row">
                    <div className="admin-user">
                      <strong>@{user.username}</strong>
                      <div className="muted small">{user.email}</div>
                      <div className="row admin-tags">
                        <span className="admin-badge">{user.role}</span>
                        {user.is_banned && <span className="admin-badge danger">banned</span>}
                        {user.is_muted && <span className="admin-badge warning">muted</span>}
                        {!user.is_verified && <span className="admin-badge">unverified</span>}
                      </div>
                      <div className="muted small">Joined {formatDate(user.created_at)} · Last login {formatDate(user.last_login)}</div>
                    </div>
                    <div className="admin-actions">
                      {user.is_banned ? (
                        <button className="btn secondary" disabled={busyId !== null} onClick={() => void act(user, "unban")}>Unban</button>
                      ) : (
                        <button className="btn secondary" disabled={busyId !== null} onClick={() => void act(user, "ban")}>Ban</button>
                      )}
                      {user.is_muted ? (
                        <button className="btn secondary" disabled={busyId !== null} onClick={() => void act(user, "unmute")}>Unmute</button>
                      ) : (
                        <button className="btn secondary" disabled={busyId !== null} onClick={() => void act(user, "mute")}>Mute</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card stack admin-panel">
            <h3>Reports</h3>
            {loading ? (
              <p className="muted">Loading reports...</p>
            ) : reports.length === 0 ? (
              <p className="muted">No reports yet.</p>
            ) : (
              <div className="admin-list">
                {reports.map((report) => (
                  <div key={report.id} className="admin-row report-row">
                    <div>
                      <strong>{reportTarget(report)}</strong>
                      <div className="muted small">Reported by {reporter(report)} · {formatDate(report.created_at)}</div>
                      <p>{report.reason}</p>
                      <div className="muted small">Status: {report.status} · Room: {report.room_id ? shortId(report.room_id) : "-"}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </section>
    </div>
  );
}
