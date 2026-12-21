import React from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useToast } from "../contexts/ToastContext";
import { getBaseUrl, authHeaders, fileUrl as photoUrl, removeFromAllSearchHistories } from "../api";
import TopBar from "./TopBar";
import PromptDialog from "./PromptDialog";
import Paginated from "./Paginated";

type Competition = {
  id: number;
  tournament_name: string;
  year: number;
  placement: string | null;
  weight_category: string | null;
};

type AthleteCard = {
  id: number;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  birth_date: string;
  gender: string;
  sport_rank: string | null;
  belt: string;
  photo_path: string;
  coach_name?: string | null;
  club_name?: string | null;
  created_by_id?: number;
  competitions: Competition[];
};

function CompetitionItem({ comp }: { comp: Competition }) {
  return (
    <div
      style={{
        background: "#047857",
        border: "1px solid #059669",
        borderRadius: "8px",
        padding: "1rem",
      }}
    >
      <strong style={{ color: "#F0FDF4", display: "block", marginBottom: "0.75rem", fontSize: "1rem" }}>
        {comp.tournament_name}
      </strong>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
        <span style={{ background: "#065f46", border: "1px solid #059669", borderRadius: "4px", padding: "0.25rem 0.6rem", color: "#A7F3D0", fontSize: "0.8rem" }}>
          📅 {comp.year} год
        </span>
        {comp.placement && (
          <span style={{ background: "#064e3b", border: "1px solid #34d399", borderRadius: "4px", padding: "0.25rem 0.6rem", color: "#6EE7B7", fontSize: "0.8rem", fontWeight: 700 }}>
            🏆 {comp.placement} место
          </span>
        )}
        {comp.weight_category && (
          <span style={{ background: "#065f46", border: "1px solid #059669", borderRadius: "4px", padding: "0.25rem 0.6rem", color: "#A7F3D0", fontSize: "0.8rem" }}>
            ⚖️ {comp.weight_category} кг
          </span>
        )}
      </div>
    </div>
  );
}

type AccreditationInfo = {
  id: number;
  status: string;
  valid_from: string;
  valid_until: string | null;
  document_number: string | null;
};

const ACC_STATUS_LABEL: Record<string, string> = { active: "Активна", expired: "Истекла", revoked: "Отозвана" };
const ACC_STATUS_COLOR: Record<string, string> = { active: "#23784d", expired: "#b55a00", revoked: "#a82032" };
const ACC_STATUS_BG: Record<string, string> = { active: "#e8f1e9", expired: "#fdf3e8", revoked: "#fae9eb" };

function AccreditationBadge({ acc }: { acc: AccreditationInfo | null }) {
  if (!acc) return (
    <div style={{ padding: "10px 14px", background: "#f5f8f5", border: "1px solid #e4ece5", borderRadius: "9px", color: "#7c867e", fontSize: "0.9rem" }}>
      Аккредитация не выдана
    </div>
  );
  const color = ACC_STATUS_COLOR[acc.status] ?? "#465149";
  const bg = ACC_STATUS_BG[acc.status] ?? "#f5f8f5";
  const label = ACC_STATUS_LABEL[acc.status] ?? acc.status;
  const from = new Date(acc.valid_from + "T00:00:00").toLocaleDateString("ru-RU");
  const until = acc.valid_until ? new Date(acc.valid_until + "T00:00:00").toLocaleDateString("ru-RU") : "бессрочно";
  return (
    <div style={{ padding: "10px 14px", background: bg, border: `1px solid ${color}`, borderRadius: "9px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem" }}>
      <span style={{ color, fontWeight: 700 }}>🪪 Аккредитация: {label}</span>
      <span style={{ color, fontSize: "0.9rem" }}>{from} — {until}</span>
      {acc.document_number && <span style={{ color: "#7c867e", fontSize: "0.85rem" }}>№ {acc.document_number}</span>}
    </div>
  );
}

