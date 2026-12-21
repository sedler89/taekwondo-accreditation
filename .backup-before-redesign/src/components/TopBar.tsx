import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import Badge from "./Badge";

type TopBarProps = {
  title: string;
  subtitle: string;
  showBackButton?: boolean;
  pendingModeration?: number;
  pendingPasswordReset?: number;
  pendingDeletionRequests?: number;
  unreadNotifications?: number;
};

export default function TopBar({
  title,
  subtitle,
  showBackButton = false,
  pendingModeration = 0,
  pendingPasswordReset = 0,
  pendingDeletionRequests = 0,
  unreadNotifications = 0,
}: TopBarProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === "admin";
  const isCoach = user?.role === "coach";
  const isAthlete = user?.role === "athlete";

  // Определяем главную страницу в зависимости от роли
  const homeRoute = isAthlete ? "/my-profile" : "/dashboard";

  // Перевод роли на русский
  const roleTranslation: Record<string, string> = {
    admin: "Админ",
    coach: "Тренер",
    athlete: "Спортсмен",
  };
  const roleRu = user?.role ? roleTranslation[user.role] || user.role : "";

  return (
    <header className="topbar">
      <div
        className="mark"
        onClick={() => navigate(homeRoute)}
        style={{ cursor: "pointer" }}
      >
        WT
      </div>
      <div
        onClick={() => navigate(homeRoute)}
        style={{ cursor: "pointer" }}
      >
        <strong>{title}</strong>
        <small>{subtitle}</small>
      </div>
      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "1rem" }}>
        {showBackButton && (
          <button
            onClick={() => navigate(-1)}
            style={{
              padding: "0.5rem 1rem",
              background: "#1E293B",
              color: "#F8FAFC",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
              fontSize: "0.875rem",
            }}
          >
            ← Назад
          </button>
        )}

        <span
          onClick={() => navigate("/my-profile")}
          style={{
            fontSize: "0.875rem",
            color: "#38BDF8",
            cursor: "pointer",
            fontWeight: "600",
          }}
        >
          {user?.last_name} {user?.first_name}
          {" · "}
          <span style={{ color: "#38BDF8", fontWeight: "600" }}>{roleRu}</span>
        </span>

        {/* Поиск и уведомления для всех */}
        <Link
          to="/search"
          style={{
            padding: "0.5rem 1rem",
            background: "#0891b2",
            color: "#F8FAFC",
            textDecoration: "none",
            borderRadius: "4px",
            fontSize: "0.875rem",
          }}
        >
          Поиск
        </Link>
        <Link
          to="/notifications"
          style={{
            position: "relative",
            padding: "0.5rem 1rem",
            background: "#1E293B",
            color: "#F8FAFC",
            textDecoration: "none",
            borderRadius: "4px",
            fontSize: "0.875rem",
          }}
        >
          🔔
          <Badge count={unreadNotifications} />
        </Link>

        {/* Настройки для спортсмена */}
        {isAthlete && <AthleteMenu />}
      </div>
    </header>
  );
}

function AthleteMenu() {
  const [open, setOpen] = React.useState(false);
  const { logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={() => setOpen(!open)}
        style={{
          padding: "0.5rem 1rem",
          background: "#64748B",
          color: "#F8FAFC",
          border: "none",
          borderRadius: "4px",
          cursor: "pointer",
          fontSize: "0.875rem",
        }}
      >
        ☰
      </button>

      {open && (
        <>
          <div
            onClick={() => setOpen(false)}
            style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, zIndex: 998 }}
          />
          <div
            style={{
              position: "absolute",
              top: "calc(100% + 0.5rem)",
              right: 0,
              background: "#1E293B",
              border: "1px solid #334155",
              borderRadius: "8px",
              padding: "0.5rem",
              minWidth: "220px",
              zIndex: 999,
              display: "flex",
              flexDirection: "column",
              gap: "0.25rem",
            }}
          >
            <button
              onClick={() => { setOpen(false); navigate("/my-requests"); }}
              style={menuItemStyle}
            >
              📋 Мои заявки
            </button>
            <button
              onClick={() => { setOpen(false); navigate("/clubs"); }}
              style={menuItemStyle}
            >
              🏢 Клубы
            </button>
            <button
              onClick={() => { setOpen(false); navigate("/settings"); }}
              style={menuItemStyle}
            >
              ⚙️ Настройки
            </button>
          </div>
        </>
      )}
    </div>
  );
}

const menuItemStyle: React.CSSProperties = {
  padding: "0.75rem 1rem",
  background: "transparent",
  color: "#F8FAFC",
  border: "none",
  borderRadius: "6px",
  cursor: "pointer",
  fontSize: "0.9rem",
  textAlign: "left",
  fontWeight: 500,
};
