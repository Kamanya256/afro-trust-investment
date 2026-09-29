import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { api } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem(
      "afro_trust_user"
    );

    try {
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [broker, setBroker] = useState(null);
  const [loading, setLoading] = useState(true);

  async function loadAccount() {
    const token = localStorage.getItem(
      "afro_trust_access_token"
    );

    const savedUser = localStorage.getItem(
      "afro_trust_user"
    );

    if (!token || !savedUser) {
      setLoading(false);
      return;
    }

    let currentUser;

    try {
      currentUser = JSON.parse(savedUser);
    } catch {
      logout();
      setLoading(false);
      return;
    }

    try {
      if (currentUser.role === "broker") {
        const result = await api.brokerMe();
        setBroker(result.data || result);
      } else {
        setBroker(null);
      }
    } catch {
      setBroker(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAccount();
  }, []);

  async function login(email, password) {
    const result = await api.login({
      email,
      password,
    });

    localStorage.setItem(
      "afro_trust_access_token",
      result.access_token
    );

    if (result.refresh_token) {
      localStorage.setItem(
        "afro_trust_refresh_token",
        result.refresh_token
      );
    }

    localStorage.setItem(
      "afro_trust_user",
      JSON.stringify(result.user)
    );

    setUser(result.user);

    if (result.user.role === "broker") {
      try {
        const brokerResult = await api.brokerMe();

        setBroker(
          brokerResult.data || brokerResult
        );
      } catch {
        setBroker(null);
      }
    } else {
      setBroker(null);
    }

    return result;
  }

  function logout() {
    localStorage.removeItem(
      "afro_trust_access_token"
    );

    localStorage.removeItem(
      "afro_trust_refresh_token"
    );

    localStorage.removeItem(
      "afro_trust_user"
    );

    setUser(null);
    setBroker(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        broker,
        loading,
        login,
        logout,
        refreshAccount: loadAccount,
        refreshBroker: loadAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
