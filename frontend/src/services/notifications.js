import {getValidAccessToken} from './authSession';
export async function notificationRequest(path='',method='GET'){
 const token=await getValidAccessToken(); if(!token) throw Error('Please sign in again.');
 const base=(import.meta.env.VITE_API_URL||window.location.origin).replace(/\/$/,'');
 const res=await fetch(base+'/api/notifications'+path,{method,headers:{Authorization:`Bearer ${token}`}});
 if(!res.ok) throw Error('Notification request failed. Please retry.');
 return res.json();
}
export function refreshNotificationBadge(){window.dispatchEvent(new Event('at-notifications-changed'));}
