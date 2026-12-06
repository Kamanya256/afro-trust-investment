import {deadline} from "./requestDeadline";
import { supabase } from "./supabase";

const ACCESS_TOKEN_KEY =
  "afro_trust_access_token";

const REFRESH_TOKEN_KEY =
  "afro_trust_refresh_token";

export function saveMarketplaceSession(session) {
  if (!session?.access_token) {
    return;
  }

  localStorage.setItem(
    ACCESS_TOKEN_KEY,
    session.access_token
  );

  if (session.refresh_token) {
    localStorage.setItem(
      REFRESH_TOKEN_KEY,
      session.refresh_token
    );
  }
}

export function clearMarketplaceSession() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem("afro_trust_user");
}

export async function getValidAccessToken() {
  const {
    data,
    error,
  } = await deadline(()=>supabase.auth.getSession());

  if (error) {
    throw error;
  }

  if (!data.session) {
    return null;
  }

  saveMarketplaceSession(data.session);

  return data.session.access_token;
}
