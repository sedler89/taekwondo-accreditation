import React, { createContext, useContext, useEffect, useState, useMemo } from "react";
import { useAuth } from "./AuthContext";

type Theme = "light" | "dark";

type ThemeContextType = {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function getThemeKey(userId: number | null): string {
  return userId ? `app-theme-${userId}` : "app-theme";
}

function getInitialTheme(userId: number | null): Theme {
  try {
    const stored = localStorage.getItem(getThemeKey(userId));
    if (stored === "dark" || stored === "light") {
      return stored;
    }
  } catch {
    // localStorage недоступен
  }
  return "light";
}

function applyTheme(theme: Theme) {
  if (theme === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [theme, setThemeState] = useState<Theme>(() => getInitialTheme(userId));

  useEffect(() => {
    // При смене пользователя сбрасываем тему для нового пользователя
    setThemeState(getInitialTheme(userId));
  }, [userId]);

  useEffect(() => {
    applyTheme(theme);
    try {
      localStorage.setItem(getThemeKey(userId), theme);
    } catch {
      // localStorage недоступен
    }
  }, [theme, userId]);

  const toggleTheme = () => {
    setThemeState((prev) => (prev === "light" ? "dark" : "light"));
  };

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return context;
}
