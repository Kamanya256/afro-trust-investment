import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {getValidAccessToken} from '../services/authSession';
import {useAuth} from '../context/AuthContext';
import './workspace-plus.css';
import {request} from "./workspaceRequest";
export function SaveContent({kind,id}){const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false);async function save(){setBusy(true);try{await request('/saved','PUT',{kind,key:String(id),saved:true});setNotice('Saved to your workspace.')}catch(e){setNotice(e.message)}finally{setBusy(false)}}return <div className="at-plus-save"><button type="button" disabled={busy} onClick={save}>Save to collection</button> <Link to="/account/collection">My collection</Link><span role="status">{notice}</span></div>}
export function PublicCredentials({id,kind}){const [rows,setRows]=useState([]),[count,setCount]=useState(null);useEffect(()=>{let live=true;setRows([]);setCount(null);request('/public/followers/'+(kind==='broker'?'broker':'provider')+'/'+id,'GET',null,true).then(r=>live&&setCount(r.count)).catch(()=>{});if(kind!=='broker')request('/public/credentials/'+id,'GET',null,true).then(r=>live&&setRows(r.data)).catch(()=>{});return()=>{live=false}},[id,kind]);return <section className="at-plus-public">{count!==null&&<p>{count} followers</p>}{rows.length>0&&<><h2>Verified qualifications</h2>{rows.map(r=><p key={r.id}>{r.title} · {r.issuer} · {r.year}</p>)}</>}</section>}
