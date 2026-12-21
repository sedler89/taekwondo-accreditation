import React from "react";

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmText?: string;
  cancelText?: string;
  isDangerous?: boolean;
}

export default function ConfirmDialog({
  isOpen,
  title,
  message,
  onConfirm,
  onCancel,
  confirmText = "Подтвердить",
  cancelText = "Отмена",
  isDangerous = false,
}: ConfirmDialogProps) {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="athlete-modal" onClick={(e) => e.stopPropagation()}>
        <h2 style={{ margin: "0 0 1rem 0" }}>{title}</h2>
        <p style={{ color: "var(--color-text-secondary)", marginBottom: "2rem", lineHeight: "1.5" }}>
          {message}
        </p>
        <div className="form-actions" style={{ justifyContent: "flex-end" }}>
          <button
            onClick={onCancel}
            className="secondary-button"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className={isDangerous ? "delete-button" : "add-button"}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
