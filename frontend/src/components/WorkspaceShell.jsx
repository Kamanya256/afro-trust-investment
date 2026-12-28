// AFRO_ADMIN_PROPERTY_063E3
import {useEffect,useState,useRef} from 'react';
import {NavLink,Outlet,useLocation,useNavigate} from 'react-router-dom';
import {LayoutDashboard,UserRound,Building2,Package,Boxes,ClipboardList,ShoppingCart,FileText,Star,BarChart3,Settings,Network,Briefcase,House,Calendar,Heart,Menu,ChevronRight} from 'lucide-react';
import {useAuth} from '../context/AuthContext';
import {api} from '../services/api';

import Header from './Header';
import {WorkspaceContext} from './WorkspaceContext';
import './workspace-shell.css';
import './workspace-intelligence.css';
import WorkspaceActivity from './WorkspaceActivity';
const item=(label,path,Icon)=>({label,path,Icon});
export default function WorkspaceShell(){const {user}=useAuth();const location=useLocation();const navigate=useNavigate();const topRef=useRef(null);const [open,setOpen]=useState(false),[caps,setCaps]=useState(null),[error,setError]=useState(''),[revision,retry]=useState(0);
useEffect(()=>{let active=true;setCaps(null);setError('');if(user?.role==='customer')api.accountRoles().then(r=>{if(active)setCaps(r.data||r)}).catch(e=>{if(active)setError(e.message||'Business access unavailable')});return()=>{active=false}},[user?.id,user?.role,revision]);
useEffect(()=>setOpen(false),[location.pathname]);
useEffect(()=>{const el=topRef.current;if(!el)return;const update=()=>el.parentElement.style.setProperty("--at-header-offset",`${el.getBoundingClientRect().height}px`);update();const observer=new ResizeObserver(update);observer.observe(el);return()=>observer.disconnect()},[]);
const groups=[['Account',[item('Overview','/account',LayoutDashboard),item('Notifications','/account/notifications',Calendar),item('Business plans','/account/business-plans',Briefcase),item('Collections & qualifications','/account/collection',Heart),item('Business identity & hours','/account/business-centre',Building2),item('Connections & appointments','/account/connections',Calendar),item('Social media & videos','/socialconnect',Network)]]];
if(user?.role==='customer'){groups.push(['Personal workspace',[item('My information','/customer/account',UserRound),item('Saved properties','/customer/saved-properties',Heart),item('My orders','/customer/orders',ShoppingCart),item('My quotations','/customer/quotations',ClipboardList),item('My reviews','/customer/reviews',Star),item('Property enquiries','/customer/enquiries',House),item('Property viewings','/customer/viewings',Calendar),item('Analytics','/customer/analytics',BarChart3)]]);
if(caps?.provider_registered)groups.push(['My business activities',[item('Manage approved activities','/customer/account',Briefcase),item('Business portfolio','/my-portfolio',FileText)]]);
if(caps?.supplier?.registered)groups.push(['Supplier workspace',[item('Business profile','/supplier/business',Building2),item('Products & services','/supplier/products',Package),item('Inventory','/supplier/inventory',Boxes),item('Sales quotations','/supplier/quotations',ClipboardList),item('Sales orders','/supplier/orders',ShoppingCart),item('Documents','/supplier/documents',FileText),item('Reviews','/supplier/reviews',Star),item('Analytics','/supplier/analytics',BarChart3),item('Settings','/supplier/settings',Settings)]]);
if(caps?.service_provider?.registered)groups.push(['Professional workspace',[item('Professional overview','/service-provider/dashboard',Briefcase),item('Professional profile','/account/business-centre',FileText)]]);}
if(['staff','admin','super_admin'].includes(user?.role))groups.push(['Field marketing',[item('Business Connect','/account/business-connect',Building2)]]);
groups.push(['Property management',[item('Rental portfolio','/account/property-management',BarChart3)]]);
 if(['admin','super_admin'].includes(user?.role))groups.push(['Property administration',[item('＋ Add Property Listing','/admin/properties/new',House),item('Manage listings','/admin/properties',Building2)]]);
if(user?.role==='super_admin')groups.push(['Commercial operations',[item('Revenue planning','/account/commercial',BarChart3),item('Billing register','/account/billing',BarChart3)]]);
if(user?.capabilities?.broker_access===true)groups.push(['Broker workspace',[item('Broker dashboard','/broker/dashboard',LayoutDashboard),item('Add property','/broker/properties/new',House)]]);
if(['customer','broker','admin','super_admin'].includes(user?.role))groups.push(['Publishing',[item('My articles','/estate-tips/write',FileText),...(user.role==='super_admin'?[item('Investments','/admin/investment-publishing',Briefcase)]:[])]]);
groups.push(['Explore marketplace',[item('Shopping cart','/marketplace/cart',ShoppingCart),item('Browse properties','/properties',House),item('Browse products','/marketplace/products',Package),item('Browse suppliers','/marketplace/suppliers',Building2),item('Browse professionals','/professionals',Briefcase),item('SmartConnect','/smartconnect',Network),item('Investment intelligence','/investments',BarChart3),item('Property management','/property-management',House),item('Estate insights','/estate-tips',FileText)]]);
const personalOnly=
    user?.role==='customer' &&
    user?.capabilities?.broker_access!==true &&
    !caps?.supplier?.registered &&
    !caps?.service_provider?.registered;
const personalPaths=new Set(['/account','/account/notifications','/customer/account','/customer/saved-properties','/customer/orders','/customer/quotations','/customer/reviews','/customer/enquiries','/customer/viewings','/marketplace/cart','/properties','/marketplace/products','/marketplace/suppliers','/professionals']);
const visibleGroups=personalOnly?groups.map(([label,items])=>[label,items.filter(i=>personalPaths.has(i.path))]).filter(([,items])=>items.length):groups;
if(personalOnly)visibleGroups.push(['Join our network',[item('Become a broker','/business-onboarding?kind=broker',House),item('Become a supplier','/business-onboarding?kind=supplier',Building2),item('Become a professional','/business-onboarding?kind=professional',Briefcase)]]);
const current=visibleGroups.flatMap(g=>g[1]).find(i=>i.path===location.pathname);
return <div className="at-workspace-frame"><div ref={topRef} className="at-workspace-header"><Header/></div><div className="at-workspace"><button className="at-workspace-toggle" onClick={()=>setOpen(!open)} aria-expanded={open}><Menu size={20}/> Workspace menu</button><aside className={'at-workspace-side '+(open?'is-open':'')}><div className="at-workspace-brand"><span>AFRO TRUST</span><strong>Business Centre</strong><small>{user?.role?.replaceAll('_',' ')}</small></div>{error&&<div role="alert"><p>{error}</p><button type="button" onClick={()=>retry(x=>x+1)}>Retry business access</button></div>}{visibleGroups.map(([label,items])=><details key={label} open={label==='Account'||items.some(i=>i.path===location.pathname)}><summary>{label}</summary><nav aria-label={label}>{items.map(({label,path,Icon})=><NavLink key={path} to={path} end><Icon size={18}/><span>{label}</span></NavLink>)}</nav></details>)}</aside><div className="at-workspace-main"><nav className="at-workspace-journey" aria-label="Workspace navigation"><button type="button" onClick={()=>navigate(-1)} disabled={!window.history.state?.idx}>← Back</button><NavLink to="/">Home</NavLink><NavLink to="/account">Business Centre</NavLink></nav><div className="at-workspace-crumb">Business Centre <ChevronRight size={15}/> <strong>{current?.label||'Workspace'}</strong></div><WorkspaceContext.Provider value={true}>{!personalOnly&&['/account','/customer/dashboard','/supplier/dashboard','/service-provider/dashboard','/broker/dashboard'].includes(location.pathname)&&<WorkspaceActivity key={user?.id}/>}<Outlet/></WorkspaceContext.Provider></div></div></div>}
