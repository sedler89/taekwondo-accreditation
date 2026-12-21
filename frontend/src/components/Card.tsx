// Card.tsx — Единая карточка компонент
// Использует дизайн-токены из style.css

import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

/**
 * Карточка
 *
 * Используется для:
 * - Списков спортсменов
 * - Профилей
 * - Истории выступлений
 * - Модерации
 */
export function Card({ children, className = '', onClick }: CardProps) {
  const baseClasses = 'card';
  const clickableClass = onClick ? 'card-clickable' : '';

  return (
    <div
      className={`${baseClasses} ${clickableClass} ${className}`}
      onClick={onClick}
    >
      {children}
    </div>
  );
}

/**
 * Карточка с заголовком
 */
export function CardHeader({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`card-header ${className}`}>{children}</div>;
}

/**
 * Карточка с контентом
 */
export function CardContent({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`card-content ${className}`}>{children}</div>;
}

/**
 * Карточка с footer
 */
export function CardFooter({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`card-footer ${className}`}>{children}</div>;
}
