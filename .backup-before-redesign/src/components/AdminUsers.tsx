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
        title="Все учетные записи"
        subtitle="Управление пользователями"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="athletes-section">
        <div className="section-heading">
          <h2>Пользователи системы</h2>
          <span className="count">{filteredUsers.length}</span>
        </div>

        <div style={{ marginBottom: "1.5rem" }}>
          <input
            type="text"
            placeholder="Поиск по ФИО или логину..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              width: "100%",
              padding: "0.75rem",
              borderRadius: "6px",
              border: "1px solid #334155",
              background: "#0F172A",
              color: "#F8FAFC",
              fontSize: "0.95rem",
            }}
          />
        </div>

        {loading ? (
          <p>Загружаем...</p>
        ) : filteredUsers.length === 0 ? (
          <div className="empty-state">
            <strong>Пользователей не найдено</strong>
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.75rem",
            }}
          >
            {filteredUsers.map((u) => (
              <div
                key={u.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "1rem",
                  background: "#1E293B",
                  border: "1px solid #334155",
                  borderRadius: "8px",
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, color: "#F8FAFC" }}>
                    {u.last_name} {u.first_name} {u.middle_name || ""}
                  </div>
                  <div style={{ fontSize: "0.875rem", color: "#94A3B8" }}>
                    @{u.username} · {u.role === "admin" ? "Администратор" : u.role === "coach" ? "Тренер" : "Спортсмен"}
                  </div>
                </div>
                <button
                  onClick={() => deleteUser(u.id)}
                  disabled={deleting === u.id}
                  style={{
                    padding: "0.5rem 1rem",
                    background: "#DC2626",
                    color: "#F8FAFC",
                    border: "none",
                    borderRadius: "4px",
                    cursor: "pointer",
                    fontSize: "0.875rem",
                    opacity: deleting === u.id ? 0.6 : 1,
                  }}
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

