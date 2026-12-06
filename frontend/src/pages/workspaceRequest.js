import {boundedFetch,deadline} from "../services/requestDeadline";
import {getValidAccessToken} from '../services/authSession';
const base=(import.meta.env.VITE_API_URL||window.location.origin).replace(/\/$/,'')+'/api/workspace-plus';
export async function request(path,method='GET',body,publicCall=false){const token=publicCall?null:await getValidAccessToken();if(!publicCall&&!token)throw Error('Please sign in first.');const r=await boundedFetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});const j=await deadline(()=>r.json());if(!r.ok)throw Error(typeof j.detail==='string'?j.detail:'Request failed (HTTP '+r.status+')');return j;}
