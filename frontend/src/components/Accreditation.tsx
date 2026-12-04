import React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useToast } from "../contexts/ToastContext";
import { apiGet, apiSend } from "../api";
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

type AthletePick = {
  id: number;
  last_name: string | null;
  first_name: string | null;
  middle_name: string | null;
};

function todayStr() { return new Date().toISOString().slice(0, 10); }
function plusYearStr() {
  const d = new Date(); d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
}
function fullName(a: AthletePick) {
  return [a.last_name, a.first_name, a.middle_name].filter(Boolean).join(" ");
}

const STATUS_LABEL: Record<string, string> = {
  active: "Активна", expired: "Истекла", revoked: "Отозвана",
};
const STATUS_COLOR: Record<string, string> = {
  active: "#23784d", expired: "#b55a00", revoked: "#a82032",
};

const PAGE_SIZE = 10;

function AccreditationHistory({
  accreditations,
  athleteMap,
  onNavigate,
  isAdmin,
}: {
  accreditations: Accreditation[];
  athleteMap: Record<number, string>;
  onNavigate: (athleteId: number) => void;
  isAdmin: boolean;
}) {
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return accreditations;
    return accreditations.filter((acc) => {
      const name = (athleteMap[acc.athlete_id] ?? "").toLowerCase();
      const status = (STATUS_LABEL[acc.status] ?? acc.status).toLowerCase();
      const from = new Date(acc.valid_from + "T00:00:00").toLocaleDateString("ru-RU");
      const until = acc.valid_until
        ? new Date(acc.valid_until + "T00:00:00").toLocaleDateString("ru-RU")
        : "бессрочно";
      const doc = (acc.document_number ?? "").toLowerCase();
      return [name, status, from, until, doc].some((s) => s.includes(q));
    });
  }, [accreditations, athleteMap, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  React.useEffect(() => { setPage(1); }, [search]);

  if (accreditations.length === 0) {
    return (
      <div className="empty-state">
        <strong>Аккредитаций нет</strong>
        <p>Список пуст.</p>
      </div>
    );
  }

  return (
    <>
      {/* Поиск */}
      <div className="search-box" style={{ maxWidth: "100%", marginBottom: "1rem" }}>
        <span>🔍</span>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск по ФИО, статусу, дате, номеру документа..."
        />
        {search && (
          <button
            onClick={() => setSearch("")}
            style={{ background: "none", border: "none", cursor: "pointer", color: "#7c867e", fontSize: "18px", padding: "0 4px" }}
          >
            ✕
          </button>
        )}
      </div>

      {/* Список */}
      {pageItems.length === 0 ? (
        <p style={{ color: "#7c867e", padding: "1rem 0" }}>Ничего не найдено по запросу «{search}»</p>
      ) : (
        pageItems.map((acc) => {
          const name = athleteMap[acc.athlete_id];
          const color = STATUS_COLOR[acc.status] ?? "#465149";
          const label = STATUS_LABEL[acc.status] ?? acc.status;
          const from = new Date(acc.valid_from + "T00:00:00").toLocaleDateString("ru-RU");
          const until = acc.valid_until
            ? new Date(acc.valid_until + "T00:00:00").toLocaleDateString("ru-RU")
            : "бессрочно";
          return (
            <div key={acc.id} className="competition-card" style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "1rem" }}>
              <div style={{ flex: 1 }}>
                {name && <strong>{name}</strong>}
                <p style={{ marginTop: name ? "4px" : 0 }}>
                  <span style={{ color, fontWeight: 700 }}>{label}</span>
                  {" · "}
                  {from} — {until}
                  {acc.document_number && ` · № ${acc.document_number}`}
                </p>
                {acc.comment && <p>{acc.comment}</p>}
                <small>Выдана: {new Date(acc.issued_at).toLocaleString("ru-RU")}</small>
              </div>
              {isAdmin && (
                <button
                  className="edit-button"
                  onClick={() => onNavigate(acc.athlete_id)}
                  style={{ whiteSpace: "nowrap", flexShrink: 0 }}
                >
                  Карточка →
                </button>
              )}
            </div>
          );
        })
      )}

      {/* Пагинация */}
      {totalPages > 1 && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", marginTop: "1.25rem", flexWrap: "wrap" }}>
          <button
            className="secondary-button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={safePage === 1}
            style={{ padding: "8px 16px" }}
          >
            ← Назад
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              onClick={() => setPage(p)}
              style={{
                padding: "8px 14px",
                borderRadius: "9px",
                border: "none",
                cursor: "pointer",
                fontWeight: p === safePage ? 700 : 400,
                background: p === safePage ? "#176b45" : "#edf0ed",
                color: p === safePage ? "white" : "#465149",
              }}
            >
              {p}
            </button>
          ))}
          <button
            className="secondary-button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage === totalPages}
            style={{ padding: "8px 16px" }}
          >
            Вперёд →
          </button>
          <span style={{ color: "#7c867e", fontSize: "13px", marginLeft: "0.5rem" }}>
            {filtered.length} записей
          </span>
        </div>
      )}
    </>
  );
}

