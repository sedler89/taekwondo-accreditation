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
  created_at: string;
};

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
        const response = await fetch(`${getBaseUrl()}/api/v1/users/me`, { headers });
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
        title="Моя карточка"
        subtitle="Taekwondo · World Taekwondo"
        showBackButton={false}
        unreadNotifications={unreadNotifications}
      />

      {error && <div className="global-error">{error}</div>}

      {loading && <p style={{ padding: '2rem', textAlign: 'center', color: '#94A3B8' }}>Загружаем профиль...</p>}

      {!loading && userProfile && (
        <section className="athletes-section">
          <div className="profile-card" style={{ position: "relative" }}>
            <p style={{
              position: "absolute",
              top: "1rem",
              right: "1rem",
              fontSize: "0.75rem",
              color: "#64748B",
              fontFamily: "monospace"
            }}>
              ID: {userProfile.id}
            </p>
            {userProfile.photo_path ? (
              <img
                className="profile-photo"
                src={photoUrl(userProfile.photo_path)}
                alt="Моя фотография"
              />
            ) : (
              <div className="profile-avatar">
                {userProfile.first_name.charAt(0)}
              </div>
            )}

            <p className="eyebrow">МОЙ ПРОФИЛЬ</p>
            <h2>
              {userProfile.last_name} {userProfile.first_name} {userProfile.middle_name || ""}
            </h2>

            <div className="profile-details">
              <div>
                <small>Логин</small>
                <strong>{userProfile.username}</strong>
              </div>
              <div>
                <small>Роль</small>
                <strong>{userProfile.role === "coach" ? "Тренер" : "Администратор"}</strong>
              </div>
              <div>
                <small>Дата регистрации</small>
                <strong>
                  {new Date(userProfile.created_at).toLocaleDateString("ru-RU")}
                </strong>
              </div>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

export default MyProfile;
