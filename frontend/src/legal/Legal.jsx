import React,{useEffect,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';
import {api} from '../services/api';
import policies from './policies.json';
import './legal.css';
const VERSION='2.0';
export function LegalPage(){const {pathname}=useLocation();const p=policies[pathname];return <main className="af-legal"><Link to="/">Afro Trust Investments</Link><h1>{p[0]}</h1><p>Version {VERSION} · Draft pending formal adoption</p>{p[1].split('\n').map(s=>{const [h,t]=s.split('|');return <section key={h}><h2>{h}</h2><p>{t}</p></section>})}<Link to="/contact">Contact us</Link></main>}
export function LegalLinks(){return <nav aria-label="Legal information">{Object.entries(policies).map(([url,p])=><Link key={url} to={url}>{p[0]}</Link>)}</nav>}
export function LegalFooter(){const [open,setOpen]=useState(()=>{try{return JSON.parse(localStorage.getItem('afro_cookie_v2'))?.expires<=Date.now()||!JSON.parse(localStorage.getItem('afro_cookie_v2'))}catch{return true}});const [prefs,setPrefs]=useState({functional:false,analytics:false,marketing:false});
useEffect(() => {
  const show = () => {
    try {
      const p = JSON.parse(
        localStorage.getItem("afro_cookie_v2")
      );
      if (p) setPrefs({
        functional: !!p.functional,
        analytics: !!p.analytics,
        marketing: !!p.marketing
      });
    } catch {}
    setOpen(true);
  };
  window.addEventListener(
    "afro-cookie-preferences", show
  );
  return () => window.removeEventListener(
    "afro-cookie-preferences", show
  );
}, []);
function save(p){try{localStorage.setItem('afro_cookie_v2',JSON.stringify({...p,expires:Date.now()+180*86400000}))}catch{}setPrefs(p);setOpen(false)}return <><footer className="af-legal-footer"><strong>AFRO TRUST INVESTMENTS</strong><LegalLinks/><button onClick={()=>{try{const p=JSON.parse(localStorage.getItem('afro_cookie_v2'));if(p)setPrefs({functional:!!p.functional,analytics:!!p.analytics,marketing:!!p.marketing})}catch{}setOpen(true)}}>Cookie preferences</button></footer>{open&&<aside className="af-cookie" aria-label="Cookie preferences"><h2>Your privacy choices</h2><p>Essential storage supports security. Optional tracking is not enabled in this release.</p>{Object.keys(prefs).map(k=><label key={k}><input type="checkbox" checked={prefs[k]} onChange={e=>setPrefs({...prefs,[k]:e.target.checked})}/>{k}</label>)}<div><button onClick={()=>save({functional:false,analytics:false,marketing:false})}>Reject optional</button><button onClick={()=>save(prefs)}>Save preferences</button><button onClick={()=>save({functional:true,analytics:true,marketing:true})}>Accept all</button></div><Link to="/cookies">Cookie policy</Link></aside>}</>}
export function LegalGate({children}){const {user,loading,logout}=useAuth();const {pathname}=useLocation();const [status,setStatus]=useState(null);const [checked,setChecked]=useState(false);const [error,setError]=useState('');const [busy,setBusy]=useState(false);useEffect(()=>{let active=true;setStatus(null);setChecked(false);setError('');if(user?.id)api.legalStatus().then(r=>{if(active)setStatus({id:user.id,accepted:r.accepted===true})}).catch(()=>{if(active)setError('Unable to check agreement status. Reload to retry.')});return()=>{active=false}},[user?.id]);if(!user||loading||policies[pathname]||pathname==='/auth/callback')return children;if(status?.id===user.id&&status.accepted)return children;return <main className="af-legal"><h1>Review your account agreements</h1><LegalLinks/><p>Version {VERSION}. Review the documents before continuing.</p>{error&&<p role="alert">{error}</p>}{status?.id===user.id&&<><label><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/> I accept the General Terms and Account Agreement and acknowledge the Privacy Policy.</label><p><button disabled={!checked||busy} onClick={async()=>{setBusy(true);try{await api.acceptLegalDocuments({accept_terms:true,accept_privacy:true,version:VERSION});setStatus({id:user.id,accepted:true})}catch(e){setError(e.message)}finally{setBusy(false)}}}>Accept and continue</button></p></>}<button onClick={logout}>Sign out</button></main>}
