import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { apiGet, apiSend } from "../api";
import Paginated from "./Paginated";
import TopBar from "./TopBar";
import ConfirmDialog from "./ConfirmDialog";

type Notification = {
  id: number;
  user_id: number;
  type: string;
  title: string;
  message: string | null;
  link: string | null;
  is_read: boolean;
  created_at: string;
};

export default function Notifications() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications, refreshNotifications } = useNotifications();
  const [notifications, setNotifications] = React.useState<Notification[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deleteNotificationId, setDeleteNotificationId] = React.useState<number | null>(null);

  React.useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const data = await apiGet<Notification[]>("/api/v1/notifications");
      setNotifications(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить уведомления.");
    } finally {
      setLoading(false);
    }
  }

  async function markRead(notificationId: number) {
    setError("");
    try {
      await apiSend(`/api/v1/notifications/${notificationId}/read`, "PUT", null);
      await load();
      await refreshNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось отметить как прочитанное.");
    }
  }

  async function openDeleteDialog(notificationId: number) {
    setDeleteNotificationId(notificationId);
    setDeleteDialogOpen(true);
  }

  async function confirmDelete() {
    if (deleteNotificationId === null) return;
    setError("");
    try {
      await apiSend(`/api/v1/notifications/${deleteNotificationId}`, "DELETE", null);
      await load();
      await refreshNotifications();
      setDeleteDialogOpen(false);
      setDeleteNotificationId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось удалить уведомление.");
    }
  }

  async function handleNavigate(notification: Notification) {
    if (!notification.link) return;

    // Отмечаем как прочитанное
    await markRead(notification.id);

    // Переходим по ссылке
    navigate(notification.link);
  }

  async function markReadAll() {
    setError("");
    try {
      const unreadNotifications = notifications.filter((n) => !n.is_read);
      for (const notification of unreadNotifications) {
        await apiSend(`/api/v1/notifications/${notification.id}/read`, "PUT", null);
      }
      await load();
      await refreshNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось отметить уведомления как прочитанные.");
    }
  }

  async function deleteAll() {
    setError("");
    try {
      for (const notification of notifications) {
        await apiSend(`/api/v1/notifications/${notification.id}`, "DELETE", null);
      }
      await load();
      await refreshNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось удалить уведомления.");
    }
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <main className="shell">
      <TopBar
        title="Уведомления"
        subtitle={`${unreadCount} непрочитанных`}
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="welcome">
        <p className="eyebrow">УВЕДОМЛЕНИЯ</p>
        <h1>Центр уведомлений</h1>
        <p>Все уведомления о событиях в системе.</p>
      </section>

      {error && <div className="global-error">{error}</div>}
      {loading && <p>Загружаем...</p>}

      {!loading && (
        <section className="athletes-section">
          <div className="section-heading">
            <h2>Все уведомления</h2>
            <span className="count">{notifications.length}</span>
          </div>

          {notifications.length > 0 && (
            <div style={{ marginBottom: "1.5rem", display: "flex", gap: "0.5rem" }}>
              {unreadCount > 0 ? (
                <button
                  className="add-button"
                  onClick={markReadAll}
                  style={{ fontSize: "0.875rem", padding: "0.5rem 1rem" }}
                >
                  Прочитать все ({unreadCount})
                </button>
              ) : (
                <button
                  className="delete-button"
                  onClick={deleteAll}
                  style={{ fontSize: "0.875rem", padding: "0.5rem 1rem" }}
                >
                  Удалить все
                </button>
              )}
            </div>
          )}

          <Paginated
            items={notifications}
            initialLimit={3}
            pageSize={10}
            emptyMessage="Уведомлений нет"
            renderItem={(notification) => (
              <div
                className="competition-card"
                style={{
                  opacity: notification.is_read ? 0.7 : 1,
                  borderLeft: notification.is_read ? "none" : "4px solid #38BDF8",
                }}
              >
                <div className="competition-card-content">
                  <strong style={{ display: "block", marginBottom: "0.5rem" }}>{notification.title}</strong>
                  {notification.message && <p style={{ margin: "0.5rem 0", color: "#CBD5E1" }}>{notification.message}</p>}
                  <div style={{ display: "flex", gap: "1rem", marginTop: "0.75rem" }}>
                    {notification.link && (
                      <button
                        onClick={() => handleNavigate(notification)}
                        style={{
                          background: "#38BDF8",
                          color: "#0F172A",
                          border: "none",
                          borderRadius: "4px",
                          padding: "0.4rem 0.8rem",
                          cursor: "pointer",
                          fontSize: "0.875rem",
                          fontWeight: 600,
                        }}
                      >
                        Перейти →
                      </button>
                    )}
                  </div>
                  <small style={{ color: "#64748B", marginTop: "0.75rem", display: "block" }}>
                    {new Date(notification.created_at).toLocaleString("ru-RU")}
                  </small>
                </div>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  {!notification.is_read && (
                    <button
                      className="add-button"
                      onClick={() => markRead(notification.id)}
                      style={{ fontSize: "0.75rem", padding: "0.4rem 0.8rem" }}
                    >
                      Прочитано
                    </button>
                  )}
                  <button
                    className="delete-button"
                    onClick={() => openDeleteDialog(notification.id)}
                    style={{ fontSize: "0.75rem", padding: "0.4rem 0.8rem" }}
                  >
                    Удалить
                  </button>
                </div>
              </div>
            )}
          />
        </section>
      )}

      <ConfirmDialog
        isOpen={deleteDialogOpen}
        title="Удалить уведомление"
        message="Удалить это уведомление?"
        confirmText="Удалить"
        cancelText="Отмена"
        isDangerous={true}
        onConfirm={confirmDelete}
        onCancel={() => {
          setDeleteDialogOpen(false);
          setDeleteNotificationId(null);
        }}
      />
    </main>
  );
}
