import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { apiGet, apiSend, apiUpload, fileUrl as photoUrl } from "../api";
import CropPhoto from "../CropPhoto";
import TopBar from "./TopBar";

type Club = {
  id: number;
  name: string;
  description: string | null;
  photo_path: string | null;
  created_at: string;
};

type CoachRequest = {
  id: number;
  user_id: number;
  club_id: number;
  status: string;
  message: string | null;
  admin_comment: string | null;
  reviewed_at: string | null;
  created_at: string;
};

const STATUS_LABELS: Record<string, string> = {
  pending: "На рассмотрении",
  approved: "Одобрена",
  rejected: "Отклонена",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "#F59E0B",
  approved: "#4ADE80",
  rejected: "#F87171",
};

export default function Clubs() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications } = useNotifications();
  const [clubs, setClubs] = React.useState<Club[]>([]);
  const [requests, setRequests] = React.useState<CoachRequest[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [comment, setComment] = React.useState<Record<number, string>>({});

  // Форма создания клуба (для админа)
  const [newClubName, setNewClubName] = React.useState("");
  const [newClubDesc, setNewClubDesc] = React.useState("");
  const [newClubPhoto, setNewClubPhoto] = React.useState<File | null>(null);
  const [newClubPhotoPreview, setNewClubPhotoPreview] = React.useState("");
  const [cropImage, setCropImage] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  // Форма заявки тренера
  const [requestClubId, setRequestClubId] = React.useState<number | "">("");
  const [requestMessage, setRequestMessage] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  // Показать все клубы
  const [showAllClubs, setShowAllClubs] = React.useState(false);
  const [clubSearch, setClubSearch] = React.useState("");

  const isAdmin = user?.role === "admin";
  const isCoach = user?.role === "coach";

  const clubName = React.useCallback(
    (id: number) => clubs.find((c) => c.id === id)?.name || `Клуб #${id}`,
    [clubs],
  );

  const filteredClubs = React.useMemo(() => {
    if (!clubSearch.trim()) return clubs;
    const query = clubSearch.toLowerCase();
    return clubs.filter(
      (c) =>
        c.name.toLowerCase().includes(query) ||
        (c.description && c.description.toLowerCase().includes(query))
    );
  }, [clubs, clubSearch]);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const clubsData = await apiGet<Club[]>("/api/v1/clubs");
      setClubs(clubsData);

      if (isAdmin || isCoach) {
        const reqData = await apiGet<CoachRequest[]>("/api/v1/coach-requests");
        setRequests(reqData);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить данные.");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isCoach]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function createClub(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setCreating(true);
    try {
      const newClub = await apiSend<Club>("/api/v1/clubs", "POST", {
        name: newClubName.trim(),
        description: newClubDesc.trim() || null,
      });

      if (newClubPhoto) {
        const formData = new FormData();
        formData.append("photo", newClubPhoto);
        await apiUpload<Club>(`/api/v1/clubs/${newClub.id}/photo`, formData);
      }

      setNewClubName("");
      setNewClubDesc("");
      setNewClubPhoto(null);
      setNewClubPhotoPreview("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось создать клуб.");
    } finally {
      setCreating(false);
    }
  }

  async function submitRequest(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await apiSend<CoachRequest>("/api/v1/coach-requests", "POST", {
        club_id: requestClubId,
        message: requestMessage.trim() || null,
      });
      setRequestMessage("");
      setRequestClubId("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось отправить заявку.");
    } finally {
      setSubmitting(false);
    }
  }

  async function review(requestId: number, status: "approved" | "rejected") {
    setError("");
    try {
      await apiSend<CoachRequest>(`/api/v1/coach-requests/${requestId}`, "PUT", {
        status,
        admin_comment: comment[requestId] || null,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить решение.");
    }
  }

  const myPendingRequest = requests.find(
    (r) => r.user_id === user?.id && r.status === "pending",
  );

  const pendingRequests = requests.filter((r) => r.status === "pending");

  return (
    <main className="shell">
      <TopBar
        title="Клубы и заявки"
        subtitle="Спортивные клубы · Таekwondo"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="welcome">
        <p className="eyebrow">ОРГАНИЗАЦИИ</p>
        <h1>Клубы</h1>
        <p>{clubs.length} клубов в базе аккредитации.</p>
      </section>

      {error && <div className="global-error">{error}</div>}
      {loading && <p>Загружаем...</p>}

      {!loading && (
        <>
          {/* Форма создания клуба — только для админа */}
          {isAdmin && (
            <section className="athletes-section" style={{ marginTop: "2rem" }}>
              <div className="section-heading">
                <h2>Добавить клуб</h2>
              </div>
              <form className="competition-card" onSubmit={createClub}>
                <label
                  className="photo-upload"
                  style={{ cursor: "pointer" }}
                >
                  {newClubPhotoPreview ? (
                    <img src={newClubPhotoPreview} alt="Фото клуба" />
                  ) : (
                    <div className="photo-placeholder">📷</div>
                  )}
                  <div>
                    <strong>Фотография клуба</strong>
                    <small>JPG, PNG или WEBP · необязательно</small>
                  </div>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (!file) return;
                      setCropImage(URL.createObjectURL(file));
                    }}
                  />
                </label>

                <div className="form-grid" style={{ marginBottom: 0 }}>
                  <label>
                    Название клуба *
                    <input
                      value={newClubName}
                      onChange={(e) => setNewClubName(e.target.value)}
                      required
                      placeholder="Например: Клуб таekwondo «Олимп»"
                    />
                  </label>
                  <label>
                    Описание
                    <input
                      value={newClubDesc}
                      onChange={(e) => setNewClubDesc(e.target.value)}
                      placeholder="Город, секции, достижения"
                    />
                  </label>
                </div>

                <div className="form-actions" style={{ marginTop: "1rem" }}>
                  <button className="add-button" type="submit" disabled={creating}>
                    {creating ? "Сохраняем..." : "Создать клуб"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Список клубов */}
          <section className="athletes-section" style={{ marginTop: "2rem" }}>
            <div className="section-heading">
              <h2>Все клубы</h2>
              <span className="count">{filteredClubs.length}</span>
            </div>

            {/* Поиск клубов */}
            <div style={{ marginBottom: "1.5rem" }}>
              <input
                type="text"
                placeholder="Поиск клубов по названию или описанию..."
                value={clubSearch}
                onChange={(e) => {
                  setClubSearch(e.target.value);
                  setShowAllClubs(true);
                }}
                style={{
                  width: "100%",
                  padding: "0.75rem",
                  borderRadius: "6px",
                  border: "1px solid #334155",
                  background: "#0F172A",
                  color: "#F8FAFC",
                  fontSize: "0.95rem",
                }}
              />
            </div>

            <div className="athlete-list">
              {(showAllClubs ? filteredClubs : filteredClubs.slice(0, 3)).map((club) => (
                <Link
                  to={`/clubs/${club.id}`}
                  key={club.id}
                  style={{ textDecoration: "none", color: "inherit" }}
                >
                  <article className="athlete-card">
                    {photoUrl(club.photo_path || "") ? (
                      <img className="athlete-photo" src={photoUrl(club.photo_path || "")} alt="" />
                    ) : (
                      <div className="athlete-avatar">
                        {club.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="athlete-info">
                      <h3>{club.name}</h3>
                    </div>
                  </article>
                </Link>
              ))}
              {filteredClubs.length === 0 && (
                <div className="empty-state">
                  <strong>{clubSearch ? "Клубов не найдено" : "Клубов пока нет"}</strong>
                  <p>{clubSearch ? "Попробуйте другой поисковый запрос." : "Администратор может добавить первый клуб."}</p>
                </div>
              )}
            </div>
            {filteredClubs.length > 3 && (
              <button
                onClick={() => setShowAllClubs(!showAllClubs)}
                style={{
                  marginTop: "1rem",
                  padding: "0.5rem 1rem",
                  background: "#1E293B",
                  color: "#F8FAFC",
                  border: "1px solid #334155",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "0.875rem",
                }}
              >
                {showAllClubs ? "Скрыть" : "Показать все"}
              </button>
            )}
          </section>

          {/* Форма заявки тренера */}
          {isCoach && (
            <section className="athletes-section" style={{ marginTop: "2rem" }}>
              <div className="section-heading">
                <h2>Заявка на присоединение к клубу</h2>
              </div>

              {myPendingRequest ? (
                <div className="competition-card">
                  <div className="competition-card-content">
                    <strong>Заявка на рассмотрении</strong>
                    <span>Клуб: {clubName(myPendingRequest.club_id)}</span>
                    {myPendingRequest.message && <p>{myPendingRequest.message}</p>}
                  </div>
                  <span style={{ color: STATUS_COLORS.pending, fontWeight: 600 }}>
                    {STATUS_LABELS.pending}
                  </span>
                </div>
              ) : (
                <form className="competition-card" onSubmit={submitRequest}>
                  <div className="form-grid" style={{ marginBottom: "1rem" }}>
                    <label>
                      Клуб *
                      <select
                        value={requestClubId}
                        onChange={(e) =>
                          setRequestClubId(e.target.value ? Number(e.target.value) : "")
                        }
                        required
                      >
                        <option value="">— выберите клуб —</option>
                        {clubs.map((club) => (
                          <option key={club.id} value={club.id}>
                            {club.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Сообщение
                      <input
                        value={requestMessage}
                        onChange={(e) => setRequestMessage(e.target.value)}
                        placeholder="Коротко о себе"
                      />
                    </label>
                  </div>
                  <button className="add-button" type="submit" disabled={submitting}>
                    {submitting ? "Отправляем..." : "Отправить заявку"}
                  </button>
                </form>
              )}
            </section>
          )}

          {/* Заявки на рассмотрение — для админа */}
          {isAdmin && (
            <section className="athletes-section" style={{ marginTop: "2rem" }}>
              <div className="section-heading">
                <h2>Заявки тренеров</h2>
                <span className="count">{pendingRequests.length}</span>
              </div>

              {pendingRequests.length === 0 && (
                <div className="empty-state">
                  <strong>Заявок нет</strong>
                  <p>Все заявки тренеров рассмотрены.</p>
                </div>
              )}

              {pendingRequests.map((request) => (
                <div className="competition-card" key={request.id}>
                  <div className="competition-card-content">
                    <strong>Клуб: {clubName(request.club_id)}</strong>
                    {request.message && <p>{request.message}</p>}
                    <small>
                      Заявка от {new Date(request.created_at).toLocaleDateString("ru-RU")}
                      {request.admin_comment && ` · ${request.admin_comment}`}
                    </small>
                  </div>

                  {request.status === "pending" ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", minWidth: "240px" }}>
                      <input
                        placeholder="Комментарий администратора"
                        value={comment[request.id] || ""}
                        onChange={(e) =>
                          setComment((prev) => ({ ...prev, [request.id]: e.target.value }))
                        }
                        style={{
                          padding: "0.5rem",
                          borderRadius: "4px",
                          border: "1px solid #334155",
                          background: "#0F172A",
                          color: "#F8FAFC",
                        }}
                      />
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <button
                          className="add-button"
                          style={{ flex: 1 }}
                          onClick={() => review(request.id, "approved")}
                        >
                          Одобрить
                        </button>
                        <button
                          className="delete-button"
                          style={{ flex: 1 }}
                          onClick={() => review(request.id, "rejected")}
                        >
                          Отклонить
                        </button>
                      </div>
                    </div>
                  ) : (
                    <span style={{ color: STATUS_COLORS[request.status], fontWeight: 600 }}>
                      {STATUS_LABELS[request.status]}
                    </span>
                  )}
                </div>
              ))}
            </section>
          )}
        </>
      )}

      {cropImage && (
        <CropPhoto
          image={cropImage}
          allowZoomOut={true}
          onCancel={() => {
            URL.revokeObjectURL(cropImage);
            setCropImage("");
          }}
          onConfirm={(file) => {
            setNewClubPhoto(file);
            setNewClubPhotoPreview(URL.createObjectURL(file));
            URL.revokeObjectURL(cropImage);
            setCropImage("");
          }}
        />
      )}
    </main>
  );
}
