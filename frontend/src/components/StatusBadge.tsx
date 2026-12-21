// StatusBadge.tsx — Бейджи статусов
// Использует дизайн-токены из style.css

import React from 'react';

export type StatusType = 'active' | 'pending' | 'expired' | 'revoked' | 'rejected' | 'deleted' | 'club';

interface StatusBadgeProps {
  status: StatusType;
  children?: React.ReactNode;
  className?: string;
}

/**
 * Бейдж статуса
 *
 * Использует CSS-переменные из style.css для поддержки светлой/тёмной темы:
 * - `active` — зелёный (success-* переменные)
 * - `pending` — оранжевый (pending-* переменные)
 * - `expired` — оранжевый (pending-* переменные)
 * - `revoked` — красный (error-* переменные)
 * - `rejected` — красный (error-* переменные)
 * - `deleted` — серый (нейтральные переменные)
 * - `club` — синий (brand-blue)
 */
export function StatusBadge({ status, children, className = '' }: StatusBadgeProps) {
  // Классы для светлой темы (по умолчанию)
  // В тёмной теме браузер применит стили из style.css поверх этих
  const baseClasses = 'inline-flex items-center px-2 py-1 border rounded-md text-xs font-semibold uppercase tracking-wide';

  const statusClasses = {
    active: 'status-approved',
    pending: 'status-pending',
    expired: 'status-pending',
    revoked: 'status-rejected',
    rejected: 'status-rejected',
    deleted: 'status-deleted',
    club: 'status-club',
  };

  return (
    <span className={`${baseClasses} ${statusClasses[status]} ${className}`}>
      {children || status}
    </span>
  );
}

/**
 * Круглый бейдж для аватара
 */
export function AvatarBadge({ status, className = '' }: { status: StatusType; className?: string }) {
  // Классы для светлой темы (по умолчанию)
  // В тёмной теме браузер применит стили из style.css поверх этих
  const baseClasses = 'inline-flex items-center justify-center w-2 h-2 rounded-full border-2 border-white';

  const statusClasses = {
    active: 'status-approved',
    pending: 'status-pending',
    expired: 'status-pending',
    revoked: 'status-rejected',
    rejected: 'status-rejected',
    deleted: 'status-deleted',
    club: 'status-club',
  };

  return (
    <span className={`${baseClasses} ${statusClasses[status]} ${className}`} />
  );
}
