import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { getBaseUrl, fileUrl as photoUrl, authHeaders } from "../api";
import TopBar from "./TopBar";

type Athlete = {
  id: number;
  current_version_id: number | null;
  last_name: string | null;
  first_name: string | null;
  middle_name: string | null;
  birth_date: string | null;
  gender: string | null;
  sport_rank: string | null;
  belt: string | null;
  photo_path: string | null;
  created_by_id: number;
  coach_name?: string;
};

function MyAthletes() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications } = useNotifications();
  const isCoach = user?.role === "coach";

  const [athletes, setAthletes] = React.useState<Athlete[]>([]);
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [currentPage, setCurrentPage] = React.useState(1);
  const pageSize = 9;

  // Debounce для поиска
  React.useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [search]);

  React.useEffect(() => {
    async function loadAthletes() {
      setLoading(true);
      setError("");
      try {
        const headers = authHeaders();
        const url = `${getBaseUrl()}/api/v1/athletes?q=${encodeURIComponent(debouncedSearch)}&include_archived=false`;

        const response = await fetch(url, { headers });
        if (!response.ok) {
          throw new Error("Не удалось загрузить спортсменов");
        }
        const data = await response.json();
        setAthletes(data);
        setCurrentPage(1);
      } catch (err) {
        setError("Не удалось загрузить список спортсменов");
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    loadAthletes();
  }, [debouncedSearch, isCoach]);

  const openAthlete = (athleteId: number) => {
    navigate(`/profile/athlete/${athleteId}`);
  };

  return (
    <>
      <TopBar
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <div className="welcome"><h1>Мои спортсмены</h1></div>

      <section className="athletes-section">
        <div className="search-box">
          <span>⌕</span>
          <input
            type="search"
            placeholder="Поиск по фамилии или имени..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        {loading && <p>Загружаем список спортсменов...</p>}

        {!loading && athletes.length === 0 && (
          <div className="empty-state">
            <strong>Спортсмены не найдены</strong>
            <p>
              {search
                ? "Попробуйте изменить поисковый запрос."
                : "Добавьте первую карточку спортсмена."}
            </p>
          </div>
        )}

        <div className="athlete-list">
          {athletes.slice((currentPage - 1) * pageSize, currentPage * pageSize).map((athlete) => (
            <article
              className="athlete-card"
              key={athlete.id}
              onClick={() => openAthlete(athlete.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  openAthlete(athlete.id);
                }
              }}
            >
              {athlete.photo_path && photoUrl(athlete.photo_path) ? (
                <img
                  className="athlete-photo"
                  src={photoUrl(athlete.photo_path)}
                  alt=""
                />
              ) : (
                <div className="athlete-avatar">
                  {(athlete.first_name || "?").charAt(0)}
                </div>
              )}

              <div className="athlete-info">
                <h3>
                  {athlete.last_name} {athlete.first_name}{" "}
                  {athlete.middle_name || ""}
                </h3>
                <p>{athlete.belt}</p>
                <small>{athlete.sport_rank || "Без разряда"}</small>
              </div>
              <span className="arrow">›</span>
            </article>
          ))}
        </div>

        {athletes.length > pageSize && (
          <div className="pagination" style={{ marginTop: "2rem", display: "flex", justifyContent: "center", gap: "0.5rem", flexWrap: "wrap" }}>
            {Array.from({ length: Math.ceil(athletes.length / pageSize) }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={page === currentPage ? "pagination-btn pagination-btn-active" : "pagination-btn"}
              >
                {page}
              </button>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export default MyAthletes;
