const { app, BrowserWindow, Menu } = require("electron");
const path = require("path");

// Разрешаем загрузку http-ресурсов (API) из file:// контекста
app.commandLine.appendSwitch("disable-web-security");
app.commandLine.appendSwitch("allow-running-insecure-content");

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false,
    },
    icon: path.join(__dirname, "public", "favicon.ico"),
  });

  // Убираем стандартное меню (File/Edit/View/Window)
  Menu.setApplicationMenu(null);

  // Блокируем DevTools (F12, Ctrl+Shift+I)
  mainWindow.webContents.on("before-input-event", (event, input) => {
    if (
      (input.key === "F12") ||
      (input.control && input.shift && (input.key.toLowerCase() === "i" || input.key.toLowerCase() === "j")) ||
      (input.control && input.key.toLowerCase() === "r" && false)
    ) {
      event.preventDefault();
    }
  });

  // В dev-режиме загружаем с dev-сервера, в prod — из dist
  const startUrl = process.env.ELECTRON_START_URL || `file://${path.join(__dirname, "dist", "index.html")}`;
  mainWindow.loadURL(startUrl);

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
