import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { getBaseUrl, fileUrl as photoUrl, authHeaders } from "../api";
import AthleteProfile from "./AthleteProfile";
import TopBar from "./TopBar";

type UserProfile = {
  id: number;
  username: string;
  role: string;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  photo_path: string | null;
  club_id: number | null;
  club_name?: string | null;
  birth_date: string | null;
  gender: string | null;
  belt: string | null;
  sport_rank: string | null;
  description: string | null;
  created_at: string;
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

function MyProfile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications } = useNotifications();
  const [userProfile, setUserProfile] = React.useState<UserProfile | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  const isAthlete = user?.role === "athlete";

  React.useEffect(() => {
    if (isAthlete) {
      // Для спортсмена используем оригинальный компонент
      return;
    }

    async function loadProfile() {
      setLoading(true);
      setError("");

      try {
        const headers = authHeaders();
        // Загружаем полный профиль через /users/{id} чтобы получить club_name и все поля
        const meResponse = await fetch(`${getBaseUrl()}/api/v1/users/me`, { headers });
        if (!meResponse.ok) throw new Error("Не удалось загрузить профиль");
        const meData = await meResponse.json();

        const response = await fetch(`${getBaseUrl()}/api/v1/users/${meData.id}`, { headers });
        if (!response.ok) throw new Error("Не удалось загрузить профиль");
        const data: UserProfile = await response.json();
        setUserProfile(data);
      } catch (err) {
        setError("Не удалось загрузить вашу карточку.");
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [isAthlete]);

  // Для спортсмена используем оригинальный компонент
  if (isAthlete) {
    return <AthleteProfile />;
  }

  // Рендер для тренера/админа
  return (
    <main className="shell">
      <TopBar
        showBackButton={false}
        unreadNotifications={unreadNotifications}
      />

      {error && <div className="global-error">{error}</div>}

      {loading && <p className="empty-state" style={{ textAlign: 'center' }}>Загружаем профиль...</p>}

      {!loading && userProfile && (
        <section className="athletes-section">
          <div className="profile-card">
            <p className="profile-id">
              ID: {userProfile.id}
            </p>
            {userProfile.role === "coach" && userProfile.photo_path ? (
              <ZoomablePhoto
                src={photoUrl(userProfile.photo_path)}
                className="profile-photo"
                alt="Моя фотография"
              />
            ) : null}

            <p className="eyebrow">МОЙ ПРОФИЛЬ</p>
            <h2>
              {userProfile.last_name} {userProfile.first_name} {userProfile.middle_name || ""}
            </h2>
            <p className="profile-subtitle">
              {userProfile.role === "coach" ? "Тренер · Taekwondo WT" : "Администратор · Taekwondo WT"}
            </p>

            <div className="profile-details">
              <div>
                <small>Дата регистрации</small>
                <strong>
                  {new Date(userProfile.created_at).toLocaleDateString("ru-RU")}
                </strong>
              </div>

              {userProfile.club_name && (
                <div>
                  <small>Клуб</small>
                  <strong>{userProfile.club_name}</strong>
                </div>
              )}

              {userProfile.birth_date && (
                <div>
                  <small>Дата рождения</small>
                  <strong>
                    {new Date(userProfile.birth_date).toLocaleDateString("ru-RU")}
                  </strong>
                </div>
              )}

              {userProfile.gender && (
                <div>
                  <small>Пол</small>
                  <strong>
                    {userProfile.gender === "male" ? "Мужской" : "Женский"}
                  </strong>
                </div>
              )}

              {userProfile.belt && (
                <div>
                  <small>Пояс</small>
                  <strong>{userProfile.belt}</strong>
                </div>
              )}

              {userProfile.sport_rank && (
                <div>
                  <small>Спортивный разряд</small>
                  <strong>{userProfile.sport_rank}</strong>
                </div>
              )}

              {userProfile.description && (
                <div className="profile-description">
                  <small>О себе</small>
                  <p>{userProfile.description}</p>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

export default MyProfile;
