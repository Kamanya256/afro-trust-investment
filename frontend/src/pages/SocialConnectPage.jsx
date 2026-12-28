import { useEffect, useState } from 'react';
import { getValidAccessToken } from '../services/authSession';
import SocialVideoGallery from '../components/socialconnect/SocialVideoGallery';
import { FaYoutube, FaFacebookF, FaInstagram, FaTiktok, FaLinkedinIn } from 'react-icons/fa6';
import { FaXTwitter } from 'react-icons/fa6';
import { ExternalLink, Trash2, Plus, ShieldAlert, UsersRound } from 'lucide-react';
import './SocialConnectPage.css';

const BASE = import.meta.env.VITE_API_URL || window.location.origin;
const platforms = ['youtube','facebook','instagram','tiktok','linkedin','x'];
const displayName = value => ({youtube:'YouTube',facebook:'Facebook',instagram:'Instagram',tiktok:'TikTok',linkedin:'LinkedIn',x:'X (Twitter)'})[value] || value;
// SC_PLATFORM_META_V21: display-only platform metadata; ownership remains enforced by backend.
const SC_PLATFORM_META_V21 = {
  youtube: { Icon: FaYoutube, label: 'YouTube', color: '#e62117' },
  facebook: { Icon: FaFacebookF, label: 'Facebook', color: '#1877f2' },
  instagram: { Icon: FaInstagram, label: 'Instagram', color: '#c13584' },
  tiktok: { Icon: FaTiktok, label: 'TikTok', color: '#101820' },
  linkedin: { Icon: FaLinkedinIn, label: 'LinkedIn', color: '#0a66c2' },
  x: { Icon: FaXTwitter, label: 'X', color: '#101820' },
};
function SocialAccountCards({ accounts, busy, onRemove, onEdit }) {
  const grouped = platforms.map(platform => ({ platform, items: accounts.filter(a => a.platform === platform) })).filter(group => group.items.length);
  return <div className="sc-v21-groups">
    <div className="sc-v21-summary"><UsersRound size={18} aria-hidden="true"/><span>{accounts.length} connected {accounts.length === 1 ? 'profile' : 'profiles'} across {grouped.length} {grouped.length === 1 ? 'platform' : 'platforms'}</span></div>
    {grouped.map(({platform, items}) => {
      const {Icon, label, color} = SC_PLATFORM_META_V21[platform];
      return <section className="sc-v21-group" key={platform} aria-label={`${label} profiles`}>
        <div className="sc-v21-group-head"><span className="sc-v21-brand" style={{'--sc-brand':color}}><Icon aria-hidden="true"/></span><strong>{label}</strong><span className="sc-v21-count">{items.length} {items.length===1?'account':'accounts'}</span></div>
        <div className="sc-v21-grid">{items.map(account => <article className="sc-v21-card" key={account.id}>
          <div className="sc-v21-card-top"><span className="sc-v21-brand" style={{'--sc-brand':color}}><Icon aria-hidden="true"/></span><span className={`sc-v21-badge ${account.status==='verified'?'is-verified':''}`}>{account.status==='verified'?'Verified':'Unverified'}</span></div>
          <strong className="sc-v21-handle">{account.handle || label + ' profile'}</strong>
          <a className="sc-v21-url" href={account.profile_url} target="_blank" rel="noopener noreferrer"><span>{account.profile_url}</span><ExternalLink size={14} aria-hidden="true"/></a>
          <button type="button" onClick={()=>onEdit(account)} disabled={busy}>Edit · {account.is_public?"Public":"Private"}</button><div className="sc-v21-card-bottom"><span className="sc-v21-private"><ShieldAlert size={14} aria-hidden="true"/> {account.status==='verified'?'Ownership verified':'Ownership not verified'}</span><button type="button" className="sc-v21-disconnect" disabled={busy} onClick={()=>onRemove(account.id)} aria-label={`Disconnect ${label} account ${account.handle || account.profile_url}`}><Trash2 size={15} aria-hidden="true"/> Disconnect</button></div>
        </article>)}</div>
      </section>;
    })}
  </div>;
}

