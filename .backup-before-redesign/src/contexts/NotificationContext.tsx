import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { getBaseUrl, authHeaders } from '../api';
import { useAuth } from './AuthContext';

interface NotificationContextType {
  unreadNotifications: number;
  refreshNotifications: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshNotifications = async () => {
    try {
      const headers = authHeaders();
      const notificationsRes = await fetch(`${getBaseUrl()}/api/v1/notifications`, { headers });
      if (notificationsRes.ok) {
        const data = await notificationsRes.json();
        setUnreadNotifications(data.filter((n: any) => !n.is_read).length);
      }
    } catch (err) {
      // Игнорируем ошибки загрузки счётчика
    }
  };

  useEffect(() => {
    refreshNotifications();
    // Обновляем каждые 30 секунд
    const interval = setInterval(refreshNotifications, 30000);
    return () => clearInterval(interval);
  }, [user?.id]);

  return (
    <NotificationContext.Provider
      value={{
        unreadNotifications,
        refreshNotifications,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return context;
}
