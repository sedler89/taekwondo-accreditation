import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { getBaseUrl, authHeaders, fileUrl as photoUrl } from "../api";
import TopBar from "./TopBar";

type SearchResult = {
  id: number;
  type: "athlete" | "coach";
  last_name: string;
  first_name: string;
  middle_name: string | null;
  birth_date?: string;
  belt?: string;
  sport_rank?: string | null;
  photo_path?: string | null;
  club_id?: number | null;
  username?: string;
};

export default function Search() {
  const { user, logout } = useAuth();
  const { unreadNotifications } = useNotifications();
  const navigate = useNavigate();
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<SearchResult[]>([]);
  const [history, setHistory] = React.useState<SearchResult[]>([]);
  const [showAllHistory, setShowAllHistory] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  // Загружаем историю из localStorage при монтировании
  React.useEffect(() => {
    if (!user?.id) return;
    const storageKey = `searchHistory_${user.id}`;
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      try {
        setHistory(JSON.parse(stored));
      } catch {}
    }
  }, [user?.id]);

  // Живой поиск при вводе
  React.useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    const timeoutId = setTimeout(() => {
      handleSearch();
    }, 300); // Задержка 300ms после окончания ввода

    return () => clearTimeout(timeoutId);
  }, [query]);

  async function handleSearch() {
    if (!query.trim()) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const headers = authHeaders();

      // Поиск спортсменов
      const athletesRes = await fetch(`${getBaseUrl()}/api/v1/search/athletes?q=${encodeURIComponent(query.trim())}`, { headers });
      const athletes = athletesRes.ok ? await athletesRes.json() : [];

      // Поиск тренеров
      const coachesRes = await fetch(`${getBaseUrl()}/api/v1/search/coaches?q=${encodeURIComponent(query.trim())}`, { headers });
      const coaches = coachesRes.ok ? await coachesRes.json() : [];

      // Фильтруем — убираем свой аккаунт
      const allResults = [
        ...athletes.map((a: any) => ({ ...a, type: "athlete" as const })),
        ...coaches.map((c: any) => ({ ...c, type: "coach" as const })),
      ].filter((result) => {
        // Если это coach, проверяем по username
        if (result.type === "coach") {
          return result.username !== user?.username;
        }
        // Если это athlete, проверяем по athlete_id в user
        if (result.type === "athlete" && user?.athlete_id) {
          return result.id !== user.athlete_id;
        }
        return true;
      });

      setResults(allResults);
    } catch (err) {
      setError("Не удалось выполнить поиск");
    } finally {
      setLoading(false);
    }
  }

  function openProfile(result: SearchResult) {
    if (!user?.id) return;

    // Сохраняем в историю (максимум 10 последних), привязанную к userId
    const storageKey = `searchHistory_${user.id}`;
    const newHistory = [
      result,
      ...history.filter((h) => !(h.type === result.type && h.id === result.id)),
    ].slice(0, 10);
    setHistory(newHistory);
    localStorage.setItem(storageKey, JSON.stringify(newHistory));

    if (result.type === "athlete") {
      navigate(`/profile/athlete/${result.id}`);
    } else {
      navigate(`/profile/coach/${result.id}`);
    }
  }

  return (
    <main className="shell">
      <TopBar
        title="Поиск"
        subtitle="Taekwondo · World Taekwondo"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="welcome">
        <p className="eyebrow">ПОИСК</p>
        <h1>Найти спортсмена или тренера</h1>
        <p>Начните вводить имя или фамилию — результаты появятся автоматически.</p>
      </section>

      <section className="athletes-section">
        <div style={{ marginBottom: "2rem" }}>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Начните вводить имя или фамилию..."
            autoFocus
            style={{
              width: "100%",
              padding: "0.75rem",
              borderRadius: "4px",
              border: "1px solid #334155",
              background: "#0F172A",
              color: "#F8FAFC",
              fontSize: "1rem",
            }}
          />
          {loading && <p style={{ marginTop: "0.5rem", color: "#94A3B8", fontSize: "0.875rem" }}>Ищем...</p>}
        </div>

        {error && <div className="global-error">{error}</div>}

        {/* История поиска — показываем только если нет активного запроса */}
        {!query.trim() && history.length > 0 && (
          <div style={{ display: "grid", gap: "1rem", marginBottom: "2rem" }}>
            {(showAllHistory ? history : history.slice(0, 3)).map((result) => (
              <div
                key={`${result.type}-${result.id}`}
                onClick={() => openProfile(result)}
                style={{
                  background: "#1E293B",
                  border: result.type === "athlete"
                    ? "2px solid #059669"
                    : "2px solid #DC2626",
                  borderRadius: "8px",
                  padding: "1rem",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "1rem",
                  transition: "transform 0.2s, box-shadow 0.2s",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "scale(1.02)";
                  e.currentTarget.style.boxShadow = result.type === "athlete"
                    ? "0 0 20px 2px rgba(5, 150, 105, 0.3)"
                    : "0 0 20px 2px rgba(220, 38, 38, 0.3)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "scale(1)";
                  e.currentTarget.style.boxShadow = "0 0 0 0 rgba(0, 0, 0, 0)";
                }}
              >
                {result.photo_path ? (
                  <img
                    src={photoUrl(result.photo_path)}
                    alt="Фото"
                    style={{
                      width: "60px",
                      height: "60px",
                      borderRadius: "50%",
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: "60px",
                      height: "60px",
                      borderRadius: "50%",
                      background: result.type === "athlete" ? "#059669" : "#DC2626",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.5rem",
                      fontWeight: 700,
                      color: "#F8FAFC",
                    }}
                  >
                    {result.first_name.charAt(0)}
                  </div>
                )}

                <div style={{ flex: 1 }}>
                  <strong style={{ display: "block", color: "#F8FAFC", fontSize: "1.1rem", marginBottom: "0.25rem" }}>
                    {result.last_name} {result.first_name} {result.middle_name || ""}
                  </strong>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "0.25rem 0.6rem",
                      background: result.type === "athlete" ? "#059669" : "#DC2626",
                      color: "#F8FAFC",
                      borderRadius: "6px",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      marginBottom: "0.5rem",
                    }}
                  >
                    {result.type === "athlete" ? "Спортсмен" : "Тренер"}
                  </span>
                  {result.belt && (
                    <p style={{ color: "#CBD5E1", fontSize: "0.875rem", margin: 0 }}>
                      {result.belt}
                      {result.sport_rank && ` · ${result.sport_rank}`}
                    </p>
                  )}
                </div>

                <span style={{ fontSize: "1.5rem", color: result.type === "athlete" ? "#059669" : "#DC2626" }}>→</span>
              </div>
            ))}

            {history.length > 3 && (
              <button
                onClick={() => setShowAllHistory(!showAllHistory)}
                style={{
                  padding: "0.75rem",
                  background: "#1E293B",
                  border: "1px solid #334155",
                  borderRadius: "8px",
                  color: "#38BDF8",
                  cursor: "pointer",
                  fontSize: "0.875rem",
                  fontWeight: 600,
                  transition: "all 0.2s",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "#334155";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "#1E293B";
                }}
              >
                {showAllHistory ? "Скрыть" : "Показать все"}
              </button>
            )}

            <button
              onClick={() => {
                if (!user?.id) return;
                const storageKey = `searchHistory_${user.id}`;
                localStorage.removeItem(storageKey);
                setHistory([]);
                setShowAllHistory(false);
              }}
              style={{
                padding: "0.75rem",
                background: "#1E293B",
                border: "1px solid #DC2626",
                borderRadius: "8px",
                color: "#DC2626",
                cursor: "pointer",
                fontSize: "0.875rem",
                fontWeight: 600,
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#DC2626";
                e.currentTarget.style.color = "#F8FAFC";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "#1E293B";
                e.currentTarget.style.color = "#DC2626";
              }}
            >
              Очистить историю
            </button>
          </div>
        )}

        {results.length > 0 && (
          <div style={{ display: "grid", gap: "1rem" }}>

            {results.map((result) => (
              <div
                key={`${result.type}-${result.id}`}
                onClick={() => openProfile(result)}
                style={{
                  background: "#1E293B",
                  border: result.type === "athlete"
                    ? "2px solid #059669"
                    : "2px solid #DC2626",
                  borderRadius: "8px",
                  padding: "1rem",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "1rem",
                  transition: "transform 0.2s, box-shadow 0.2s",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "scale(1.02)";
                  e.currentTarget.style.boxShadow = result.type === "athlete"
                    ? "0 0 20px 2px rgba(5, 150, 105, 0.3)"
                    : "0 0 20px 2px rgba(220, 38, 38, 0.3)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "scale(1)";
                  e.currentTarget.style.boxShadow = "0 0 0 0 rgba(0, 0, 0, 0)";
                }}
              >
                {result.photo_path ? (
                  <img
                    src={photoUrl(result.photo_path)}
                    alt="Фото"
                    style={{
                      width: "60px",
                      height: "60px",
                      borderRadius: "50%",
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: "60px",
                      height: "60px",
                      borderRadius: "50%",
                      background: result.type === "athlete" ? "#059669" : "#DC2626",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.5rem",
                      fontWeight: 700,
                      color: "#F8FAFC",
                    }}
                  >
                    {result.first_name.charAt(0)}
                  </div>
                )}

                <div style={{ flex: 1 }}>
                  <strong style={{ display: "block", color: "#F8FAFC", fontSize: "1.1rem", marginBottom: "0.25rem" }}>
                    {result.last_name} {result.first_name} {result.middle_name || ""}
                  </strong>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "0.25rem 0.6rem",
                      background: result.type === "athlete" ? "#059669" : "#DC2626",
                      color: "#F8FAFC",
                      borderRadius: "6px",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      marginBottom: "0.5rem",
                    }}
                  >
                    {result.type === "athlete" ? "Спортсмен" : "Тренер"}
                  </span>
                  {result.belt && (
                    <p style={{ color: "#CBD5E1", fontSize: "0.875rem", margin: 0 }}>
                      {result.belt}
                      {result.sport_rank && ` · ${result.sport_rank}`}
                    </p>
                  )}
                </div>

                <span style={{ fontSize: "1.5rem", color: result.type === "athlete" ? "#059669" : "#DC2626" }}>→</span>
              </div>
            ))}
          </div>
        )}

        {!loading && results.length === 0 && query && (
          <div className="empty-state">
            <strong>Ничего не найдено</strong>
            <p>Попробуйте изменить запрос.</p>
          </div>
        )}
      </section>
    </main>
  );
}
