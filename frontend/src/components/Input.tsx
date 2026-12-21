// Input.tsx — Единые поля ввода
// Использует дизайн-токены из style.css

import React, { InputHTMLAttributes, useState } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

/**
 * Поле ввода
 *
 * Состояния:
 * - Normal — белый фон, серая рамка
 * - Focus — зелёная рамка
 * - Error — красная рамка
 * - Disabled — серый фон
 */
export function Input({
  label,
  error,
  leftIcon,
  rightIcon,
  className = '',
  ...props
}: InputProps) {
  const [isFocused, setIsFocused] = useState(false);

  const stateClass = props.disabled
    ? 'input-disabled'
    : error
      ? 'input-error'
      : isFocused
        ? 'input-focus'
        : 'input-default';

  return (
    <div className="form-field">
      {label && <label className="form-label">{label}</label>}
      <div className="input-wrapper">
        {leftIcon && <span className="input-icon input-icon-left">{leftIcon}</span>}
        <input
          className={`input ${stateClass} ${leftIcon ? 'input-has-left-icon' : ''} ${rightIcon ? 'input-has-right-icon' : ''} ${className}`}
          {...props}
          onFocus={(e) => {
            setIsFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            props.onBlur?.(e);
          }}
        />
        {rightIcon && <span className="input-icon input-icon-right">{rightIcon}</span>}
      </div>
      {error && <p className="input-error-text">{error}</p>}
    </div>
  );
}

/**
 * Текстовая область
 */
export function Textarea({
  label,
  error,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLTextAreaElement> & { label?: string; error?: string }) {
  return (
    <div className="form-field">
      {label && <label className="form-label">{label}</label>}
      <textarea
        className={`input input-textarea ${error ? 'input-error' : ''} ${className}`}
        {...props}
      />
      {error && <p className="input-error-text">{error}</p>}
    </div>
  );
}

/**
 * Выпадающий список
 */
export function Select({
  label,
  error,
  children,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLSelectElement> & { label?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="form-field">
      {label && <label className="form-label">{label}</label>}
      <div className="input-wrapper">
        <select
          className={`input input-select ${error ? 'input-error' : ''} ${className}`}
          {...props}
        >
          {children}
        </select>
        <span className="input-icon input-icon-right input-select-arrow">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m6 9 6 6 6-6"/>
          </svg>
        </span>
      </div>
      {error && <p className="input-error-text">{error}</p>}
    </div>
  );
}
