import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { apiGet, apiSend, filterOldRecords } from "../api";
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
  read_at: string | null;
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
      // Автоматически удаляем только прочитанные уведомления старше месяца с момента прочтения
      const readNotifs = data.filter(n => n.is_read);
      const filtered = filterOldRecords(readNotifs, "read_at");
      const unreadNotifs = data.filter(n => !n.is_read);
      setNotifications([...unreadNotifs, ...filtered]);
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
      await apiSend("/api/v1/notifications/bulk/read", "PUT", {});
      await load();
      await refreshNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось отметить уведомления как прочитанные.");
    }
  }

  async function deleteAll() {
    setError("");
    try {
      await apiSend("/api/v1/notifications/bulk", "DELETE", {});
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
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <div className="welcome"><h1>Уведомления</h1></div>

      {error && <div className="global-error">{error}</div>}
      {loading && <p>Загружаем...</p>}

      {!loading && (
        <section className="athletes-section">
          <div className="section-heading">
            <h2>Все уведомления</h2>
            <span className="count">{notifications.length}</span>
          </div>

          {notifications.length > 0 && (
            <div className="notifications-actions">
              {unreadCount > 0 ? (
                <button
                  className="add-button notifications-action-btn"
                  onClick={markReadAll}
                >
                  Прочитать все ({unreadCount})
                </button>
              ) : (
                <button
                  className="delete-button notifications-action-btn"
                  onClick={deleteAll}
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
                className="competition-card notification-card"
                style={{
                  opacity: notification.is_read ? 0.7 : 1,
                }}
              >
                <div className="competition-card-content">
                  <strong className="notification-title">{notification.title}</strong>
                  {notification.message && <p className="notification-message">{notification.message}</p>}
                  <div className="notification-actions">
                    {notification.link && (
                      <button
                        onClick={() => handleNavigate(notification)}
                        className="notification-link-btn"
                      >
                        Перейти →
                      </button>
                    )}
                  </div>
                  <small className="notification-date">
                    {new Date(notification.created_at).toLocaleString("ru-RU")}
                  </small>
                </div>
                <div className="notification-btn-group">
                  {!notification.is_read && (
                    <button
                      className="add-button notification-btn"
                      onClick={() => markRead(notification.id)}
                    >
                      Прочитано
                    </button>
                  )}
                  <button
                    className="delete-button notification-btn"
                    onClick={() => openDeleteDialog(notification.id)}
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
