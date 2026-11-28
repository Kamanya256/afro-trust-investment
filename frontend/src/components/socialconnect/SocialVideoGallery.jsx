import { useEffect,useState } from 'react';
const BASE=import.meta.env.VITE_API_URL||window.location.origin;
export default function SocialVideoGallery({targetType,targetId}){
 const [videos,setVideos]=useState([]),[error,setError]=useState('');
 useEffect(()=>{const c=new AbortController();const params=new URLSearchParams();if(targetType&&targetId){params.set('target_type',targetType);params.set('target_id',targetId)}
 fetch(`${BASE}/api/socialconnect/public/videos?${params}`,{signal:c.signal}).then(r=>{if(!r.ok)throw Error('Unable to load videos');return r.json()}).then(x=>setVideos(x.data||[])).catch(e=>{if(e.name!=='AbortError')setError(e.message)});return()=>c.abort()},[targetType,targetId]);
 return <div>{error&&<p role="alert">{error}</p>}{!videos.length&&!error&&<p>No approved videos yet.</p>}<div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:20}}>{videos.map(v=><article key={v.id} style={{border:'1px solid #ddd',borderRadius:12,overflow:'hidden'}}><div style={{aspectRatio:'16/9'}}><iframe title={v.title||'Video'} src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.external_id)}`} style={{width:'100%',height:'100%',border:0}} loading="lazy" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/></div><div style={{padding:12}}><strong>{v.title||'Property and professional video'}</strong></div></article>)}</div></div>
}
