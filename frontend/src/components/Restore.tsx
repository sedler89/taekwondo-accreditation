import React from "react";
import { useNavigate } from "react-router-dom";
import { getBaseUrl } from "../api";
import * as pako from "pako";
import PasswordInput from "./PasswordInput";

export default function Restore() {
  const navigate = useNavigate();
  const [secret, setSecret] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState(false);

  async function handleRestore(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !secret) return;

    setLoading(true);
    setError("");

    try {
      const arrayBuffer = await file.arrayBuffer();
      let jsonText: string;

      // Проверяем, gzip ли файл (начинается с 1f 8b)
      const header = new Uint8Array(arrayBuffer.slice(0, 2));
      if (header[0] === 0x1f && header[1] === 0x8b) {
        // Это gzip, распаковываем
        const decompressed = pako.inflate(new Uint8Array(arrayBuffer), { to: "string" });
        jsonText = decompressed;
      } else {
        // Это простой текст (для совместимости со старыми бэкапами)
        jsonText = new TextDecoder().decode(arrayBuffer);
      }

      const backup = JSON.parse(jsonText);

      const response = await fetch(`${getBaseUrl()}/api/v1/restore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret, backup }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.detail || "Ошибка восстановления");
      }

      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка восстановления");
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <main style={{ minHeight: "100vh", background: "#0F172A", display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
        <div style={{ background: "#1E293B", border: "2px solid #059669", borderRadius: "12px", padding: "3rem", maxWidth: "480px", width: "100%", textAlign: "center" }}>
          <div style={{ fontSize: "4rem", marginBottom: "1.5rem" }}>✅</div>
          <h1 style={{ color: "#6EE7B7", marginBottom: "1rem" }}>Данные восстановлены!</h1>
          <p style={{ color: "#A7F3D0", marginBottom: "2rem" }}>
            Все данные успешно загружены в базу. Теперь можно войти в систему.
          </p>
          <button
            onClick={() => navigate("/login")}
            style={{ padding: "0.75rem 2rem", background: "#059669", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: 700, fontSize: "1rem" }}
          >
            Войти в систему
          </button>
        </div>
      </main>
    );
  }

  return (
    <main style={{ minHeight: "100vh", background: "#0F172A", display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
      <div style={{ background: "#1E293B", border: "1px solid #334155", borderRadius: "12px", padding: "3rem", maxWidth: "480px", width: "100%", textAlign: "center" }}>
        <h1 style={{ color: "#F8FAFC", marginBottom: "0.5rem", textAlign: "center" }}>Восстановление данных</h1>
        <p style={{ color: "#94A3B8", marginBottom: "2rem", fontSize: "0.95rem", textAlign: "center" }}>
          Загрузите файл резервной копии и введите секретный ключ для восстановления всех данных системы.
        </p>

        {error && (
          <div style={{ background: "#7F1D1D", color: "#FEE2E2", padding: "1rem", borderRadius: "6px", marginBottom: "1.5rem", fontSize: "0.9rem" }}>
            {error}
          </div>
        )}

        <form onSubmit={handleRestore} style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          <div>
            <label style={{ color: "#CBD5E1", display: "block", marginBottom: "0.5rem", fontSize: "0.9rem", fontWeight: 600, textAlign: "center" }}>
              Файл резервной копии (.json или .json.gz)
            </label>
            <input
              type="file"
              accept=".json,.gz"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              required
              style={{ width: "100%", padding: "0.65rem", borderRadius: "6px", border: "1px solid #334155", background: "#0F172A", color: "#F8FAFC", fontSize: "0.9rem", boxSizing: "border-box" }}
            />
            {file && <small style={{ color: "#6EE7B7", marginTop: "0.25rem", display: "block", textAlign: "center" }}>✓ {file.name}</small>}
          </div>

          <div>
            <label style={{ color: "#CBD5E1", display: "block", marginBottom: "0.5rem", fontSize: "0.9rem", fontWeight: 600, textAlign: "center" }}>
              Секретный ключ
            </label>
            <PasswordInput
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="Введите секретный ключ..."
              required
              style={{ padding: "0.65rem", borderRadius: "6px", border: "1px solid #334155", background: "#0F172A", color: "#F8FAFC", fontSize: "0.9rem", boxSizing: "border-box" }}
            />
          </div>

          <button
            type="submit"
            disabled={loading || !file || !secret}
            style={{ padding: "0.9rem", background: loading ? "#334155" : "#DC2626", color: "#F8FAFC", border: "none", borderRadius: "8px", cursor: loading ? "not-allowed" : "pointer", fontWeight: 700, fontSize: "1rem", opacity: (!file || !secret) ? 0.6 : 1 }}
          >
            {loading ? "Восстанавливаем..." : "Восстановить данные"}
          </button>

          <button
            type="button"
            onClick={() => navigate("/login")}
            style={{ padding: "0.75rem", background: "transparent", color: "#94A3B8", border: "1px solid #334155", borderRadius: "8px", cursor: "pointer", fontSize: "0.9rem" }}
          >
            ← Вернуться ко входу
          </button>
        </form>
      </div>
    </main>
  );
}
