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
      const response = await fetch(`${getBaseUrl()}/api/v1/users/${accountId}`, {
        method: "DELETE",
        headers: authHeaders(),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || "Не удалось удалить пользователя");
      }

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
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <div className="welcome">
        <h1>Учетные записи</h1>
      </div>

      {error && <div className="global-error">{error}</div>}
      {loading && <p>Загружаем...</p>}

      {!loading && (
        <>
          {isAdmin && (
            <div className="athletes-section">
              <div className="filter-tabs">
                <button
                  className={`filter-tab ${filter === "all" ? "active" : ""}`}
                  onClick={() => setFilter("all")}
                >
                  Все ({accounts.length})
                </button>
                <button
                  className={`filter-tab ${filter === "admin" ? "active" : ""}`}
                  onClick={() => setFilter("admin")}
                >
                  Админы ({accounts.filter((a) => a.role === "admin").length})
                </button>
                <button
                  className={`filter-tab ${filter === "coach" ? "active" : ""}`}
                  onClick={() => setFilter("coach")}
                >
                  Тренеры ({accounts.filter((a) => a.role === "coach").length})
                </button>
                <button
                  className={`filter-tab ${filter === "athlete" ? "active" : ""}`}
                  onClick={() => setFilter("athlete")}
                >
                  Спортсмены ({accounts.filter((a) => a.role === "athlete").length})
                </button>
              </div>
            </div>
          )}

          {/* Поиск */}
          <div className="athletes-section">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по ФИО или логину..."
              className="search-input"
            />
          </div>

          <div className="athletes-section">
            <div className="user-list-table">
              <div className={`user-list-header ${isAdmin ? "" : "coach-view"}`}>
                <div>ФИО</div>
                <div>Логин</div>
                <div>Пароль</div>
                {isAdmin && <div>Роль</div>}
                <div></div>
                <div></div>
              </div>

              {filteredAccounts.length === 0 && (
                <div className="empty-state">
                  <strong>Учетных записей нет</strong>
                  <p>Список пуст.</p>
                </div>
              )}

              {paginatedAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className={`user-list-item ${isAdmin ? "" : "coach-view"}`}
                >
                  <div>
                    <strong className="user-list-name">
                      {acc.last_name} {acc.first_name} {acc.middle_name || ""}
                    </strong>
                    {!acc.is_active && (
                      <span className="user-list-status">Заблокирован</span>
                    )}
                  </div>
                  <div className="user-list-username">
                    {acc.username}
                  </div>
                  <div className="user-list-password">
                    {acc.plain_password}
                  </div>
                  {isAdmin && (
                    <div>
                      <span className="user-list-role">
                        {ROLE_LABELS[acc.role]}
                      </span>
                    </div>
                  )}
                  <div className="user-list-actions">
                    <button
                      className="user-list-action-btn"
                      onClick={() => copyToClipboard(`Логин: ${acc.username}\nПароль: ${acc.plain_password}`)}
                      title="Скопировать логин и пароль"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                      </svg>
                    </button>
                  </div>
                  {isAdmin && (
                    <div className="user-list-actions">
                      <button
                        className="user-list-action-btn user-list-delete-btn"
                        onClick={() => setDeleteConfirm(acc.id)}
                        title="Удалить пользователя"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6"/>
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                          <line x1="10" y1="11" x2="10" y2="17"/>
                          <line x1="14" y1="11" x2="14" y2="17"/>
                        </svg>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Пагинация */}
            {totalPages > 1 && (
              <div className="pagination-controls">
                <button
                  className="pagination-btn"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                >
                  ← Назад
                </button>
                <span className="pagination-info">
                  Страница {currentPage} из {totalPages} · Записей: {filteredAccounts.length}
                </span>
                <button
                  className="pagination-btn"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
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
