
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import { api } from "../services/api";
import { supabase } from "../services/supabase";

import {
  saveMarketplaceSession,
  clearMarketplaceSession,
} from "../services/authSession";

const AuthContext = createContext(null);

function cachedUser() {
  try {
    return JSON.parse(
      localStorage.getItem("afro_trust_user") || "null"
    );
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(cachedUser);
  const [broker, setBroker] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshAccount = useCallback(async () => {
    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    if (!data.session) {
      clearMarketplaceSession();
      setUser(null);
      setBroker(null);
      return null;
    }

    saveMarketplaceSession(data.session);

    // The backend, not localStorage or OAuth metadata,
    // determines the account's actual role.
    const result = await api.authMe();
    const profile = result.user;

    // Commercial permissions must come from the backend.
    if (profile) {
      profile.capabilities = {};
      profile.accountCapabilities = null;

      try {
        const response = await api.accountRoles();
        const account = response.data || response;

        profile.capabilities = account.capabilities || {};
        profile.accountCapabilities = account;
      } catch {
        // Fail closed for commercial permissions.
        profile.capabilities = {};
        profile.accountCapabilities = null;
      }
    }

    if (!profile?.id || !profile?.role) {
      throw new Error("Account profile is unavailable.");
    }

    localStorage.setItem(
      "afro_trust_user",
      JSON.stringify(profile)
    );

    setUser(profile);

    if (profile.capabilities?.broker_access === true) {
      try {
        const response = await api.brokerMe();
        setBroker(response.data || response);
      } catch {
        setBroker(null);
      }
    } else {
      setBroker(null);
    }

    return profile;
  }, []);

  useEffect(() => {
    let active = true;

    async function initialize() {
      try {
        await refreshAccount();
      } catch (error) {
        console.error("Account initialization:", error);

        if (active) {
          setUser(null);
          setBroker(null);
          localStorage.removeItem("afro_trust_user");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    initialize();

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((event, session) => {
        if (session) {
          saveMarketplaceSession(session);
        }

        if (event === "SIGNED_OUT") {
          clearMarketplaceSession();
          setUser(null);
          setBroker(null);
        }
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [refreshAccount]);

  async function login(email, password) {
    const result = await api.login({ email, password });

    if (!result.access_token || !result.refresh_token) {
      throw new Error("Login session was incomplete.");
    }

    const { data, error } = await supabase.auth.setSession({
      access_token: result.access_token,
      refresh_token: result.refresh_token,
    });

    if (error || !data.session) {
      throw new Error("Unable to initialize your session.");
    }

    saveMarketplaceSession(data.session);

    const profile = await refreshAccount();

    return { ...result, user: profile };
  }

  async function logout() {
    try {
      await supabase.auth.signOut();
    } finally {
      clearMarketplaceSession();
      setUser(null);
      setBroker(null);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        broker,
        loading,
        login,
        logout,
        refreshAccount,
        refreshBroker: refreshAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
