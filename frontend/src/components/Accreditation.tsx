import React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useToast } from "../contexts/ToastContext";
import { useTheme } from "../contexts/ThemeContext";
import { apiGet, apiSend, fileUrl, filterOldRecords } from "../api";
import Paginated from "./Paginated";
import TopBar from "./TopBar";

type Accreditation = {
  id: number;
  athlete_id: number;
  status: string;
  valid_from: string;
  valid_until: string | null;
  document_number: string | null;
  comment: string | null;
  issued_by_id: number;
  issued_at: string;
};

type AccreditationEvent = {
  id: number;
  accreditation_id: number;
  action_type: string;
  action_date: string;
  valid_from: string;
  valid_until: string | null;
  document_number: string | null;
  comment: string | null;
  created_at: string;
};

type AthletePick = {
  id: number;
  last_name: string | null;
  first_name: string | null;
  middle_name: string | null;
  photo_path?: string | null;
};

function todayStr() { return new Date().toISOString().slice(0, 10); }
function plusYearStr() {
  const d = new Date(); d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
}
function fullName(a: AthletePick) {
  return [a.last_name, a.first_name, a.middle_name].filter(Boolean).join(" ");
}
function isSafePhotoUrl(url?: string | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const STATUS_LABEL: Record<string, string> = {
  active: "Активна", expired: "Истекла", revoked: "Отозвана",
};
const STATUS_COLOR: Record<string, string> = {
  active: "#23784d", expired: "#b55a00", revoked: "#a82032",
};

const ACTION_LABEL: Record<string, string> = {
  issued: "Выдана", revoked: "Отозвана", changed: "Изменена",
};
const ACTION_COLOR: Record<string, string> = {
  issued: "#23784d", revoked: "#a82032", changed: "#23784d",
};

const PAGE_SIZE = 10;

function AccreditationHistory({
  accreditations,
  athleteMap,
  onNavigate,
  isAdmin,
  showToast,
  onEventsLoaded,
}: {
  accreditations: Accreditation[];
  athleteMap: Record<number, string>;
  onNavigate: (athleteId: number) => void;
  isAdmin: boolean;
  showToast: (msg: string) => void;
  onEventsLoaded?: (count: number) => void;
}) {
  const { theme } = useTheme();
  const [events, setEvents] = React.useState<AccreditationEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    if (!loaded) {
      loadEvents();
      setLoaded(true);
    }
  }, [loaded]);

  async function loadEvents() {
    setLoadingEvents(true);
    try {
      const allEvents: AccreditationEvent[] = [];
      const uniqueAthleteIds = new Set<number>();

      for (const acc of accreditations) {
        uniqueAthleteIds.add(acc.athlete_id);
      }

      for (const athleteId of uniqueAthleteIds) {
        const accEvents = await apiGet<AccreditationEvent[]>(`/api/v1/accreditation/${athleteId}/events`);
        allEvents.push(...accEvents);
      }

      // Автоматически удаляем события старше месяца (только закрытые)
      const filtered = filterOldRecords(allEvents, "created_at");
      setEvents(filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
      if (onEventsLoaded) {
        onEventsLoaded(allEvents.length);
      }
    } catch (err) {
      console.error("Failed to load events:", err);
    } finally {
      setLoadingEvents(false);
    }
  }

  async function deleteEvent(eventId: number) {
    if (!confirm("Удалить эту запись из истории?")) return;
    try {
      await apiSend(`/api/v1/accreditation-event/${eventId}`, "DELETE");
      showToast("Запись удалена");
      setLoaded(false);
    } catch (err) {
      console.error("Failed to delete event:", err);
    }
  }

  async function deleteEvents(eventsToDelete: AccreditationEvent[]) {
    try {
      for (const event of eventsToDelete) {
        await apiSend(`/api/v1/accreditation-event/${event.id}`, "DELETE");
      }
      showToast(`${eventsToDelete.length} ${eventsToDelete.length === 1 ? 'запись' : 'записей'} удалено`);
      setLoaded(false);
    } catch (err) {
      console.error("Failed to delete events:", err);
    }
  }

  if (loadingEvents) {
    return <p style={{ padding: "2rem", textAlign: "center" }}>Загружаем историю...</p>;
  }

  if (events.length === 0) {
    return (
      <div className="empty-state">
        <strong>Истории нет</strong>
        <p>Список пуст.</p>
      </div>
    );
  }

  return (
    <Paginated
      items={events}
      initialLimit={3}
      pageSize={10}
      emptyMessage="Истории нет"
      modalTitle="История аккредитации"
      onDeleteHistory={isAdmin ? deleteEvents : undefined}
      getIsHistoryItem={() => true}
      getSearchText={(event) => {
        const accId = event.accreditation_id;
        const acc = accreditations.find(a => a.id === accId);
        const name = acc ? athleteMap[acc.athlete_id] ?? "" : "";
        const action = ACTION_LABEL[event.action_type] ?? event.action_type;
        const actionDate = new Date(event.action_date + "T00:00:00").toLocaleDateString("ru-RU");
        const from = new Date(event.valid_from + "T00:00:00").toLocaleDateString("ru-RU");
        const until = event.valid_until
          ? new Date(event.valid_until + "T00:00:00").toLocaleDateString("ru-RU")
          : "бессрочно";
        const doc = event.document_number ?? "";
        const cmnt = event.comment ?? "";
        return [name, action, actionDate, from, until, doc, cmnt].join(" ");
      }}
      renderItem={(event) => {
        const accId = event.accreditation_id;
        const acc = accreditations.find(a => a.id === accId);
        const name = acc ? athleteMap[acc.athlete_id] : "неизвестный";
        const action = ACTION_LABEL[event.action_type] ?? event.action_type;
        const color = ACTION_COLOR[event.action_type] ?? "#1E293B";
        const from = new Date(event.valid_from + "T00:00:00").toLocaleDateString("ru-RU");
        const until = event.valid_until
          ? new Date(event.valid_until + "T00:00:00").toLocaleDateString("ru-RU")
          : "бессрочно";

        return (
          <div className="competition-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem" }}>
            <div style={{ flex: 1 }}>
              {name && <strong>{name}</strong>}
              <p style={{ marginTop: name ? "4px" : 0 }}>
                <span style={{ color, fontWeight: 700 }}>{action}</span>
                {" · "}
                <span style={{ color: theme === "dark" ? "#F1F5F9" : "#000000" }}>{from} — {until}</span>
                {event.document_number && ` · № ${event.document_number}`}
              </p>
              {event.comment && <p>{event.comment}</p>}
            </div>
            {isAdmin && (
              <button
                className="edit-button accreditation-card-btn"
                onClick={() => onNavigate(acc?.athlete_id || 0)}
                style={{ whiteSpace: "nowrap", flexShrink: 0 }}
              >
                Карточка →
              </button>
            )}
          </div>
        );
      }}
    />
  );
}

