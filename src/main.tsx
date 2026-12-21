// First: fills localStorage before anything reads it.
import "./lib/savedState";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
// Sets the `dark` class before the first render.
import "./theme/theme";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
