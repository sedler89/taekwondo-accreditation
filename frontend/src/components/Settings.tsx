import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { getBaseUrl, setBaseUrl, pingServer, authHeaders } from "../api";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import { useTheme } from "../contexts/ThemeContext";
import TopBar from "./TopBar";

export default function Settings() {
  const { user, logout } = useAuth();
  const { unreadNotifications } = useNotifications();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [url, setUrl] = React.useState(getBaseUrl());
  const [status, setStatus] = React.useState<"idle" | "checking" | "ok" | "fail">("idle");
  const [saved, setSaved] = React.useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = React.useState(false);

  async function check() {
    setStatus("checking");
    const ok = await pingServer(url);
    setStatus(ok ? "ok" : "fail");
  }

  function save() {
    setBaseUrl(url);
    setSaved(true);
    setStatus("idle");
    setTimeout(() => setSaved(false), 2500);
  }

  function handleLogout() {
    setShowLogoutConfirm(false);
    logout();
  }

  return (
    <main className="shell">
      <TopBar
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <div className="welcome">
        <h1>Настройки приложения</h1>
      </div>

      {/* Базовый URL только для Electron и Capacitor */}
      {(window.location.protocol === "capacitor:" || window.navigator.userAgent.includes("Electron")) && (
        <div className="competition-card settings-server-card">
          <h2>Подключение к серверу</h2>
          <div className="form-grid">
            <label htmlFor="serverUrl" className="full-width">
              <small>Адрес сервера</small>
              <input
                id="serverUrl"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="http://127.0.0.1:8000"
                className="search-input"
              />
            </label>
          </div>

          <div className="form-actions" style={{ marginTop: "1rem" }}>
            <button className="add-button" onClick={save}>
              Сохранить
            </button>
            <button className="delete-button" onClick={check}>
              Проверить соединение
            </button>
          </div>
          <div className="server-status">
            {status === "checking" && <span>Проверяем...</span>}
            {status === "ok" && <span className="status-ok">Сервер доступен</span>}
            {status === "fail" && <span className="status-error">Сервер недоступен</span>}
            {saved && <span className="status-saved">Сохранено</span>}
          </div>
        </div>
      )}

      <section className="athletes-section">
        <h2>Внешний вид</h2>
        <div className="settings-security-list">
          <div className="competition-card settings-security-card">
            <div className="competition-card-content">
              <strong>Тема оформления</strong>
              <span>Выберите светлую или тёмную тему</span>
            </div>
            <div className="theme-toggle">
              <button
                className={`theme-option ${theme === "light" ? "theme-option-active" : ""}`}
                onClick={() => setTheme("light")}
                type="button"
              >
                Светлая
              </button>
              <button
                className={`theme-option ${theme === "dark" ? "theme-option-active" : ""}`}
                onClick={() => setTheme("dark")}
                type="button"
              >
                Тёмная
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="athletes-section">
        <h2>Безопасность</h2>
        <div className="settings-security-list">
          <Link
            to="/change-password"
            className="competition-card settings-security-card"
          >
            <div className="competition-card-content">
              <strong>Сменить пароль</strong>
              <span>Обновить учетные данные</span>
            </div>
            <span className="arrow">›</span>
          </Link>

          <div
            onClick={() => setShowLogoutConfirm(true)}
            className="competition-card settings-security-card"
          >
            <div className="competition-card-content">
              <strong>Выйти из аккаунта</strong>
              <span>Завершить текущую сессию</span>
            </div>
            <span className="arrow">›</span>
          </div>
        </div>
      </section>

      {user?.role === "admin" && (
        <section className="athletes-section">
          <h2>Администрирование</h2>
          <div className="settings-admin-list">
            <Link
              to="/accounts"
              className="competition-card settings-admin-card"
            >
              <div className="competition-card-content">
                <strong>Учётные записи</strong>
                <span>Управление пользователями</span>
              </div>
              <span className="arrow">›</span>
            </Link>
          </div>
        </section>
      )}

      {user?.role === "admin" && (
        <section className="athletes-section">
          <h2>Резервное копирование</h2>
          <div className="settings-admin-list">
            <div
              className="competition-card settings-admin-card"
              onClick={async () => {
                try {
                  const response = await fetch(`${getBaseUrl()}/api/v1/backup`, {
                    headers: authHeaders(),
                  });
                  if (!response.ok) throw new Error("Ошибка создания копии");
                  const blob = await response.blob();
                  const disposition = response.headers.get("Content-Disposition") || "";
                  const match = disposition.match(/filename=(.+)/);
                  const filename = match ? match[1] : "backup.json";
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = filename;
                  a.click();
                  URL.revokeObjectURL(url);
                } catch (err) {
                  alert("Не удалось создать резервную копию");
                }
              }}
            >
              <div className="competition-card-content">
                <strong>Скачать резервную копию</strong>
                <span>JSON-файл со всеми данными системы</span>
              </div>
              <span className="arrow">↓</span>
            </div>
            <Link
              to="/restore"
              className="competition-card settings-admin-card"
            >
              <div className="competition-card-content">
                <strong>Восстановить из копии</strong>
                <span>Загрузить файл и восстановить данные</span>
              </div>
              <span className="arrow">›</span>
            </Link>
          </div>
        </section>
      )}

      {/* Модальное окно подтверждения выхода */}
      {showLogoutConfirm && (
        <div className="modal-overlay" onClick={() => setShowLogoutConfirm(false)}>
          <div className="athlete-modal" onClick={(e) => e.stopPropagation()}>
            <p className="modal-text">
              Вы уверены, что хотите выйти из аккаунта?
            </p>
            <div className="form-actions">
              <button
                className="delete-button"
                onClick={handleLogout}
              >
                Выйти
              </button>
              <button
                className="secondary-button"
                onClick={() => setShowLogoutConfirm(false)}
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}

    </main>
  );
}
