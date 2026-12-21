import React from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useToast } from "../contexts/ToastContext";
import { getBaseUrl, fileUrl as photoUrl, authHeaders } from "../api";
import CropPhoto from "../CropPhoto";
import TopBar from "./TopBar";
import PromptDialog from "./PromptDialog";

type CoachData = {
  id: number;
  username: string;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  photo_path: string | null;
  club_id: number | null;
  birth_date: string | null;
  gender: string | null;
  belt: string | null;
  sport_rank: string | null;
  description: string | null;
};

type Club = {
  id: number;
  name: string;
};

type CoachForm = {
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

export default function EditCoach() {
  const { coachId } = useParams<{ coachId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications } = useNotifications();
  const { showToast } = useToast();

  const [card, setCard] = React.useState<CoachData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [editing, setEditing] = React.useState(false);
  const [form, setForm] = React.useState<CoachForm>({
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
  const [photoFile, setPhotoFile] = React.useState<string | null>(null);
  const [currentPhotoPath, setCurrentPhotoPath] = React.useState<string>("");
  const [cropImage, setCropImage] = React.useState<string>("");
  const [updating, setUpdating] = React.useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [showToastMessage, setShowToastMessage] = React.useState("");
  const [showArchivePrompt, setShowArchivePrompt] = React.useState(false);

  React.useEffect(() => {
    if (user?.role !== "admin") {
      navigate("/dashboard");
      return;
    }
    loadCoachAndClubs();
  }, [coachId, user, navigate]);

  async function loadCoachAndClubs() {
    setLoading(true);
    setError("");
    try {
      const headers = authHeaders();

      const [coachRes, clubsRes] = await Promise.all([
        fetch(`${getBaseUrl()}/api/v1/users/${coachId}`, { headers }),
        fetch(`${getBaseUrl()}/api/v1/clubs`),
      ]);

      if (!coachRes.ok) throw new Error("Не удалось загрузить тренера");

      const coachData: CoachData = await coachRes.json();
      const clubsData: Club[] = await clubsRes.json();

      setCard(coachData);
      setClubs(clubsData);

      setForm({
        last_name: coachData.last_name || "",
        first_name: coachData.first_name || "",
        middle_name: coachData.middle_name || "",
        club_id: coachData.club_id?.toString() || "",
        birth_date: coachData.birth_date || "",
        gender: coachData.gender || "male",
        belt: coachData.belt || "Белый пояс",
        sport_rank: coachData.sport_rank || "",
        description: coachData.description || "",
      });
      setCurrentPhotoPath(coachData.photo_path || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить тренера");
    } finally {
      setLoading(false);
    }
  }

  function handlePhotoSelect(file: File) {
    setCropImage(URL.createObjectURL(file));
  }

  function handlePhotoCropped(file: File) {
    const reader = new FileReader();
    reader.onload = () => setPhotoFile(reader.result as string);
    reader.readAsDataURL(file);
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!form.last_name.trim() || !form.first_name.trim()) {
      setError("Заполните ФИО");
      return;
    }

    setUpdating(true);
    try {
      const headers = authHeaders();
      const formData = new FormData();

      formData.append("last_name", form.last_name.trim());
      formData.append("first_name", form.first_name.trim());
      formData.append("middle_name", form.middle_name.trim());
      formData.append("club_id", form.club_id);
      formData.append("birth_date", form.birth_date);
      formData.append("gender", form.gender);
      formData.append("belt", form.belt);
      formData.append("sport_rank", form.sport_rank);
      formData.append("description", form.description);

      if (photoFile) {
        const blob = await fetch(photoFile).then((r) => r.blob());
        formData.append("photo", blob, "photo.jpg");
      }

      const response = await fetch(`${getBaseUrl()}/api/v1/users/${coachId}`, {
        method: "PUT",
        headers,
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || "Не удалось обновить тренера");
      }

      setShowToastMessage("");

      showToast("Тренер обновлен");
      setEditing(false);
      setPhotoFile(null);
      setCropImage("");

      // история поиска не очищается при редактировании

      await loadCoachAndClubs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось обновить тренера");
    } finally {
      setUpdating(false);
    }
  }

  async function handleArchive() {
    if (!card) return;
    setShowArchivePrompt(true);
  }

  async function confirmArchive(reason: string) {
    if (!card) return;
    if (!reason) return;

    try {
      const headers = authHeaders();
      const response = await fetch(`${getBaseUrl()}/api/v1/users/${card.id}/archive`, {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: reason,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Не удалось архивировать тренера");
      }

      showToast("Тренер архивирован");
      navigate("/search");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка при архивировании");
    }
  }

  async function handleDelete() {
    if (!card) return;

    setDeleting(true);
    setError("");

    try {
      const headers = authHeaders();
      const response = await fetch(`${getBaseUrl()}/api/v1/users/${card.id}`, {
        method: "DELETE",
        headers,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || "Не удалось удалить тренера");
      }

      showToast("Тренер удалён");
      navigate("/search");
    } catch (err) {
      console.error("Ошибка удаления:", err);
      setError(err instanceof Error ? err.message : "Ошибка при удалении");
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <main className="shell">
        <TopBar showBackButton={true} unreadNotifications={unreadNotifications} />
      </main>
    );
  }

  if (!card) {
    return (
      <main className="shell">
        <TopBar showBackButton={true} unreadNotifications={unreadNotifications} />
        <p>{error || "Тренер не найден"}</p>
      </main>
    );
  }

  if (editing) {
    return (
      <main className="shell">
        <TopBar showBackButton={true} unreadNotifications={unreadNotifications} />

        <div className="welcome">
          <h1>Редактировать тренера</h1>
        </div>

        {error && <div className="global-error">{error}</div>}

        <form onSubmit={handleUpdate} className="athletes-section">
          <div className="profile-card" style={{ maxWidth: "520px", margin: "0 auto" }}>
            {/* Фотография */}
            <div style={{ marginBottom: "2rem", paddingBottom: "2rem", borderBottom: "1px solid var(--color-border)" }}>
              <div style={{ display: "flex", gap: "1.5rem", alignItems: "flex-start" }}>
                <div>
                  <label className="form-label" style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem", fontWeight: 600 }}>
                    Текущее фото
                  </label>
                  {currentPhotoPath || photoFile ? (
                    <img
                      src={photoFile || photoUrl(currentPhotoPath)}
                      alt="Фото"
                      style={{
                        width: "120px",
                        height: "120px",
                        objectFit: "cover",
                        borderRadius: "var(--radius-md)",
                        border: "2px solid var(--color-border)",
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: "120px",
                        height: "120px",
                        borderRadius: "var(--radius-md)",
                        border: "2px solid var(--color-border)",
                        background: "var(--color-surface-alt)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "var(--color-text-tertiary)",
                        fontSize: "2rem",
                      }}
                    >
                      —
                    </div>
                  )}
                </div>
                <label className="photo-upload-zone">
                  <div style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}>📷</div>
                  <strong style={{ display: "block", color: "var(--color-text)", fontSize: "0.95rem" }}>Нажмите для загрузки</strong>
                  <small style={{ color: "var(--color-text-tertiary)" }}>или перетащите файл</small>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handlePhotoSelect(file);
                      e.target.value = "";
                    }}
                    style={{ display: "none" }}
                  />
                </label>
              </div>
            </div>

            <div className="form-grid">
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
                Дата рождения
                <input
                  type="date"
                  value={form.birth_date}
                  onChange={(e) => setForm({ ...form, birth_date: e.target.value })}
                />
              </label>
              <label>
                Пол
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                >
                  <option value="male">Мужской</option>
                  <option value="female">Женский</option>
                </select>
              </label>
              <label>
                Пояс
                <select
                  value={form.belt}
                  onChange={(e) => setForm({ ...form, belt: e.target.value })}
                >
                  <option value="Белый пояс">Белый пояс</option>
                  <option value="Жёлтый пояс">Жёлтый пояс</option>
                  <option value="Жёлто-зелёный пояс">Жёлто-зелёный пояс</option>
                  <option value="Зелёный пояс">Зелёный пояс</option>
                  <option value="Зелёно-синий пояс">Зелёно-синий пояс</option>
                  <option value="Синий пояс">Синий пояс</option>
                  <option value="Сине-красный пояс">Сине-красный пояс</option>
                  <option value="Красный пояс">Красный пояс</option>
                  <option value="Красно-чёрный пояс">Красно-чёрный пояс</option>
                  <option value="Чёрный пояс">Чёрный пояс</option>
                </select>
              </label>
              <label>
                Спортивный разряд
                <input
                  value={form.sport_rank}
                  onChange={(e) => setForm({ ...form, sport_rank: e.target.value })}
                  placeholder="Например: I юношеский"
                />
              </label>
              <label style={{ gridColumn: "1 / -1" }}>
                Описание
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Описание тренера, его достижения и опыт"
                  rows={4}
                />
              </label>
            </div>

            <div className="form-actions" style={{ marginTop: "1.5rem", paddingTop: "1.5rem", borderTop: "1px solid var(--color-border)" }}>
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setError("");
                  setPhotoFile(null);
                  setCropImage("");
                }}
                className="secondary-button"
                style={{ flex: 1 }}
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={updating}
                className="add-button"
                style={{ flex: 1, opacity: updating ? 0.7 : 1 }}
              >
                {updating ? "Сохраняем..." : "Сохранить"}
              </button>
            </div>
          </div>
        </form>

        {cropImage && (
          <CropPhoto
            image={cropImage}
            onCancel={() => {
              URL.revokeObjectURL(cropImage);
              setCropImage("");
            }}
            onConfirm={(file) => {
              URL.revokeObjectURL(cropImage);
              setCropImage("");
              handlePhotoCropped(file);
            }}
          />
        )}

      </main>
    );
  }

  return (
    <main className="shell">
      <TopBar showBackButton={true} unreadNotifications={unreadNotifications} />

      <div className="welcome">
        <h1>Редактировать тренера</h1>
      </div>

      <section className="athletes-section">
        <div className="profile-card">
          <div className="profile-actions">
            <button
              className="edit-button"
              onClick={() => setEditing(true)}
            >
              Изменить
            </button>
            <button
              className="secondary-button"
              onClick={handleArchive}
            >
              Архивировать
            </button>
          </div>

          {showDeleteConfirm && (
            <div className="delete-confirm">
              <strong>Удалить тренера?</strong>
              <p>Это действие нельзя отменить.</p>
              <div className="form-actions">
                <button
                  className="secondary-button"
                  onClick={() => setShowDeleteConfirm(false)}
                >
                  Отмена
                </button>
                <button
                  className="delete-button"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  {deleting ? "Удаляем..." : "Да, удалить"}
                </button>
              </div>
            </div>
          )}

          {card.photo_path ? (
            <img
              className="profile-photo"
              src={photoUrl(card.photo_path)}
              alt="Фотография тренера"
            />
          ) : (
            <div className="profile-avatar">
              {card.first_name.charAt(0)}
            </div>
          )}

          <p className="eyebrow">КАРТОЧКА ТРЕНЕРА</p>
          <h2>
            {card.last_name} {card.first_name}{" "}
            {card.middle_name || ""}
          </h2>

          <div className="profile-details">
            <div>
              <small>Логин</small>
              <strong>{card.username}</strong>
            </div>
            <div>
              <small>Клуб</small>
              <strong>{clubs.find(c => c.id === card.club_id)?.name || "Не указан"}</strong>
            </div>
            {card.birth_date && (
              <div>
                <small>Дата рождения</small>
                <strong>{new Date(card.birth_date).toLocaleDateString("ru-RU")}</strong>
              </div>
            )}
            {card.gender && (
              <div>
                <small>Пол</small>
                <strong>{card.gender === "male" ? "Мужской" : "Женский"}</strong>
              </div>
            )}
            {card.belt && (
              <div>
                <small>Пояс</small>
                <strong>{card.belt}</strong>
              </div>
            )}
            {card.sport_rank && (
              <div>
                <small>Спортивный разряд</small>
                <strong>{card.sport_rank}</strong>
              </div>
            )}
            {card.description && (
              <div>
                <small>Описание</small>
                <strong style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{card.description}</strong>
              </div>
            )}
          </div>
        </div>
      </section>

      <PromptDialog
        isOpen={showArchivePrompt}
        title="Архивировать тренера"
        message="Укажите причину архивирования:"
        placeholder="Например: Увольнение"
        defaultValue="Увольнение"
        confirmText="Архивировать"
        cancelText="Отмена"
        onConfirm={(reason) => {
          confirmArchive(reason);
          setShowArchivePrompt(false);
        }}
        onCancel={() => setShowArchivePrompt(false)}
      />
    </main>
  );
}
