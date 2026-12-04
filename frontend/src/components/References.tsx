import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { apiGet, apiSend } from "../api";
import TopBar from "./TopBar";
import ConfirmDialog from "./ConfirmDialog";

type SportRank = {
  id: number;
  name: string;
  sort_order: number;
};

type BeltGrade = {
  id: number;
  name: string;
  color: string | null;
  sort_order: number;
};

export default function References() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications } = useNotifications();
  const [ranks, setRanks] = React.useState<SportRank[]>([]);
  const [belts, setBelts] = React.useState<BeltGrade[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  // Форма добавления разряда
  const [newRankName, setNewRankName] = React.useState("");
  const [newRankOrder, setNewRankOrder] = React.useState("");

  // Форма добавления пояса
  const [newBeltName, setNewBeltName] = React.useState("");
  const [newBeltColor, setNewBeltColor] = React.useState("");
  const [newBeltOrder, setNewBeltOrder] = React.useState("");

  // Dialog states
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deleteItemId, setDeleteItemId] = React.useState<number | null>(null);
  const [deleteItemType, setDeleteItemType] = React.useState<"rank" | "belt" | null>(null);

  React.useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [ranksData, beltsData] = await Promise.all([
        apiGet<SportRank[]>("/api/v1/sport-ranks"),
        apiGet<BeltGrade[]>("/api/v1/belt-grades"),
      ]);
      setRanks(ranksData);
      setBelts(beltsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить справочники.");
    } finally {
      setLoading(false);
    }
  }

  async function addRank(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await apiSend("/api/v1/sport-ranks", "POST", {
        name: newRankName,
        sort_order: parseInt(newRankOrder),
      });
      setNewRankName("");
      setNewRankOrder("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось добавить разряд.");
    }
  }

  async function addBelt(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await apiSend("/api/v1/belt-grades", "POST", {
        name: newBeltName,
        color: newBeltColor || null,
        sort_order: parseInt(newBeltOrder),
      });
      setNewBeltName("");
      setNewBeltColor("");
      setNewBeltOrder("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось добавить пояс.");
    }
  }

  async function openDeleteDialog(itemId: number, itemType: "rank" | "belt") {
    setDeleteItemId(itemId);
    setDeleteItemType(itemType);
    setDeleteDialogOpen(true);
  }

  async function confirmDelete() {
    setError("");
    try {
      if (deleteItemType === "rank" && deleteItemId) {
        await apiSend(`/api/v1/sport-ranks/${deleteItemId}`, "DELETE", null);
      } else if (deleteItemType === "belt" && deleteItemId) {
        await apiSend(`/api/v1/belt-grades/${deleteItemId}`, "DELETE", null);
      }
      await load();
      setDeleteDialogOpen(false);
      setDeleteItemId(null);
      setDeleteItemType(null);
    } catch (err) {
      const message = deleteItemType === "rank" ? "Не удалось удалить разряд." : "Не удалось удалить пояс.";
      setError(err instanceof Error ? err.message : message);
    }
  }

  if (user?.role !== "admin") {
    return (
      <main className="shell">
        <div className="global-error">Доступ только для администратора</div>
      </main>
    );
  }

  return (
    <main className="shell">
      <TopBar
        title="Справочники"
        subtitle="Пояса и спортивные разряды"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="welcome">
        <p className="eyebrow">СПРАВОЧНИКИ</p>
        <h1>Пояса и разряды</h1>
        <p>Управление справочниками для карточек спортсменов.</p>
      </section>

      {error && <div className="global-error">{error}</div>}
      {loading && <p>Загружаем...</p>}

      {!loading && (
        <>
          {/* Спортивные разряды */}
          <section className="athletes-section">
            <div className="section-heading">
              <h2>Спортивные разряды</h2>
              <span className="count">{ranks.length}</span>
            </div>

            <form className="competition-card" onSubmit={addRank} style={{ marginBottom: "1rem" }}>
              <div className="form-grid">
                <label>
                  Название разряда
                  <input
                    value={newRankName}
                    onChange={(e) => setNewRankName(e.target.value)}
                    placeholder="Например: 1 спортивный"
                    required
                  />
                </label>
                <label>
                  Порядковый номер
                  <input
                    type="number"
                    value={newRankOrder}
                    onChange={(e) => setNewRankOrder(e.target.value)}
                    placeholder="1"
                    required
                  />
                </label>
              </div>
              <button className="add-button" type="submit" style={{ marginTop: "1rem" }}>
                Добавить разряд
              </button>
            </form>

            {ranks.map((rank) => (
              <div className="competition-card" key={rank.id}>
                <div className="competition-card-content">
                  <strong>{rank.name}</strong>
                  <span>Порядок: {rank.sort_order}</span>
                </div>
                <button className="delete-button" onClick={() => openDeleteDialog(rank.id, "rank")}>
                  Удалить
                </button>
              </div>
            ))}
          </section>

          {/* Пояса */}
          <section className="athletes-section" style={{ marginTop: "2rem" }}>
            <div className="section-heading">
              <h2>Пояса WT</h2>
              <span className="count">{belts.length}</span>
            </div>

            <form className="competition-card" onSubmit={addBelt} style={{ marginBottom: "1rem" }}>
              <div className="form-grid">
                <label>
                  Название пояса
                  <input
                    value={newBeltName}
                    onChange={(e) => setNewBeltName(e.target.value)}
                    placeholder="Например: Жёлтый"
                    required
                  />
                </label>
                <label>
                  Цвет (hex)
                  <input
                    value={newBeltColor}
                    onChange={(e) => setNewBeltColor(e.target.value)}
                    placeholder="#FFD700"
                  />
                </label>
                <label>
                  Порядковый номер
                  <input
                    type="number"
                    value={newBeltOrder}
                    onChange={(e) => setNewBeltOrder(e.target.value)}
                    placeholder="1"
                    required
                  />
                </label>
              </div>
              <button className="add-button" type="submit" style={{ marginTop: "1rem" }}>
                Добавить пояс
              </button>
            </form>

            {belts.map((belt) => (
              <div className="competition-card" key={belt.id}>
                <div className="competition-card-content">
                  <strong>{belt.name}</strong>
                  <span>
                    Порядок: {belt.sort_order}
                    {belt.color && (
                      <span
                        style={{
                          display: "inline-block",
                          width: "16px",
                          height: "16px",
                          background: belt.color,
                          border: "1px solid #dfe6df",
                          borderRadius: "2px",
                          marginLeft: "0.5rem",
                          verticalAlign: "middle",
                        }}
                      />
                    )}
                  </span>
                </div>
                <button className="delete-button" onClick={() => openDeleteDialog(belt.id, "belt")}>
                  Удалить
                </button>
              </div>
            ))}
          </section>
        </>
      )}

      <ConfirmDialog
        isOpen={deleteDialogOpen}
        title={deleteItemType === "rank" ? "Удалить разряд" : "Удалить пояс"}
        message={deleteItemType === "rank" ? "Удалить этот разряд?" : "Удалить этот пояс?"}
        confirmText="Удалить"
        cancelText="Отмена"
        isDangerous={true}
        onConfirm={confirmDelete}
        onCancel={() => {
          setDeleteDialogOpen(false);
          setDeleteItemId(null);
          setDeleteItemType(null);
        }}
      />
    </main>
  );
}
