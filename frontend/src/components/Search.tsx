import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useTheme } from "../contexts/ThemeContext";
import { getBaseUrl, authHeaders, fileUrl as photoUrl, filterOldRecords } from "../api";
import TopBar from "./TopBar";
import ConfirmDialog from "./ConfirmDialog";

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

type HistoryItem = SearchResult & {
  timestamp: string;
};

export default function Search() {
  const { user, logout } = useAuth();
  const { unreadNotifications } = useNotifications();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<SearchResult[]>([]);
  const [history, setHistory] = React.useState<HistoryItem[]>([]);
  const [showAllHistory, setShowAllHistory] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [currentPage, setCurrentPage] = React.useState(1);
  const [showDeleteConfirm, setShowDeleteConfirm] = React.useState(false);
  const pageSize = 10;

  // Загружаем историю из localStorage при монтировании
  React.useEffect(() => {
    if (!user?.id) return;
    const storageKey = `searchHistory_${user.id}`;
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        // Автоматически удаляем записи старше 1 месяца (для теста 1 минута)
        const filtered = filterOldRecords(parsed, "timestamp");
        setHistory(filtered);
        // Сохраняем очищенную историю
        if (filtered.length !== parsed.length) {
          localStorage.setItem(storageKey, JSON.stringify(filtered));
        }
      } catch {}
    }
  }, [user?.id]);

  // Живой поиск при вводе
  React.useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setCurrentPage(1);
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
    const newItem: HistoryItem = {
      ...result,
      timestamp: new Date().toISOString(),
    };
    const newHistory = [
      newItem,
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

  function renderResultCard(result: SearchResult) {
    const isAthlete = result.type === "athlete";
    return (
      <div
        key={`${result.type}-${result.id}`}
        onClick={() => openProfile(result)}
        className={`search-result-card ${isAthlete ? "search-result-card-athlete" : "search-result-card-coach"}`}
      >
        {result.photo_path ? (
          <img
            src={photoUrl(result.photo_path)}
            alt="Фото"
            className="search-result-photo"
          />
        ) : (
          <div className={`search-result-avatar ${isAthlete ? "search-result-avatar-athlete" : "search-result-avatar-coach"}`}>
            {result.first_name.charAt(0)}
          </div>
        )}

        <div className="search-result-info">
          <strong className="search-result-name">
            {result.last_name} {result.first_name} {result.middle_name || ""}
          </strong>
          <span className={`search-result-badge ${isAthlete ? "search-result-badge-athlete" : "search-result-badge-coach"}`}>
            {isAthlete ? "Спортсмен" : "Тренер"}
          </span>
          {result.belt && (
            <p className="search-result-meta">
              {result.belt}
              {result.sport_rank && ` · ${result.sport_rank}`}
            </p>
          )}
        </div>

        <span className={`search-result-arrow ${isAthlete ? "search-result-arrow-athlete" : "search-result-arrow-coach"}`}>→</span>
      </div>
    );
  }

  return (
    <main className="shell">
      <TopBar
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <div className="welcome">
        <h1>Поиск</h1>
      </div>

      <section className="athletes-section">
        <div style={{ marginBottom: "2rem" }}>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Начните вводить имя или фамилию..."
            autoFocus
            className="search-page-input"
          />
          {loading && <p className="search-loading">Ищем...</p>}
        </div>

        {error && <div className="global-error">{error}</div>}

        {/* История поиска — показываем только если нет активного запроса */}
        {!query.trim() && history.length > 0 && (
          <div className="search-history-actions">
            {(showAllHistory ? history : history.slice(0, 3)).map(renderResultCard)}

            {history.length > 3 && (
              <button
                onClick={() => setShowAllHistory(!showAllHistory)}
                className="search-toggle-btn"
              >
                {showAllHistory ? "Скрыть" : "Показать все"}
              </button>
            )}

            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="search-clear-btn-danger"
            >
              Очистить историю
            </button>
          </div>
        )}

        {results.length > 0 && (
          <div>
            <div className="search-results-grid">
              {results.slice((currentPage - 1) * pageSize, currentPage * pageSize).map(renderResultCard)}
            </div>
            {Math.ceil(results.length / pageSize) > 1 && (
              <div className="pagination" style={{ marginTop: "2rem", display: "flex", justifyContent: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                {Array.from({ length: Math.ceil(results.length / pageSize) }, (_, i) => i + 1).map((page) => (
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
          </div>
        )}

        {!loading && results.length === 0 && query && (
          <div className="empty-state">
            <strong>Ничего не найдено</strong>
            <p>Попробуйте изменить запрос.</p>
          </div>
        )}
      </section>

      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Удалить историю поиска?"
        message={`Вы уверены? Это удалит ${history.length} записей из истории.`}
        onConfirm={() => {
          if (!user?.id) return;
          const storageKey = `searchHistory_${user.id}`;
          localStorage.removeItem(storageKey);
          setHistory([]);
          setShowAllHistory(false);
          setShowDeleteConfirm(false);
        }}
        onCancel={() => setShowDeleteConfirm(false)}
        confirmText="Удалить"
        cancelText="Отменить"
      />
    </main>
  );
}
