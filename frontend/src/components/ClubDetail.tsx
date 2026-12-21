import React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useTheme } from "../contexts/ThemeContext";
import { apiGet, apiSend, apiUpload, fileUrl as photoUrl, authHeaders, getBaseUrl } from "../api";
import CropPhoto from "../CropPhoto";
import TopBar from "./TopBar";
import ConfirmDialog from "./ConfirmDialog";

type Club = {
  id: number;
  name: string;
  description: string | null;
  photo_path: string | null;
  created_at: string;
};

type ClubMember = {
  id: number;
  username: string;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  role: string;
  photo_path: string | null;
  athlete_id: number | null;
};

export default function ClubDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { unreadNotifications } = useNotifications();
  const { theme } = useTheme();
  const [club, setClub] = React.useState<Club | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [editing, setEditing] = React.useState(false);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [cropImage, setCropImage] = React.useState("");
  const [uploadingPhoto, setUploadingPhoto] = React.useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = React.useState(false);
  const [members, setMembers] = React.useState<ClubMember[]>([]);
  const [membersSearch, setMembersSearch] = React.useState("");
  const [membersLoading, setMembersLoading] = React.useState(false);
  const [modalType, setModalType] = React.useState<"coaches" | "athletes" | null>(null);
  const [modalPage, setModalPage] = React.useState(1);
  const [modalSearch, setModalSearch] = React.useState("");

  const isAdmin = user?.role === "admin";

  const filteredMembers = React.useMemo(() => {
    if (!membersSearch.trim()) return members;
    const query = membersSearch.toLowerCase();
    return members.filter(
      (m) =>
        m.last_name.toLowerCase().includes(query) ||
        m.first_name.toLowerCase().includes(query) ||
        (m.middle_name && m.middle_name.toLowerCase().includes(query)) ||
        m.username.toLowerCase().includes(query)
    );
  }, [members, membersSearch]);

  const coaches = React.useMemo(
    () => filteredMembers.filter((m) => m.role === "coach"),
    [filteredMembers]
  );

  const athletes = React.useMemo(
    () => filteredMembers.filter((m) => m.role === "athlete"),
    [filteredMembers]
  );

  React.useEffect(() => {
    if (!id) return;
    loadClub();
  }, [id]);

  async function loadClub() {
    setLoading(true);
    setError("");
    try {
      const data = await apiGet<Club>(`/api/v1/clubs/${id}`);
      setClub(data);
      setName(data.name);
      setDescription(data.description || "");

      // Загружаем членов клуба
      await loadClubMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить клуб.");
    } finally {
      setLoading(false);
    }
  }

  async function loadClubMembers() {
    if (!id) return;
    setMembersLoading(true);
    try {
      const headers = authHeaders();
      const response = await fetch(`${getBaseUrl()}/api/v1/clubs/${id}/members`, { headers });
      if (response.ok) {
        const data = await response.json();
        setMembers(data);
      }
    } catch (err) {
      console.error("Не удалось загрузить членов клуба:", err);
    } finally {
      setMembersLoading(false);
    }
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!club) return;
    setError("");
    setSaving(true);
    try {
      const updated = await apiSend<Club>(`/api/v1/clubs/${club.id}`, "PUT", {
        name: name.trim(),
        description: description.trim() || null,
      });
      setClub(updated);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить изменения.");
    } finally {
      setSaving(false);
    }
  }

  async function uploadPhoto(file: File) {
    if (!club) return;
    setError("");
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("photo", file);
      const updated = await apiUpload<Club>(`/api/v1/clubs/${club.id}/photo`, formData);
      setClub(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить фотографию.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleDelete() {
    if (!club) return;
    setShowDeleteDialog(true);
  }

  async function confirmDelete() {
    if (!club) return;
    setError("");
    setShowDeleteDialog(false);
    try {
      await apiSend(`/api/v1/clubs/${club.id}`, "DELETE");
      navigate("/clubs");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось удалить клуб.");
    }
  }

  if (loading) return <main className="shell"><p>Загружаем...</p></main>;
  if (!club) return <main className="shell"><div className="global-error">Клуб не найден.</div></main>;

  return (
    <main className="shell">
      <TopBar
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      {error && <div className="global-error">{error}</div>}

      <div className="athletes-section">
        {editing ? (
          <form className="competition-card" onSubmit={handleSave}>
            {/* Загрузка фото напрямую без кадрирования */}
            <div className="club-detail-photo-wrap">
              {club.photo_path && (
                <img
                  src={photoUrl(club.photo_path)}
                  alt={club.name}
                  className="club-detail-photo"
                />
              )}
              <label style={{ cursor: uploadingPhoto ? "not-allowed" : "pointer", opacity: uploadingPhoto ? 0.6 : 1 }}>
                <span className="club-detail-upload-btn">
                  {uploadingPhoto ? "Загружаем..." : (club.photo_path ? "Сменить логотип" : "Загрузить логотип")}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploadingPhoto}
                  style={{ display: "none" }}
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (!file) return;
                    await uploadPhoto(file);
                  }}
                />
              </label>
            </div>

            <div className="form-grid" style={{ marginBottom: 0 }}>
              <label>
                Название клуба *
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Название клуба"
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                Описание
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Город, секции, достижения..."
                  rows={6}
                  className="club-detail-textarea"
                />
              </label>
            </div>

            <div className="form-actions" style={{ marginTop: "1rem" }}>
              <button className="add-button" type="submit" disabled={saving}>
                {saving ? "Сохраняем..." : "Сохранить"}
              </button>
              <button
                className="secondary-button"
                type="button"
                onClick={() => {
                  setEditing(false);
                  setName(club.name);
                  setDescription(club.description || "");
                }}
              >
                Отмена
              </button>
            </div>
          </form>
        ) : (
          <div className="club-detail-view">
            {/* Логотип крупный по центру */}
            {photoUrl(club.photo_path || "") ? (
              <img
                src={photoUrl(club.photo_path || "")}
                alt={club.name}
                className="club-detail-logo"
              />
            ) : (
              <div className="club-detail-logo-placeholder">
                {club.name.charAt(0).toUpperCase()}
              </div>
            )}

            {/* Название */}
            <h1 className="club-detail-name">{club.name}</h1>

            {/* Описание */}
            {club.description ? (
              <p className="club-detail-desc">{club.description}</p>
            ) : (
              <p style={{ color: "var(--color-text-tertiary)", marginBottom: "1.5rem" }}>Описание отсутствует</p>
            )}

            {isAdmin && (
              <div className="club-detail-actions">
                <button className="add-button" onClick={() => setEditing(true)}>
                  Редактировать
                </button>
                <button className="delete-button" onClick={handleDelete}>
                  Удалить
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Секция членов клуба */}
      <section className="athletes-section" style={{ marginTop: "2rem" }}>
        <div className="section-heading">
          <h2>Члены клуба</h2>
          <span className="count">{filteredMembers.length}</span>
        </div>

        {membersLoading ? (
          <p className="club-detail-loading">Загружаем...</p>
        ) : members.length === 0 ? (
          <div className="empty-state">
            <strong>Членов клуба нет</strong>
            <p>Тренеры смогут присоединиться к этому клубу через заявки.</p>
          </div>
        ) : (
          <>
            {/* Поиск членов */}
            <div style={{ marginBottom: "1.5rem" }}>
              <input
                type="text"
                className="members-search"
                placeholder="Поиск по ФИО или логину..."
                value={membersSearch}
                onChange={(e) => setMembersSearch(e.target.value)}
              />
            </div>

            {/* Тренеры */}
            {coaches.length > 0 && (
              <div style={{ marginBottom: "2rem" }}>
                <h3 className="members-section-title">
                  Тренеры ({coaches.length})
                </h3>
                <div className="athlete-list">
                  {coaches.slice(0, 3).map((member) => (
                    <Link
                      to={`/profile/coach/${member.id}`}
                      key={member.id}
                      style={{ textDecoration: "none", color: "inherit" }}
                    >
                      <article className="athlete-card">
                        {member.photo_path && photoUrl(member.photo_path) ? (
                          <img className="athlete-photo" src={photoUrl(member.photo_path)} alt="" />
                        ) : (
                          <div className="athlete-avatar">
                            {member.first_name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="athlete-info">
                          <h3>
                            {member.last_name} {member.first_name} {member.middle_name || ""}
                          </h3>
                          <small className="member-username">@{member.username}</small>
                        </div>
                      </article>
                    </Link>
                  ))}
                </div>
                {coaches.length > 3 && (
                  <button
                    onClick={() => { setModalType("coaches"); setModalPage(1); setModalSearch(""); }}
                    className="members-toggle-btn"
                  >
                    Показать все
                  </button>
                )}
              </div>
            )}

            {/* Спортсмены */}
            {athletes.length > 0 && (
              <div>
                <h3 className="members-section-title">
                  Спортсмены ({athletes.length})
                </h3>
                <div className="athlete-list">
                  {athletes.slice(0, 3).map((member) => (
                    member.athlete_id ? (
                      <Link
                        to={`/profile/athlete/${member.athlete_id}`}
                        key={member.id}
                        style={{ textDecoration: "none", color: "inherit" }}
                      >
                        <article className="athlete-card">
                          {member.photo_path && photoUrl(member.photo_path) ? (
                            <img className="athlete-photo" src={photoUrl(member.photo_path)} alt="" />
                          ) : (
                            <div className="athlete-avatar">
                              {member.first_name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="athlete-info">
                            <h3>
                              {member.last_name} {member.first_name} {member.middle_name || ""}
                            </h3>
                            <small className="member-username">@{member.username}</small>
                          </div>
                        </article>
                      </Link>
                    ) : (
                      <article className="athlete-card" key={member.id}>
                        {member.photo_path && photoUrl(member.photo_path) ? (
                          <img className="athlete-photo" src={photoUrl(member.photo_path)} alt="" />
                        ) : (
                          <div className="athlete-avatar">
                            {member.first_name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="athlete-info">
                          <h3>
                            {member.last_name} {member.first_name} {member.middle_name || ""}
                          </h3>
                          <small className="member-username">@{member.username}</small>
                        </div>
                      </article>
                    )
                  ))}
                </div>
                {athletes.length > 3 && (
                  <button
                    onClick={() => { setModalType("athletes"); setModalPage(1); setModalSearch(""); }}
                    className="members-toggle-btn"
                  >
                    Показать все
                  </button>
                )}
              </div>
            )}

            {filteredMembers.length === 0 && membersSearch && (
              <div className="empty-state">
                <strong>Членов не найдено</strong>
                <p>Попробуйте другой поисковый запрос.</p>
              </div>
            )}
          </>
        )}
      </section>

      <ConfirmDialog
        isOpen={showDeleteDialog}
        title="Удалить клуб"
        message={`Удалить клуб "${club?.name}"? Это действие необратимо.`}
        confirmText="Удалить"
        cancelText="Отмена"
        isDangerous={true}
        onConfirm={confirmDelete}
        onCancel={() => setShowDeleteDialog(false)}
      />

      {/* Модальное окно со списком членов */}
      {modalType && (
        <>
          <style>{theme === "dark" ? `
            .club-modal-scroll::-webkit-scrollbar {
              width: 8px;
            }
            .club-modal-scroll::-webkit-scrollbar-track {
              background: #0F172A;
            }
            .club-modal-scroll::-webkit-scrollbar-thumb {
              background: #334155;
              border-radius: 4px;
            }
            .club-modal-scroll::-webkit-scrollbar-thumb:hover {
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
              maxWidth: "600px",
              width: "90%",
              maxHeight: "80vh",
              display: "flex",
              flexDirection: "column",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <h3 style={{ margin: 0, color: theme === "dark" ? "#F8FAFC" : "#000" }}>
                  {modalType === "coaches" ? "Все тренеры" : "Все спортсмены"}
                </h3>
                <button onClick={() => setModalType(null)} style={{
                  background: "transparent",
                  border: "none",
                  fontSize: "1.5rem",
                  cursor: "pointer",
                  color: theme === "dark" ? "#F8FAFC" : "#000",
                }}>✕</button>
              </div>

              <input
                type="text"
                value={modalSearch}
                onChange={(e) => { setModalSearch(e.target.value); setModalPage(1); }}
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
              }} className="club-modal-scroll">
              {(() => {
                const list = modalType === "coaches" ? coaches : athletes;
                const filtered = list.filter(m =>
                  `${m.last_name} ${m.first_name} ${m.middle_name || ""}`.toLowerCase().includes(modalSearch.toLowerCase())
                );
                const pageSize = 10;
                const totalPages = Math.ceil(filtered.length / pageSize);
                const start = (modalPage - 1) * pageSize;
                const paged = filtered.slice(start, start + pageSize);

                return paged.length === 0 ? (
                  <p style={{ textAlign: "center", padding: "2rem", color: theme === "dark" ? "#94A3B8" : "#64748b" }}>Не найдено</p>
                ) : (
                  <>
                    <div style={{ display: "grid", gap: "0.75rem" }}>
                      {paged.map((member) => (
                        <div key={member.id} style={{
                          padding: "1rem",
                          background: theme === "dark" ? "#0F172A" : "#f8fafc",
                          borderRadius: "6px",
                          border: theme === "dark" ? "1px solid #334155" : "1px solid #e2e8f0",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}>
                          <div>
                            <strong style={{ color: theme === "dark" ? "#F8FAFC" : "#000" }}>{member.last_name} {member.first_name} {member.middle_name || ""}</strong>
                            <small style={{ display: "block", color: theme === "dark" ? "#94A3B8" : "#64748b" }}>@{member.username}</small>
                          </div>
                          <button
                            onClick={() => {
                              if (modalType === "coaches") {
                                navigate(`/profile/coach/${member.id}`);
                              } else if (member.athlete_id) {
                                navigate(`/profile/athlete/${member.athlete_id}`);
                              }
                              setModalType(null);
                            }}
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
                            onClick={() => setModalPage(page)}
                            style={{
                              padding: "0.5rem 0.75rem",
                              background: modalPage === page ? "#23784d" : (theme === "dark" ? "#334155" : "#e2e8f0"),
                              color: modalPage === page ? "white" : (theme === "dark" ? "#F8FAFC" : "#000"),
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
