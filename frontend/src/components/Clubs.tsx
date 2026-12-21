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

export default function Clubs() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications } = useNotifications();
  const [clubs, setClubs] = React.useState<Club[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  // Форма создания клуба (для админа)
  const [newClubName, setNewClubName] = React.useState("");
  const [newClubDesc, setNewClubDesc] = React.useState("");
  const [newClubPhoto, setNewClubPhoto] = React.useState<File | null>(null);
  const [newClubPhotoPreview, setNewClubPhotoPreview] = React.useState("");
  const [cropImage, setCropImage] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  // Показать все клубы
  const [showAllClubs, setShowAllClubs] = React.useState(false);
  const [clubSearch, setClubSearch] = React.useState("");

  const isAdmin = user?.role === "admin";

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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить данные.");
    } finally {
      setLoading(false);
    }
  }, []);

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

  return (
    <main className="shell">
      <TopBar
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <div className="welcome"><h1>Клубы и заявки</h1></div>

      {error && <div className="global-error">{error}</div>}
      {loading && <p>Загружаем...</p>}

      {!loading && (
        <>
          {/* Форма создания клуба — только для админа */}
          {isAdmin && (
            <section className="athletes-section">
              <div className="section-heading">
                <h2>Добавить клуб</h2>
              </div>
              <form className="competition-card" onSubmit={createClub}>
                <label className="photo-upload">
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

                <div className="form-grid">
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
                    <textarea
                      value={newClubDesc}
                      onChange={(e) => setNewClubDesc(e.target.value)}
                      placeholder="Город, секции, достижения"
                      rows={6}
                    />
                  </label>
                </div>

                <div className="form-actions">
                  <button className="add-button" type="submit" disabled={creating}>
                    {creating ? "Сохраняем..." : "Создать клуб"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Список клубов */}
          <section className="athletes-section">
            <div className="section-heading">
              <h2>Все клубы</h2>
              <span className="count">{filteredClubs.length}</span>
            </div>

            {/* Поиск клубов */}
            <div className="search-box" style={{ marginBottom: "1.5rem" }}>
              <span>⌕</span>
              <input
                type="text"
                placeholder="Поиск клубов по названию или описанию..."
                value={clubSearch}
                onChange={(e) => {
                  setClubSearch(e.target.value);
                  setShowAllClubs(true);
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
              <div className="filter-bar">
                <button
                  onClick={() => setShowAllClubs(!showAllClubs)}
                  className="secondary-button"
                >
                  {showAllClubs ? "Скрыть" : "Показать все"}
                </button>
              </div>
            )}
          </section>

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
