import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Bell} from 'lucide-react';
import {notificationRequest} from '../services/notifications';
import './notifications.css';
export default function NotificationBell({onNavigate}){
 const [count,setCount]=useState(null);
 useEffect(()=>{let alive=true;const load=()=>notificationRequest('/unread-count').then(r=>{if(alive)setCount(r.count)}).catch(()=>{if(alive)setCount(null)});load();const timer=setInterval(load,30000);window.addEventListener('at-notifications-changed',load);return()=>{alive=false;clearInterval(timer);window.removeEventListener('at-notifications-changed',load)}},[]);
 return <Link className="outline at-notification-bell" to="/account/notifications" onClick={onNavigate} aria-label={count===null?'Notifications':`Notifications, ${count} unread`}><Bell size={19}/> Alerts {count>0&&<span>{count>99?'99+':count}</span>}</Link>;
}
