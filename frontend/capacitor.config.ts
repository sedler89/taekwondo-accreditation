import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "ru.taekwondo.accreditation",
  appName: "Аккредитация",
  webDir: "dist",
  server: {
    // Разрешаем обращаться к API по любому адресу (сервер задаётся пользователем в настройках)
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
  },
};

export default config;
