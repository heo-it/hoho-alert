import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { registerSW } from "./push.ts";
import "./styles.css";

registerSW().catch((e) => console.warn("service worker 등록 실패", e));
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
