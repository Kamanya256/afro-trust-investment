import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import RouteSeo from "./seo/RouteSeo";
import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import "./styles.css";
import "./styles/afro-brand-phase7.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <RouteSeo />
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
