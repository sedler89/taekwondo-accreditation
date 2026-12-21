import React from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useToast } from "../contexts/ToastContext";
import { getBaseUrl, fileUrl as photoUrl, authHeaders } from "../api";
import Paginated from "./Paginated";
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
  created_by_id?: number;
};

type HistoryItem = {
  id: number;
  athlete_id: number;
  version_number: number;
  status: string;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  created_at: string;
};

export default function Moderation() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications } = useNotifications();
  const { showToast } = useToast();
  const [pending, setPending] = React.useState<Version[]>([]);
  const [history, setHistory] = React.useState<HistoryItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [comment, setComment] = React.useState<Record<number, string>>({});
  const [coaches, setCoaches] = React.useState<Record<number, any>>({}); // athlete_id -> coach info

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${getBaseUrl()}/api/v1/moderation/pending`, {
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error();
      const versions = await res.json();
      setPending(versions);

      // Загружаем информацию о тренерах для каждой версии
      const coachesData: Record<number, any> = {};
      for (const version of versions) {
        try {
          const detailRes = await fetch(
            `${getBaseUrl()}/api/v1/moderation/${version.id}/details`,
            { headers: authHeaders() }
          );
          if (detailRes.ok) {
            const details = await detailRes.json();
            if (details.coach) {
              coachesData[version.athlete_id] = details.coach;
            }
          }
        } catch (err) {
          console.error("Ошибка загрузки информации о тренере:", err);
        }
      }
      setCoaches(coachesData);

      const res2 = await fetch(`${getBaseUrl()}/api/v1/moderation/history`, {
        headers: authHeaders(),
      });
      if (res2.ok) setHistory(await res2.json());
    } catch {
      setError("Не удалось загрузить список на модерацию.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function decide(versionId: number, status: "approved" | "rejected") {
    setError("");
    try {
      const res = await fetch(`${getBaseUrl()}/api/v1/moderation/${versionId}`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          comment: comment[versionId] || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.detail || "Не удалось сохранить решение.");
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка сохранения.");
    }
  }

  async function deleteClosedItems(itemsToDelete: HistoryItem[]) {
    setError("");
    try {
      for (const item of itemsToDelete) {
        const res = await fetch(`${getBaseUrl()}/api/v1/moderation/${item.id}`, {
          method: "DELETE",
          headers: authHeaders(),
        });
        if (!res.ok) {
          throw new Error("Не удалось удалить запись");
        }
      }
      showToast(`${itemsToDelete.length} ${itemsToDelete.length === 1 ? 'запись' : 'записей'} удалено`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось удалить историю.");
    }
  }

  if (user?.role !== "admin") {
    return (
      <main className="shell">
        <div className="global-error">Доступно только администратору.</div>
      </main>
    );
  }

  return (
    <main className="shell">
      <TopBar
        title="Модерация карточек"
        subtitle="Проверка изменений спортсменов"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="welcome">
        <p className="eyebrow">МОДЕРАЦИЯ</p>
        <h1>Карточки на проверке</h1>
        <p>{pending.length} записей ожидают решения.</p>
      </section>

      {error && <div className="global-error">{error}</div>}
      {loading && <p>Загружаем...</p>}

      {!loading && pending.length === 0 && (
        <div className="empty-state">
          <strong>Очередь пуста</strong>
          <p>Все карточки рассмотрены.</p>
        </div>
      )}

      <div className="moderation-list">
        {pending.map((item) => {
          const coach = coaches[item.athlete_id];
          return (
            <Link
              key={item.id}
              to={`/moderation/${item.id}`}
              style={{ textDecoration: "none", color: "inherit" }}
            >
              <article className="moderation-card">
                {photoUrl(item.photo_path) ? (
                  <img className="athlete-photo" src={photoUrl(item.photo_path)} alt="" />
                ) : (
                  <div className="athlete-avatar">{(item.first_name || "?").charAt(0)}</div>
                )}

                <div className="athlete-info" style={{ flex: 1, minWidth: 0 }}>
                  <h3>
                    {item.last_name} {item.first_name} {item.middle_name || ""}
                  </h3>
                  <p>
                    {item.belt} · {new Date(`${item.birth_date}T00:00:00`).toLocaleDateString("ru-RU")}
                  </p>
                  <small>
                    Версия {item.version_number} · {item.sport_rank || "Без разряда"}
                  </small>
                  {coach && (
                    <div style={{ marginTop: "0.5rem", color: "#94A3B8", fontSize: "0.85rem" }}>
                      От: {coach.last_name} {coach.first_name}
                    </div>
                  )}
                </div>

                <div style={{ color: "#94A3B8", fontSize: "0.875rem", minWidth: "120px", textAlign: "right" }}>
                  Нажмите для рассмотрения →
                </div>
              </article>
            </Link>
          );
        })}
      </div>

      {history.length > 0 && (
        <section className="athletes-section" style={{ marginTop: "2rem" }}>
          <h2>История рассмотрения</h2>
          <Paginated
            items={history}
            initialLimit={3}
            pageSize={10}
            emptyMessage="История пуста"
            modalTitle="История рассмотрения"
            getSearchText={(item) => `${item.last_name} ${item.first_name} ${item.middle_name || ""} версия ${item.version_number}`.toLowerCase()}
            renderItem={(item) => (
              <div
                className="competition-card"
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}
                onClick={() => navigate(`/moderation/${item.id}/view`)}
              >
                <div className="competition-card-content" style={{ flex: 1 }}>
                  <strong>
                    {item.last_name} {item.first_name}
                  </strong>
                  <span>Версия {item.version_number} · {new Date(item.created_at).toLocaleDateString("ru-RU")}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                  <span
                    style={{
                      color: item.status === "approved" ? "#4ADE80" : "#F87171",
                      fontWeight: 600,
                    }}
                  >
                    {item.status === "approved" ? "Одобрено" : "Отклонено"}
                  </span>
                  {item.status === "rejected" && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm("Удалить эту отклоненную версию из истории?")) {
                          fetch(`${getBaseUrl()}/api/v1/athlete-versions/${item.id}/history`, {
                            method: "DELETE",
                            headers: authHeaders(),
                          })
                            .then((res) => {
                              if (res.ok) {
                                showToast("Версия удалена из истории");
                                load();
                              } else {
                                showToast("Ошибка удаления");
                              }
                            })
                            .catch(() => showToast("Ошибка удаления"));
                        }
                      }}
                      style={{
                        padding: "0.4rem 0.8rem",
                        background: "#fee2e2",
                        color: "#a82032",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontSize: "0.85rem",
                        fontWeight: 600,
                      }}
                      title="Удалить отклоненную версию"
                    >
                      🗑️ Удалить
                    </button>
                  )}
                  <span style={{ color: "#94A3B8", fontSize: "0.875rem" }}>Просмотр →</span>
                </div>
              </div>
            )}
          />
        </section>
      )}
    </main>
  );
}

