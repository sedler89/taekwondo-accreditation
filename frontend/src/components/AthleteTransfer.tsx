import React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { apiGet, apiSend } from "../api";
import TopBar from "./TopBar";

type TransferHistory = {
  id: number;
  athlete_id: number;
  old_coach_id: number | null;
  new_coach_id: number;
  reason: string | null;
  initiated_by_id: number;
  transferred_at: string;
};

type User = {
  id: number;
  username: string;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  role: string;
};

export default function AthleteTransfer() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { athleteId } = useParams<{ athleteId: string }>();
  const { unreadNotifications } = useNotifications();
  const [history, setHistory] = React.useState<TransferHistory[]>([]);
  const [coaches, setCoaches] = React.useState<User[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  const [newCoachId, setNewCoachId] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    load();
  }, [athleteId]);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [historyData, usersData] = await Promise.all([
        apiGet<TransferHistory[]>(`/api/v1/athletes/${athleteId}/transfer-history`),
        apiGet<User[]>("/api/v1/users"),
      ]);
      setHistory(historyData);
      setCoaches(usersData.filter((u) => u.role === "coach"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить данные.");
    } finally {
      setLoading(false);
    }
  }

  async function transfer(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await apiSend(`/api/v1/athletes/${athleteId}/transfer`, "POST", {
        new_coach_id: parseInt(newCoachId),
        reason: reason.trim() || null,
      });
      setNewCoachId("");
      setReason("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось передать спортсмена.");
    } finally {
      setSubmitting(false);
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
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <h1>Передача спортсмена</h1>

      {error && <div className="global-error">{error}</div>}
      {loading && <p>Загружаем...</p>}

      {!loading && (
        <>
          <section className="athletes-section">
            <div className="section-heading">
              <h2>Передать другому тренеру</h2>
            </div>

            <form className="competition-card" onSubmit={transfer}>
              <div className="form-grid">
                <label>
                  Новый тренер
                  <select value={newCoachId} onChange={(e) => setNewCoachId(e.target.value)} required>
                    <option value="">Выберите тренера</option>
                    {coaches.map((coach) => (
                      <option key={coach.id} value={coach.id}>
                        {coach.last_name} {coach.first_name} {coach.middle_name || ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Причина передачи
                  <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Необязательно"
                  />
                </label>
              </div>
              <button className="add-button" type="submit" disabled={submitting} style={{ marginTop: "1rem" }}>
                {submitting ? "Передаём..." : "Передать спортсмена"}
              </button>
            </form>
          </section>

          <section className="athletes-section" style={{ marginTop: "2rem" }}>
            <div className="section-heading">
              <h2>История передач</h2>
              <span className="count">{history.length}</span>
            </div>

            {history.length === 0 && (
              <div className="empty-state">
                <strong>История пуста</strong>
                <p>Спортсмен ещё ни разу не передавался другим тренерам.</p>
              </div>
            )}

            {history.map((item) => {
              const oldCoach = coaches.find(c => c.id === item.old_coach_id);
              const newCoach = coaches.find(c => c.id === item.new_coach_id);
              const oldCoachName = oldCoach ? `${oldCoach.last_name} ${oldCoach.first_name} ${oldCoach.middle_name || ""}` : (item.old_coach_id ? `Тренер #${item.old_coach_id}` : "Исходный тренер");
              const newCoachName = newCoach ? `${newCoach.last_name} ${newCoach.first_name} ${newCoach.middle_name || ""}` : `Тренер #${item.new_coach_id}`;

              return (
                <div className="competition-card request-card" key={item.id}>
                  <div className="request-card-content">
                    <strong className="request-card-title">Передача #{item.id}</strong>
                    <p className="request-card-message">
                      {oldCoachName} → {newCoachName}
                    </p>
                    {item.reason && <p className="request-card-message">Причина: {item.reason}</p>}
                    <small className="request-card-date">Дата: {new Date(item.transferred_at).toLocaleString("ru-RU")}</small>
                  </div>
                </div>
              );
            })}
          </section>
        </>
      )}
    </main>
  );
}
