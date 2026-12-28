import { useEffect, useRef, useState } from "react";
// Temporary same-browser recovery. Server-side, cross-device drafts require an authenticated API.
export function useNetworkDraft(kind, userId, form, setForm) {
  const key = userId ? `afro_trust_draft_v1:${userId}:${kind}` : null;
  const [loadedKey, setLoadedKey] = useState(null);
  const timer = useRef(null);
  useEffect(() => {
    if (!key) return;
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (saved && typeof saved === "object" && !Array.isArray(saved)) {
        const allowed = ["provider_kind","display_name","business_name","bio","public_phone","public_whatsapp","public_email","activity_category_ids"];
        const clean = Object.fromEntries(Object.entries(saved).filter(([k]) => allowed.includes(k)));
        setForm(prev => ({...prev, ...clean}));
      }
    } catch { /* Ignore damaged drafts. */ }
    setLoadedKey(key);
  }, [key, setForm]);
  useEffect(() => {
    if (!key || loadedKey !== key) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      try { localStorage.setItem(key, JSON.stringify(form)); } catch { /* Browser storage unavailable. */ }
    }, 600);
    return () => clearTimeout(timer.current);
  }, [key, loadedKey, form]);
  return { clear: () => { clearTimeout(timer.current); if (key) localStorage.removeItem(key); } };
}