export default function Accreditation() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const { athleteId } = useParams<{ athleteId?: string }>();
  const { unreadNotifications } = useNotifications();
  const { showToast } = useToast();

  const [accreditations, setAccreditations] = React.useState<Accreditation[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [eventsCount, setEventsCount] = React.useState(0);

  // Список спортсменов
  const [athletes, setAthletes] = React.useState<AthletePick[]>([]);
  const [athleteSearch, setAthleteSearch] = React.useState("");
  const [selectedAthlete, setSelectedAthlete] = React.useState<AthletePick | null>(null);
  const [showDropdown, setShowDropdown] = React.useState(false);
  const [loadingAthletes, setLoadingAthletes] = React.useState(false);

  // Текущая аккредитация выбранного спортсмена
  const [athleteAcc, setAthleteAcc] = React.useState<Accreditation | null | undefined>(undefined);
  const [loadingAcc, setLoadingAcc] = React.useState(false);

  // Поля формы
  const [validFrom, setValidFrom] = React.useState(todayStr());
  const [validUntil, setValidUntil] = React.useState(plusYearStr());
  const [documentNumber, setDocumentNumber] = React.useState("");
  const [comment, setComment] = React.useState("");
  // Для продления
  const [extendUntil, setExtendUntil] = React.useState(plusYearStr());

  const [submitting, setSubmitting] = React.useState(false);

  // Статусы аккредитации
  const [statsModal, setStatsModal] = React.useState<"active" | "revoked" | "expired" | "none" | null>(null);
  const [statsLoading, setStatsLoading] = React.useState(false);
  const [athletesByStatus, setAthletesByStatus] = React.useState<Record<string, AthletePick[]>>({});
  const [statsPage, setStatsPage] = React.useState(1);
  const [statsSearch, setStatsSearch] = React.useState("");

  const athleteMap = React.useMemo(() => {
    const m: Record<number, string> = {};
    athletes.forEach((a) => { m[a.id] = fullName(a); });
    return m;
  }, [athletes]);

  React.useEffect(() => {
    load();
    if (user?.role === "admin") {
      loadAthletes();
    }
  }, [athleteId, user]);

  // Закрыть dropdown при клике вне
  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as HTMLElement;
      if (!target.closest('.accreditation-form-card')) {
        setShowDropdown(false);
      }
    }
    if (showDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showDropdown]);

  async function loadAthletes() {
    try {
      setLoadingAthletes(true);
      const data = await apiGet<AthletePick[]>("/api/v1/athletes");
      setAthletes(data);
    }
    catch (err) {
      console.error("Failed to load athletes:", err);
    } finally {
      setLoadingAthletes(false);
    }
  }

  async function load() {
    setLoading(true); setError("");
    try {
      const data = athleteId
        ? await apiGet<Accreditation[]>(`/api/v1/accreditation/${athleteId}`)
        : await apiGet<Accreditation[]>("/api/v1/accreditation");
      setAccreditations(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить аккредитации.");
    } finally { setLoading(false); }
  }

  async function loadStatistics(status: "active" | "revoked" | "expired" | "none") {
    setStatsLoading(true);
    try {
      const allAthletes = await apiGet<AthletePick[]>("/api/v1/athletes?include_archived=true");
      const allAccreditations = await apiGet<Accreditation[]>("/api/v1/accreditation");

      // Группируем аккредитации по athlete_id, берём последнюю
      const latestAccByAthlete: Record<number, Accreditation> = {};
      allAccreditations.forEach(acc => {
        if (!latestAccByAthlete[acc.athlete_id] ||
            new Date(acc.issued_at) > new Date(latestAccByAthlete[acc.athlete_id].issued_at)) {
          latestAccByAthlete[acc.athlete_id] = acc;
        }
      });

      // Группируем спортсменов по статусам
      const byStatus: Record<string, AthletePick[]> = {
        active: [],
        revoked: [],
        expired: [],
        none: [],
      };

      allAthletes.forEach(athlete => {
        const latestAcc = latestAccByAthlete[athlete.id];
        if (!latestAcc) {
          byStatus.none.push(athlete);
        } else if (latestAcc.status === "active") {
          byStatus.active.push(athlete);
        } else if (latestAcc.status === "revoked") {
          byStatus.revoked.push(athlete);
        } else if (latestAcc.status === "expired") {
          byStatus.expired.push(athlete);
        }
      });

      setAthletesByStatus(byStatus);
    } catch (err) {
      console.error("Failed to load stats:", err);
    } finally {
      setStatsLoading(false);
    }
  }

  // Когда выбирается спортсмен — грузим его аккредитацию
  async function selectAthlete(a: AthletePick) {
    setSelectedAthlete(a);
    setAthleteSearch("");
    setShowDropdown(false);
    setAthleteAcc(undefined);
    setLoadingAcc(true);
    try {
      const accList = await apiGet<Accreditation[]>(`/api/v1/accreditation/${a.id}`);
      const latest = accList[0] ?? null;
      setAthleteAcc(latest);
      // Предзаполняем поля
      if (latest?.status === "active") {
        setExtendUntil(latest.valid_until || plusYearStr());
        setDocumentNumber(latest.document_number || "");
        setComment(latest.comment || "");
      } else if (latest?.status === "expired" && latest.document_number) {
        setDocumentNumber(latest.document_number);
        setComment("");
      } else {
        setDocumentNumber("");
        setComment("");
      }
      if (latest?.status !== "active") {
        setExtendUntil(plusYearStr());
      }
      setValidFrom(todayStr());
      setValidUntil(plusYearStr());
    } catch {
      setAthleteAcc(null);
    } finally {
      setLoadingAcc(false);
    }
  }

  function clearSelection() {
    setSelectedAthlete(null);
    setAthleteSearch("");
    setAthleteAcc(undefined);
  }

  async function handleIssue(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedAthlete) return;
    setSubmitting(true); setError("");
    try {
      await apiSend("/api/v1/accreditation", "POST", {
        athlete_id: selectedAthlete.id,
        status: "active",
        valid_from: validFrom,
        valid_until: validUntil || null,
        document_number: documentNumber.trim() || null,
        comment: comment.trim() || null,
      });
      showToast("Аккредитация выдана");
      clearSelection();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось выдать аккредитацию.");
    } finally { setSubmitting(false); }
  }

  async function handleExtend(e: React.FormEvent) {
    e.preventDefault();
    if (!athleteAcc) return;
    setSubmitting(true); setError("");
    try {
      await apiSend(`/api/v1/accreditation/${athleteAcc.id}`, "PUT", {
        valid_until: extendUntil || null,
        document_number: documentNumber.trim() || null,
        comment: comment.trim() || null,
      });
      showToast("Изменения сохранены");
      clearSelection();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка.");
    } finally { setSubmitting(false); }
  }

  async function handleRevoke() {
    if (!athleteAcc) return;
    setSubmitting(true); setError("");
    try {
      await apiSend(`/api/v1/accreditation/${athleteAcc.id}`, "PUT", { status: "revoked" });
      showToast("Аккредитация отозвана");
      clearSelection();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка.");
    } finally { setSubmitting(false); }
  }

  const filteredAthletes = athletes.filter((a) =>
    fullName(a).toLowerCase().includes(athleteSearch.toLowerCase())
  );

  // Определяем режим формы
  type FormMode = "none" | "new" | "active" | "expired";
  let formMode: FormMode = "none";
  if (selectedAthlete && !loadingAcc && athleteAcc !== undefined) {
    if (!athleteAcc || athleteAcc.status === "revoked") formMode = "new";
    else if (athleteAcc.status === "active") formMode = "active";
    else if (athleteAcc.status === "expired") formMode = "expired";
  }

  return (
    <main className="shell">
      <TopBar
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <div className="welcome"><h1>Аккредитация</h1></div>

      {error && <div className="global-error">{error}</div>}
      {loading && <p style={{ padding: "2rem", textAlign: "center" }}>Загружаем...</p>}

      {!loading && (
        <>
          {/* Форма выдачи (только admin) */}
          {user?.role === "admin" && (
            <section className="athletes-section" style={{ marginBottom: "2rem" }}>
              <div className="section-heading">
                <h2>Выдать аккредитацию</h2>
              </div>

              <div className="competition-card accreditation-form-card">
                {/* Шаг 1: выбор спортсмена */}
                <div className="form-grid">
                  <label className="full-width">
                    Спортсмен
                    {selectedAthlete ? (
                      <div className="accreditation-athlete-selected">
                        <span>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: "14px", height: "14px", verticalAlign: "middle", marginRight: "6px" }}>
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                          {fullName(selectedAthlete)}
                        </span>
                        <button
                          type="button"
                          onClick={clearSelection}
                          className="accreditation-clear-btn"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M18 6L6 18M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ) : (
                      <>
                        <input
                          placeholder="Введите фамилию или имя..."
                          value={athleteSearch}
                          onChange={(e) => { setAthleteSearch(e.target.value); setShowDropdown(true); }}
                          onFocus={() => setShowDropdown(true)}
                          onBlur={(e) => {
                            setTimeout(() => {
                              setShowDropdown(false);
                            }, 200);
                          }}
                          className="search-input"
                        />
                        {showDropdown && athleteSearch.length > 0 && (
                          <div
                            className="athlete-dropdown"
                            onMouseDown={(e) => e.preventDefault()}
                          >
                            {loadingAthletes && (
                              <div className="athlete-empty">Загружаем список...</div>
                            )}
                            {!loadingAthletes && filteredAthletes.length === 0 && (
                              <div className="athlete-empty">Не найдено</div>
                            )}
                            {!loadingAthletes && filteredAthletes.map((a) => (
                              <div
                                key={a.id}
                                onMouseDown={() => selectAthlete(a)}
                                className="athlete-dropdown-item"
                              >
                                {fullName(a)}
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </label>
                </div>

                {loadingAcc && <p className="accreditation-loading">Загружаем статус...</p>}

                {/* Режим: нет аккредитации или отозвана → выдать новую */}
                {formMode === "new" && (
                  <form onSubmit={handleIssue}>
                    <div className="form-grid">
                      <label>
                        Действительна с
                        <input type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} required />
                      </label>
                      <label>
                        Действительна до
                        <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
                      </label>
                      <label>
                        Номер документа
                        <input value={documentNumber} onChange={(e) => setDocumentNumber(e.target.value)} placeholder="Необязательно" />
                      </label>
                      <label>
                        Комментарий
                        <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Необязательно" />
                      </label>
                    </div>
                    <div className="form-actions">
                      <button className="add-button" type="submit" disabled={submitting}>
                        {submitting ? "Выдаём..." : "Выдать аккредитацию"}
                      </button>
                    </div>
                  </form>
                )}

                {/* Режим: аккредитация активна → редактировать, продлить или отозвать */}
                {formMode === "active" && athleteAcc && (
                  <form onSubmit={handleExtend}>
                    <div className="form-grid">
                      <label>
                        Действительна до
                        <input type="date" value={extendUntil} onChange={(e) => setExtendUntil(e.target.value)} />
                      </label>
                      <label>
                        Номер документа
                        <input value={documentNumber} onChange={(e) => setDocumentNumber(e.target.value)} placeholder="Необязательно" />
                      </label>
                      <label className="full-width">
                        Комментарий
                        <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Необязательно" />
                      </label>
                    </div>
                    <div className="form-actions">
                      <button className="delete-button" type="button" onClick={handleRevoke} disabled={submitting}>
                        Отозвать аккредитацию
                      </button>
                      <button className="add-button" type="submit" disabled={submitting} style={{ backgroundColor: "#23784d" }}>
                        {submitting ? "Сохраняем..." : "Сохранить изменения"}
                      </button>
                    </div>
                  </form>
                )}

                {/* Режим: аккредитация истекла → выдать заново */}
                {formMode === "expired" && athleteAcc && (
                  <form onSubmit={handleIssue}>
                    <div className="form-grid">
                      <label>
                        Действительна с
                        <input type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} required />
                      </label>
                      <label>
                        Действительна до
                        <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
                      </label>
                      {athleteAcc.document_number && (
                        <label className="full-width">
                          Номер документа
                          <input value={athleteAcc.document_number} disabled className="search-input" />
                        </label>
                      )}
                    </div>
                    <div className="form-actions">
                      <button className="add-button" type="submit" disabled={submitting}>
                        {submitting ? "Выдаём..." : "Выдать аккредитацию"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </section>
          )}

          {/* Статусы аккредитации */}
          {user?.role === "admin" && (
            <section className="athletes-section" style={{ marginBottom: "2rem" }}>
              <div className="section-heading">
                <h2>Статусы аккредитации</h2>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem" }}>
                <button
                  onClick={() => { loadStatistics("active"); setStatsModal("active"); }}
                  style={{
                    padding: "1rem",
                    background: "#e8f1e9",
                    border: "2px solid #23784d",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontSize: "1rem",
                    fontWeight: 600,
                    color: "#23784d",
                  }}
                >
                  Активна
                </button>
                <button
                  onClick={() => { loadStatistics("revoked"); setStatsModal("revoked"); }}
                  style={{
                    padding: "1rem",
                    background: "#fae9eb",
                    border: "2px solid #a82032",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontSize: "1rem",
                    fontWeight: 600,
                    color: "#a82032",
                  }}
                >
                  Отозвана
                </button>
                <button
                  onClick={() => { loadStatistics("expired"); setStatsModal("expired"); }}
                  style={{
                    padding: "1rem",
                    background: "#fdf3e8",
                    border: "2px solid #b55a00",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontSize: "1rem",
                    fontWeight: 600,
                    color: "#b55a00",
                  }}
                >
                  Истекла
                </button>
                <button
                  onClick={() => { loadStatistics("none"); setStatsModal("none"); }}
                  style={{
                    padding: "1rem",
                    background: "#f1f5f9",
                    border: "2px solid #64748b",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontSize: "1rem",
                    fontWeight: 600,
                    color: "#64748b",
                  }}
                >
                  Без аккредитации
                </button>
              </div>
            </section>
          )}

          {/* История аккредитаций */}
          <section className="athletes-section">
            <div className="section-heading">
              <h2>История аккредитации</h2>
              <span className="count">{eventsCount}</span>
            </div>

            <AccreditationHistory
              accreditations={accreditations}
              athleteMap={athleteMap}
              onNavigate={(id) => navigate(`/athlete/${id}`)}
              isAdmin={user?.role === "admin"}
              showToast={showToast}
              onEventsLoaded={(count) => setEventsCount(count)}
            />
          </section>
        </>
      )}

      {/* Модальное окно со списком спортсменов по статусам */}
      {statsModal && (
        <>
          <style>{theme === "dark" ? `
            .stats-modal-scroll::-webkit-scrollbar {
              width: 8px;
            }
            .stats-modal-scroll::-webkit-scrollbar-track {
              background: #0F172A;
            }
            .stats-modal-scroll::-webkit-scrollbar-thumb {
              background: #334155;
              border-radius: 4px;
            }
            .stats-modal-scroll::-webkit-scrollbar-thumb:hover {
              background: #475569;
            }
          ` : ""}</style>
          <div style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}>
            <div style={{
              background: theme === "dark" ? "#1E293B" : "white",
              borderRadius: "12px",
              padding: "2rem",
              maxWidth: "800px",
              width: "90%",
              maxHeight: "80vh",
              display: "flex",
              flexDirection: "column",
            }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
              <h3 style={{ margin: 0, color: theme === "dark" ? "#F8FAFC" : "#000" }}>
                {statsModal === "active" && "Спортсмены с активной аккредитацией"}
                {statsModal === "revoked" && "Спортсмены с отозванной аккредитацией"}
                {statsModal === "expired" && "Спортсмены с истекшей аккредитацией"}
                {statsModal === "none" && "Спортсмены без аккредитации"}
              </h3>
              <button onClick={() => { setStatsModal(null); setStatsPage(1); setStatsSearch(""); }} style={{
                background: "transparent",
                border: "none",
                fontSize: "1.5rem",
                cursor: "pointer",
                color: theme === "dark" ? "#F8FAFC" : "#000",
              }}>✕</button>
            </div>

            <input
              type="text"
              value={statsSearch}
              onChange={(e) => { setStatsSearch(e.target.value); setStatsPage(1); }}
              placeholder="Поиск по имени..."
              style={{
                width: "100%",
                padding: "0.75rem",
                marginBottom: "1rem",
                border: theme === "dark" ? "1px solid #334155" : "1px solid #e2e8f0",
                borderRadius: "6px",
                fontSize: "1rem",
                background: theme === "dark" ? "#0F172A" : "white",
                color: theme === "dark" ? "#F8FAFC" : "#000",
              }}
            />

            <div style={{
              flex: 1,
              overflowY: "auto",
              marginBottom: "1rem",
              ...(theme === "dark" ? {
                scrollbarColor: "#334155 #0F172A",
              } : {})
            }} className="stats-modal-scroll">
              {statsLoading ? (
                <p style={{ textAlign: "center", padding: "2rem", color: theme === "dark" ? "#F8FAFC" : "#000" }}>Загружаем...</p>
              ) : (() => {
                const list = athletesByStatus[statsModal] || [];
                const filtered = list.filter(a => fullName(a).toLowerCase().includes(statsSearch.toLowerCase()));
                const pageSize = 10;
                const totalPages = Math.ceil(filtered.length / pageSize);
                const start = (statsPage - 1) * pageSize;
                const paged = filtered.slice(start, start + pageSize);

                return filtered.length === 0 ? (
                  <p style={{ textAlign: "center", padding: "2rem", color: theme === "dark" ? "#94A3B8" : "#64748b" }}>Спортсменов не найдено</p>
                ) : (
                  <>
                    <div style={{ display: "grid", gap: "0.75rem" }}>
                      {paged.map((athlete) => (
                        <div key={athlete.id} style={{
                          padding: "1rem",
                          background: theme === "dark" ? "#0F172A" : "#f8fafc",
                          borderRadius: "6px",
                          border: theme === "dark" ? "1px solid #334155" : "1px solid #e2e8f0",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "1rem",
                        }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flex: 1, minWidth: 0 }}>
                            {isSafePhotoUrl(fileUrl(athlete.photo_path || "")) ? (
                              <img src={fileUrl(athlete.photo_path!)} alt={fullName(athlete)} style={{
                                width: "40px",
                                height: "40px",
                                borderRadius: "50%",
                                objectFit: "cover",
                                flexShrink: 0,
                              }} />
                            ) : (
                              <div style={{
                                width: "40px",
                                height: "40px",
                                borderRadius: "50%",
                                background: "#23784d",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                color: "white",
                                fontWeight: "bold",
                                flexShrink: 0,
                              }}>
                                {fullName(athlete).charAt(0).toUpperCase()}
                              </div>
                            )}
                            <strong style={{ color: theme === "dark" ? "#F8FAFC" : "#000", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fullName(athlete)}</strong>
                          </div>
                          <button
                            onClick={() => { navigate(`/athlete/${athlete.id}`); setStatsModal(null); setStatsPage(1); setStatsSearch(""); }}
                            style={{
                              padding: "0.5rem 1rem",
                              background: "#23784d",
                              color: "white",
                              border: "none",
                              borderRadius: "6px",
                              cursor: "pointer",
                              fontSize: "0.875rem",
                            }}
                          >
                            Перейти
                          </button>
                        </div>
                      ))}
                    </div>
                    {totalPages > 1 && (
                      <div style={{ display: "flex", justifyContent: "center", gap: "0.5rem", marginTop: "1rem", flexWrap: "wrap" }}>
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                          <button
                            key={page}
                            onClick={() => setStatsPage(page)}
                            style={{
                              padding: "0.5rem 0.75rem",
                              background: statsPage === page ? "#23784d" : (theme === "dark" ? "#334155" : "#e2e8f0"),
                              color: statsPage === page ? "white" : (theme === "dark" ? "#F8FAFC" : "#000"),
                              border: "none",
                              borderRadius: "4px",
                              cursor: "pointer",
                              fontSize: "0.875rem",
                            }}
                          >
                            {page}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
        </>
      )}
    </main>
  );
}
