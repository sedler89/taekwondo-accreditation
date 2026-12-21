import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useToast } from "../contexts/ToastContext";
import { getBaseUrl, authHeaders } from "../api";
import Paginated from "./Paginated";
import TopBar from "./TopBar";

type PasswordResetRequest = {
  id: number;
  status: string;
  message: string;
  admin_comment: string | null;
  created_at: string;
  reviewed_at: string | null;
};

type DeletionRequest = {
  id: number;
  athlete_id: number;
  reason: string;
  status: string;
  admin_comment: string | null;
  created_at: string;
  reviewed_at: string | null;
};

type CoachRequest = {
  id: number;
  club_id: number;
  message: string;
  status: string;
  admin_comment: string | null;
  created_at: string;
  reviewed_at: string | null;
};

function MyRequests() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications } = useNotifications();
  const { showToast } = useToast();
  const isCoach = user?.role === "coach";

  const [passwordResets, setPasswordResets] = React.useState<PasswordResetRequest[]>([]);
  const [deletionRequests, setDeletionRequests] = React.useState<DeletionRequest[]>([]);
  const [coachRequests, setCoachRequests] = React.useState<CoachRequest[]>([]);
  const [athleteVersions, setAthleteVersions] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    async function loadRequests() {
      setLoading(true);
      setError("");

      try {
        const headers = authHeaders();

        // Восстановление паролей
        const passwordRes = await fetch(`${getBaseUrl()}/api/v1/password-reset-requests`, { headers });
        if (passwordRes.ok) {
          setPasswordResets(await passwordRes.json());
        }

        // Архивирование (только для coach)
        if (isCoach) {
          const deletionRes = await fetch(`${getBaseUrl()}/api/v1/deletion-requests`, { headers });
          if (deletionRes.ok) {
            setDeletionRequests(await deletionRes.json());
          }

          // Заявки на присоединение к клубу
          const coachReqRes = await fetch(`${getBaseUrl()}/api/v1/coach-requests`, { headers });
          if (coachReqRes.ok) {
            setCoachRequests(await coachReqRes.json());
          }

          // Заявки на создание/изменение спортсменов (только отправленные на модерацию)
          const versionsRes = await fetch(`${getBaseUrl()}/api/v1/my-athlete-versions`, { headers });
          if (versionsRes.ok) {
            setAthleteVersions(await versionsRes.json());
          }
        }
      } catch (err) {
        setError("Не удалось загрузить заявки");
      } finally {
        setLoading(false);
      }
    }

    loadRequests();
  }, [isCoach]);

  async function deleteClosedCoachRequests(itemsToDelete: CoachRequest[]) {
    setError("");
    try {
      for (const item of itemsToDelete) {
        const res = await fetch(`${getBaseUrl()}/api/v1/coach-requests/${item.id}`, {
          method: "DELETE",
          headers: authHeaders(),
        });
        if (!res.ok) throw new Error("Не удалось удалить заявку");
      }
      showToast(`${itemsToDelete.length} ${itemsToDelete.length === 1 ? 'заявка' : 'заявок'} удалено`);
      setCoachRequests(coachRequests.filter(r => r.status === "pending"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось удалить историю");
    }
  }

  async function deleteClosedDeletionRequests(itemsToDelete: DeletionRequest[]) {
    setError("");
    try {
      for (const item of itemsToDelete) {
        const res = await fetch(`${getBaseUrl()}/api/v1/deletion-requests/${item.id}`, {
          method: "DELETE",
          headers: authHeaders(),
        });
        if (!res.ok) throw new Error("Не удалось удалить заявку");
      }
      showToast(`${itemsToDelete.length} ${itemsToDelete.length === 1 ? 'заявка' : 'заявок'} удалено`);
      setDeletionRequests(deletionRequests.filter(r => r.status === "pending"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось удалить историю");
    }
  }

  async function deleteClosedRequests(itemsToDelete: any[]) {
    setError("");
    try {
      const headers = authHeaders();

      // Удаляем только удаляемые типы заявок (не версии спортсменов)
      const deletableItems = itemsToDelete.filter(item => item.type !== "athlete_version");

      for (const item of deletableItems) {
        let url = "";
        if (item.type === "deletion") {
          url = `${getBaseUrl()}/api/v1/deletion-requests/${item.id.replace("deletion-", "")}`;
        } else if (item.type === "coach_request") {
          url = `${getBaseUrl()}/api/v1/coach-requests/${item.id.replace("coach-", "")}`;
        }

        if (url) {
          const res = await fetch(url, {
            method: "DELETE",
            headers,
          });
          if (!res.ok) throw new Error("Не удалось удалить");
        }
      }

      // Перезагружаем все данные
      const versionsRes = await fetch(`${getBaseUrl()}/api/v1/my-athlete-versions`, { headers });
      if (versionsRes.ok) {
        setAthleteVersions(await versionsRes.json());
      }

      const deletionRes = await fetch(`${getBaseUrl()}/api/v1/deletion-requests`, { headers });
      if (deletionRes.ok) {
        setDeletionRequests(await deletionRes.json());
      }

      const coachReqRes = await fetch(`${getBaseUrl()}/api/v1/coach-requests`, { headers });
      if (coachReqRes.ok) {
        setCoachRequests(await coachReqRes.json());
      }

      showToast(`${deletableItems.length} ${deletableItems.length === 1 ? 'заявка' : 'заявок'} удалено`);
    } catch (err) {
      console.error("Ошибка при удалении:", err);
      setError(err instanceof Error ? err.message : "Не удалось удалить историю");
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case "pending":
        return "На рассмотрении";
      case "approved":
        return "Одобрено";
      case "rejected":
        return "Отклонено";
      default:
        return status;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "#F59E0B";
      case "approved":
        return "#4ADE80";
      case "rejected":
        return "#F87171";
      default:
        return "#94A3B8";
    }
  };

  // Объединяем все заявки в один список
  const allRequests = React.useMemo(() => {
    type CombinedRequest = {
      id: string;
      type: string;
      title: string;
      athlete?: string;
      club?: string;
      status: string;
      created_at: string;
      moderated_at?: string | null;
      reviewed_at?: string | null;
      message?: string | null;
      admin_comment?: string | null;
    };
    const combined: CombinedRequest[] = [];

    // Заявки на создание/изменение спортсменов
    athleteVersions.forEach((v: any) => {
      combined.push({
        id: `athlete-version-${v.id}`,
        type: "athlete_version",
        title: v.version_number === 1 ? "Создание спортсмена" : "Изменение карточки",
        athlete: `${v.last_name} ${v.first_name}`,
        status: v.status,
        created_at: v.created_at,
        moderated_at: v.moderated_at,
        message: v.moderation_comment,
      });
    });

    // Заявки на архивирование
    deletionRequests.forEach((r: any) => {
      combined.push({
        id: `deletion-${r.id}`,
        type: "deletion",
        title: "Архивирование спортсмена",
        athlete: r.athlete_id,
        status: r.status,
        created_at: r.created_at,
        reviewed_at: r.reviewed_at,
        message: r.reason,
        admin_comment: r.admin_comment,
      });
    });

    // Заявки на присоединение к клубу
    coachRequests.forEach((r: any) => {
      combined.push({
        id: `coach-${r.id}`,
        type: "coach_request",
        title: "Присоединение к клубу",
        club: r.club_name,
        status: r.status,
        created_at: r.created_at,
        reviewed_at: r.reviewed_at,
        message: r.message,
        admin_comment: r.admin_comment,
      });
    });

    // Сортируем по дате (новые в начале)
    return combined.sort((a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [athleteVersions, deletionRequests, coachRequests]);

  async function withdrawRequest(req: any) {
    setError("");
    try {
      let url = "";
      if (req.type === "deletion") {
        url = `${getBaseUrl()}/api/v1/deletion-requests/${req.id.replace("deletion-", "")}`;
      } else if (req.type === "coach_request") {
        url = `${getBaseUrl()}/api/v1/coach-requests/${req.id.replace("coach-", "")}`;
      } else if (req.type === "athlete_version") {
        url = `${getBaseUrl()}/api/v1/athlete-versions/${req.id.replace("athlete-version-", "")}`;
      }

      if (!url) return;

      const res = await fetch(url, {
        method: "DELETE",
        headers: authHeaders(),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || "Не удалось отозвать заявку");
      }

      showToast("Заявка отозвана");

      // Перезагружаем все данные
      const versionsRes = await fetch(`${getBaseUrl()}/api/v1/my-athlete-versions`, { headers: authHeaders() });
      if (versionsRes.ok) {
        setAthleteVersions(await versionsRes.json());
      }

      const deletionRes = await fetch(`${getBaseUrl()}/api/v1/deletion-requests`, { headers: authHeaders() });
      if (deletionRes.ok) {
        setDeletionRequests(await deletionRes.json());
      }

      const coachReqRes = await fetch(`${getBaseUrl()}/api/v1/coach-requests`, { headers: authHeaders() });
      if (coachReqRes.ok) {
        setCoachRequests(await coachReqRes.json());
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Не удалось отозвать заявку";
      showToast(errorMessage);
      setError("");
    }
  }

  const renderRequestItem = (req: any) => {
    const getTypeLabel = () => {
      switch (req.type) {
        case "athlete_version":
          return req.title;
        case "deletion":
          return "Архивирование";
        case "coach_request":
          return "Присоединение";
        default:
          return "Заявка";
      }
    };

    return (
      <div
        style={{
          background: "#1E293B",
          border: "1px solid #334155",
          borderRadius: "8px",
          padding: "1rem",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", gap: "1rem", alignItems: "center", marginBottom: "0.5rem" }}>
              <strong style={{ color: "#F8FAFC" }}>{getTypeLabel()}</strong>
              <span
                style={{
                  fontSize: "0.75rem",
                  background: "#334155",
                  color: "#CBD5E1",
                  padding: "0.25rem 0.5rem",
                  borderRadius: "4px",
                }}
              >
                {req.athlete || req.club || `ID: ${req.id}`}
              </span>
            </div>
            {req.message && (
              <p style={{ color: "#CBD5E1", margin: "0.5rem 0", fontSize: "0.875rem" }}>
                {req.message}
              </p>
            )}
            {req.admin_comment && (
              <p style={{ color: "#FCA5A5", margin: "0.5rem 0", fontSize: "0.875rem" }}>
                Комментарий: {req.admin_comment}
              </p>
            )}
            <small style={{ color: "#94A3B8" }}>
              Подано: {new Date(req.created_at).toLocaleString("ru-RU")}
              {(req.reviewed_at || req.moderated_at) &&
                ` · Рассмотрено: ${new Date(req.reviewed_at || req.moderated_at).toLocaleString("ru-RU")}`
              }
            </small>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", alignItems: "flex-end", marginLeft: "1rem" }}>
            <span
              style={{
                color: getStatusColor(req.status),
                fontWeight: 600,
                whiteSpace: "nowrap",
              }}
            >
              {getStatusText(req.status)}
            </span>
            {req.status === "pending" && (
              <button
                onClick={() => withdrawRequest(req)}
                style={{
                  padding: "0.4rem 0.75rem",
                  background: "#DC2626",
                  color: "#F8FAFC",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                }}
              >
                Отозвать
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <main className="shell">
      <TopBar
        title="Мои заявки"
        subtitle="Taekwondo · World Taekwondo"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="welcome">
        <p className="eyebrow">МОИ ЗАЯВКИ</p>
        <h1>Все ваши заявки в одном месте</h1>
        <p>Следите за статусом рассмотрения заявок администратором.</p>
      </section>

      {error && <div className="global-error">{error}</div>}

      {loading && <p style={{ textAlign: "center", padding: "2rem" }}>Загружаем заявки...</p>}

      {!loading && (
        <section className="athletes-section">
          {isCoach ? (
            <>
              {/* Активные заявки */}
              <div style={{ marginBottom: "2rem" }}>
                <h2 style={{ marginBottom: "1rem", color: "inherit" }}>Активные заявки</h2>
                <Paginated
                  items={allRequests.filter(r => r.status === "pending")}
                  initialLimit={5}
                  pageSize={10}
                  emptyMessage="Нет активных заявок."
                  renderItem={renderRequestItem}
                />
              </div>

              {/* История заявок */}
              <div style={{ marginBottom: "2rem" }}>
                <h2 style={{ margin: "0 0 1rem 0", color: "inherit" }}>История</h2>
                <Paginated
                  items={allRequests.filter(r => r.status !== "pending")}
                  initialLimit={3}
                  pageSize={10}
                  emptyMessage="История пуста"
                  onDeleteHistory={deleteClosedRequests}
                  getIsHistoryItem={(item) => (item.status === "approved" || item.status === "rejected") && item.type !== "athlete_version"}
                  renderItem={renderRequestItem}
                />
              </div>
            </>
          ) : (
            /* Для спортсмена и других — все заявки на восстановление пароля */
            <Paginated
              items={passwordResets}
              initialLimit={5}
              pageSize={10}
              emptyMessage="Нет активных заявок."
              renderItem={(req) => (
                <div
                  style={{
                    background: "#1E293B",
                    border: "1px solid #334155",
                    borderRadius: "8px",
                    padding: "1rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <strong style={{ color: "#F8FAFC" }}>Восстановление пароля</strong>
                      <p style={{ color: "#CBD5E1", margin: "0.5rem 0" }}>{req.message}</p>
                      {req.admin_comment && (
                        <p style={{ color: "#FCA5A5", margin: "0.5rem 0", fontSize: "0.875rem" }}>
                          Комментарий: {req.admin_comment}
                        </p>
                      )}
                      <small style={{ color: "#94A3B8" }}>
                        Подано: {new Date(req.created_at).toLocaleString("ru-RU")}
                      </small>
                    </div>
                    <span
                      style={{
                        color: getStatusColor(req.status),
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        marginLeft: "1rem",
                      }}
                    >
                      {getStatusText(req.status)}
                    </span>
                  </div>
                </div>
              )}
            />
          )}
        </section>
      )}
    </main>
  );
}

export default MyRequests;

