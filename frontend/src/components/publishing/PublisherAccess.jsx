import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {useAuth} from '../../context/AuthContext';
import {getValidAccessToken} from '../../services/authSession';
export async function editorialApi(path,options={}) {
 const token=await getValidAccessToken().catch(()=>null);
 const r=await fetch(`${import.meta.env.VITE_API_URL || window.location.origin}/api/estate${path}`,{...options,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})}});
 const d=await r.json(); if(!r.ok)throw Error(typeof d.detail==='string'?d.detail:'Request failed');return d.data;
}
function useAccess(){const {user}=useAuth();const [result,setResult]=useState(null);useEffect(()=>{let active=true;setResult(null);if(user)editorialApi('/publisher-access').then(d=>{if(active)setResult({id:user.id,allowed:d.allowed})}).catch(()=>{if(active)setResult({id:user.id,allowed:false})});return()=>{active=false}},[user?.id]);return {user,allowed:!!user&&result?.id===user.id&&result.allowed===true,loading:!!user&&result?.id!==user.id};}
export function PublisherLink({className,onClick}){const {allowed}=useAccess();return allowed?<Link className={className} onClick={onClick} to="/estate-tips/write">Write an article</Link>:null;}
export function PublisherGate({children}){const {allowed,loading}=useAccess();return allowed?children:<main style={{padding:'3rem',maxWidth:800,margin:'auto'}}><h1>{loading?'Checking publishing access…':'Publishing access required'}</h1><p>Verified business profiles and authorized publishers may submit articles. Everyone can read published Insights.</p><Link to="/insights">Browse Insights</Link> · <Link to="/become-a-service-provider">Apply as a service provider</Link></main>;}
