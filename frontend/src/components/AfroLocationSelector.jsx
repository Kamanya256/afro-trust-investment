import React, { useEffect, useMemo, useState } from "react";

/**
 * Reusable East African location selector.
 * Props: apiBase (default same-origin), value, onChange, disabled, className.
 * Emits {country_id, administrative_unit_id, district_id, path, address_text}.
 * Legacy Uganda locations are explicitly labeled as unverified localities.
 * No database writes or implicit geolocation.
 */
export default function AfroLocationSelector({
  apiBase = "", value = {}, onChange = () => {}, disabled = false, className = "",
}) {
  const [countries, setCountries] = useState([]);
  const [levels, setLevels] = useState([]);
  const [path, setPath] = useState([]);
  const [options, setOptions] = useState([]);
  const [search, setSearch] = useState("");
  const [matches, setMatches] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const countryId = value.country_id || "";
  const base = useMemo(() => apiBase.replace(/\/$/, ""), [apiBase]);
  const get = async (url, signal) => {
    const response = await fetch(`${base}${url}`, { signal });
    if (!response.ok) throw new Error(`Location service returned ${response.status}`);
    const payload = await response.json();
    return payload.data || [];
  };
  useEffect(() => {
    const controller = new AbortController();
    get("/api/locations/countries", controller.signal)
      .then(setCountries).catch(e => { if (e.name !== "AbortError") setMessage(e.message); });
    return () => controller.abort();
  }, [base]);
  useEffect(() => {
    setLevels([]); setOptions([]); setMatches([]); setPath([]);
    if (!countryId) return;
    const controller = new AbortController();
    Promise.all([
      get(`/api/locations/hierarchy-levels?country_id=${encodeURIComponent(countryId)}`, controller.signal),
      get(`/api/locations/administrative-units?country_id=${encodeURIComponent(countryId)}&limit=200`, controller.signal),
    ]).then(([l, o]) => { setLevels(l); setOptions(o); setMessage(""); })
      .catch(e => { if (e.name !== "AbortError") setMessage(e.message); });
    return () => controller.abort();
  }, [base, countryId]);
  const chooseCountry = e => {
    const id = e.target.value ? Number(e.target.value) : null;
    onChange({ country_id: id, administrative_unit_id: null, district_id: null, path: [], address_text: value.address_text || "" });
  };
  const chooseUnit = async e => {
    const id = Number(e.target.value);
    if (!id) return;
    const item = options.find(x => Number(x.id) === id);
    if (!item) return;
    const next = [...path, item];
    setPath(next); setBusy(true);
    try {
      const children = await get(`/api/locations/administrative-units?country_id=${countryId}&parent_id=${id}&limit=200`);
      setOptions(children);
      setMessage("");
    } catch (error) { setOptions([]); setMessage(error.message); }
    finally { setBusy(false); }
    onChange({ ...value, country_id: Number(countryId), administrative_unit_id: id,
      district_id: item.district_id || next.find(x => x.unit_type === "district")?.id || null,
      path: next.map(x => ({ id: x.id, name: x.name, unit_type: x.unit_type })), });
  };
  const restart = async () => {
    setPath([]); setMatches([]); setSearch("");
    setBusy(true);
    try { setOptions(await get(`/api/locations/administrative-units?country_id=${countryId}&limit=200`)); setMessage(""); }
    catch(e) { setMessage(e.message); }
    finally { setBusy(false); }
    onChange({ ...value, administrative_unit_id: null, district_id: null, path: [] });
  };
  useEffect(() => {
    if (!countryId || search.trim().length < 2) { setMatches([]); return; }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      get(`/api/locations/administrative-search?q=${encodeURIComponent(search.trim())}&country_id=${countryId}`, controller.signal)
        .then(setMatches).catch(e => { if(e.name !== "AbortError") setMessage(e.message); });
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, countryId, base]);
  const chooseSearch = async item => {
    setBusy(true);
    try {
      const response = await fetch(`${base}/api/locations/administrative-path/${item.id}`);
      if (!response.ok) throw new Error("Unable to retrieve location path");
      const payload = await response.json();
      const fullPath = payload.data || [item];
      setPath(fullPath); setOptions([]); setMatches([]); setSearch(""); setMessage("");
      onChange({ ...value, country_id: Number(countryId), administrative_unit_id: item.id,
        district_id: item.district_id || fullPath.find(x => x.unit_type === "district")?.id || null,
        path: fullPath.map(x => ({ id: x.id, name: x.name, unit_type: x.unit_type })) });
    } catch (e) { setMessage(e.message); }
    finally { setBusy(false); }
  };
  return <section className={className} aria-label="Location selector" style={{display:"grid",gap:12}}>
    <label>Country
      <select value={countryId} onChange={chooseCountry} disabled={disabled} style={{display:"block",width:"100%",padding:10}}>
        <option value="">Select country</option>
        {countries.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
    {!!countryId && <>
      <div style={{fontSize:13,color:"#405570"}}>{levels.map(l=>l.level_name).join(" → ") || "Administrative levels not configured"}</div>
      <label>Find a town, district or locality
        <input value={search} onChange={e=>setSearch(e.target.value)} disabled={disabled}
          placeholder="Search an existing location" style={{display:"block",width:"100%",padding:10}} />
      </label>
      {!!matches.length && <div role="listbox" style={{maxHeight:190,overflowY:"auto",border:"1px solid #d6dce6"}}>
        {matches.map(m=><button type="button" key={m.id} disabled={disabled} onClick={()=>chooseSearch(m)}
          style={{display:"block",width:"100%",textAlign:"left",padding:9,background:"white",border:0,cursor:"pointer"}}>
          {m.name} ({m.unit_type}){m.classification_status === "legacy_locality" ? " · legacy/unverified" : ""}
        </button>)}
      </div>}
      {!!path.length && <div style={{fontSize:14}}><strong>Selected:</strong> {path.map(p=>p.name).join(" → ")}
        <button type="button" onClick={restart} disabled={disabled} style={{marginLeft:12}}>Change location</button>
      </div>}
      <label>{path.length ? "Next subdivision" : "Select an administrative area"}
        <select key={path.map(p=>p.id).join("-")} defaultValue="" onChange={chooseUnit} disabled={disabled||busy||!options.length}
          style={{display:"block",width:"100%",padding:10}}>
          <option value="">{options.length ? "Select location" : "No additional verified locations available"}</option>
          {options.map(o=><option key={o.id} value={o.id}>{o.name}{o.classification_status === "legacy_locality" ? " (legacy)" : ""}</option>)}
        </select>
      </label>
      <label>Street, landmark or provisional locality (optional)
        <input value={value.address_text || ""} disabled={disabled} onChange={e=>onChange({...value,address_text:e.target.value})}
          placeholder="Add address details" style={{display:"block",width:"100%",padding:10}} />
      </label>
      {!options.length && !path.length && <small>Administrative data for this country is not yet populated. You may enter a provisional address.</small>}
    </>}
    {!!message && <p role="alert" style={{color:"#a02b2b",margin:0}}>{message}</p>}
  </section>;
}
