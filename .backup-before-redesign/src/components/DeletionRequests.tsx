import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useToast } from "../contexts/ToastContext";
import { apiGet, apiSend, authHeaders, getBaseUrl } from "../api";
import Paginated from "./Paginated";
import TopBar from "./TopBar";
import PromptDialog from "./PromptDialog";

type DeletionRequest = {
  id: number;
  athlete_id: number;
  requested_by_id: number;
  reason: string | null;
  status: string;
  admin_comment: string | null;
  reviewed_by_id: number | null;
  reviewed_at: string | null;
  created_at: string;
};

type Athlete = {
  id: number;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  is_archived?: boolean;
  created_by_id?: number;
};

type User = {
  id: number;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  role: string;
  is_active: boolean;
};

const STATUS_LABELS: Record<string, string> = {
  pending: "На рассмотрении",
  approved: "Одобрена",
  rejected: "Отклонена",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "#F59E0B",
  approved: "#4ADE80",
  rejected: "#F87171",
};

export default function DeletionRequests() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications } = useNotifications();
  const { showToast } = useToast();
  const [requests, setRequests] = React.useState<DeletionRequest[]>([]);
  const [athletes, setAthletes] = React.useState<Athlete[]>([]);
  const [archivedAthletes, setArchivedAthletes] = React.useState<Athlete[]>([]);
  const [archivedCoaches, setArchivedCoaches] = React.useState<User[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [comment, setComment] = React.useState<Record<number, string>>({});

  // Форма создания заявки (для тренера)
  const [athleteId, setAthleteId] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  // Prompt dialog states
  const [showUnarchivePrompt, setShowUnarchivePrompt] = React.useState(false);
  const [unarchiveAthleteId, setUnarchiveAthleteId] = React.useState<number | null>(null);

  const isAdmin = user?.role === "admin";
  const isCoach = user?.role === "coach";

  React.useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [requestsData, archivedData, usersData] = await Promise.all([
        apiGet<DeletionRequest[]>("/api/v1/deletion-requests"),
        apiGet<Athlete[]>("/api/v1/athletes?include_archived=true"),
        isAdmin ? apiGet<User[]>("/api/v1/users") : Promise.resolve([]),
      ]);
      setRequests(requestsData);

      // Активные спортсмены для формы создания заявки (только не архивированные)
      const active = archivedData.filter(a => !a.is_archived);

      // Архивированные спортсмены для списка
      const archived = archivedData.filter(a => a.is_archived);

      // Архивированные тренеры (только для админа)
      if (isAdmin) {
        const archivedCoachList = usersData.filter(u => u.role === "coach" && !u.is_active);
        setArchivedCoaches(archivedCoachList);
      }

      // Для тренера показываем только своих
      if (isCoach) {
        setAthletes(active.filter(a => a.created_by_id === user?.id));
        setArchivedAthletes(archived.filter(a => a.created_by_id === user?.id));
      } else {
        setAthletes(active);
        setArchivedAthletes(archived);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить заявки.");
    } finally {
      setLoading(false);
    }
  }

  async function createRequest(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await apiSend("/api/v1/deletion-requests", "POST", {
        athlete_id: parseInt(athleteId),
        reason: reason.trim() || null,
      });
      setAthleteId("");
      setReason("");
      showToast("Заявка на архивирование создана");
      await load();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Не удалось создать заявку.";
      showToast(errorMessage);
      setError("");
    } finally {
      setSubmitting(false);
    }
  }

  async function review(requestId: number, status: "approved" | "rejected") {
    setError("");
    try {
      await apiSend(`/api/v1/deletion-requests/${requestId}`, "PUT", {
        status,
        admin_comment: comment[requestId] || null,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить решение.");
    }
  }

  async function unarchiveAthlete(athleteId: number) {
    setError("");
    if (isAdmin) {
      // Админ разархивирует сразу
      try {
        await apiSend(`/api/v1/athletes/${athleteId}/unarchive`, "POST", {});
        showToast("Спортсмен разархивирован");
        await load();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Не удалось разархивировать.");
      }
    } else if (isCoach) {
      // Тренер подаёт заявку через диалог
      setUnarchiveAthleteId(athleteId);
      setShowUnarchivePrompt(true);
    }
  }

  async function confirmUnarchive(reason: string) {
    if (!unarchiveAthleteId) return;
    if (!reason) return;

    try {
      const headers = authHeaders();
      const response = await fetch(`${getBaseUrl()}/api/v1/deletion-requests/unarchive-request`, {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          athlete_id: unarchiveAthleteId,
          reason: reason,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Ошибка создания заявки");
      }

      showToast("Заявка на разархивирование подана");
      await load();
      setShowUnarchivePrompt(false);
      setUnarchiveAthleteId(null);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Не удалось разархивировать.";
      showToast(errorMessage);
      setError("");
    }
  }

  async function unarchiveCoach(coachId: number) {
    setError("");
    try {
      await apiSend(`/api/v1/users/${coachId}/unarchive`, "POST", {});
      showToast("Тренер разархивирован");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось разархивировать тренера.");
    }
  }

  async function deleteClosedItems(itemsToDelete: DeletionRequest[]) {
    setError("");
    try {
      for (const item of itemsToDelete) {
        await apiSend(`/api/v1/deletion-requests/${item.id}`, "DELETE", {});
      }
      showToast(`${itemsToDelete.length} ${itemsToDelete.length === 1 ? 'запись' : 'записей'} удалено`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось удалить историю.");
    }
  }

  return (
    <main className="shell">
      <TopBar
        title="Архивирование"
        subtitle="Заявки на удаление спортсменов"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="welcome">
        <p className="eyebrow">АРХИВ</p>
        <h1>Архив спортсменов</h1>
        <p>
          {isAdmin && `Архивированные спортсмены и заявки на архивирование.`}
          {isCoach && "Подайте заявку на архивирование спортсмена."}
        </p>
      </section>

      {error && <div className="global-error">{error}</div>}
      {loading && <p>Загружаем...</p>}

      {!loading && (
        <>
          {/* Форма создания заявки (для тренера) */}
          {isCoach && (
            <section className="athletes-section" style={{ marginBottom: "2rem" }}>
              <div className="section-heading">
                <h2>Подать заявку на архивирование</h2>
              </div>

              <form className="competition-card" onSubmit={createRequest}>
                <div className="form-grid">
                  <label>
                    Спортсмен
                    <select value={athleteId} onChange={(e) => setAthleteId(e.target.value)} required>
                      <option value="">Выберите спортсмена</option>
                      {athletes.map((athlete) => (
                        <option key={athlete.id} value={athlete.id}>
                          {athlete.last_name} {athlete.first_name} {athlete.middle_name || ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Причина архивирования
                    <input
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Необязательно"
                    />
                  </label>
                </div>
                <button className="add-button" type="submit" disabled={submitting} style={{ marginTop: "1rem" }}>
                  {submitting ? "Отправляем..." : "Подать заявку"}
                </button>
              </form>
            </section>
          )}

          {/* Список заявок */}
          <section className="athletes-section">
            <div className="section-heading">
              <h2>{isAdmin ? "Заявки на рассмотрении" : "Мои заявки"}</h2>
              <span className="count">{requests.filter(r => r.status === "pending").length}</span>
            </div>

            <Paginated
              items={requests.filter(r => r.status === "pending")}
              initialLimit={3}
              pageSize={10}
              emptyMessage="Заявок нет"
              renderItem={(request) => (
                <div className="competition-card">
                  <div className="competition-card-content">
                    <strong>Заявка #{request.id} (Спортсмен ID: {request.athlete_id})</strong>
                    {request.reason && <p>Причина: {request.reason}</p>}
                    <small>
                      Подана {new Date(request.created_at).toLocaleString("ru-RU")}
                      {request.reviewed_at && ` · Рассмотрена ${new Date(request.reviewed_at).toLocaleString("ru-RU")}`}
                      {request.admin_comment && ` · ${request.admin_comment}`}
                    </small>
                  </div>

                  {request.status === "pending" && isAdmin ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", minWidth: "240px" }}>
                      <input
                        placeholder="Комментарий администратора"
                        value={comment[request.id] || ""}
                        onChange={(e) =>
                          setComment((prev) => ({ ...prev, [request.id]: e.target.value }))
                        }
                        style={{
                          padding: "0.5rem",
                          borderRadius: "4px",
                          border: "1px solid #dfe6df",
                          background: "white",
                          color: "#202522",
                        }}
                      />
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <button
                          className="add-button"
                          style={{ flex: 1 }}
                          onClick={() => review(request.id, "approved")}
                        >
                          Одобрить
                        </button>
                        <button
                          className="delete-button"
                          style={{ flex: 1 }}
                          onClick={() => review(request.id, "rejected")}
                        >
                          Отклонить
                        </button>
                      </div>
                    </div>
                  ) : (
                    <span style={{ color: STATUS_COLORS[request.status], fontWeight: 600 }}>
                      {STATUS_LABELS[request.status]}
                    </span>
                  )}
                </div>
              )}
            />
          </section>

          {/* Архивированные спортсмены */}
          <section className="athletes-section" style={{ marginTop: "2rem" }}>
            <div className="section-heading">
              <h2>Архивированные спортсмены</h2>
              <span className="count">{archivedAthletes.length}</span>
            </div>

            <Paginated
              items={archivedAthletes}
              initialLimit={3}
              pageSize={10}
              emptyMessage="Нет архивированных спортсменов"
              renderItem={(athlete) => (
                <div className="competition-card" style={{ opacity: 0.7 }}>
                  <div className="competition-card-content">
                    <strong>
                      {athlete.last_name} {athlete.first_name} {athlete.middle_name || ""}
                    </strong>
                    <small style={{ color: "#94A3B8" }}>Архивирован</small>
                  </div>

                  <button
                    className="add-button"
                    onClick={() => unarchiveAthlete(athlete.id)}
                    style={{ minWidth: "160px" }}
                  >
                    {isAdmin ? "Разархивировать" : "Подать заявку"}
                  </button>
                </div>
              )}
            />
          </section>

          {/* История заявок (одобренные и отклоненные) */}
          <section className="athletes-section" style={{ marginTop: "2rem" }}>
            <div className="section-heading">
              <h2>История</h2>
              <span className="count">{requests.filter(r => r.status !== "pending").length}</span>
            </div>

            <Paginated
              items={requests.filter(r => r.status !== "pending")}
              initialLimit={3}
              pageSize={10}
              emptyMessage="История пуста"
              onDeleteHistory={deleteClosedItems}
              getIsHistoryItem={(item) => item.status === "approved" || item.status === "rejected"}
              renderItem={(request) => (
                <div className="competition-card">
                  <div className="competition-card-content">
                    <strong>Заявка #{request.id} (Спортсмен ID: {request.athlete_id})</strong>
                    {request.reason && <p>Причина: {request.reason}</p>}
                    <small>
                      Подана {new Date(request.created_at).toLocaleString("ru-RU")}
                      {request.reviewed_at && ` · Рассмотрена ${new Date(request.reviewed_at).toLocaleString("ru-RU")}`}
                      {request.admin_comment && ` · ${request.admin_comment}`}
                    </small>
                  </div>

                  <span style={{ color: STATUS_COLORS[request.status], fontWeight: 600 }}>
                    {STATUS_LABELS[request.status]}
                  </span>
                </div>
              )}
            />
          </section>

          {/* Список архивированных тренеров (только для админа) */}
          {isAdmin && archivedCoaches.length > 0 && (
            <section className="athletes-section" style={{ marginTop: "2rem" }}>
              <div className="section-heading">
                <h2>Архивированные тренеры</h2>
                <span className="count">{archivedCoaches.length}</span>
              </div>

              <Paginated
                items={archivedCoaches}
                initialLimit={3}
                pageSize={10}
                emptyMessage="Нет архивированных тренеров"
                renderItem={(coach) => (
                  <div className="competition-card" style={{ opacity: 0.7 }}>
                    <div className="competition-card-content">
                      <strong>
                        {coach.last_name} {coach.first_name} {coach.middle_name || ""}
                      </strong>
                      <small style={{ color: "#94A3B8" }}>Архивирован</small>
                    </div>

                    <button
                      className="add-button"
                      onClick={() => unarchiveCoach(coach.id)}
                      style={{ minWidth: "160px" }}
                    >
                      Разархивировать
                    </button>
                  </div>
                )}
              />
            </section>
          )}
        </>
      )}

      <PromptDialog
        isOpen={showUnarchivePrompt}
        title="Разархивировать спортсмена"
        message="Укажите причину разархивирования:"
        placeholder="Например: Возобновление спортивной карьеры"
        defaultValue="Возобновление спортивной карьеры"
        confirmText="Подать заявку"
        cancelText="Отмена"
        onConfirm={(reason) => {
          confirmUnarchive(reason);
        }}
        onCancel={() => {
          setShowUnarchivePrompt(false);
          setUnarchiveAthleteId(null);
        }}
      />
    </main>
  );
}