export default function PublicAthleteProfile() {
  const { athleteId } = useParams<{ athleteId: string }>();
  const { user, logout } = useAuth();
  const { unreadNotifications } = useNotifications();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [card, setCard] = React.useState<AthleteCard | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [deleteConfirm, setDeleteConfirm] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [showArchivePrompt, setShowArchivePrompt] = React.useState(false);
  const [accreditation, setAccreditation] = React.useState<AccreditationInfo | null | undefined>(undefined);

  const isAdmin = user?.role === "admin";
  const isCoach = user?.role === "coach";

  React.useEffect(() => {
    async function loadCard() {
      setLoading(true);
      setError("");

      try {
        const headers = authHeaders();
        const response = await fetch(`${getBaseUrl()}/api/v1/athletes/${athleteId}`, { headers });

        console.log("Загружаем карточку спортсмена:", athleteId);
        console.log("Response status:", response.status);

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          console.log("Error data:", errorData);
          throw new Error(errorData.detail || "Не удалось загрузить карточку");
        }

        const data: AthleteCard = await response.json();
        console.log("Loaded athlete card:", data);
        setCard(data);

        // Загружаем аккредитацию
        try {
          const accRes = await fetch(`${getBaseUrl()}/api/v1/accreditation/${athleteId}`, { headers });
          if (accRes.ok) {
            const accData: AccreditationInfo[] = await accRes.json();
            setAccreditation(accData.length > 0 ? accData[0] : null);
          } else {
            setAccreditation(null);
          }
        } catch {
          setAccreditation(null);
        }
      } catch (err) {
        console.error("Ошибка загрузки карточки:", err);
        setError(err instanceof Error ? err.message : "Не удалось загрузить карточку спортсмена.");
      } finally {
        setLoading(false);
      }
    }

    loadCard();
  }, [athleteId]);

  async function handleArchive() {
    if (!card) return;
    setShowArchivePrompt(true);
  }

  async function confirmArchive(reason: string) {
    if (!card) return;
    if (!reason) return;

    try {
      const headers = authHeaders();
      const response = await fetch(`${getBaseUrl()}/api/v1/deletion-requests`, {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          athlete_id: card.id,
          reason: reason,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || "Не удалось создать заявку на архивирование");
      }

      showToast("Заявка на архивирование создана");

      // Удаляем из истории поиска всех пользователей при архивировании
      if (card?.id) {
        removeFromAllSearchHistories(card.id, "athlete");
      }

      setShowArchivePrompt(false);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Ошибка при создании заявки";
      showToast(errorMessage);
      setError("");
    }
  }

  async function handleDelete() {
    if (!card) return;

    setDeleting(true);
    setError("");

    try {
      const headers = authHeaders();
      const response = await fetch(`${getBaseUrl()}/api/v1/athletes/${card.id}`, {
        method: "DELETE",
        headers,
      });

      if (!response.ok) throw new Error("Не удалось удалить спортсмена");

      showToast("Спортсмен удалён");

      // Удаляем из истории поиска всех пользователей при удалении
      if (card?.id) {
        removeFromAllSearchHistories(card.id, "athlete");
      }

      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось удалить спортсмена");
    } finally {
      setDeleting(false);
      setDeleteConfirm(false);
    }
  }

  function openEditForm() {
    if (!card) return;
    // Сохраняем ID спортсмена для открытия в Dashboard
    localStorage.setItem("openAthleteId", card.id.toString());
    navigate("/dashboard");
  }

  if (loading) return <div style={{ padding: "2rem", color: "#F8FAFC" }}>Загружаем...</div>;
  if (error && !card) return <div style={{ padding: "2rem", color: "#F87171" }}>{error}</div>;
  if (!card) return <div style={{ padding: "2rem", color: "#F87171" }}>Карточка не найдена</div>;

  return (
    <main className="shell">
      <TopBar
        title="Карточка спортсмена"
        subtitle="Просмотр профиля"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section style={{ padding: "2rem" }}>
        {error && <div className="global-error">{error}</div>}

        {/* Кнопка редактирования для админа и тренера (только своих спортсменов) */}
        {(isAdmin || (isCoach && card.created_by_id === user?.id)) && (
          <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1.5rem", justifyContent: "center" }}>
            <button
              onClick={openEditForm}
              style={{
                padding: "0.65rem 1.5rem",
                background: "#3B82F6",
                color: "#F8FAFC",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer",
                fontSize: "0.95rem",
                fontWeight: 600,
              }}
            >
              Редактировать
            </button>
          </div>
        )}

        {/* Модальное окно подтверждения удаления */}
        {deleteConfirm && (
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
            onClick={() => setDeleteConfirm(false)}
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
              <h3 style={{ marginBottom: "1rem", color: "#F8FAFC" }}>Удалить карточку спортсмена?</h3>
              <p style={{ marginBottom: "1.5rem", color: "#CBD5E1", fontSize: "0.95rem" }}>
                Это действие нельзя отменить. Все данные спортсмена будут удалены безвозвратно.
              </p>
              <div style={{ display: "flex", gap: "0.75rem" }}>
                <button
                  onClick={() => setDeleteConfirm(false)}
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

        <div style={{
          position: "relative",
          background: "#1E293B",
          border: "3px solid #059669",
          borderRadius: "12px",
          padding: "2rem",
          maxWidth: "800px",
          margin: "0 auto",
          boxShadow: "0 0 30px rgba(5, 150, 105, 0.3)",
        }}>
          <p style={{
            position: "absolute",
            top: "1rem",
            right: "1rem",
            fontSize: "0.75rem",
            color: "#6EE7B7",
            fontFamily: "monospace"
          }}>
            ID: {card.id}
          </p>
          {photoUrl(card.photo_path) && (
            <img
              src={photoUrl(card.photo_path)}
              alt="Фото"
              style={{
                width: "150px",
                height: "150px",
                borderRadius: "50%",
                objectFit: "cover",
                border: "4px solid #059669",
                display: "block",
                margin: "0 auto 1.5rem",
              }}
            />
          )}

          <h1 style={{ color: "#D1FAE5", textAlign: "center", marginBottom: "0.5rem" }}>
            {card.last_name} {card.first_name} {card.middle_name || ""}
          </h1>
          <p style={{ color: "#A7F3D0", textAlign: "center", marginBottom: "2rem" }}>
            Спортсмен · Taekwondo WT
          </p>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1.5rem", marginBottom: "2rem" }}>
            <div>
              <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Дата рождения</small>
              <strong style={{ color: "#F0FDF4", fontSize: "1.1rem" }}>
                {new Date(`${card.birth_date}T00:00:00`).toLocaleDateString("ru-RU")}
              </strong>
            </div>
            <div>
              <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Пол</small>
              <strong style={{ color: "#F0FDF4", fontSize: "1.1rem" }}>
                {card.gender === "male" ? "Мужской" : "Женский"}
              </strong>
            </div>
            <div>
              <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Пояс</small>
              <strong style={{ color: "#F0FDF4", fontSize: "1.1rem" }}>{card.belt}</strong>
            </div>
            <div>
              <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Спортивный разряд</small>
              <strong style={{ color: "#F0FDF4", fontSize: "1.1rem" }}>{card.sport_rank || "Не указан"}</strong>
            </div>
            {card.coach_name && (
              <div>
                <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Тренер</small>
                <strong style={{ color: "#F0FDF4", fontSize: "1.1rem" }}>{card.coach_name}</strong>
              </div>
            )}
            {card.club_name && (
              <div>
                <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Клуб</small>
                <strong style={{ color: "#F0FDF4", fontSize: "1.1rem" }}>{card.club_name}</strong>
              </div>
            )}
          </div>

          {/* Блок аккредитации */}
          {accreditation !== undefined && (
            <div style={{ marginBottom: "1.5rem" }}>
              <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.5rem", fontSize: "0.85rem", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>Аккредитация</small>
              <AccreditationBadge acc={accreditation} />
            </div>
          )}

          <h3 style={{ color: "#D1FAE5", marginBottom: "1rem" }}>История выступлений</h3>
          {card.competitions.length === 0 ? (
            <p style={{ color: "#A7F3D0" }}>Пока нет записей о соревнованиях.</p>
          ) : (
            <Paginated
              items={card.competitions}
              initialLimit={3}
              pageSize={10}
              emptyMessage="Пока нет записей о соревнованиях."
              modalTitle="История выступлений"
              getSearchText={(comp) => [
                comp.tournament_name,
                String(comp.year),
                comp.placement ? `${comp.placement} место` : "",
                comp.weight_category ? `${comp.weight_category} кг` : "",
              ].join(" ")}
              renderItem={(comp) => <CompetitionItem comp={comp} />}
            />
          )}
        </div>
      </section>

      <PromptDialog
        isOpen={showArchivePrompt}
        title="Архивировать спортсмена"
        message="Укажите причину архивирования:"
        placeholder="Например: Завершение спортивной карьеры"
        defaultValue="Завершение спортивной карьеры"
        confirmText="Создать заявку"
        cancelText="Отмена"
        onConfirm={(reason) => {
          confirmArchive(reason);
        }}
        onCancel={() => setShowArchivePrompt(false)}
      />
    </main>
  );
}
