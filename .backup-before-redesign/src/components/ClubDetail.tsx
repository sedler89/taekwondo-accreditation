import React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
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
  const [showAllCoaches, setShowAllCoaches] = React.useState(false);
  const [showAllAthletes, setShowAllAthletes] = React.useState(false);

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
        console.log("Loaded club members:", data);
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
        title="Клуб"
        subtitle="Информация и настройки"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      {error && <div className="global-error">{error}</div>}

      <div className="athletes-section">
        {editing ? (
          <form className="competition-card" onSubmit={handleSave}>
            {/* Загрузка фото напрямую без кадрирования */}
            <div style={{ textAlign: "center", marginBottom: "1.5rem" }}>
              {club.photo_path && (
                <img
                  src={photoUrl(club.photo_path)}
                  alt={club.name}
                  style={{ maxWidth: "400px", maxHeight: "260px", objectFit: "contain", borderRadius: "8px", marginBottom: "1rem", display: "block", margin: "0 auto 1rem" }}
                />
              )}
              <label style={{ cursor: uploadingPhoto ? "not-allowed" : "pointer", opacity: uploadingPhoto ? 0.6 : 1 }}>
                <div style={{ display: "inline-block", padding: "0.6rem 1.2rem", background: "#e8f1e9", border: "1px solid #b6d4b8", borderRadius: "6px", color: "#176b45", fontSize: "0.875rem", fontWeight: 600 }}>
                  {uploadingPhoto ? "Загружаем..." : (club.photo_path ? "Сменить логотип" : "Загрузить логотип")}
                </div>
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
                  style={{
                    padding: "0.65rem",
                    borderRadius: "4px",
                    border: "1px solid #ccc",
                    background: "#fff",
                    color: "#1a2e1c",
                    fontFamily: "inherit",
                    fontSize: "0.95rem",
                    resize: "vertical",
                    lineHeight: "1.6",
                    wordBreak: "break-word",
                    overflowWrap: "break-word",
                    whiteSpace: "pre-wrap",
                  }}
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
          <div style={{ textAlign: "center", padding: "2rem 0" }}>
            {/* Логотип крупный по центру */}
            {photoUrl(club.photo_path || "") ? (
              <img
                src={photoUrl(club.photo_path || "")}
                alt={club.name}
                style={{ maxWidth: "420px", maxHeight: "280px", objectFit: "contain", display: "block", margin: "0 auto 1.5rem" }}
              />
            ) : (
              <div style={{ width: "160px", height: "160px", borderRadius: "16px", background: "#e8f1e9", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "4rem", margin: "0 auto 1.5rem" }}>
                {club.name.charAt(0).toUpperCase()}
              </div>
            )}

            {/* Название */}
            <h1 style={{ fontSize: "1.75rem", fontWeight: 700, color: "#1a2e1c", marginBottom: "0.75rem" }}>
              {club.name}
            </h1>

            {/* Описание */}
            {club.description ? (
              <p style={{ color: "#465149", maxWidth: "480px", margin: "0 auto 1.5rem", lineHeight: "1.6", whiteSpace: "pre-wrap", textAlign: "justify", wordBreak: "break-word", overflowWrap: "break-word" }}>
                {club.description}
              </p>
            ) : (
              <p style={{ color: "#94A3B8", marginBottom: "1.5rem" }}>Описание отсутствует</p>
            )}

            {isAdmin && (
              <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center" }}>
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
          <p style={{ color: "#94A3B8" }}>Загружаем...</p>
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
                placeholder="Поиск по ФИО или логину..."
                value={membersSearch}
                onChange={(e) => setMembersSearch(e.target.value)}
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

            {/* Тренеры */}
            {coaches.length > 0 && (
              <div style={{ marginBottom: "2rem" }}>
                <h3 style={{ color: "#0F172A", marginBottom: "1rem", fontWeight: 600 }}>
                  Тренеры ({coaches.length})
                </h3>
                <div className="athlete-list">
                  {(showAllCoaches ? coaches : coaches.slice(0, 3)).map((member) => (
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
                          <small style={{ color: "#64748B" }}>@{member.username}</small>
                        </div>
                      </article>
                    </Link>
                  ))}
                </div>
                {coaches.length > 3 && (
                  <button
                    onClick={() => setShowAllCoaches(!showAllCoaches)}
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
                    {showAllCoaches ? "Скрыть" : "Показать все"}
                  </button>
                )}
              </div>
            )}

            {/* Спортсмены */}
            {athletes.length > 0 && (
              <div>
                <h3 style={{ color: "#0F172A", marginBottom: "1rem", fontWeight: 600 }}>
                  Спортсмены ({athletes.length})
                </h3>
                <div className="athlete-list">
                  {(showAllAthletes ? athletes : athletes.slice(0, 3)).map((member) => (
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
                            <small style={{ color: "#64748B" }}>@{member.username}</small>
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
                          <small style={{ color: "#64748B" }}>@{member.username}</small>
                        </div>
                      </article>
                    )
                  ))}
                </div>
                {athletes.length > 3 && (
                  <button
                    onClick={() => setShowAllAthletes(!showAllAthletes)}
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
                    {showAllAthletes ? "Скрыть" : "Показать все"}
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
    </main>
  );
}
