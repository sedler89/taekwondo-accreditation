import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useToast } from "../contexts/ToastContext";
import { apiGet, apiSend, getBaseUrl, authHeaders } from "../api";
import TopBar from "./TopBar";
import ConfirmDialog from "./ConfirmDialog";

type UserAccount = {
  id: number;
  username: string;
  plain_password: string;
  role: string;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  is_active: boolean;
  club_id: number | null;
  athlete_id: number | null;
  created_at: string;
};

type CreateUserForm = {
  username: string;
  password: string;
  role: string;
  last_name: string;
  first_name: string;
  middle_name: string;
  club_id: number | null;
};

const ROLE_LABELS: Record<string, string> = {
  admin: "Администратор",
  coach: "Тренер",
  athlete: "Спортсмен",
};

export default function Accounts() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications } = useNotifications();
  const { showToast } = useToast();
  const [accounts, setAccounts] = React.useState<UserAccount[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [filter, setFilter] = React.useState<string>("all");
  const [showCreateForm, setShowCreateForm] = React.useState(false);
  const [showToastNotif, setShowToastNotif] = React.useState(false);
  const [toastMessage, setToastMessage] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [deleteConfirm, setDeleteConfirm] = React.useState<number | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const [form, setForm] = React.useState<CreateUserForm>({
    username: "",
    password: "",
    role: "coach",
    last_name: "",
    first_name: "",
    middle_name: "",
    club_id: null,
  });

  const isAdmin = user?.role === "admin";
  const isCoach = user?.role === "coach";

  // Пагинация
  const [currentPage, setCurrentPage] = React.useState(1);
  const pageSize = 10;

  React.useEffect(() => {
    loadAccounts();
  }, []);

  async function loadAccounts() {
    setLoading(true);
    setError("");
    try {
      const data = await apiGet<UserAccount[]>("/api/v1/users");
      setAccounts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить учетные записи.");
    } finally {
      setLoading(false);
    }
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setCreating(true);

    try {
      await apiSend("/api/v1/auth/register", "POST", {
        username: form.username.trim(),
        password: form.password,
        role: form.role,
        last_name: form.last_name.trim(),
        first_name: form.first_name.trim(),
        middle_name: form.middle_name.trim() || null,
        club_id: form.club_id,
        athlete_id: null,
      });

      setToastMessage(`${ROLE_LABELS[form.role]} успешно создан!`);
      setShowToastNotif(true);
      setShowCreateForm(false);
      setForm({
        username: "",
        password: "",
        role: "coach",
        last_name: "",
        first_name: "",
        middle_name: "",
        club_id: null,
      });
      await loadAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось создать пользователя");
    } finally {
      setCreating(false);
    }
  }

  function generatePassword() {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    let pwd = "";
    for (let i = 0; i < 8; i++) {
      pwd += chars[Math.floor(Math.random() * chars.length)];
    }
    setForm({ ...form, password: pwd });
  }

  const [search, setSearch] = React.useState("");

  const filteredAccounts = accounts.filter((acc) => {
    const matchesRole = filter === "all" || acc.role === filter;
    if (!matchesRole) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      acc.last_name.toLowerCase().includes(q) ||
      acc.first_name.toLowerCase().includes(q) ||
      (acc.middle_name && acc.middle_name.toLowerCase().includes(q)) ||
      acc.username.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.ceil(filteredAccounts.length / pageSize);
  const paginatedAccounts = filteredAccounts.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // Сбрасываем страницу при смене фильтра или поиска
  React.useEffect(() => {
    setCurrentPage(1);
  }, [filter, search]);

  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text);
    showToast("Скопировано в буфер обмена");
  }

  async function deleteAccount(accountId: number) {
    setDeleting(true);
    setError("");
    try {
      console.log("Удаляем пользователя:", accountId);
      const response = await fetch(`${getBaseUrl()}/api/v1/users/${accountId}`, {
        method: "DELETE",
        headers: authHeaders(),
      });

      console.log("Delete response status:", response.status);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.log("Delete error:", errorData);
        throw new Error(errorData.detail || "Не удалось удалить пользователя");
      }

      console.log("Пользователь удален успешно");
      showToast("Пользователь удален");
      setDeleteConfirm(null);
      await loadAccounts();
    } catch (err) {
      console.error("Ошибка удаления:", err);
      setError(err instanceof Error ? err.message : "Ошибка при удалении");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="shell">
      <TopBar
        title="Учетные записи"
        subtitle={isAdmin ? "Все пользователи системы" : "Мои спортсмены"}
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="welcome">
        <p className="eyebrow">УПРАВЛЕНИЕ ДОСТУПОМ</p>
        <h1>Логины и пароли</h1>
        <p>
          {isAdmin && `${accounts.length} учетных записей в системе.`}
          {isCoach && `${accounts.length} спортсменов под вашим управлением.`}
        </p>
      </section>

      {error && <div className="global-error">{error}</div>}
      {loading && <p>Загружаем...</p>}

      {!loading && (
        <>
          {isAdmin && (
            <div className="athletes-section" style={{ marginBottom: "2rem" }}>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button
                  onClick={() => setFilter("all")}
                  style={{
                    padding: "0.5rem 1rem",
                    background: filter === "all" ? "#176b45" : "#e8f1e9",
                    color: filter === "all" ? "#fff" : "#176b45",
                    border: "none",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontWeight: 700,
                    fontSize: "0.875rem",
                  }}
                >
                  Все ({accounts.length})
                </button>
                <button
                  onClick={() => setFilter("admin")}
                  style={{
                    padding: "0.5rem 1rem",
                    background: filter === "admin" ? "#176b45" : "#e8f1e9",
                    color: filter === "admin" ? "#fff" : "#176b45",
                    border: "none",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontWeight: 700,
                    fontSize: "0.875rem",
                  }}
                >
                  Админы ({accounts.filter((a) => a.role === "admin").length})
                </button>
                <button
                  onClick={() => setFilter("coach")}
                  style={{
                    padding: "0.5rem 1rem",
                    background: filter === "coach" ? "#176b45" : "#e8f1e9",
                    color: filter === "coach" ? "#fff" : "#176b45",
                    border: "none",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontWeight: 700,
                    fontSize: "0.875rem",
                  }}
                >
                  Тренеры ({accounts.filter((a) => a.role === "coach").length})
                </button>
                <button
                  onClick={() => setFilter("athlete")}
                  style={{
                    padding: "0.5rem 1rem",
                    background: filter === "athlete" ? "#176b45" : "#e8f1e9",
                    color: filter === "athlete" ? "#fff" : "#176b45",
                    border: "none",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontWeight: 700,
                    fontSize: "0.875rem",
                  }}
                >
                  Спортсмены ({accounts.filter((a) => a.role === "athlete").length})
                </button>
              </div>
            </div>
          )}

          {/* Поиск */}
          <div className="athletes-section" style={{ marginBottom: "1.5rem" }}>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по ФИО или логину..."
              style={{
                width: "100%",
                padding: "0.75rem",
                borderRadius: "8px",
                border: "1px solid #e8ece7",
                background: "#fff",
                color: "#1a2e1c",
                fontSize: "0.95rem",
                boxSizing: "border-box",
              }}
            />
          </div>

          <div className="athletes-section">
            <div style={{
              background: "#fff",
              borderRadius: "16px",
              border: "1px solid #e8ece7",
              overflow: "hidden",
            }}>
              <div style={{
                display: "grid",
                gridTemplateColumns: isAdmin ? "2fr 1.5fr 1.5fr 1fr 80px 80px" : "2fr 1.5fr 1.5fr 80px 80px",
                gap: "1rem",
                padding: "1rem 1.5rem",
                background: "#f6f8f5",
                borderBottom: "1px solid #e8ece7",
                fontWeight: 700,
                fontSize: "0.875rem",
                color: "#465149",
              }}>
                <div>ФИО</div>
                <div>Логин</div>
                <div>Пароль</div>
                {isAdmin && <div>Роль</div>}
                <div></div>
                <div></div>
              </div>

              {filteredAccounts.length === 0 && (
                <div className="empty-state" style={{ margin: "2rem" }}>
                  <strong>Учетных записей нет</strong>
                  <p>Список пуст.</p>
                </div>
              )}

              {paginatedAccounts.map((acc) => (
                <div
                  key={acc.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: isAdmin ? "2fr 1.5fr 1.5fr 1fr 80px 80px" : "2fr 1.5fr 1.5fr 80px 80px",
                    gap: "1rem",
                    padding: "1rem 1.5rem",
                    borderBottom: "1px solid #edf0ec",
                    alignItems: "center",
                  }}
                >
                  <div>
                    <strong style={{ display: "block", marginBottom: "0.25rem" }}>
                      {acc.last_name} {acc.first_name} {acc.middle_name || ""}
                    </strong>
                    {!acc.is_active && (
                      <small style={{ color: "#a82032" }}>Заблокирован</small>
                    )}
                  </div>
                  <div style={{ fontFamily: "monospace", fontSize: "0.9rem" }}>
                    {acc.username}
                  </div>
                  <div style={{ fontFamily: "monospace", fontSize: "0.9rem", color: "#176b45", fontWeight: 600 }}>
                    {acc.plain_password}
                  </div>
                  {isAdmin && (
                    <div>
                      <span style={{
                        padding: "0.25rem 0.6rem",
                        background: "#e8f1e9",
                        color: "#176b45",
                        borderRadius: "6px",
                        fontSize: "0.75rem",
                        fontWeight: 700,
                      }}>
                        {ROLE_LABELS[acc.role]}
                      </span>
                    </div>
                  )}
                  <div>
                    <button
                      onClick={() => copyToClipboard(`Логин: ${acc.username}\nПароль: ${acc.plain_password}`)}
                      style={{
                        padding: "0.4rem 0.6rem",
                        background: "#e8f1e9",
                        color: "#176b45",
                        border: "none",
                        borderRadius: "6px",
                        cursor: "pointer",
                        fontSize: "1.2rem",
                      }}
                      title="Скопировать логин и пароль"
                    >
                      📋
                    </button>
                  </div>
                  {isAdmin && (
                    <div>
                      <button
                        onClick={() => {
                          console.log("Клик на удаление, accountId:", acc.id);
                          setDeleteConfirm(acc.id);
                        }}
                        style={{
                          padding: "0.4rem 0.6rem",
                          background: "#fee2e2",
                          color: "#a82032",
                          border: "none",
                          borderRadius: "6px",
                          cursor: "pointer",
                          fontSize: "1.2rem",
                        }}
                        title="Удалить пользователя"
                      >
                        🗑️
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Пагинация */}
            {totalPages > 1 && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", marginTop: "1.5rem" }}>
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  style={{
                    padding: "0.5rem 1rem",
                    background: currentPage === 1 ? "#e8ece7" : "#176b45",
                    color: currentPage === 1 ? "#94A3B8" : "#fff",
                    border: "none",
                    borderRadius: "6px",
                    cursor: currentPage === 1 ? "not-allowed" : "pointer",
                    fontWeight: 600,
                  }}
                >
                  ← Назад
                </button>
                <span style={{ color: "#465149", fontSize: "0.9rem", padding: "0 0.5rem" }}>
                  Страница {currentPage} из {totalPages} · Записей: {filteredAccounts.length}
                </span>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  style={{
                    padding: "0.5rem 1rem",
                    background: currentPage === totalPages ? "#e8ece7" : "#176b45",
                    color: currentPage === totalPages ? "#94A3B8" : "#fff",
                    border: "none",
                    borderRadius: "6px",
                    cursor: currentPage === totalPages ? "not-allowed" : "pointer",
                    fontWeight: 600,
                  }}
                >
                  Вперёд →
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {deleteConfirm !== null && (
        <ConfirmDialog
          isOpen={deleteConfirm !== null}
          title="Удалить пользователя"
          message={`Вы уверены? Пользователь ${accounts.find(a => a.id === deleteConfirm)?.last_name} ${accounts.find(a => a.id === deleteConfirm)?.first_name} и все его данные будут окончательно удалены из системы.`}
          confirmText="Да, удалить"
          cancelText="Отмена"
          onConfirm={() => deleteAccount(deleteConfirm)}
          onCancel={() => setDeleteConfirm(null)}
          isDangerous={true}
        />
      )}
    </main>
  );
}
