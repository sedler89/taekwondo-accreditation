import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { apiSend } from "../api";
import Toast from "./Toast";
import TopBar from "./TopBar";

export default function ChangePassword() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadNotifications } = useNotifications();
  const [oldPassword, setOldPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [error, setError] = React.useState("");
  const [showToast, setShowToast] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    if (newPassword !== confirmPassword) {
      setError("Новые пароли не совпадают");
      return;
    }

    if (newPassword.length < 6) {
      setError("Пароль должен быть не менее 6 символов");
      return;
    }

    setSaving(true);
    try {
      await apiSend("/api/v1/users/change-password", "POST", {
        old_password: oldPassword,
        new_password: newPassword,
      });
      setShowToast(true);
      setTimeout(() => {
        navigate(-1);
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сменить пароль");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="shell">
      <TopBar
        title="Смена пароля"
        subtitle="Обновление учетных данных"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="welcome">
        <p className="eyebrow">БЕЗОПАСНОСТЬ</p>
        <h1>Смена пароля</h1>
        <p>Введите текущий пароль и новый пароль дважды.</p>
      </section>

      <div className="athletes-section">
        <form
          className="competition-card"
          onSubmit={handleSubmit}
          style={{ maxWidth: "600px" }}
        >
          {error && <div className="form-error" style={{ marginBottom: "1rem" }}>{error}</div>}

          <div className="form-grid">
            <label className="full-width">
              Текущий пароль *
              <input
                type="password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                required
                placeholder="Введите текущий пароль"
              />
            </label>
            <label className="full-width">
              Новый пароль *
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                placeholder="Не менее 6 символов"
              />
            </label>
            <label className="full-width">
              Повторите новый пароль *
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                placeholder="Введите новый пароль еще раз"
              />
            </label>
          </div>

          <div className="form-actions" style={{ marginTop: "1rem" }}>
            <button className="add-button" type="submit" disabled={saving}>
              {saving ? "Сохраняем..." : "Сменить пароль"}
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => navigate(-1)}
            >
              Отмена
            </button>
          </div>
        </form>
      </div>

      {showToast && <Toast message="Пароль успешно изменён!" onClose={() => setShowToast(false)} />}
    </main>
  );
}
