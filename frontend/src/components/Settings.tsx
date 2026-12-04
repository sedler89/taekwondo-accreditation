import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { getBaseUrl, setBaseUrl, pingServer, authHeaders } from "../api";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../contexts/NotificationContext";
import TopBar from "./TopBar";

export default function Settings() {
  const { user, logout } = useAuth();
  const { unreadNotifications } = useNotifications();
  const navigate = useNavigate();
  const [url, setUrl] = React.useState(getBaseUrl());
  const [status, setStatus] = React.useState<"idle" | "checking" | "ok" | "fail">("idle");
  const [saved, setSaved] = React.useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = React.useState(false);

  React.useEffect(() => {
    // Проверяем, нужно ли открыть учётные записи для редактирования тренера
    const openCoachId = localStorage.getItem("openCoachId");
    if (openCoachId) {
      localStorage.removeItem("openCoachId");
      navigate("/accounts");
    }
  }, [navigate]);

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
        title="Настройки приложения"
        subtitle="Безопасность и параметры подключения"
        showBackButton={true}
        unreadNotifications={unreadNotifications}
      />

      <section className="welcome">
        <p className="eyebrow">НАСТРОЙКИ</p>
        <h1>Настройки приложения</h1>
        <p>Управление безопасностью и параметрами подключения.</p>
      </section>

      {/* Базовый URL только для Electron и Capacitor */}
      {(window.location.protocol === "capacitor:" || window.navigator.userAgent.includes("Electron")) && (
        <div className="competition-card" style={{ display: "flex", flexDirection: "column", gap: "1rem", marginBottom: "2rem" }}>
          <h2>Подключение к серверу</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
            <label htmlFor="serverUrl" style={{ fontSize: "0.875rem", color: "#94A3B8" }}>
              Адрес сервера
            </label>
            <input
              id="serverUrl"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="http://127.0.0.1:8000"
              style={{
                padding: "0.65rem",
                borderRadius: "4px",
                border: "1px solid #334155",
                background: "#0F172A",
                color: "#F8FAFC",
                fontFamily: "monospace",
              }}
            />
          </div>

          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <button className="add-button" onClick={save}>
              Сохранить
            </button>
            <button className="delete-button" onClick={check}>
              Проверить соединение
            </button>

            {status === "checking" && <span style={{ color: "#94A3B8" }}>Проверяем...</span>}
            {status === "ok" && <span style={{ color: "#4ADE80" }}>Сервер доступен</span>}
            {status === "fail" && <span style={{ color: "#F87171" }}>Сервер недоступен</span>}
            {saved && <span style={{ color: "#4ADE80" }}>Сохранено</span>}
          </div>
        </div>
      )}

      <section className="athletes-section" style={{ marginTop: "2rem" }}>
        <h2>Безопасность</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <Link
            to="/change-password"
            className="competition-card"
            style={{ textDecoration: "none", color: "inherit", display: "flex", justifyContent: "space-between", alignItems: "center" }}
          >
            <div className="competition-card-content">
              <strong>Сменить пароль</strong>
              <span>Обновить учетные данные</span>
            </div>
            <span style={{ fontSize: "1.5rem" }}>→</span>
          </Link>

          <div
            onClick={() => setShowLogoutConfirm(true)}
            className="competition-card"
            style={{ textDecoration: "none", color: "inherit", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}
          >
            <div className="competition-card-content">
              <strong>Выйти из аккаунта</strong>
              <span>Завершить текущую сессию</span>
            </div>
            <span style={{ fontSize: "1.5rem" }}>→</span>
          </div>
        </div>
      </section>

      {user?.role === "admin" && (
        <section className="athletes-section" style={{ marginTop: "2rem" }}>
          <h2>Администрирование</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <Link
              to="/references"
              className="competition-card"
              style={{ textDecoration: "none", color: "inherit", display: "flex", justifyContent: "space-between", alignItems: "center" }}
            >
              <div className="competition-card-content">
                <strong>Справочники</strong>
                <span>Пояса и спортивные разряды</span>
              </div>
              <span style={{ fontSize: "1.5rem" }}>→</span>
            </Link>
            <Link
              to="/audit-logs"
              className="competition-card"
              style={{ textDecoration: "none", color: "inherit", display: "flex", justifyContent: "space-between", alignItems: "center" }}
            >
              <div className="competition-card-content">
                <strong>Журнал действий</strong>
                <span>История операций</span>
              </div>
              <span style={{ fontSize: "1.5rem" }}>→</span>
            </Link>
          </div>
        </section>
      )}

      {user?.role === "admin" && (
        <section className="athletes-section" style={{ marginTop: "2rem" }}>
          <h2>Резервное копирование</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div
              className="competition-card"
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}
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
                <strong>💾 Скачать резервную копию</strong>
                <span>JSON-файл со всеми данными системы</span>
              </div>
              <span style={{ fontSize: "1.5rem" }}>↓</span>
            </div>
            <Link
              to="/restore"
              className="competition-card"
              style={{ textDecoration: "none", color: "inherit", display: "flex", justifyContent: "space-between", alignItems: "center" }}
            >
              <div className="competition-card-content">
                <strong>🔄 Восстановить из копии</strong>
                <span>Загрузить файл и восстановить данные</span>
              </div>
              <span style={{ fontSize: "1.5rem" }}>→</span>
            </Link>
          </div>
        </section>
      )}

      {/* Модальное окно подтверждения выхода */}
      {showLogoutConfirm && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.8)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => setShowLogoutConfirm(false)}
        >
          <div
            style={{
              background: "#1E293B",
              borderRadius: "8px",
              padding: "1.5rem",
              maxWidth: "320px",
              width: "90%",
              boxShadow: "0 4px 20px rgba(0,0,0,0.5)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <p style={{ marginBottom: "1.5rem", color: "#F8FAFC", fontSize: "0.95rem", textAlign: "center" }}>
              Вы уверены, что хотите выйти из аккаунта?
            </p>
            <div style={{ display: "flex", gap: "0.75rem" }}>
              <button
                onClick={handleLogout}
                style={{
                  flex: 1,
                  padding: "0.65rem",
                  background: "#DC2626",
                  color: "#F8FAFC",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "0.875rem",
                  fontWeight: 600,
                }}
              >
                Выйти
              </button>
              <button
                onClick={() => setShowLogoutConfirm(false)}
                style={{
                  flex: 1,
                  padding: "0.65rem",
                  background: "#334155",
                  color: "#F8FAFC",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "0.875rem",
                  fontWeight: 600,
                }}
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
