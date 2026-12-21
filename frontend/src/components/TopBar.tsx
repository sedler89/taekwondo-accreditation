import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import Badge from "./Badge";
import { Button } from "./Button";
import ftsoLogoLight from "../assets/ftso-light.png";
import ftsoLogoDark from "../assets/ftso-dark.png";

type TopBarProps = {
  showBackButton?: boolean;
  pendingModeration?: number;
  pendingPasswordReset?: number;
  pendingDeletionRequests?: number;
  unreadNotifications?: number;
};

export default function TopBar({
  showBackButton = false,
  pendingModeration = 0,
  pendingPasswordReset = 0,
  pendingDeletionRequests = 0,
  unreadNotifications = 0,
}: TopBarProps) {
  const { user } = useAuth();
  const { theme } = useTheme();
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
        className="mark mark-logo"
        onClick={() => navigate(homeRoute)}
        style={{ cursor: "pointer" }}
      >
        <img src={(theme === "dark") ? ftsoLogoDark : ftsoLogoLight} alt="ФТСО" className="mark-img" />
      </div>
      <div className="topbar-actions">
        {showBackButton && (
          <Button
            onClick={() => navigate(-1)}
            variant="secondary"
            size="sm"
          >
            ← Назад
          </Button>
        )}

        <button
          onClick={() => navigate("/my-profile")}
          className="topbar-user"
        >
          {user?.last_name} {user?.first_name}
          {" • "}
          <span className="topbar-role">{roleRu}</span>
        </button>

        {/* Поиск и уведомления для всех */}
        <Link
          to="/search"
          className="topbar-search"
        >
          Поиск
        </Link>
        <Link
          to="/notifications"
          className="topbar-notifications"
        >
          <svg className="notification-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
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
    <div className="topbar-menu">
      <button
        onClick={() => setOpen(!open)}
        className="topbar-menu-button"
      >
        <span className="menu-icon">☰</span>
        Меню
      </button>

      {open && (
        <>
          <div
            onClick={() => setOpen(false)}
            className="topbar-menu-overlay"
          />
          <div className="topbar-menu-dropdown">
            <button
              onClick={() => { setOpen(false); navigate("/my-requests"); }}
              className="topbar-menu-item"
            >
              <svg className="menu-item-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
              </svg>
              Мои заявки
            </button>
            <button
              onClick={() => { setOpen(false); navigate("/clubs"); }}
              className="topbar-menu-item"
            >
              <svg className="menu-item-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
              Клубы
            </button>
            <button
              onClick={() => { setOpen(false); navigate("/settings"); }}
              className="topbar-menu-item"
            >
              <svg className="menu-item-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06-.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              Настройки
            </button>
            <button
              onClick={() => { setOpen(false); logout(); }}
              className="topbar-menu-item topbar-menu-item-danger"
            >
              <svg className="menu-item-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Выйти
            </button>
          </div>
        </>
      )}
    </div>
  );
}
