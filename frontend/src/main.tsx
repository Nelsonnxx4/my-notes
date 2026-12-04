import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App.tsx";
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/inter/wght-italic.css";
import "@/styles/globals.css";

window.addEventListener("vite:preloadError", (event) => {
  if (
    !navigator.onLine ||
    !/^\/(?:auth\/[^/]+|home)\/?$/.test(location.pathname)
  )
    return;

  const key = "auth-chunk-reload";

  try {
    if (sessionStorage.getItem(key) === import.meta.url) return;
    sessionStorage.setItem(key, import.meta.url);
  } catch {
    return;
  }
  event.preventDefault();
  location.reload();
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
