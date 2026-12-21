import React from "react";

interface PromptDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  placeholder?: string;
  defaultValue?: string;
  onConfirm: (value: string) => void;
  onCancel: () => void;
  confirmText?: string;
  cancelText?: string;
}

export default function PromptDialog({
  isOpen,
  title,
  message,
  placeholder = "",
  defaultValue = "",
  onConfirm,
  onCancel,
  confirmText = "Подтвердить",
  cancelText = "Отмена",
}: PromptDialogProps) {
  const [value, setValue] = React.useState(defaultValue);

  React.useEffect(() => {
    if (isOpen) {
      setValue(defaultValue);
    }
  }, [isOpen, defaultValue]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    onConfirm(value);
    setValue(defaultValue);
  };

  const handleCancel = () => {
    setValue(defaultValue);
    onCancel();
  };

  return (
    <div className="modal-overlay" onClick={handleCancel}>
      <div className="athlete-modal" onClick={(e) => e.stopPropagation()}>
        <h2 style={{ margin: "0 0 0.5rem 0" }}>{title}</h2>
        <p style={{ color: "var(--color-text-secondary)", marginBottom: "1.5rem", lineHeight: "1.5" }}>
          {message}
        </p>
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          className="modal-text"
          style={{ marginBottom: "2rem", minHeight: "100px", resize: "vertical" }}
          rows={4}
          autoFocus
        />
        <div className="form-actions" style={{ justifyContent: "flex-end" }}>
          <button
            onClick={handleCancel}
            className="secondary-button"
          >
            {cancelText}
          </button>
          <button
            onClick={handleConfirm}
            className="add-button"
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
