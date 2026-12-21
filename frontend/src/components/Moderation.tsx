import React from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useToast } from "../contexts/ToastContext";
import { getBaseUrl, fileUrl as photoUrl, authHeaders, filterOldRecords } from "../api";
import Paginated from "./Paginated";
import TopBar from "./TopBar";
import ConfirmDialog from "./ConfirmDialog";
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
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deleteVersionId, setDeleteVersionId] = React.useState<number | null>(null);
  const [deleteAllDialogOpen, setDeleteAllDialogOpen] = React.useState(false);
  const [isDeletingAll, setIsDeletingAll] = React.useState(false);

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
      if (res2.ok) {
        const historyData = await res2.json();
        // Автоматически удаляем записи старше месяца с момента РАССМОТРЕНИЯ
        const filtered = filterOldRecords(historyData, "moderated_at");
        setHistory(filtered);
      }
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
          showBackButton={true}
          unreadNotifications={unreadNotifications}
        />

        <div className="welcome">
          <h1>Модерация</h1>
        </div>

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
                    <div className="athlete-info-note">
                      От: {coach.last_name} {coach.first_name}
                    </div>
                  )}
                </div>

                <div className="moderation-note">
                  Нажмите для рассмотрения
                </div>
              </article>
            </Link>
          );
        })}
      </div>

      {history.length > 0 && (
        <section className="athletes-section">
          <h2>История рассмотрения</h2>
          <Paginated
            items={history}
            initialLimit={3}
            pageSize={10}
            emptyMessage="История пуста"
            modalTitle="История рассмотрения"
            getSearchText={(item) => `${item.last_name} ${item.first_name} ${item.middle_name || ""} версия ${item.version_number}`.toLowerCase()}
            getIsHistoryItem={(item) => item.status === "rejected"}
            onDeleteHistory={async (itemsToDelete) => {
              setDeleteAllDialogOpen(true);
            }}
            renderItem={(item) => (
              <div
                className="competition-card"
                onClick={() => navigate(`/moderation/${item.id}/view`)}
              >
                <div className="competition-card-content">
                  <strong>
                    {item.last_name} {item.first_name}
                  </strong>
                  <span>Версия {item.version_number} · {new Date(item.created_at).toLocaleDateString("ru-RU")}</span>
                </div>
                <div className="competition-actions">
                  <span className="coach-badge">
                    {item.status === "approved" ? "Одобрено" : "Отклонено"}
                  </span>
                  {item.status === "rejected" && (
                    <button
                      className="delete-button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteVersionId(item.id);
                        setDeleteDialogOpen(true);
                      }}
                      title="Удалить отклоненную версию"
                    >
                      Удалить
                    </button>
                  )}
                  <span className="arrow">›</span>
                </div>
              </div>
            )}
          />
        </section>
      )}

      <ConfirmDialog
        isOpen={deleteDialogOpen}
        title="Удалить отклоненную версию?"
        message="Вы уверены? Эта версия будет удалена из истории навсегда."
        onConfirm={async () => {
          if (!deleteVersionId) return;
          try {
            const res = await fetch(`${getBaseUrl()}/api/v1/athlete-versions/${deleteVersionId}/history`, {
              method: "DELETE",
              headers: authHeaders(),
            });
            if (res.ok) {
              showToast("Версия удалена из истории");
              load();
            } else {
              showToast("Ошибка удаления");
            }
          } catch {
            showToast("Ошибка удаления");
          } finally {
            setDeleteDialogOpen(false);
            setDeleteVersionId(null);
          }
        }}
        onCancel={() => {
          setDeleteDialogOpen(false);
          setDeleteVersionId(null);
        }}
        confirmText="Удалить"
        cancelText="Отменить"
      />

      <ConfirmDialog
        isOpen={deleteAllDialogOpen}
        title="Удалить все отклонённые версии?"
        message={`Вы уверены? Это удалит ${history.filter(i => i.status === "rejected").length} отклонённых версий из истории.`}
        onConfirm={async () => {
          setIsDeletingAll(true);
          const rejectedItems = history.filter(i => i.status === "rejected");
          try {
            for (const item of rejectedItems) {
              await fetch(`${getBaseUrl()}/api/v1/athlete-versions/${item.id}/history`, {
                method: "DELETE",
                headers: authHeaders(),
              });
            }
            showToast(`Удалено ${rejectedItems.length} версий`);
            load();
          } catch {
            showToast("Ошибка удаления");
          } finally {
            setIsDeletingAll(false);
            setDeleteAllDialogOpen(false);
          }
        }}
        onCancel={() => setDeleteAllDialogOpen(false)}
        confirmText={isDeletingAll ? "Удаляем..." : "Удалить"}
        cancelText="Отменить"
      />
    </main>
  );
}

