import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { getBaseUrl, authHeaders } from "../api";
import TopBar from "./TopBar";
import Toast from "./Toast";

type Club = {
  id: number;
  name: string;
};

type CoachForm = {
  username: string;
  password: string;
  last_name: string;
  first_name: string;
  middle_name: string;
  club_id: string;
  birth_date: string;
  gender: string;
  belt: string;
  sport_rank: string;
  description: string;
};

export default function CreateCoach() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications } = useNotifications();
  const [form, setForm] = React.useState<CoachForm>({
    username: "",
    password: "",
    last_name: "",
    first_name: "",
    middle_name: "",
    club_id: "",
    birth_date: "",
    gender: "male",
    belt: "Белый пояс",
    sport_rank: "",
    description: "",
  });
  const [clubs, setClubs] = React.useState<Club[]>([]);
  const [creating, setCreating] = React.useState(false);
  const [error, setError] = React.useState("");
  const [showToast, setShowToast] = React.useState(false);

  React.useEffect(() => {
    if (user?.role !== "admin") {
      navigate("/dashboard");
      return;
    }

    async function loadClubs() {
      try {
        const response = await fetch(`${getBaseUrl()}/api/v1/clubs`);
        if (response.ok) {
          const data = await response.json();
          setClubs(data);
        }
      } catch {
        // Игнорируем ошибку загрузки клубов
      }
    }

    loadClubs();
  }, [user, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!form.username.trim()) {
      setError("Укажите логин");
      return;
    }
    if (!form.password.trim()) {
      setError("Укажите пароль");
      return;
    }
    if (!form.last_name.trim() || !form.first_name.trim()) {
      setError("Заполните ФИО");
      return;
    }

    setCreating(true);

    try {
      const headers = authHeaders();
      const formData = new FormData();
      formData.append("username", form.username.trim());
      formData.append("password", form.password.trim());
      formData.append("role", "coach");
      formData.append("last_name", form.last_name.trim());
      formData.append("first_name", form.first_name.trim());
      formData.append("middle_name", form.middle_name.trim());
      formData.append("club_id", form.club_id);

      const response = await fetch(`${getBaseUrl()}/api/v1/auth/register`, {
        method: "POST",
        headers: { ...headers },
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || "Не удалось создать тренера");
      }

      setShowToast(true);
      setTimeout(() => {
        navigate("/accounts");
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось создать тренера");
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

  return (
    <main className="shell">
      <TopBar
        title="Создать тренера"
        subtitle="Новая учётная запись тренера"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="welcome">
        <p className="eyebrow">УПРАВЛЕНИЕ ДОСТУПОМ</p>
        <h1>Создать тренера</h1>
        <p>Заполните данные для новой учётной записи тренера.</p>
      </section>

      {error && <div className="global-error">{error}</div>}

      <form onSubmit={handleSubmit} className="athletes-section">
        <div className="competition-card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div>
            <label htmlFor="last_name" style={{ fontSize: "0.875rem", color: "#64748B", display: "block", marginBottom: "0.25rem" }}>
              Фамилия *
            </label>
            <input
              id="last_name"
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              required
              style={{
                padding: "0.65rem",
                borderRadius: "4px",
                border: "1px solid #CBD5E1",
                width: "100%",
                fontSize: "0.95rem",
              }}
            />
          </div>

          <div>
            <label htmlFor="first_name" style={{ fontSize: "0.875rem", color: "#64748B", display: "block", marginBottom: "0.25rem" }}>
              Имя *
            </label>
            <input
              id="first_name"
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              required
              style={{
                padding: "0.65rem",
                borderRadius: "4px",
                border: "1px solid #CBD5E1",
                width: "100%",
                fontSize: "0.95rem",
              }}
            />
          </div>

          <div>
            <label htmlFor="middle_name" style={{ fontSize: "0.875rem", color: "#64748B", display: "block", marginBottom: "0.25rem" }}>
              Отчество
            </label>
            <input
              id="middle_name"
              value={form.middle_name}
              onChange={(e) => setForm({ ...form, middle_name: e.target.value })}
              style={{
                padding: "0.65rem",
                borderRadius: "4px",
                border: "1px solid #CBD5E1",
                width: "100%",
                fontSize: "0.95rem",
              }}
            />
          </div>

          <div>
            <label htmlFor="club_id" style={{ fontSize: "0.875rem", color: "#64748B", display: "block", marginBottom: "0.25rem" }}>
              Клуб
            </label>
            <select
              id="club_id"
              value={form.club_id}
              onChange={(e) => setForm({ ...form, club_id: e.target.value })}
              style={{
                padding: "0.65rem",
                borderRadius: "4px",
                border: "1px solid #CBD5E1",
                width: "100%",
                fontSize: "0.95rem",
              }}
            >
              <option value="">Не указан</option>
              {clubs.map((club) => (
                <option key={club.id} value={club.id}>
                  {club.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="username" style={{ fontSize: "0.875rem", color: "#64748B", display: "block", marginBottom: "0.25rem" }}>
              Логин *
            </label>
            <input
              id="username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              required
              style={{
                padding: "0.65rem",
                borderRadius: "4px",
                border: "1px solid #CBD5E1",
                width: "100%",
                fontSize: "0.95rem",
                fontFamily: "monospace",
              }}
            />
          </div>

          <div>
            <label htmlFor="password" style={{ fontSize: "0.875rem", color: "#64748B", display: "block", marginBottom: "0.25rem" }}>
              Пароль *
            </label>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <input
                id="password"
                type="text"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
                style={{
                  flex: 1,
                  padding: "0.65rem",
                  borderRadius: "4px",
                  border: "1px solid #CBD5E1",
                  fontSize: "0.95rem",
                  fontFamily: "monospace",
                }}
              />
              <button
                type="button"
                onClick={generatePassword}
                style={{
                  padding: "0.65rem 1rem",
                  background: "#E2E8F0",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "0.875rem",
                }}
              >
                Сгенерировать
              </button>
            </div>
          </div>

          <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
            <button
              type="submit"
              disabled={creating}
              style={{
                flex: 1,
                padding: "0.75rem",
                background: "#10B981",
                color: "#fff",
                border: "none",
                borderRadius: "4px",
                cursor: creating ? "not-allowed" : "pointer",
                fontSize: "0.95rem",
                fontWeight: 600,
                opacity: creating ? 0.6 : 1,
              }}
            >
              {creating ? "Создаём..." : "Создать тренера"}
            </button>
            <button
              type="button"
              onClick={() => navigate("/accounts")}
              style={{
                padding: "0.75rem 1.5rem",
                background: "#E2E8F0",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
                fontSize: "0.95rem",
              }}
            >
              Отмена
            </button>
          </div>
        </div>
      </form>

      {showToast && <Toast message="Тренер успешно создан!" onClose={() => setShowToast(false)} />}
    </main>
  );
}
