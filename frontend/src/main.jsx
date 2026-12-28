import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import RouteSeo from "./seo/RouteSeo";
import App from "./App.jsx";
import {LegalFooter,LegalGate} from "./legal/Legal";
import { AuthProvider } from "./context/AuthContext.jsx";
import "./styles.css";
import "./styles/afro-brand-phase7.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <RouteSeo />
        <LegalGate><App /></LegalGate><LegalFooter />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
