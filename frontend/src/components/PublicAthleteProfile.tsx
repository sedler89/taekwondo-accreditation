import React from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useToast } from "../contexts/ToastContext";
import { getBaseUrl, authHeaders, fileUrl as photoUrl } from "../api";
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

function CompetitionItem({ comp }: { comp: Competition }) {
  return (
    <div className="comp-item">
      <strong className="comp-item-name">{comp.tournament_name}</strong>
      <div className="comp-item-tags">
        <span className="comp-tag comp-tag-year">
          {comp.year} год
        </span>
        {comp.placement && (
          <span className="comp-tag comp-tag-placement">
            {comp.placement} место
          </span>
        )}
        {comp.weight_category && (
          <span className="comp-tag comp-tag-weight">
            {comp.weight_category} кг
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
const ACC_STATUS_CLASS: Record<string, string> = { active: "status-approved", expired: "status-pending", revoked: "status-rejected" };
const ACC_STATUS_BOX_CLASS: Record<string, string> = { active: "pub-acc-active", expired: "pub-acc-expired", revoked: "pub-acc-revoked" };

function AccreditationBadge({ acc }: { acc: AccreditationInfo | null }) {
  if (!acc) return (
    <div className="pub-acc-none">
      Статус аккредитации: не выдана
    </div>
  );
  const cls = ACC_STATUS_CLASS[acc.status] ?? "";
  const boxCls = ACC_STATUS_BOX_CLASS[acc.status] ?? "";
  const label = ACC_STATUS_LABEL[acc.status] ?? acc.status;
  const from = new Date(acc.valid_from + "T00:00:00").toLocaleDateString("ru-RU");
  const until = acc.valid_until ? new Date(acc.valid_until + "T00:00:00").toLocaleDateString("ru-RU") : "бессрочно";
  return (
    <div className={`pub-acc-box ${boxCls}`}>
      <span className={`pub-acc-status ${cls}`}>Статус аккредитации: {label}</span>
      <span className={`pub-acc-dates ${cls}`}>{from} — {until}</span>
      {acc.document_number && <span className="pub-acc-doc">№ {acc.document_number}</span>}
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

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.detail || "Не удалось загрузить карточку");
        }

        const data: AthleteCard = await response.json();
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

  if (loading) return <div className="pub-loading">Загружаем...</div>;
  if (error && !card) return <div className="pub-error">{error}</div>;
  if (!card) return <div className="pub-error">Карточка не найдена</div>;

  return (
    <main className="shell">
      <TopBar
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="pub-profile-section">
        {error && <div className="global-error">{error}</div>}

        {/* Кнопка редактирования для админа и тренера (только своих спортсменов) */}
        {(isAdmin || (isCoach && card.created_by_id === user?.id)) && (
          <div className="pub-edit-row">
            <button onClick={openEditForm} className="pub-edit-btn">
              Редактировать
            </button>
          </div>
        )}

        {/* Модальное окно подтверждения удаления */}
        {deleteConfirm && (
          <div className="modal-overlay" onClick={() => setDeleteConfirm(false)}>
            <div className="athlete-modal" onClick={(e) => e.stopPropagation()}>
              <h3 style={{ marginBottom: "1rem" }}>Удалить карточку спортсмена?</h3>
              <p style={{ marginBottom: "1.5rem", color: "var(--color-text-secondary)", fontSize: "0.95rem" }}>
                Это действие нельзя отменить. Все данные спортсмена будут удалены безвозвратно.
              </p>
              <div className="form-actions">
                <button
                  onClick={() => setDeleteConfirm(false)}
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

        <div className="pub-profile-card">
          <p className="pub-profile-id">
            ID: {card.id}
          </p>
          {photoUrl(card.photo_path) && (
            <ZoomablePhoto
              src={photoUrl(card.photo_path)}
              alt="Фото"
              className="pub-profile-photo"
            />
          )}

          <h1 className="pub-profile-name">
            {card.last_name} {card.first_name} {card.middle_name || ""}
          </h1>
          <p className="pub-profile-subtitle">
            Спортсмен · Taekwondo WT
          </p>

          <div className="pub-profile-data">
            <div>
              <small className="pub-profile-data-label">Дата рождения</small>
              <strong className="pub-profile-data-value">
                {new Date(`${card.birth_date}T00:00:00`).toLocaleDateString("ru-RU")}
              </strong>
            </div>
            <div>
              <small className="pub-profile-data-label">Пол</small>
              <strong className="pub-profile-data-value">
                {card.gender === "male" ? "Мужской" : "Женский"}
              </strong>
            </div>
            <div>
              <small className="pub-profile-data-label">Пояс</small>
              <strong className="pub-profile-data-value">{card.belt}</strong>
            </div>
            <div>
              <small className="pub-profile-data-label">Спортивный разряд</small>
              <strong className="pub-profile-data-value">{card.sport_rank || "Не указан"}</strong>
            </div>
            {card.coach_name && (
              <div>
                <small className="pub-profile-data-label">Тренер</small>
                <strong className="pub-profile-data-value">{card.coach_name}</strong>
              </div>
            )}
            {card.club_name && (
              <div>
                <small className="pub-profile-data-label">Клуб</small>
                <strong className="pub-profile-data-value">{card.club_name}</strong>
              </div>
            )}
          </div>

          {/* Блок аккредитации */}
          {accreditation !== undefined && (
            <div className="pub-profile-acc-section">
              <AccreditationBadge acc={accreditation} />
            </div>
          )}

          <h3 className="pub-comp-title">История выступлений</h3>
          {card.competitions.length === 0 ? (
            <p className="pub-comp-empty">Пока нет записей о соревнованиях.</p>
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