export default function Accreditation() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { athleteId } = useParams<{ athleteId?: string }>();
  const { unreadNotifications } = useNotifications();
  const { showToast } = useToast();

  const [accreditations, setAccreditations] = React.useState<Accreditation[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  // Список спортсменов
  const [athletes, setAthletes] = React.useState<AthletePick[]>([]);
  const [athleteSearch, setAthleteSearch] = React.useState("");
  const [selectedAthlete, setSelectedAthlete] = React.useState<AthletePick | null>(null);
  const [showDropdown, setShowDropdown] = React.useState(false);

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

  const athleteMap = React.useMemo(() => {
    const m: Record<number, string> = {};
    athletes.forEach((a) => { m[a.id] = fullName(a); });
    return m;
  }, [athletes]);

  React.useEffect(() => {
    load();
    if (user?.role === "admin") loadAthletes();
  }, [athleteId]);

  async function loadAthletes() {
    try { setAthletes(await apiGet<AthletePick[]>("/api/v1/athletes")); }
    catch {}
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
      if (latest?.status === "expired" && latest.document_number) {
        setDocumentNumber(latest.document_number);
      } else {
        setDocumentNumber("");
      }
      if (latest?.status === "active" && latest.valid_until) {
        setExtendUntil(latest.valid_until);
      } else {
        setExtendUntil(plusYearStr());
      }
      setValidFrom(todayStr());
      setValidUntil(plusYearStr());
      setComment("");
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
      await apiSend(`/api/v1/accreditation/${athleteAcc.id}`, "PUT", { valid_until: extendUntil || null });
      showToast("Аккредитация продлена");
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
        title="Аккредитация"
        subtitle="Управление аккредитациями спортсменов"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="welcome">
        <p className="eyebrow">АККРЕДИТАЦИЯ</p>
        <h1>Управление аккредитацией</h1>
        <p>{athleteId ? "История аккредитации спортсмена." : "Все аккредитации системы."}</p>
      </section>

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

              <div className="competition-card">
                {/* Шаг 1: выбор спортсмена */}
                <div className="form-grid" style={{ marginBottom: formMode !== "none" ? "1.5rem" : 0 }}>
                  <label className="full-width" style={{ position: "relative" }}>
                    Спортсмен
                    {selectedAthlete ? (
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "10px 12px", background: "#e8f1e9", border: "1px solid #34815a", borderRadius: "9px" }}>
                        <span style={{ flex: 1, color: "#176b45", fontWeight: 600, fontSize: "14px" }}>
                          ✓ {fullName(selectedAthlete)}
                        </span>
                        <button
                          type="button"
                          onClick={clearSelection}
                          style={{ background: "none", border: "none", color: "#176b45", cursor: "pointer", fontSize: "16px", lineHeight: 1 }}
                        >✕</button>
                      </div>
                    ) : (
                      <>
                        <input
                          placeholder="Введите фамилию или имя..."
                          value={athleteSearch}
                          onChange={(e) => { setAthleteSearch(e.target.value); setShowDropdown(true); }}
                          onFocus={() => setShowDropdown(true)}
                          onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
                        />
                        {showDropdown && athleteSearch.length > 0 && (
                          <div style={{
                            position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0, zIndex: 50,
                            background: "white", border: "1px solid #dfe6df", borderRadius: "9px",
                            boxShadow: "0 4px 16px rgba(0,0,0,0.1)", maxHeight: "220px", overflowY: "auto",
                          }}>
                            {filteredAthletes.length === 0 && (
                              <div style={{ padding: "12px 16px", color: "#7c867e", fontSize: "13px" }}>Не найдено</div>
                            )}
                            {filteredAthletes.map((a) => (
                              <div
                                key={a.id}
                                onMouseDown={() => selectAthlete(a)}
                                style={{ padding: "10px 16px", cursor: "pointer", borderBottom: "1px solid #f0f4f0", fontSize: "14px", color: "#202522" }}
                                onMouseEnter={(e) => (e.currentTarget.style.background = "#f0f7f2")}
                                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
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

                {loadingAcc && <p style={{ color: "#7c867e", fontSize: "13px" }}>Загружаем статус...</p>}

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

                {/* Режим: аккредитация активна → продлить или отозвать */}
                {formMode === "active" && athleteAcc && (
                  <form onSubmit={handleExtend}>
                    <div className="form-grid">
                      <label>
                        Действительна до
                        <input type="date" value={extendUntil} onChange={(e) => setExtendUntil(e.target.value)} />
                      </label>
                    </div>
                    <div className="form-actions">
                      <button className="delete-button" type="button" onClick={handleRevoke} disabled={submitting}>
                        Отозвать аккредитацию
                      </button>
                      <button className="add-button" type="submit" disabled={submitting}>
                        {submitting ? "Сохраняем..." : "Продлить аккредитацию"}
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
                          <input value={athleteAcc.document_number} disabled style={{ background: "#f0f4f0", color: "#7c867e", cursor: "not-allowed" }} />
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

          {/* История аккредитаций */}
          <section className="athletes-section">
            <div className="section-heading">
              <h2>История аккредитации</h2>
              <span className="count">{accreditations.length}</span>
            </div>

            <AccreditationHistory
              accreditations={accreditations}
              athleteMap={athleteMap}
              onNavigate={(id) => navigate(`/athlete/${id}`)}
              isAdmin={user?.role === "admin"}
            />
          </section>
        </>
      )}
    </main>
  );
}
