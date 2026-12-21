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
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <h1>Создать тренера</h1>

      {error && <div className="global-error">{error}</div>}

      <form onSubmit={handleSubmit} className="athletes-section" style={{ maxWidth: "1200px", margin: "0 auto" }}>
        <div className="competition-card" style={{ display: "flex", flexDirection: "column", gap: "1rem", padding: "2rem" }}>
          <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
            <label>
              Фамилия *
              <input
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                required
              />
            </label>
            <label>
              Имя *
              <input
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                required
              />
            </label>
            <label>
              Отчество
              <input
                value={form.middle_name}
                onChange={(e) => setForm({ ...form, middle_name: e.target.value })}
              />
            </label>
            <label>
              Клуб
              <select
                value={form.club_id}
                onChange={(e) => setForm({ ...form, club_id: e.target.value })}
              >
                <option value="">Не указан</option>
                {clubs.map((club) => (
                  <option key={club.id} value={club.id}>
                    {club.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Логин *
              <input
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                required
                style={{ fontFamily: "monospace" }}
              />
            </label>
            <label>
              Пароль *
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <input
                  type="text"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                  style={{ flex: 1, fontFamily: "monospace" }}
                />
                <button
                  type="button"
                  onClick={generatePassword}
                  className="secondary-button"
                  style={{ whiteSpace: "nowrap" }}
                >
                  Сгенерировать
                </button>
              </div>
            </label>
          </div>

          <div className="form-actions" style={{ marginTop: "1rem" }}>
            <button
              type="submit"
              disabled={creating}
              className="add-button"
              style={{ flex: 1, opacity: creating ? 0.6 : 1 }}
            >
              {creating ? "Создаём..." : "Создать тренера"}
            </button>
            <button
              type="button"
              onClick={() => navigate("/accounts")}
              className="secondary-button"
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
