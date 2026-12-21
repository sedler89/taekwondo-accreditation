import React from "react";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useToast } from "../contexts/ToastContext";
import { getBaseUrl, authHeaders } from "../api";
import TopBar from "./TopBar";

type User = {
  id: number;
  username: string;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  role: string;
  is_active: boolean;
};

export default function AdminUsers() {
  const { user } = useAuth();
  const { unreadNotifications } = useNotifications();
  const { showToast } = useToast();
  const [users, setUsers] = React.useState<User[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [deleting, setDeleting] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (user?.role !== "admin") return;
    loadUsers();
  }, [user]);

  async function loadUsers() {
    setLoading(true);
    try {
      const response = await fetch(`${getBaseUrl()}/api/v1/admin/all-users`, {
        headers: authHeaders(),
      });
      if (response.ok) {
        const data = await response.json();
        setUsers(data);
      }
    } catch (err) {
      console.error("Ошибка загрузки пользователей:", err);
      showToast("Ошибка загрузки пользователей");
    } finally {
      setLoading(false);
    }
  }

  const filteredUsers = React.useMemo(() => {
    if (!search.trim()) return users;
    const q = search.toLowerCase();
    return users.filter(
      (u) =>
        u.last_name.toLowerCase().includes(q) ||
        u.first_name.toLowerCase().includes(q) ||
        (u.middle_name && u.middle_name.toLowerCase().includes(q)) ||
        u.username.toLowerCase().includes(q)
    );
  }, [users, search]);

  async function deleteUser(userId: number) {
    if (!confirm("Точно удалить этого пользователя?")) return;

    setDeleting(userId);
    try {
      const response = await fetch(`${getBaseUrl()}/api/v1/users/${userId}`, {
        method: "DELETE",
        headers: authHeaders(),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.detail || "Ошибка удаления");
      }

      showToast("Пользователь удален");
      setUsers(users.filter((u) => u.id !== userId));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Ошибка удаления");
    } finally {
      setDeleting(null);
    }
  }

  if (user?.role !== "admin") {
    return (
      <main className="shell">
        <div className="global-error">Только администратор может просмотреть эту страницу</div>
      </main>
    );
  }

  return (
    <main className="shell">
      <TopBar
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <div className="welcome">
        <h1>Все учетные записи</h1>
      </div>

      <section className="athletes-section">
        <div className="section-heading">
          <h2>Пользователи системы</h2>
          <span className="count">{filteredUsers.length}</span>
        </div>

        <div style={{ marginBottom: "1.5rem" }}>
          <input
            type="text"
            className="members-search"
            placeholder="Поиск по ФИО или логину..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <p className="club-detail-loading">Загружаем...</p>
        ) : filteredUsers.length === 0 ? (
          <div className="empty-state">
            <strong>Пользователей не найдено</strong>
          </div>
        ) : (
          <div className="request-card-list">
            {filteredUsers.map((u) => (
              <div className="competition-card request-card" key={u.id}>
                <div className="request-card-content">
                  <div className="request-card-title">
                    {u.last_name} {u.first_name} {u.middle_name || ""}
                  </div>
                  <div className="member-username" style={{ fontSize: "0.875rem" }}>
                    @{u.username} · {u.role === "admin" ? "Администратор" : u.role === "coach" ? "Тренер" : "Спортсмен"}
                  </div>
                </div>
                <button
                  onClick={() => deleteUser(u.id)}
                  disabled={deleting === u.id}
                  className="delete-button notification-btn"
                  style={{ opacity: deleting === u.id ? 0.6 : 1 }}
                >
                  {deleting === u.id ? "Удаляем..." : "Удалить"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

