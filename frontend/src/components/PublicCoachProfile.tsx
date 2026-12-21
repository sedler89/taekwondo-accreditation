import React from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useToast } from "../contexts/ToastContext";
import { getBaseUrl, fileUrl as photoUrl, authHeaders } from "../api";
import TopBar from "./TopBar";
import PromptDialog from "./PromptDialog";

type CoachProfile = {
  id: number;
  username: string;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  club_id: number | null;
  club_name?: string | null;
  photo_path: string | null;
  birth_date: string | null;
  gender: string | null;
  belt: string | null;
  sport_rank: string | null;
  description: string | null;
};

type AthleteItem = {
  id: number;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  belt: string | null;
  sport_rank: string | null;
  photo_path: string | null;
};

function ZoomablePhoto({ src, className, alt }: { src: string; className: string; alt: string }) {
  const [zoomed, setZoomed] = React.useState(false);
  return (
    <img
      src={src}
      alt={alt}
      className={`${className}${zoomed ? " photo-zoomed" : ""}`}
      onClick={() => setZoomed(!zoomed)}
      style={{ cursor: "pointer" }}
    />
  );
}

export default function PublicCoachProfile() {
  const { coachId } = useParams<{ coachId: string }>();
  const { user, logout } = useAuth();
  const { unreadNotifications } = useNotifications();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [coach, setCoach] = React.useState<CoachProfile | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = React.useState(false);
  const [showArchivePrompt, setShowArchivePrompt] = React.useState(false);
  const [athletes, setAthletes] = React.useState<AthleteItem[]>([]);
  const [showAthletes, setShowAthletes] = React.useState(false);

  const isAdmin = user?.role === "admin";

  React.useEffect(() => {
    async function loadCoach() {
      setLoading(true);
      setError("");

      try {
        const headers = authHeaders();
        const response = await fetch(`${getBaseUrl()}/api/v1/users/${coachId}`, { headers });

        if (!response.ok) throw new Error("Не удалось загрузить данные");

        const coachData: CoachProfile = await response.json();
        setCoach(coachData);
      } catch (err) {
        setError("Не удалось загрузить профиль тренера.");
      } finally {
        setLoading(false);
      }
    }

    loadCoach();
  }, [coachId]);

  React.useEffect(() => {
    if (!coachId) return;
    async function loadAthletes() {
      try {
        const headers = authHeaders();
        const response = await fetch(`${getBaseUrl()}/api/v1/users/${coachId}/athletes`, { headers });
        if (response.ok) {
          setAthletes(await response.json());
        }
      } catch {}
    }
    loadAthletes();
  }, [coachId]);

  function handleEdit() {
    navigate(`/coach/${coach!.id}/edit`);
  }

  async function handleArchive() {
    if (!coach) return;
    setShowArchivePrompt(true);
  }

  async function confirmArchive(reason: string) {
    if (!coach) return;
    if (!reason) return;

    try {
      const headers = authHeaders();
      const response = await fetch(`${getBaseUrl()}/api/v1/users/${coach.id}/archive`, {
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
      setShowArchivePrompt(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка при архивировании");
    }
  }

  async function handleDelete() {
    if (!coach) return;

    setDeleting(true);
    setError("");

    try {
      const headers = authHeaders();
      const response = await fetch(`${getBaseUrl()}/api/v1/users/${coach.id}`, {
        method: "DELETE",
        headers,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Не удалось удалить тренера");
      }

      showToast("Тренер удалён");
      navigate("/search");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка при удалении");
      setDeleting(false);
    }
  }

  if (loading) return <div className="coach-loading">Загружаем...</div>;
  if (error || !coach) return <div className="coach-error">{error || "Тренер не найден"}</div>;

  return (
    <main className="shell">
      <TopBar
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="coach-profile-section">
        {/* Кнопка редактирования для админа */}
        {isAdmin && (
          <div className="coach-edit-row">
            <button onClick={handleEdit} className="coach-edit-btn">
              Редактировать
            </button>
          </div>
        )}

        {error && <div className="coach-error-banner">{error}</div>}

        <div className="coach-profile-card">
          <p className="coach-profile-id">ID: {coach.id}</p>
          {coach.photo_path ? (
            <ZoomablePhoto
              src={photoUrl(coach.photo_path)}
              alt={`${coach.first_name} ${coach.last_name}`}
              className="coach-profile-photo"
            />
          ) : (
            <div className="coach-profile-avatar">
              {coach.first_name.charAt(0)}
            </div>
          )}

          <h1 className="coach-profile-name">
            {coach.last_name} {coach.first_name} {coach.middle_name || ""}
          </h1>
          <p className="coach-profile-subtitle">
            Тренер · Taekwondo WT
          </p>

          <div className="coach-data-box">
            {coach.club_name && (
              <div className="coach-data-item">
                <small className="coach-data-label">Клуб</small>
                <strong className="coach-data-value">{coach.club_name}</strong>
              </div>
            )}

            {coach.birth_date && (
              <div className="coach-data-item">
                <small className="coach-data-label">Дата рождения</small>
                <strong className="coach-data-value">
                  {new Date(coach.birth_date).toLocaleDateString("ru-RU")}
                </strong>
              </div>
            )}

            {coach.gender && (
              <div className="coach-data-item">
                <small className="coach-data-label">Пол</small>
                <strong className="coach-data-value">
                  {coach.gender === "male" ? "Мужской" : "Женский"}
                </strong>
              </div>
            )}

            {coach.belt && (
              <div className="coach-data-item">
                <small className="coach-data-label">Пояс</small>
                <strong className="coach-data-value">{coach.belt}</strong>
              </div>
            )}

            {coach.sport_rank && (
              <div className="coach-data-item">
                <small className="coach-data-label">Спортивный разряд</small>
                <strong className="coach-data-value">{coach.sport_rank}</strong>
              </div>
            )}

            {coach.description && (
              <div className="coach-data-item">
                <small className="coach-data-label">О себе</small>
                <strong className="coach-data-value coach-data-desc">
                  {coach.description}
                </strong>
              </div>
            )}

            {/* Счётчик спортсменов */}
            <div className="coach-athletes-counter" style={{ marginTop: coach.description ? "1rem" : "0", paddingTop: coach.description ? "1rem" : "0", borderTop: coach.description ? "1px solid var(--color-danger-light, #F87171)" : "none" }}>
              <div>
                <small className="coach-data-label">Спортсменов</small>
                <strong className="coach-athletes-count">{athletes.length}</strong>
              </div>
              {athletes.length > 0 && (
                <button
                  onClick={() => setShowAthletes(true)}
                  className="coach-show-athletes-btn"
                >
                  Показать список
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Модальное окно со списком спортсменов */}
      {showAthletes && (
        <div
          className="athletes-modal-overlay"
          onClick={() => setShowAthletes(false)}
        >
          <div
            className="athletes-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="athletes-modal-header">
              <h2 className="athletes-modal-title">
                Спортсмены ({athletes.length})
              </h2>
              <button onClick={() => setShowAthletes(false)} className="athletes-modal-close">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="athletes-modal-list">
              {athletes.map((athlete) => (
                <div
                  key={athlete.id}
                  onClick={() => { setShowAthletes(false); navigate(`/profile/athlete/${athlete.id}`); }}
                  className="athlete-modal-item"
                >
                  {athlete.photo_path ? (
                    <img src={photoUrl(athlete.photo_path)} alt="" className="athlete-modal-photo" />
                  ) : (
                    <div className="athlete-modal-avatar">
                      {(athlete.first_name || "?").charAt(0)}
                    </div>
                  )}
                  <div className="athlete-modal-info">
                    <div className="athlete-modal-name">
                      {athlete.last_name} {athlete.first_name} {athlete.middle_name || ""}
                    </div>
                    <div className="athlete-modal-meta">
                      {athlete.belt || "—"} · {athlete.sport_rank || "Без разряда"}
                    </div>
                  </div>
                  <span className="athlete-modal-arrow">›</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Модальное окно подтверждения удаления */}
      {showDeleteConfirm && (
        <div className="modal-overlay" onClick={() => setShowDeleteConfirm(false)}>
          <div className="athlete-modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: "1rem" }}>Удалить тренера?</h3>
            <p style={{ marginBottom: "1.5rem", color: "var(--color-text-secondary)", fontSize: "0.95rem" }}>
              Это действие нельзя отменить. Все данные тренера будут удалены безвозвратно.
            </p>
            <div className="form-actions">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="secondary-button"
                style={{ flex: 1 }}
              >
                Отмена
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="delete-button"
                style={{ flex: 1, opacity: deleting ? 0.6 : 1 }}
              >
                {deleting ? "Удаляем..." : "Удалить"}
              </button>
            </div>
          </div>
        </div>
      )}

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
        }}
        onCancel={() => setShowArchivePrompt(false)}
      />
    </main>
  );
}
