import React from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useToast } from "../contexts/ToastContext";
import { getBaseUrl, fileUrl as photoUrl, authHeaders, removeFromAllSearchHistories } from "../api";
import CropPhoto from "../CropPhoto";
import TopBar from "./TopBar";

type AthleteForm = {
  last_name: string;
  first_name: string;
  middle_name: string;
  birth_date: string;
  gender: string;
  sport_rank: string;
  belt: string;
};

type BeltGrade = { id: number; name: string };
type SportRank = { id: number; name: string };

const emptyForm: AthleteForm = {
  last_name: "",
  first_name: "",
  middle_name: "",
  birth_date: "",
  gender: "male",
  sport_rank: "",
  belt: "",
};

export default function EditAthlete() {
  const { athleteId } = useParams<{ athleteId: string }>();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications } = useNotifications();
  const { showToast } = useToast();

  const [form, setForm] = React.useState<AthleteForm>(emptyForm);
  const [photoFile, setPhotoFile] = React.useState<string | null>(null);
  const [currentPhotoPath, setCurrentPhotoPath] = React.useState<string>("");
  const [cropImageUrl, setCropImageUrl] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState("");

  const [belts, setBelts] = React.useState<BeltGrade[]>([]);
  const [ranks, setRanks] = React.useState<SportRank[]>([]);

  const isAdmin = user?.role === "admin";
  const isCoach = user?.role === "coach";

  React.useEffect(() => {
    loadAthleteAndReferences();
  }, [athleteId]);

  async function loadAthleteAndReferences() {
    setLoading(true);
    setError("");
    try {
      const headers = authHeaders();

      const [athleteRes, beltsRes, ranksRes] = await Promise.all([
        fetch(`${getBaseUrl()}/api/v1/athletes/${athleteId}`, { headers }),
        fetch(`${getBaseUrl()}/api/v1/belt-grades`, { headers }),
        fetch(`${getBaseUrl()}/api/v1/sport-ranks`, { headers }),
      ]);

      if (!athleteRes.ok) throw new Error("Не удалось загрузить спортсмена");
      if (!beltsRes.ok) throw new Error("Не удалось загрузить справочники");
      if (!ranksRes.ok) throw new Error("Не удалось загрузить справочники");

      const athlete = await athleteRes.json();
      const beltsData = await beltsRes.json();
      const ranksData = await ranksRes.json();

      setBelts(beltsData);
      setRanks(ranksData);

      setForm({
        last_name: athlete.last_name || "",
        first_name: athlete.first_name || "",
        middle_name: athlete.middle_name || "",
        birth_date: athlete.birth_date || "",
        gender: athlete.gender || "male",
        sport_rank: athlete.sport_rank || "",
        belt: athlete.belt || "",
      });
      setCurrentPhotoPath(athlete.photo_path || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить данные");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const headers = authHeaders();
      const formData = new FormData();

      formData.append("last_name", form.last_name.trim());
      formData.append("first_name", form.first_name.trim());
      formData.append("middle_name", form.middle_name.trim());
      formData.append("birth_date", form.birth_date);
      formData.append("gender", form.gender);
      formData.append("sport_rank", form.sport_rank);
      formData.append("belt", form.belt);

      if (photoFile) {
        const blob = await fetch(photoFile).then((r) => r.blob());
        formData.append("photo", blob, "photo.jpg");
      }

      const response = await fetch(`${getBaseUrl()}/api/v1/athletes/${athleteId}`, {
        method: "PUT",
        headers,
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Не удалось сохранить изменения");
      }

      // Удаляем из истории поиска всех пользователей
      if (athleteId) {
        removeFromAllSearchHistories(Number(athleteId), "athlete");
      }

      // Показываем уведомление в зависимости от роли
      if (isCoach) {
        showToast("Изменения отправлены на модерацию");
      } else {
        showToast("Изменения сохранены");
      }

      // Даём время на отображение toast перед переходом
      setTimeout(() => {
        navigate(`/profile/athlete/${athleteId}`);
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить изменения");
    } finally {
      setSubmitting(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) setCropImageUrl(URL.createObjectURL(file));
  }

  if (loading) {
    return (
      <main className="shell">
        <TopBar title="Редактирование спортсмена" subtitle="Загрузка..." showBackButton={true} unreadNotifications={unreadNotifications} />
        <p>Загружаем...</p>
      </main>
    );
  }

  return (
    <main className="shell">
      <TopBar
        title="Редактирование спортсмена"
        subtitle={`${form.last_name} ${form.first_name}`}
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="welcome">
        <p className="eyebrow">РЕДАКТИРОВАНИЕ</p>
        <h1>Изменить карточку спортсмена</h1>
        <p>Внесите необходимые изменения в данные спортсмена</p>
      </section>

      {error && <div className="global-error">{error}</div>}

      <form onSubmit={handleSubmit} className="athletes-section">
        <div className="competition-card">
          <h3 style={{ marginBottom: "1rem" }}>Личные данные</h3>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
              <label htmlFor="last_name" style={{ fontSize: "0.875rem", color: "#94A3B8" }}>Фамилия</label>
              <input
                id="last_name"
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                required
                style={{
                  padding: "0.65rem",
                  borderRadius: "4px",
                  border: "1px solid #334155",
                  background: "#0F172A",
                  color: "#F8FAFC",
                }}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
              <label htmlFor="first_name" style={{ fontSize: "0.875rem", color: "#94A3B8" }}>Имя</label>
              <input
                id="first_name"
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                required
                style={{
                  padding: "0.65rem",
                  borderRadius: "4px",
                  border: "1px solid #334155",
                  background: "#0F172A",
                  color: "#F8FAFC",
                }}
              />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
              <label htmlFor="middle_name" style={{ fontSize: "0.875rem", color: "#94A3B8" }}>Отчество</label>
              <input
                id="middle_name"
                value={form.middle_name}
                onChange={(e) => setForm({ ...form, middle_name: e.target.value })}
                style={{
                  padding: "0.65rem",
                  borderRadius: "4px",
                  border: "1px solid #334155",
                  background: "#0F172A",
                  color: "#F8FAFC",
                }}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
              <label htmlFor="birth_date" style={{ fontSize: "0.875rem", color: "#94A3B8" }}>Дата рождения</label>
              <input
                id="birth_date"
                type="date"
                value={form.birth_date}
                onChange={(e) => setForm({ ...form, birth_date: e.target.value })}
                required
                style={{
                  padding: "0.65rem",
                  borderRadius: "4px",
                  border: "1px solid #334155",
                  background: "#0F172A",
                  color: "#F8FAFC",
                }}
              />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
              <label htmlFor="gender" style={{ fontSize: "0.875rem", color: "#94A3B8" }}>Пол</label>
              <select
                id="gender"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                required
                style={{
                  padding: "0.65rem",
                  borderRadius: "4px",
                  border: "1px solid #334155",
                  background: "#0F172A",
                  color: "#F8FAFC",
                }}
              >
                <option value="male">Мужской</option>
                <option value="female">Женский</option>
              </select>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
              <label htmlFor="belt" style={{ fontSize: "0.875rem", color: "#94A3B8" }}>Пояс</label>
              <select
                id="belt"
                value={form.belt}
                onChange={(e) => setForm({ ...form, belt: e.target.value })}
                required
                style={{
                  padding: "0.65rem",
                  borderRadius: "4px",
                  border: "1px solid #334155",
                  background: "#0F172A",
                  color: "#F8FAFC",
                }}
              >
                <option value="">Выберите пояс</option>
                {belts.map((b) => (
                  <option key={b.id} value={b.name}>{b.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem", marginBottom: "1rem" }}>
            <label htmlFor="sport_rank" style={{ fontSize: "0.875rem", color: "#94A3B8" }}>Спортивный разряд</label>
            <select
              id="sport_rank"
              value={form.sport_rank}
              onChange={(e) => setForm({ ...form, sport_rank: e.target.value })}
              style={{
                padding: "0.65rem",
                borderRadius: "4px",
                border: "1px solid #334155",
                background: "#0F172A",
                color: "#F8FAFC",
              }}
            >
              <option value="">Не указан</option>
              {ranks.map((r) => (
                <option key={r.id} value={r.name}>{r.name}</option>
              ))}
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "1rem" }}>
            <label style={{ fontSize: "0.875rem", color: "#94A3B8" }}>Фотография</label>
            {(photoFile || currentPhotoPath) && (
              <img
                src={photoFile || photoUrl(currentPhotoPath)}
                alt="Фото"
                style={{
                  width: "120px",
                  height: "120px",
                  objectFit: "cover",
                  borderRadius: "8px",
                  border: "1px solid #334155",
                }}
              />
            )}
            <input
              type="file"
              id="photo-input-edit"
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => (document.getElementById("photo-input-edit") as HTMLInputElement)?.click()}
              style={{
                padding: "0.5rem 1rem",
                background: "#1E293B",
                color: "#94A3B8",
                border: "1px solid #334155",
                borderRadius: "6px",
                cursor: "pointer",
                fontSize: "0.875rem",
                width: "fit-content",
              }}
            >
              Выбрать фото
            </button>
          </div>

          <div style={{ display: "flex", gap: "0.75rem", marginTop: "1.5rem" }}>
            <button
              type="submit"
              disabled={submitting}
              style={{
                padding: "0.75rem 1.5rem",
                background: "#4ADE80",
                color: "#0F172A",
                border: "none",
                borderRadius: "8px",
                cursor: submitting ? "not-allowed" : "pointer",
                fontWeight: 600,
                opacity: submitting ? 0.6 : 1,
              }}
            >
              {submitting ? "Сохраняем..." : "Сохранить изменения"}
            </button>
            <button
              type="button"
              onClick={() => navigate(-1)}
              style={{
                padding: "0.75rem 1.5rem",
                background: "#334155",
                color: "#F8FAFC",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              Отмена
            </button>
          </div>
        </div>
      </form>

      {cropImageUrl && (
        <CropPhoto
          image={cropImageUrl}
          onCancel={() => {
            URL.revokeObjectURL(cropImageUrl);
            setCropImageUrl("");
          }}
          onConfirm={(file) => {
            const reader = new FileReader();
            reader.onload = () => setPhotoFile(reader.result as string);
            reader.readAsDataURL(file);
            URL.revokeObjectURL(cropImageUrl);
            setCropImageUrl("");
          }}
        />
      )}
    </main>
  );
}
