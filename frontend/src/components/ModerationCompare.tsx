import React from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useToast } from "../contexts/ToastContext";
import { getBaseUrl, fileUrl as photoUrl, authHeaders } from "../api";
import TopBar from "./TopBar";

type Version = {
  id: number;
  athlete_id: number;
  version_number: number;
  status: string;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  birth_date: string;
  gender: string;
  sport_rank: string | null;
  belt: string;
  photo_path: string;
  moderation_comment: string | null;
  created_at: string;
};

type Coach = {
  id: number;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  username: string;
};

type Club = {
  id: number;
  name: string;
};

type Competition = {
  id: number;
  tournament_name: string;
  year: number;
  placement: string | null;
  weight_category: string | null;
};

type VersionDetails = {
  new_version: Version;
  current_version: Version | null;
  coach: Coach | null;
  club: Club | null;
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

export default function ModerationCompare() {
  const { user } = useAuth();
  const { unreadNotifications } = useNotifications();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { versionId } = useParams<{ versionId: string }>();

  // Режим просмотра — без кнопок одобрить/отклонить
  const isViewOnly = location.pathname.endsWith("/view");
  const [details, setDetails] = React.useState<VersionDetails | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [comment, setComment] = React.useState("");
  const [deciding, setDeciding] = React.useState(false);

  // Проверяем, одобрена или отклонена ли версия (тогда кнопки не нужны)
  const isApproved = details?.new_version.status === "approved";
  const isRejected = details?.new_version.status === "rejected";

  React.useEffect(() => {
    loadDetails();
  }, [versionId]);

  async function loadDetails() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        `${getBaseUrl()}/api/v1/moderation/${versionId}/details`,
        { headers: authHeaders() }
      );
      if (!response.ok) throw new Error("Не удалось загрузить детали версии");
      const data = await response.json();
      setDetails(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }

  async function decide(status: "approved" | "rejected") {
    if (!versionId) return;
    setDeciding(true);
    try {
      const response = await fetch(
        `${getBaseUrl()}/api/v1/moderation/${versionId}`,
        {
          method: "POST",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({ status, comment: comment || null }),
        }
      );
      if (!response.ok) throw new Error("Ошибка сохранения решения");
      showToast(
        status === "approved"
          ? "Версия одобрена"
          : "Версия отклонена"
      );
      navigate("/moderation");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка");
    } finally {
      setDeciding(false);
    }
  }

  if (!(user?.role === "admin" || (isViewOnly && user?.role === "coach"))) {
    return (
      <main className="shell">
        <div className="global-error">Доступно только администратору.</div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="shell">
        <TopBar
          showBackButton={true}
          unreadNotifications={unreadNotifications}
        />
      </main>
    );
  }

  if (error || !details) {
    return (
      <main className="shell">
        <TopBar
          showBackButton={true}
          unreadNotifications={unreadNotifications}
        />
        <div className="global-error">{error || "Версия не найдена"}</div>
      </main>
    );
  }

  // Проверка доступа для тренера в режиме просмотра
  if (isViewOnly && user?.role === "coach") {
    // Тренер может смотреть только своих спортсменов
    if (details.coach?.id !== user.id) {
      return (
        <main className="shell">
          <TopBar
            showBackButton={true}
            unreadNotifications={unreadNotifications}
          />
          <div className="global-error">У вас нет доступа к этой карточке.</div>
        </main>
      );
    }
  }

  const newVer = details.new_version;
  const curVer = details.current_version;
  const coach = details.coach;

  const genderLabels: Record<string, string> = {
    "M": "Мужской",
    "F": "Женский",
    "Male": "Мужской",
    "Female": "Женский",
    "male": "Мужской",
    "female": "Женский",
  };

  const getGenderRu = (gender: string | undefined) => {
    if (!gender) return "—";
    return genderLabels[gender] || gender;
  };

  return (
    <main className="shell">
      <TopBar
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      {/* Блок с информацией о тренере вверху по центру */}
      <div className="mod-compare-center">
        <div className="mod-compare-coach">
          <div className="mod-compare-coach-label">Заявку подал тренер</div>
          <div className="mod-compare-coach-name">
            {coach ? (
              <>
                {coach.last_name} {coach.first_name} {coach.middle_name || ""}
              </>
            ) : (
              "Тренер не найден"
            )}
          </div>
        </div>
      </div>

      {/* Две карточки по центру */}
      <div className="mod-compare-center">
        <div className="mod-compare-grid">
          {/* Текущая версия */}
          <div className="mod-compare-card">
            <div className="mod-compare-card-label">
              Предыдущая версия {curVer && `(v${curVer.version_number})`}
            </div>
            {curVer ? (
              <>
                {photoUrl(curVer.photo_path) ? (
                  <ZoomablePhoto
                    src={photoUrl(curVer.photo_path)}
                    alt=""
                    className="mod-compare-photo"
                  />
                ) : (
                  <div className="mod-compare-avatar">
                    {(curVer.first_name || "?").charAt(0)}
                  </div>
                )}

                <h2 className="mod-compare-name">
                  {curVer.last_name} {curVer.first_name} {curVer.middle_name || ""}
                </h2>
                <p className="mod-compare-subtitle">Спортсмен · Taekwondo WT</p>

                <div className="mod-compare-data">
                  <div>
                    <small className="mod-compare-data-label">Дата рождения</small>
                    <strong className="mod-compare-data-value">
                      {new Date(`${curVer.birth_date}T00:00:00`).toLocaleDateString("ru-RU")}
                    </strong>
                  </div>
                  <div>
                    <small className="mod-compare-data-label">Пол</small>
                    <strong className="mod-compare-data-value">
                      {getGenderRu(curVer.gender)}
                    </strong>
                  </div>
                  <div>
                    <small className="mod-compare-data-label">Пояс</small>
                    <strong className="mod-compare-data-value">{curVer.belt || "—"}</strong>
                  </div>
                  <div>
                    <small className="mod-compare-data-label">Разряд</small>
                    <strong className="mod-compare-data-value">{curVer.sport_rank || "—"}</strong>
                  </div>
                  {details?.coach && (
                    <div>
                      <small className="mod-compare-data-label">Тренер</small>
                      <strong className="mod-compare-data-value">
                        {details.coach.last_name} {details.coach.first_name}
                      </strong>
                    </div>
                  )}
                  {details?.club && (
                    <div>
                      <small className="mod-compare-data-label">Клуб</small>
                      <strong className="mod-compare-data-value">{details.club.name}</strong>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="mod-compare-empty">
                Это первая версия (нет текущей версии)
              </div>
            )}
          </div>

          {/* Новая версия */}
          <div className="mod-compare-card">
            <div className="mod-compare-card-label">
              Новая версия (v{newVer.version_number})
            </div>

            {photoUrl(newVer.photo_path) ? (
              <ZoomablePhoto
                src={photoUrl(newVer.photo_path)}
                alt=""
                className="mod-compare-photo"
              />
            ) : (
              <div className="mod-compare-avatar">
                {(newVer.first_name || "?").charAt(0)}
              </div>
            )}

            <h2 className="mod-compare-name">
              {newVer.last_name} {newVer.first_name} {newVer.middle_name || ""}
            </h2>
            <p className="mod-compare-subtitle">Спортсмен · Taekwondo WT</p>

            <div className="mod-compare-data">
              <div>
                <small className="mod-compare-data-label">Дата рождения</small>
                <strong className="mod-compare-data-value">
                  {new Date(`${newVer.birth_date}T00:00:00`).toLocaleDateString("ru-RU")}
                </strong>
              </div>
              <div>
                <small className="mod-compare-data-label">Пол</small>
                <strong className="mod-compare-data-value">
                  {getGenderRu(newVer.gender)}
                </strong>
              </div>
              <div>
                <small className="mod-compare-data-label">Пояс</small>
                <strong className="mod-compare-data-value">{newVer.belt || "—"}</strong>
              </div>
              <div>
                <small className="mod-compare-data-label">Разряд</small>
                <strong className="mod-compare-data-value">{newVer.sport_rank || "—"}</strong>
              </div>
              {details?.coach && (
                <div>
                  <small className="mod-compare-data-label">Тренер</small>
                  <strong className="mod-compare-data-value">
                    {details.coach.last_name} {details.coach.first_name}
                  </strong>
                </div>
              )}
              {details?.club && (
                <div>
                  <small className="mod-compare-data-label">Клуб</small>
                  <strong className="mod-compare-data-value">{details.club.name}</strong>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Комментарий и решение — только если не режим просмотра и версия ещё не рассмотрена */}
      {!isViewOnly && !isApproved && !isRejected && (
      <div className="mod-compare-decide">
        <div className="mod-compare-decide-card">
          <div style={{ marginBottom: "1.5rem" }}>
            <label className="mod-compare-decide-label">
              Комментарий (при отклонении)
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Укажите причину отклонения..."
              className="mod-compare-textarea"
            />
          </div>

          <div className="mod-compare-decide-row">
            <button
              onClick={() => decide("approved")}
              disabled={deciding}
              className="mod-compare-approve mod-compare-btn"
            >
              {deciding ? "Обработка..." : "✓ Одобрить"}
            </button>
            <button
              onClick={() => decide("rejected")}
              disabled={deciding}
              className="mod-compare-reject mod-compare-btn"
            >
              {deciding ? "Обработка..." : "✕ Отклонить"}
            </button>
          </div>
        </div>
      </div>
      )}
    </main>
  );
}
