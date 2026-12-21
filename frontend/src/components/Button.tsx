// Button.tsx — Единая система кнопок
// Использует дизайн-токены из style.css

import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

/**
 * Кнопка
 *
 * Варианты:
 * - `primary` — зелёный (#059669), основные действия
 * - `secondary` — серый, вспомогательные действия
 * - `danger` — красный (#B91C1C), опасные действия
 * - `ghost` — прозрачный, легкие действия
 *
 * Размеры:
 * - `sm` — 8px 12px (14px)
 * - `md` — 10px 16px (14px)
 * - `lg` — 12px 20px (16px)
 */
export function Button({
  variant = 'primary',
  size = 'md',
  leftIcon,
  rightIcon,
  className = '',
  children,
  ...props
}: ButtonProps) {
  const variantClass = {
    primary: 'add-button',
    secondary: 'secondary-button',
    danger: 'delete-button',
    ghost: 'ghost-button',
  }[variant];

  const sizeClass = {
    sm: 'btn-sm',
    md: '',
    lg: 'btn-lg',
  }[size];

  const isIconOnly = !children && (leftIcon || rightIcon);
  const iconOnlyClass = isIconOnly ? 'btn-icon-only' : '';

  return (
    <button
      className={`${variantClass} ${sizeClass} ${iconOnlyClass} ${className}`}
      {...props}
    >
      {leftIcon && <span className="btn-icon">{leftIcon}</span>}
      {children}
      {rightIcon && <span className="btn-icon">{rightIcon}</span>}
    </button>
  );
}
