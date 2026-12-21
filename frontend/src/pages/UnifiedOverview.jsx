import {Link} from "react-router-dom";
import {useEffect,useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';
import {api} from '../services/api';
import PersonalOverview053 from "./PersonalOverview053";
export default function UnifiedOverview({Personal,Supplier,Other}){
 const {user}=useAuth(); const [params,setParams]=useSearchParams(); const [state,setState]=useState({loading:true});
 useEffect(()=>{let active=true;setState({loading:true});if(user?.role==='customer')api.accountRoles().then(r=>{if(active)setState({caps:r.data||r})}).catch(()=>{if(active)setState({error:true})});return()=>{active=false}},[user?.id,user?.role]);
 if(user?.role!=='customer')return <Other/>;
  if(state.loading)return <p role="status">Loading your account…</p>;
  if(state.error)return <PersonalOverview053 user={user} unavailable/>;
  if(!state.caps?.provider_registered)return <PersonalOverview053 user={user}/>;
  if(!state.caps?.supplier?.registered && !state.caps?.service_provider?.registered)return <PersonalOverview053 user={user} pending/>;
 const sales=state.caps?.supplier?.registered===true;
 const view=params.get('view')==='sales'&&sales?'sales':'personal';
 return <section><div style={{padding:'16px',background:'#082D5B',color:'white',borderRadius:12,marginBottom:16}}><h1>Afro Trust Business Centre</h1><p>Manage your purchases and business operations in one workspace.</p><div role="group" aria-label="Overview sections" style={{display:'flex',gap:12,flexWrap:'wrap'}}>{[['personal','Personal & purchases'],...(sales?[['sales','Business & sales']]:[])].map(([key,label])=><button key={key} type="button" aria-pressed={view===key} onClick={()=>setParams(key==='sales'?{view:'sales'}:{})} style={{padding:'10px 16px',border:'1px solid white',borderRadius:8,background:view===key?'#F39221':'white',color:'#082D5B',fontWeight:600}}>{label}</button>)}</div>{state.caps&&<div style={{marginTop:12}}><strong>My approved activities</strong><div style={{display:'flex',gap:8,flexWrap:'wrap',margin:'8px 0'}}>{(state.caps.approved_activities||[]).map(a=><span key={a.id} style={{background:'white',color:'#082D5B',padding:'5px 10px',borderRadius:20}}>{a.name}</span>)}</div>{!state.caps.approved_activities?.length&&<p>No approved activities yet.</p>}<Link style={{color:'white',textDecoration:'underline'}} to="/customer/account">Manage or add activities</Link>{state.caps.service_provider?.registered&&<> · <Link style={{color:'white'}} to="/service-provider/dashboard">Professional workspace</Link></>} · <Link style={{color:'white'}} to="/smartconnect">Explore marketplace</Link></div>}{state.loading&&<p>Checking business access…</p>}{state.error&&<p role="alert">Business access could not be loaded. Refresh to retry.</p>}</div>{view==='sales'?<Supplier/>:<Personal/>}</section>;
}
