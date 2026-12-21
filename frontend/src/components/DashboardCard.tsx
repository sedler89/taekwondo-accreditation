// DashboardCard.tsx — Карточка для дашборда
import React from 'react';
import { Link } from 'react-router-dom';

interface DashboardCardProps {
  to?: string;
  onClick?: () => void;
  icon: string;
  title: string;
  subtitle: string;
  badge?: string | number;
  badgeColor?: 'green' | 'orange' | 'red' | 'blue' | 'purple';
}

const badgeColors = {
  green: '#059669',
  orange: '#D97706',
  red: '#B91C1C',
  blue: '#2563EB',
  purple: '#7c3aed',
};

/**
 * Карточка дашборда
 *
 * Используется для:
 * - Навигации (to)
 * - Действий (onClick)
 */
export function DashboardCard({
  to,
  onClick,
  icon,
  title,
  subtitle,
  badge,
  badgeColor = 'green',
}: DashboardCardProps) {
  const content = (
    <>
      <div className="dashboard-card-icon">{icon}</div>
      <strong className="dashboard-card-title">{title}</strong>
      <p className="dashboard-card-subtitle">{subtitle}</p>
      {badge && (
        <span
          className="dashboard-card-badge"
          style={{ background: badgeColors[badgeColor] }}
        >
          {badge}
        </span>
      )}
    </>
  );

  if (to) {
    return (
      <Link to={to} className="dashboard-card">
        {content}
      </Link>
    );
  }

  return (
    <div className="dashboard-card" onClick={onClick}>
      {content}
    </div>
  );
}
