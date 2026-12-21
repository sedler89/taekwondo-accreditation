import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { apiGet } from "../api";
import TopBar from "./TopBar";

type AuditLog = {
  id: number;
  user_id: number | null;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  details: string | null;
  ip_address: string | null;
  created_at: string;
};

export default function AuditLogs() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications } = useNotifications();
  const [logs, setLogs] = React.useState<AuditLog[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [limit, setLimit] = React.useState(100);
  const [offset, setOffset] = React.useState(0);

  React.useEffect(() => {
    load();
  }, [limit, offset]);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const data = await apiGet<AuditLog[]>(`/api/v1/audit-logs?limit=${limit}&offset=${offset}`);
      setLogs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить журнал.");
    } finally {
      setLoading(false);
    }
  }

  if (user?.role !== "admin") {
    return (
      <main className="shell">
        <div className="global-error">Доступ только для администратора</div>
      </main>
    );
  }

  return (
    <main className="shell">
      <TopBar
        title="Журнал действий"
        subtitle="История операций в системе"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="welcome">
        <p className="eyebrow">АУДИТ</p>
        <h1>Журнал действий</h1>
        <p>История всех операций пользователей системы.</p>
      </section>

      {error && <div className="global-error">{error}</div>}
      {loading && <p>Загружаем...</p>}

      {!loading && (
        <>
          <section className="athletes-section">
            <div className="section-heading">
              <h2>События</h2>
              <span className="count">{logs.length}</span>
            </div>

            <div style={{ marginBottom: "1rem", display: "flex", gap: "0.5rem", alignItems: "center" }}>
              <button
                className="add-button"
                onClick={() => {
                  setOffset(Math.max(0, offset - limit));
                }}
                disabled={offset === 0}
              >
                ← Назад
              </button>
              <span style={{ fontSize: "0.875rem", color: "#94A3B8" }}>
                Показано {offset + 1}–{offset + logs.length}
              </span>
              <button
                className="add-button"
                onClick={() => {
                  setOffset(offset + limit);
                }}
                disabled={logs.length < limit}
              >
                Вперёд →
              </button>
            </div>

            {logs.length === 0 && (
              <div className="empty-state">
                <strong>Журнал пуст</strong>
                <p>События отсутствуют.</p>
              </div>
            )}

            {logs.map((log) => (
              <div className="competition-card" key={log.id}>
                <div className="competition-card-content">
                  <strong>{log.action}</strong>
                  <p>
                    {log.entity_type && `${log.entity_type} #${log.entity_id}`}
                    {log.user_id && ` · Пользователь ID: ${log.user_id}`}
                  </p>
                  {log.details && <p style={{ fontFamily: "monospace", fontSize: "0.875rem" }}>{log.details}</p>}
                  <small>
                    {new Date(log.created_at).toLocaleString("ru-RU")}
                    {log.ip_address && ` · IP: ${log.ip_address}`}
                  </small>
                </div>
              </div>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
