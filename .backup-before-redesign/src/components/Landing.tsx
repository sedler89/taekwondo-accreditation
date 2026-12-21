import React from "react";
import { Link } from "react-router-dom";

export default function Landing() {
  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)",
      color: "#f8fafc",
      display: "flex",
      flexDirection: "column",
    }}>
      <header style={{
        padding: "2rem clamp(20px, 5vw, 72px)",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <div style={{
            width: "56px",
            height: "56px",
            background: "linear-gradient(145deg, #bd2639, #94182b)",
            borderRadius: "16px",
            display: "grid",
            placeItems: "center",
            fontSize: "28px",
            fontWeight: 900,
            color: "#fff",
            letterSpacing: "-1px",
          }}>WT</div>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.5rem", fontWeight: 800 }}>Taekwondo WT</h1>
            <p style={{ margin: 0, fontSize: "0.875rem", color: "#94a3b8" }}>Система аккредитации спортсменов</p>
          </div>
        </div>
        <Link
          to="/login"
          style={{
            padding: "0.75rem 1.5rem",
            background: "#176b45",
            color: "#fff",
            textDecoration: "none",
            borderRadius: "8px",
            fontWeight: 700,
            fontSize: "1rem",
            transition: "background 0.2s",
          }}
          onMouseEnter={(e) => e.currentTarget.style.background = "#105638"}
          onMouseLeave={(e) => e.currentTarget.style.background = "#176b45"}
        >
          Войти в систему
        </Link>
      </header>

      <main style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "3rem 2rem",
        textAlign: "center",
      }}>
        <h2 style={{
          fontSize: "clamp(2rem, 5vw, 3.5rem)",
          fontWeight: 900,
          margin: "0 0 1.5rem",
          lineHeight: 1.1,
          letterSpacing: "-2px",
        }}>
          Единая база спортсменов<br />тхэквондо WT
        </h2>
        <p style={{
          fontSize: "1.25rem",
          color: "#cbd5e1",
          maxWidth: "700px",
          margin: "0 0 3rem",
          lineHeight: 1.6,
        }}>
          Электронные карточки, история выступлений и модерация изменений в одной системе.
          Доступна на всех платформах — веб, Windows и Android.
        </p>

        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "2rem",
          maxWidth: "1000px",
          width: "100%",
        }}>
          <div style={{
            background: "#1e293b",
            padding: "2rem",
            borderRadius: "16px",
            border: "1px solid #334155",
          }}>
            <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>🌐</div>
            <h3 style={{ margin: "0 0 0.5rem", fontSize: "1.5rem", fontWeight: 800 }}>Веб-версия</h3>
            <p style={{ color: "#94a3b8", margin: "0 0 1.5rem" }}>Работает в любом браузере без установки</p>
            <Link
              to="/login"
              style={{
                display: "inline-block",
                padding: "0.75rem 1.5rem",
                background: "#0369a1",
                color: "#fff",
                textDecoration: "none",
                borderRadius: "8px",
                fontWeight: 700,
                transition: "background 0.2s",
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = "#075985"}
              onMouseLeave={(e) => e.currentTarget.style.background = "#0369a1"}
            >
              Открыть
            </Link>
          </div>

          <div style={{
            background: "#1e293b",
            padding: "2rem",
            borderRadius: "16px",
            border: "1px solid #334155",
          }}>
            <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>💻</div>
            <h3 style={{ margin: "0 0 0.5rem", fontSize: "1.5rem", fontWeight: 800 }}>Windows EXE</h3>
            <p style={{ color: "#94a3b8", margin: "0 0 1.5rem" }}>Установщик для Windows 10/11</p>
            <a
              href="#"
              onClick={(e) => { e.preventDefault(); alert("Сборка EXE: npm run electron:build"); }}
              style={{
                display: "inline-block",
                padding: "0.75rem 1.5rem",
                background: "#475569",
                color: "#fff",
                textDecoration: "none",
                borderRadius: "8px",
                fontWeight: 700,
                transition: "background 0.2s",
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = "#64748b"}
              onMouseLeave={(e) => e.currentTarget.style.background = "#475569"}
            >
              Скачать EXE
            </a>
          </div>

          <div style={{
            background: "#1e293b",
            padding: "2rem",
            borderRadius: "16px",
            border: "1px solid #334155",
          }}>
            <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>📱</div>
            <h3 style={{ margin: "0 0 0.5rem", fontSize: "1.5rem", fontWeight: 800 }}>Android APK</h3>
            <p style={{ color: "#94a3b8", margin: "0 0 1.5rem" }}>Приложение для Android 8.0+</p>
            <a
              href="#"
              onClick={(e) => { e.preventDefault(); alert("Сборка APK: build_apk_release.bat"); }}
              style={{
                display: "inline-block",
                padding: "0.75rem 1.5rem",
                background: "#475569",
                color: "#fff",
                textDecoration: "none",
                borderRadius: "8px",
                fontWeight: 700,
                transition: "background 0.2s",
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = "#64748b"}
              onMouseLeave={(e) => e.currentTarget.style.background = "#475569"}
            >
              Скачать APK
            </a>
          </div>
        </div>

        <div style={{
          marginTop: "4rem",
          maxWidth: "800px",
          textAlign: "left",
          background: "#1e293b",
          padding: "2rem",
          borderRadius: "16px",
          border: "1px solid #334155",
        }}>
          <h3 style={{ margin: "0 0 1rem", fontSize: "1.5rem", fontWeight: 800 }}>Возможности системы</h3>
          <ul style={{ color: "#cbd5e1", lineHeight: 2, paddingLeft: "1.5rem", margin: 0 }}>
            <li>Электронные карточки спортсменов с фотографиями</li>
            <li>История спортивных достижений и выступлений</li>
            <li>Модерация изменений администратором</li>
            <li>Управление клубами и тренерами</li>
            <li>Экспорт данных в Excel</li>
            <li>Синхронизация между устройствами</li>
          </ul>
        </div>
      </main>

      <footer style={{
        padding: "2rem",
        textAlign: "center",
        color: "#64748b",
        fontSize: "0.875rem",
        borderTop: "1px solid #334155",
      }}>
        <p style={{ margin: 0 }}>
          © 2026 Taekwondo WT · Система аккредитации спортсменов
        </p>
      </footer>
    </div>
  );
}
