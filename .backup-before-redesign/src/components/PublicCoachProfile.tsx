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

  if (loading) return <div style={{ padding: "2rem", color: "#F8FAFC" }}>Загружаем...</div>;
  if (error || !coach) return <div style={{ padding: "2rem", color: "#F87171" }}>{error || "Тренер не найден"}</div>;

  return (
    <main className="shell">
      <TopBar
        title="Профиль тренера"
        subtitle="Просмотр контактной информации"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section style={{ padding: "2rem" }}>
        {/* Кнопка редактирования для админа */}
        {isAdmin && (
          <div style={{
            display: "flex",
            gap: "1rem",
            justifyContent: "center",
            marginBottom: "1.5rem",
            maxWidth: "600px",
            margin: "0 auto 1.5rem",
          }}>
            <button
              onClick={handleEdit}
              style={{
                padding: "0.75rem 1.5rem",
                background: "#38BDF8",
                color: "#0F172A",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
                fontWeight: 600,
                fontSize: "0.875rem",
              }}
            >
              Редактировать
            </button>
          </div>
        )}

        {error && (
          <div style={{
            maxWidth: "600px",
            margin: "0 auto 1rem",
            padding: "1rem",
            background: "#7F1D1D",
            color: "#FEE2E2",
            borderRadius: "8px",
            textAlign: "center",
          }}>
            {error}
          </div>
        )}

        <div style={{
          position: "relative",
          background: "#1E293B",
          border: "3px solid #DC2626",
          borderRadius: "12px",
          padding: "2rem",
          maxWidth: "600px",
          margin: "0 auto",
          boxShadow: "0 0 30px rgba(220, 38, 38, 0.3)",
        }}>
          <p style={{
            position: "absolute",
            top: "1rem",
            right: "1rem",
            fontSize: "0.75rem",
            color: "#FCA5A5",
            fontFamily: "monospace"
          }}>
            ID: {coach.id}
          </p>
          {coach.photo_path ? (
            <img
              src={photoUrl(coach.photo_path)}
              alt={`${coach.first_name} ${coach.last_name}`}
              style={{
                width: "120px",
                height: "120px",
                borderRadius: "50%",
                objectFit: "cover",
                margin: "0 auto 1.5rem",
                border: "4px solid #EF4444",
                display: "block",
              }}
            />
          ) : (
            <div style={{
              width: "120px",
              height: "120px",
              borderRadius: "50%",
              background: "#DC2626",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "3rem",
              fontWeight: 700,
              color: "#FEF2F2",
              margin: "0 auto 1.5rem",
              border: "4px solid #EF4444",
            }}>
              {coach.first_name.charAt(0)}
            </div>
          )}

          <h1 style={{ color: "#FEE2E2", textAlign: "center", marginBottom: "0.5rem" }}>
            {coach.last_name} {coach.first_name} {coach.middle_name || ""}
          </h1>
          <p style={{ color: "#FECACA", textAlign: "center", marginBottom: "2rem" }}>
            Тренер · Taekwondo WT
          </p>

          <div style={{ background: "#B91C1C", borderRadius: "8px", padding: "1.5rem" }}>
            {coach.club_name && (
              <div style={{ marginBottom: "1rem" }}>
                <small style={{ color: "#FECACA", display: "block", marginBottom: "0.25rem" }}>Клуб</small>
                <strong style={{ color: "#FEF2F2", fontSize: "1.1rem" }}>
                  {coach.club_name}
                </strong>
              </div>
            )}

            {coach.birth_date && (
              <div style={{ marginBottom: "1rem" }}>
                <small style={{ color: "#FECACA", display: "block", marginBottom: "0.25rem" }}>Дата рождения</small>
                <strong style={{ color: "#FEF2F2", fontSize: "1.1rem" }}>
                  {new Date(coach.birth_date).toLocaleDateString("ru-RU")}
                </strong>
              </div>
            )}

            {coach.gender && (
              <div style={{ marginBottom: "1rem" }}>
                <small style={{ color: "#FECACA", display: "block", marginBottom: "0.25rem" }}>Пол</small>
                <strong style={{ color: "#FEF2F2", fontSize: "1.1rem" }}>
                  {coach.gender === "male" ? "Мужской" : "Женский"}
                </strong>
              </div>
            )}

            {coach.belt && (
              <div style={{ marginBottom: "1rem" }}>
                <small style={{ color: "#FECACA", display: "block", marginBottom: "0.25rem" }}>Пояс</small>
                <strong style={{ color: "#FEF2F2", fontSize: "1.1rem" }}>
                  {coach.belt}
                </strong>
              </div>
            )}

            {coach.sport_rank && (
              <div style={{ marginBottom: "1rem" }}>
                <small style={{ color: "#FECACA", display: "block", marginBottom: "0.25rem" }}>Спортивный разряд</small>
                <strong style={{ color: "#FEF2F2", fontSize: "1.1rem" }}>
                  {coach.sport_rank}
                </strong>
              </div>
            )}

            {coach.description && (
              <div>
                <small style={{ color: "#FECACA", display: "block", marginBottom: "0.25rem" }}>О себе</small>
                <strong style={{ color: "#FEF2F2", fontSize: "1rem", whiteSpace: "pre-wrap", wordBreak: "break-word", display: "block", fontWeight: 400, lineHeight: "1.6" }}>
                  {coach.description}
                </strong>
              </div>
            )}

            {/* Счётчик спортсменов */}
            <div style={{ marginTop: coach.description ? "1rem" : "0", paddingTop: coach.description ? "1rem" : "0", borderTop: coach.description ? "1px solid #DC2626" : "none", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <small style={{ color: "#FECACA", display: "block", marginBottom: "0.25rem" }}>Спортсменов</small>
                <strong style={{ color: "#FEF2F2", fontSize: "1.5rem" }}>{athletes.length}</strong>
              </div>
              {athletes.length > 0 && (
                <button
                  onClick={() => setShowAthletes(true)}
                  style={{
                    padding: "0.6rem 1.2rem",
                    background: "#DC2626",
                    color: "#FEF2F2",
                    border: "1px solid #EF4444",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontSize: "0.875rem",
                    fontWeight: 600,
                  }}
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
          style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "2rem" }}
          onClick={() => setShowAthletes(false)}
        >
          <div
            style={{ background: "#0F172A", border: "1px solid #334155", borderRadius: "12px", width: "100%", maxWidth: "600px", maxHeight: "80vh", overflow: "hidden", display: "flex", flexDirection: "column" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: "1.5rem", borderBottom: "1px solid #334155", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <h2 style={{ margin: 0, color: "#F8FAFC", fontSize: "1.25rem" }}>
                Спортсмены ({athletes.length})
              </h2>
              <button onClick={() => setShowAthletes(false)} style={{ background: "transparent", border: "none", color: "#94A3B8", fontSize: "1.5rem", cursor: "pointer", padding: "0.25rem 0.5rem" }}>
                ✕
              </button>
            </div>
            <div style={{ padding: "1rem", overflowY: "auto", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {athletes.map((athlete) => (
                <div
                  key={athlete.id}
                  onClick={() => { setShowAthletes(false); navigate(`/profile/athlete/${athlete.id}`); }}
                  style={{ display: "flex", alignItems: "center", gap: "1rem", padding: "0.75rem 1rem", background: "#1E293B", border: "1px solid #334155", borderRadius: "8px", cursor: "pointer", transition: "border-color 0.2s" }}
                  onMouseEnter={(e) => e.currentTarget.style.borderColor = "#059669"}
                  onMouseLeave={(e) => e.currentTarget.style.borderColor = "#334155"}
                >
                  {athlete.photo_path ? (
                    <img src={photoUrl(athlete.photo_path)} alt="" style={{ width: "48px", height: "48px", borderRadius: "50%", objectFit: "cover", border: "2px solid #059669" }} />
                  ) : (
                    <div style={{ width: "48px", height: "48px", borderRadius: "50%", background: "#059669", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.25rem", fontWeight: 700, color: "#F8FAFC", flexShrink: 0 }}>
                      {(athlete.first_name || "?").charAt(0)}
                    </div>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ color: "#F8FAFC", fontWeight: 600, marginBottom: "0.25rem" }}>
                      {athlete.last_name} {athlete.first_name} {athlete.middle_name || ""}
                    </div>
                    <div style={{ color: "#94A3B8", fontSize: "0.85rem" }}>
                      {athlete.belt || "—"} · {athlete.sport_rank || "Без разряда"}
                    </div>
                  </div>
                  <span style={{ color: "#94A3B8" }}>›</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Модальное окно подтверждения удаления */}
      {showDeleteConfirm && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.8)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            style={{
              background: "#1E293B",
              borderRadius: "8px",
              padding: "1.5rem",
              maxWidth: "400px",
              width: "90%",
              boxShadow: "0 4px 20px rgba(0,0,0,0.5)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginBottom: "1rem", color: "#F8FAFC" }}>Удалить тренера?</h3>
            <p style={{ marginBottom: "1.5rem", color: "#CBD5E1", fontSize: "0.95rem" }}>
              Это действие нельзя отменить. Все данные тренера будут удалены безвозвратно.
            </p>
            <div style={{ display: "flex", gap: "0.75rem" }}>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                style={{
                  flex: 1,
                  padding: "0.65rem",
                  background: "#334155",
                  color: "#F8FAFC",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "0.875rem",
                  fontWeight: 600,
                }}
              >
                Отмена
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                style={{
                  flex: 1,
                  padding: "0.65rem",
                  background: "#DC2626",
                  color: "#F8FAFC",
                  border: "none",
                  borderRadius: "4px",
                  cursor: deleting ? "not-allowed" : "pointer",
                  fontSize: "0.875rem",
                  fontWeight: 600,
                  opacity: deleting ? 0.6 : 1,
                }}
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
