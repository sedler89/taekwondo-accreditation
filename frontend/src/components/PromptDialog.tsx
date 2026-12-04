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
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 2000,
      }}
      onClick={handleCancel}
    >
      <div
        style={{
          backgroundColor: "#0F172A",
          border: "1px solid #334155",
          borderRadius: "8px",
          padding: "2rem",
          maxWidth: "500px",
          width: "90%",
          boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.3)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ margin: "0 0 0.5rem 0", color: "#F8FAFC" }}>{title}</h2>
        <p style={{ color: "#CBD5E1", marginBottom: "1.5rem", lineHeight: "1.5" }}>
          {message}
        </p>
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          style={{
            width: "100%",
            padding: "0.75rem",
            backgroundColor: "#1E293B",
            border: "1px solid #334155",
            borderRadius: "4px",
            color: "#F8FAFC",
            marginBottom: "2rem",
            boxSizing: "border-box",
            fontSize: "0.875rem",
          }}
          autoFocus
        />
        <div style={{ display: "flex", gap: "1rem", justifyContent: "flex-end" }}>
          <button
            onClick={handleCancel}
            style={{
              padding: "0.75rem 1.5rem",
              backgroundColor: "#334155",
              color: "#F8FAFC",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
              fontSize: "0.875rem",
              fontWeight: "600",
            }}
          >
            {cancelText}
          </button>
          <button
            onClick={handleConfirm}
            style={{
              padding: "0.75rem 1.5rem",
              backgroundColor: "#38BDF8",
              color: "#F8FAFC",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
              fontSize: "0.875rem",
              fontWeight: "600",
            }}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
