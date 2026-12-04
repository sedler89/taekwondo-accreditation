import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useToast } from "../contexts/ToastContext";
import { apiGet, apiSend } from "../api";
import Toast from "./Toast";
import Paginated from "./Paginated";
import TopBar from "./TopBar";

type PasswordResetRequest = {
  id: number;
  user_id: number;
  status: string;
  message: string | null;
  admin_comment: string | null;
  reviewed_by_id: number | null;
  reviewed_at: string | null;
  created_at: string;
  new_password?: string;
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

export default function PasswordResetRequests() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications } = useNotifications();
  const { showToast } = useToast();
  const [requests, setRequests] = React.useState<PasswordResetRequest[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [showPassword, setShowPassword] = React.useState<number | null>(null);
  const [reviewingRequestId, setReviewingRequestId] = React.useState<number | null>(null);
  const [newPassword, setNewPassword] = React.useState("");
  const [showToastMessage, setShowToastMessage] = React.useState(false);
  const [toastMessage, setToastMessage] = React.useState("");

  const isAdmin = user?.role === "admin";
  const isCoach = user?.role === "coach";
  const isAthlete = user?.role === "athlete";

  // Форма создания заявки
  const [message, setMessage] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const data = await apiGet<PasswordResetRequest[]>("/api/v1/password-reset-requests");
      setRequests(data);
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
      await apiSend<PasswordResetRequest>("/api/v1/password-reset-requests", "POST", {
        message: message.trim() || null,
      });
      setMessage("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось отправить заявку.");
    } finally {
      setSubmitting(false);
    }
  }

  function generatePassword() {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    let pwd = "";
    for (let i = 0; i < 8; i++) {
      pwd += chars[Math.floor(Math.random() * chars.length)];
    }
    setNewPassword(pwd);
  }

  async function approve(requestId: number) {
    if (!newPassword || newPassword.length < 6) {
      setError("Введите новый пароль (не менее 6 символов)");
      return;
    }

    setError("");
    try {
      const result = await apiSend<PasswordResetRequest>(
        `/api/v1/password-reset-requests/${requestId}`,
        "PUT",
        {
          status: "approved",
          new_password: newPassword,
        }
      );

      setToastMessage(`Новый пароль: ${newPassword}\n\nСкопируйте его и передайте пользователю!`);
      setShowToastMessage(true);
      setReviewingRequestId(null);
      setNewPassword("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить решение.");
    }
  }

  async function reject(requestId: number) {
    setError("");
    try {
      await apiSend<PasswordResetRequest>(
        `/api/v1/password-reset-requests/${requestId}`,
        "PUT",
        {
          status: "rejected",
        }
      );

      await load();
      setReviewingRequestId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось отклонить заявку.");
    }
  }

  async function deleteClosedItems(itemsToDelete: PasswordResetRequest[]) {
    setError("");
    try {
      for (const item of itemsToDelete) {
        await apiSend(`/api/v1/password-reset-requests/${item.id}`, "DELETE", {});
      }
      showToast(`${itemsToDelete.length} ${itemsToDelete.length === 1 ? 'запись' : 'записей'} удалено`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось удалить историю.");
    }
  }

  const myPendingRequest = requests.find(
    (r) => r.user_id === user?.id && r.status === "pending"
  );

  return (
    <main className="shell">
      <TopBar
        title="Восстановление пароля"
        subtitle="Заявки на сброс пароля"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="welcome">
        <p className="eyebrow">БЕЗОПАСНОСТЬ</p>
        <h1>Восстановление пароля</h1>
        <p>
          {isAdmin && `${requests.length} заявок на рассмотрении.`}
          {(isCoach || isAthlete) && "Если вы забыли пароль, подайте заявку администратору."}
        </p>
      </section>

      {error && <div className="global-error">{error}</div>}
      {loading && <p>Загружаем...</p>}

      {!loading && (
        <>
          {/* Форма создания заявки (для coach и athlete) */}
          {(isCoach || isAthlete) && (
            <section className="athletes-section" style={{ marginBottom: "2rem" }}>
              <div className="section-heading">
                <h2>Подать заявку на восстановление</h2>
              </div>

              {myPendingRequest ? (
                <div className="competition-card">
                  <div className="competition-card-content">
                    <strong>Заявка на рассмотрении</strong>
                    <span>Статус: {STATUS_LABELS.pending}</span>
                    {myPendingRequest.message && <p>{myPendingRequest.message}</p>}
                    <small>Подана {new Date(myPendingRequest.created_at).toLocaleString("ru-RU")}</small>
                  </div>
                  <span style={{ color: STATUS_COLORS.pending, fontWeight: 600 }}>
                    {STATUS_LABELS.pending}
                  </span>
                </div>
              ) : (
                <form className="competition-card" onSubmit={createRequest}>
                  <div className="form-grid">
                    <label className="full-width">
                      Причина восстановления (необязательно)
                      <input
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Например: забыл пароль"
                      />
                    </label>
                  </div>
                  <div className="form-actions" style={{ marginTop: "1rem" }}>
                    <button className="add-button" type="submit" disabled={submitting}>
                      {submitting ? "Отправляем..." : "Подать заявку"}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          {/* Заявки на рассмотрении */}
          <section className="athletes-section">
            <div className="section-heading">
              <h2>Заявки на рассмотрении</h2>
              <span className="count">{requests.filter(r => r.status === "pending").length}</span>
            </div>

            <Paginated
              items={requests.filter(r => r.status === "pending")}
              initialLimit={3}
              pageSize={10}
              emptyMessage="Заявок нет"
              renderItem={(request) => (
                <div className="competition-card" key={request.id}>
                  <div className="competition-card-content">
                    <strong>Заявка #{request.id}</strong>
                    {request.message && <p>{request.message}</p>}
                    <small>
                      Подана {new Date(request.created_at).toLocaleString("ru-RU")}
                    </small>
                  </div>

                  {reviewingRequestId === request.id ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", minWidth: "280px" }}>
                      <label style={{ color: "#CBD5E1", fontSize: "0.875rem" }}>
                        Новый пароль *
                        <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.5rem" }}>
                          <input
                            type="text"
                            placeholder="Не менее 6 символов"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            style={{
                              flex: 1,
                              padding: "0.5rem",
                              borderRadius: "4px",
                              border: "1px solid #334155",
                              background: "#0F172A",
                              color: "#F8FAFC",
                            }}
                          />
                          <button
                            onClick={generatePassword}
                            style={{
                              padding: "0.5rem 0.75rem",
                              background: "#1E293B",
                              color: "#F8FAFC",
                              border: "none",
                              borderRadius: "4px",
                              cursor: "pointer",
                              fontSize: "0.75rem",
                              whiteSpace: "nowrap",
                            }}
                          >
                            Авто
                          </button>
                        </div>
                      </label>
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <button
                          className="add-button"
                          style={{ flex: 1 }}
                          onClick={() => approve(request.id)}
                        >
                          Одобрить
                        </button>
                        <button
                          className="delete-button"
                          style={{ flex: 1 }}
                          onClick={() => reject(request.id)}
                        >
                          Отклонить
                        </button>
                      </div>
                      <button
                        className="secondary-button"
                        onClick={() => {
                          setReviewingRequestId(null);
                          setNewPassword("");
                        }}
                      >
                        Отмена
                      </button>
                    </div>
                  ) : (
                    <button
                      className="edit-button"
                      onClick={() => setReviewingRequestId(request.id)}
                    >
                      Рассмотреть
                    </button>
                  )}
                </div>
              )}
            />
          </section>

          {/* История */}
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
                <div className="competition-card" key={request.id}>
                  <div className="competition-card-content">
                    <strong>Заявка #{request.id}</strong>
                    {request.message && <p>{request.message}</p>}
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
        </>
      )}

      {showToastMessage && (
        <Toast
          message={toastMessage}
          onClose={() => setShowToastMessage(false)}
        />
      )}
    </main>
  );
}