async function api(path, options={}) {
  const token = await getValidAccessToken();
  if (!token) throw new Error('Please sign in to your Afro Trust account.');
  const response = await fetch(`${BASE}${path}`, { ...options, headers: {'Content-Type':'application/json', Authorization:`Bearer ${token}`, ...(options.headers||{})} });
  const result = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(typeof result.detail==='string' ? result.detail : `Request failed (${response.status})`);
  return result;
}
function getProfile(result) {
  const data = result?.data || result || {};
  const user = data.user || data.profile?.user || {};
  const profile = data.profile || data || {};
  return { name: profile.full_name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'Afro Trust member', email: user.email || profile.email || '', role: profile.role || data.role || '', avatar: profile.avatar_url || user.user_metadata?.avatar_url || '' };
}
export default function SocialConnectPage(){
  const [accounts,setAccounts]=useState([]), [videos,setVideos]=useState([]), [profile,setProfile]=useState(null);
  const [loading,setLoading]=useState(true), [busy,setBusy]=useState(false), [error,setError]=useState(''), [message,setMessage]=useState('');
  const [platform,setPlatform]=useState('youtube'), [url,setUrl]=useState(''), [handle,setHandle]=useState('');
  const [videoUrl,setVideoUrl]=useState(''), [title,setTitle]=useState(''), [accountId,setAccountId]=useState('');
  const [editing,setEditing]=useState(null), [isPublic,setPublic]=useState(false), [targets,setTargets]=useState([]), [target,setTarget]=useState('');
  useEffect(()=>{api('/api/socialconnect/my-targets').then(x=>setTargets(x.data||[])).catch(e=>setError(e.message))},[]);
  async function attach(id){try{const [target_type,target_id]=target.split(':');await api(`/api/socialconnect/videos/${id}/links`,{method:'POST',body:JSON.stringify({target_type,target_id})});setMessage('Video linked. Public display requires approval.')}catch(e){setError(e.message)}}
  async function removeVideo(id){if(!confirm('Remove this video from Afro Trust?'))return;try{await api(`/api/socialconnect/videos/${id}`,{method:'DELETE'});await refresh()}catch(e){setError(e.message)}}
  const [tab,setTab]=useState('accounts');
  async function refresh(){
    const [a,v]=await Promise.all([api('/api/socialconnect/accounts'),api('/api/socialconnect/videos')]);
    setAccounts(a.data||[]); setVideos(v.data||[]);
  }
  useEffect(()=>{
    let active=true;
    (async()=>{
      try {
        const [a,v,p] = await Promise.all([api('/api/socialconnect/accounts'),api('/api/socialconnect/videos'),api('/api/auth/me').catch(()=>null)]);
        if(!active)return;
        setAccounts(a.data||[]);setVideos(v.data||[]);
        if(p)setProfile(getProfile(p));
      } catch(e){if(active)setError(e.message)} finally{if(active)setLoading(false)}
    })();
    return()=>{active=false};
  },[]);
  async function saveAccount(e){
    e.preventDefault();setBusy(true);setError('');setMessage('');
    try{await api(editing?`/api/socialconnect/accounts/${editing}`:'/api/socialconnect/accounts',{method:editing?'PATCH':'POST',body:JSON.stringify({platform,profile_url:url.trim(),handle:handle.trim(),is_public:isPublic})});setUrl('');setHandle('');setEditing(null);setPublic(false);setMessage('Profile saved to your Afro Trust account. Ownership has not yet been verified.');await refresh();}
    catch(e){setError(e.message)}finally{setBusy(false)}
  }
  async function saveVideo(e){
    e.preventDefault();setBusy(true);setError('');setMessage('');
    try{await api('/api/socialconnect/videos',{method:'POST',body:JSON.stringify({video_url:videoUrl.trim(),title:title.trim(),...(accountId?{account_id:accountId}:{})})});setVideoUrl('');setTitle('');setMessage('Video submitted for administrator review.');await refresh();setTab('videos');}
    catch(e){setError(e.message)}finally{setBusy(false)}
  }
  async function removeAccount(id){
    if(!window.confirm('Disconnect this social profile from your Afro Trust account?'))return;
    setBusy(true);setError('');setMessage('');
    try{await api(`/api/socialconnect/accounts/${encodeURIComponent(id)}`,{method:'DELETE'});setMessage('Social profile disconnected.');await refresh();}
    catch(e){setError(e.message)}finally{setBusy(false)}
  }
  const approved=videos.filter(v=>v.moderation_status==='approved').length;
  const pending=videos.filter(v=>v.moderation_status==='pending').length;
  const initials=(profile?.name||'AT').trim().split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase()).join('');
  return <main className="sc-page">
    <div className="sc-container">
      <header className="sc-hero">
        <div><div className="sc-eyebrow"><span className="sc-dot"/> AFRO TRUST • CONNECTED MARKETPLACE</div><h1>SocialConnect <span>2.1</span></h1><p>Your professional presence, connected to your Afro Trust profile. Manage social links, showcase videos and reach customers.</p></div>
        <div className="sc-hero-art" aria-hidden="true"><div className="sc-orbit">▶</div><div className="sc-mini">✦ CONNECT • SHOWCASE • GROW</div></div>
      </header>
      <section className="sc-profile" aria-label="Connected Afro Trust profile">
        <div className="sc-avatar">{profile?.avatar?<img src={profile.avatar} alt=""/>:initials}</div>
        <div className="sc-profile-text"><span className="sc-kicker">CONNECTED AFRO TRUST ACCOUNT</span><h2>{profile?.name||'Your Afro Trust profile'}</h2><p>{profile?.email||'Social accounts are saved under your signed-in user ID.'}</p></div>
        <span className="sc-profile-badge">● {profile?.role?profile.role.replaceAll('_',' '):'Signed-in member'}</span>
      </section>
      <div className="sc-stats" aria-label="SocialConnect overview">
        <div className="sc-stat"><span>Connected profiles</span><strong>{accounts.length}</strong><small>Linked to your account</small></div>
        <div className="sc-stat"><span>Videos submitted</span><strong>{videos.length}</strong><small>Across your channels</small></div>
        <div className="sc-stat"><span>Awaiting review</span><strong>{pending}</strong><small>Administrator moderation</small></div>
        <div className="sc-stat"><span>Approved videos</span><strong>{approved}</strong><small>Eligible for public display</small></div>
      </div>
      {error&&<div className="sc-alert sc-error" role="alert">{error}</div>}
      {message&&<div className="sc-alert sc-success" role="status">{message}</div>}
      <div className="sc-layout">
        <section className="sc-panel sc-main-panel">
          <nav className="sc-tabs" aria-label="SocialConnect sections">
            <button type="button" className={tab==='accounts'?'active':''} onClick={()=>setTab('accounts')}>Social profiles</button>
            <button type="button" className={tab==='videos'?'active':''} onClick={()=>setTab('videos')}>My videos</button>
            <button type="button" className={tab==='gallery'?'active':''} onClick={()=>setTab('gallery')}>Public gallery</button>
          </nav>
          {tab==='accounts'&&<div className="sc-panel-body"><div className="sc-heading"><div><h2>Connect a social profile</h2><p>Add a profile link once. It will belong to your existing Afro Trust account.</p></div></div>
            <form className="sc-form" onSubmit={saveAccount}>
              <label>Platform<select disabled={!!editing} value={platform} onChange={e=>setPlatform(e.target.value)}>{platforms.map(x=><option key={x} value={x}>{displayName(x)}</option>)}</select></label>
              <label>Profile URL<input required type="url" placeholder="https://www.youtube.com/@yourchannel" value={url} onChange={e=>setUrl(e.target.value)}/></label>
              <label>Username / handle <span>(optional)</span><input maxLength={120} placeholder="@yourbusiness" value={handle} onChange={e=>setHandle(e.target.value)}/></label>
              <label><input type="checkbox" checked={isPublic} onChange={e=>setPublic(e.target.checked)}/> Show on my public business profiles</label><button className="sc-primary" type="submit" disabled={busy}>{editing?"Save changes":"Connect profile"}</button>{editing&&<button type="button" onClick={()=>{setEditing(null);setUrl("");setHandle("");setPublic(false)}}>Cancel edit</button>}
            </form>
            <div className="sc-divider"/><h3 className="sc-subtitle">Your connected profiles</h3>
            {loading?<p className="sc-muted">Loading your profiles…</p>:accounts.length===0?<div className="sc-empty"><div className="sc-empty-icon">◎</div><strong>No social profiles yet</strong><p>Connect your first channel to build your professional presence.</p></div>:<SocialAccountCards accounts={accounts} busy={busy} onRemove={removeAccount} onEdit={a=>{setEditing(a.id);setPlatform(a.platform);setUrl(a.profile_url);setHandle(a.handle||"");setPublic(!!a.is_public);window.scrollTo({top:0,behavior:"smooth"})}}/>}
          </div>}
          {tab==='videos'&&<div className="sc-panel-body"><div className="sc-heading"><div><h2>Submit a YouTube video</h2><p>Videos remain hosted on YouTube and require Afro Trust administrator approval.</p></div></div>
            <form className="sc-form" onSubmit={saveVideo}>
              <label>YouTube video URL<input required type="url" placeholder="https://www.youtube.com/watch?v=..." value={videoUrl} onChange={e=>setVideoUrl(e.target.value)}/></label>
              <label>Video title<input maxLength={200} placeholder="Project walkthrough or product demo" value={title} onChange={e=>setTitle(e.target.value)}/></label>
              <label>Connected YouTube account <span>(optional)</span><select value={accountId} onChange={e=>setAccountId(e.target.value)}><option value="">No account selected</option>{accounts.filter(a=>a.platform==='youtube').map(a=><option key={a.id} value={a.id}>{a.handle||a.profile_url}</option>)}</select></label>
              <button className="sc-primary" type="submit" disabled={busy}>{busy?'Submitting…':'Submit for review'}</button>
            </form>
            <div className="sc-divider"/><h3 className="sc-subtitle">My video submissions</h3><label>Display video on <select value={target} onChange={e=>setTarget(e.target.value)}><option value="">Choose your business profile</option>{targets.map(t=><option key={t.id} value={`${t.kind}:${t.id}`}>{t.name} ({t.kind})</option>)}</select></label>
            {videos.length===0?<div className="sc-empty"><div className="sc-empty-icon">▷</div><strong>No videos submitted</strong><p>Submit a YouTube link to start showcasing your work.</p></div>:<div className="sc-video-list">{videos.map(v=><article className="sc-video-row" key={v.id}><div className="sc-video-thumb">▶</div><div><strong>{v.title||`YouTube video ${v.external_id}`}</strong><a href={v.video_url} target="_blank" rel="noopener noreferrer">View original ↗</a></div><span className={`sc-status sc-${v.moderation_status}`}>{v.moderation_status}</span><button type="button" disabled={!target} onClick={()=>attach(v.id)}>Attach</button><button type="button" onClick={()=>removeVideo(v.id)}>Remove</button></article>)}</div>}
          </div>}
          {tab==='gallery'&&<div className="sc-panel-body"><div className="sc-heading"><div><h2>Approved video gallery</h2><p>Public videos play here through official YouTube embeds.</p></div></div><SocialVideoGallery/></div>}
        </section>
        <aside className="sc-side"><div className="sc-panel sc-side-card"><div className="sc-side-icon">✦</div><h3>Built for your business</h3><p>Keep your marketplace presence and social content together under one Afro Trust identity.</p><div className="sc-feature">✓ Broker and property showcases</div><div className="sc-feature">✓ Supplier and product demonstrations</div><div className="sc-feature">✓ Professional portfolio videos</div></div><div className="sc-note"><strong>Important</strong><p>Adding a social URL does not verify account ownership or activate automatic synchronization. These capabilities require separate authorization and integration.</p></div></aside>
      </div>
    </div>
  </main>;
}
