import React from "react";
import { useNavigate, useParams } from "react-router-dom";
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

export default function ModerationCompare() {
  const { user } = useAuth();
  const { unreadNotifications } = useNotifications();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { versionId } = useParams<{ versionId: string }>();

  // Режим просмотра — без кнопок одобрить/отклонить
  const isViewOnly = window.location.pathname.endsWith("/view");
  const [details, setDetails] = React.useState<VersionDetails | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [comment, setComment] = React.useState("");
  const [deciding, setDeciding] = React.useState(false);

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

  if (user?.role !== "admin") {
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
          title="Сравнение версий"
          subtitle="Загрузка..."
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
          title="Сравнение версий"
          subtitle="Ошибка"
          showBackButton={true}
          unreadNotifications={unreadNotifications}
        />
        <div className="global-error">{error || "Версия не найдена"}</div>
      </main>
    );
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
        title="Сравнение версий карточки"
        subtitle="Рассмотрение заявки"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      {/* Блок с информацией о тренере в верху по центру */}
      <div style={{ display: "flex", justifyContent: "center", marginBottom: "3rem", marginTop: "2rem" }}>
        <div style={{
          background: "#1E293B",
          border: "1px solid #334155",
          borderRadius: "8px",
          padding: "1.5rem 2rem",
          textAlign: "center",
        }}>
          <div style={{ color: "#F8FAFC", fontWeight: 700, marginBottom: "0.75rem" }}>
            Заявку подал тренер
          </div>
          <div style={{ color: "#F8FAFC", fontSize: "1.1rem", fontWeight: 600 }}>
            {coach ? (
              <>
                {coach.last_name} {coach.first_name} {coach.middle_name || ""}
                <div style={{ color: "#94A3B8", fontSize: "0.875rem", fontWeight: 400, marginTop: "0.25rem" }}>
                  @{coach.username}
                </div>
              </>
            ) : (
              "Тренер не найден"
            )}
          </div>
        </div>
      </div>

      {/* Две карточки по центру */}
      <div style={{ display: "flex", justifyContent: "center", marginBottom: "3rem" }}>
        <div style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "2rem",
          maxWidth: "1200px",
          width: "100%",
        }}>
          {/* Текущая версия */}
          <div style={{
            background: "#1E293B",
            border: "3px solid #059669",
            borderRadius: "12px",
            padding: "2rem",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            boxShadow: "0 0 30px rgba(5, 150, 105, 0.3)",
          }}>
            <div style={{ color: "#F8FAFC", fontWeight: 700, fontSize: "0.9rem", marginBottom: "1.5rem", alignSelf: "flex-start" }}>
              Текущая версия {curVer && `(v${curVer.version_number})`}
            </div>
            {curVer ? (
              <>
                {/* Аватарка по центру */}
                {photoUrl(curVer.photo_path) ? (
                  <img
                    src={photoUrl(curVer.photo_path)}
                    alt=""
                    style={{
                      width: "120px",
                      height: "120px",
                      borderRadius: "50%",
                      objectFit: "cover",
                      border: "3px solid #059669",
                      marginBottom: "1.5rem",
                    }}
                  />
                ) : (
                  <div style={{
                    width: "120px",
                    height: "120px",
                    borderRadius: "50%",
                    background: "#059669",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "2.5rem",
                    fontWeight: 700,
                    color: "#F8FAFC",
                    marginBottom: "1.5rem",
                  }}>
                    {(curVer.first_name || "?").charAt(0)}
                  </div>
                )}

                {/* ФИО */}
                <h2 style={{ fontSize: "1.3rem", fontWeight: 700, color: "#6EE7B7", marginBottom: "0.25rem", textAlign: "center" }}>
                  {curVer.last_name} {curVer.first_name} {curVer.middle_name || ""}
                </h2>
                <p style={{ color: "#A7F3D0", textAlign: "center", marginBottom: "1.5rem", fontSize: "0.9rem" }}>
                  Спортсмен · Taekwondo WT
                </p>

                {/* Данные в сетке 2х3 */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem", marginBottom: "1.5rem", width: "100%" }}>
                  <div>
                    <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Дата рождения</small>
                    <strong style={{ color: "#F0FDF4", fontSize: "0.95rem" }}>
                      {new Date(`${curVer.birth_date}T00:00:00`).toLocaleDateString("ru-RU")}
                    </strong>
                  </div>
                  <div>
                    <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Пол</small>
                    <strong style={{ color: "#F0FDF4", fontSize: "0.95rem" }}>
                      {getGenderRu(curVer.gender)}
                    </strong>
                  </div>
                  <div>
                    <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Пояс</small>
                    <strong style={{ color: "#F0FDF4", fontSize: "0.95rem" }}>{curVer.belt || "—"}</strong>
                  </div>
                  <div>
                    <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Разряд</small>
                    <strong style={{ color: "#F0FDF4", fontSize: "0.95rem" }}>{curVer.sport_rank || "—"}</strong>
                  </div>
                  {details?.coach && (
                    <div>
                      <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Тренер</small>
                      <strong style={{ color: "#F0FDF4", fontSize: "0.95rem" }}>
                        {details.coach.last_name} {details.coach.first_name}
                      </strong>
                    </div>
                  )}
                  {details?.club && (
                    <div>
                      <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Клуб</small>
                      <strong style={{ color: "#F0FDF4", fontSize: "0.95rem" }}>{details.club.name}</strong>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div style={{
                color: "#94A3B8",
                textAlign: "center",
                padding: "2rem",
                fontSize: "0.95rem",
              }}>
                Это первая версия (нет текущей версии)
              </div>
            )}
          </div>

          {/* Новая версия */}
          <div style={{
            background: "#1E293B",
            border: "3px solid #059669",
            borderRadius: "12px",
            padding: "2rem",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            boxShadow: "0 0 30px rgba(5, 150, 105, 0.3)",
          }}>
            <div style={{ color: "#F8FAFC", fontWeight: 700, fontSize: "0.9rem", marginBottom: "1.5rem", alignSelf: "flex-start" }}>
              Новая версия (v{newVer.version_number})
            </div>

            {/* Аватарка по центру */}
            {photoUrl(newVer.photo_path) ? (
              <img
                src={photoUrl(newVer.photo_path)}
                alt=""
                style={{
                  width: "120px",
                  height: "120px",
                  borderRadius: "50%",
                  objectFit: "cover",
                  border: "3px solid #059669",
                  marginBottom: "1.5rem",
                }}
              />
            ) : (
              <div style={{
                width: "120px",
                height: "120px",
                borderRadius: "50%",
                background: "#059669",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "2.5rem",
                fontWeight: 700,
                color: "#F8FAFC",
                marginBottom: "1.5rem",
              }}>
                {(newVer.first_name || "?").charAt(0)}
              </div>
            )}

            {/* ФИО */}
            <h2 style={{ fontSize: "1.3rem", fontWeight: 700, color: "#6EE7B7", marginBottom: "0.25rem", textAlign: "center" }}>
              {newVer.last_name} {newVer.first_name} {newVer.middle_name || ""}
            </h2>
            <p style={{ color: "#A7F3D0", textAlign: "center", marginBottom: "1.5rem", fontSize: "0.9rem" }}>
              Спортсмен · Taekwondo WT
            </p>

            {/* Данные в сетке 2х3 */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem", marginBottom: "1.5rem", width: "100%" }}>
              <div>
                <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Дата рождения</small>
                <strong style={{ color: "#F0FDF4", fontSize: "0.95rem" }}>
                  {new Date(`${newVer.birth_date}T00:00:00`).toLocaleDateString("ru-RU")}
                </strong>
              </div>
              <div>
                <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Пол</small>
                <strong style={{ color: "#F0FDF4", fontSize: "0.95rem" }}>
                  {getGenderRu(newVer.gender)}
                </strong>
              </div>
              <div>
                <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Пояс</small>
                <strong style={{ color: "#F0FDF4", fontSize: "0.95rem" }}>{newVer.belt || "—"}</strong>
              </div>
              <div>
                <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Разряд</small>
                <strong style={{ color: "#F0FDF4", fontSize: "0.95rem" }}>{newVer.sport_rank || "—"}</strong>
              </div>
              {details?.coach && (
                <div>
                  <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Тренер</small>
                  <strong style={{ color: "#F0FDF4", fontSize: "0.95rem" }}>
                    {details.coach.last_name} {details.coach.first_name}
                  </strong>
                </div>
              )}
              {details?.club && (
                <div>
                  <small style={{ color: "#A7F3D0", display: "block", marginBottom: "0.25rem" }}>Клуб</small>
                  <strong style={{ color: "#F0FDF4", fontSize: "0.95rem" }}>{details.club.name}</strong>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Комментарий и решение — только если не режим просмотра */}
      {!isViewOnly && (
      <div style={{ display: "flex", justifyContent: "center" }}>
        <div style={{
          background: "#1E293B",
          border: "1px solid #334155",
          borderRadius: "8px",
          padding: "2rem",
          maxWidth: "1200px",
          width: "100%",
        }}>
          <div style={{ marginBottom: "1.5rem" }}>
            <label style={{ color: "#F8FAFC", display: "block", marginBottom: "0.75rem", fontWeight: 600 }}>
              Комментарий (при отклонении)
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Укажите причину отклонения..."
              style={{
                width: "100%",
                padding: "1rem",
                borderRadius: "6px",
                border: "1px solid #334155",
                background: "#0F172A",
                color: "#F8FAFC",
                fontFamily: "inherit",
                minHeight: "100px",
                fontSize: "0.95rem",
              }}
            />
          </div>

          <div style={{ display: "flex", gap: "1rem" }}>
            <button
              onClick={() => decide("approved")}
              disabled={deciding}
              style={{
                flex: 1,
                padding: "1rem 1.5rem",
                background: "#38BDF8",
                color: "#0F172A",
                border: "none",
                borderRadius: "6px",
                fontWeight: 600,
                cursor: "pointer",
                opacity: deciding ? 0.6 : 1,
                fontSize: "0.95rem",
              }}
            >
              {deciding ? "Обработка..." : "✓ Одобрить"}
            </button>
            <button
              onClick={() => decide("rejected")}
              disabled={deciding}
              style={{
                flex: 1,
                padding: "1rem 1.5rem",
                background: "#DC2626",
                color: "#F8FAFC",
                border: "none",
                borderRadius: "6px",
                fontWeight: 600,
                cursor: "pointer",
                opacity: deciding ? 0.6 : 1,
                fontSize: "0.95rem",
              }}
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
