import PublicImagePicker from "../components/PublicImagePicker";
import {SaveContent} from "./WorkspacePublic";
import AfroRichEditor from "../components/publishing/AfroRichEditor";
import { PublisherLink } from "../components/publishing/PublisherAccess";
import ArticleEngagement from "../components/publishing/ArticleEngagement";
import SafeArticleBody from "../components/publishing/SafeArticleBody";
import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Header from "../components/Header";
import AdminLayout from "../components/AdminLayout";
// AFRO_EDITORIAL_PHASE4_V1
import { estateRequest } from "../services/estateApi";
import "../styles/public/estate-portal.css";
const sections = [{ label: "Estate Tips", path: "/estate-tips" }, { label: "Industry Updates", path: "/industry-updates" }, { label: "Newsletters", path: "/newsletters" }, { label: "Investments", path: "/investments" }];
function Shell({ title, subtitle, children }) { return <><Header/><main className="estate-shell"><div className="estate-hero"><p className="estate-eyebrow">AFRO TRUST INVESTMENTS</p><h1>{title}</h1><p>{subtitle}</p></div><nav className="estate-tabs">{sections.map(s => <Link key={s.path} to={s.path}>{s.label}</Link>)}</nav>{children}</main></>; }
function useData(path) { const [data,setData]=useState([]),[error,setError]=useState(""),[loading,setLoading]=useState(true); const refresh=()=>{setLoading(true);estateRequest(path).then(d=>setData(d)).catch(e=>setError(e.message)).finally(()=>setLoading(false));}; useEffect(refresh,[path]);return {data,error,loading,refresh}; }
function Cards({ items, type }) { return <div className="estate-grid">{items.map(item=><Link className="estate-card" key={item.id} to={type==="investment"?`/investments/${item.slug}`:`/estate-tips/${item.slug}`}><div className="estate-cover">{item.image_url?<img src={item.image_url} alt=""/>:<span>{type==="investment"?"INVESTMENT":"ESTATE TIPS"}</span>}</div><div className="estate-card-body"><small>{item.category||item.sector||item.kind}</small><h3>{item.title}</h3><p>{item.summary}</p><span>Read more →</span></div></Link>)}</div>; }
export function EstateTipsPage({ kind="tip" }) { const title=kind==="industry_update"?"Construction Industry Updates":kind==="newsletter"?"Construction Newsletters":"Estate Tips"; const {data,error,loading}=useData(`/articles?kind=${kind}`);return <Shell title={title} subtitle="Ideas, professional advice and developments shaping property and construction across Africa."><div className="estate-toolbar"><h2>Latest publications</h2><PublisherLink className="estate-button"/></div>{error&&<p className="estate-error">{error}</p>}{loading?<p>Loading publications…</p>:data.length?<Cards items={data}/>:<p className="estate-empty">No published articles yet. Check back soon.</p>}</Shell>; }
export function EstateArticlePage(){const {slug}=useParams();const {data,error,loading}=useData(`/articles/${encodeURIComponent(slug)}`);return <Shell title={loading?"Loading…":data?.title||"Estate Tips"} subtitle={data?.summary||"Professional knowledge and industry insights"}>{error?<p className="estate-error">{error}</p>:!loading&&<article className="estate-reading">{data.image_url&&<img className="estate-feature" src={data.image_url} alt=""/>}<p className="estate-eyebrow">{data.category} · {data.published_at&&new Date(data.published_at).toLocaleDateString()}</p><SafeArticleBody body={data.body}/><SaveContent kind="article" id={slug}/><Link to="/insights">← All Insights</Link>{data.id && <ArticleEngagement key={data.id} articleId={data.id}/>}</article>}</Shell>;}
export { default as InvestmentsPage } from "./InvestmentIntelligence";
export function InvestmentDetailPage(){const {slug}=useParams();const {data,error,loading}=useData(`/investments/${encodeURIComponent(slug)}`);const [form,setForm]=useState({full_name:"",email:"",message:""}),[message,setMessage]=useState("");const submit=async(e)=>{e.preventDefault();setMessage("");try{await estateRequest(`/investments/${data.id}/enquiries`,{method:"POST",body:JSON.stringify(form)});setMessage("Your enquiry was submitted successfully.");setForm({full_name:"",email:"",message:""});}catch(err){setMessage(err.message);}};return <Shell title={loading?"Loading…":data?.title||"Investment Opportunity"} subtitle={data?.summary||""}>{error?<p className="estate-error">{error}</p>:!loading&&<div className="estate-two-col"><article className="estate-reading">{data.image_url&&<img className="estate-feature" src={data.image_url} alt=""/>}<p><b>Sector:</b> {data.sector} · <b>Location:</b> {data.location}</p><p><b>Model:</b> {data.investment_model} · <b>Stage:</b> {data.stage}</p><SafeArticleBody body={data.description}/><SaveContent kind="investment" id={slug}/><p className="estate-note">Project information is not a promise of profit or an invitation to transfer money.</p></article><form className="estate-form" onSubmit={submit}><h2>Express interest</h2><p>Sign in before submitting your enquiry.</p><input required placeholder="Full name" value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})}/><input required type="email" placeholder="Email address" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/><textarea required minLength={15} rows={6} placeholder="Tell us about your interest" value={form.message} onChange={e=>setForm({...form,message:e.target.value})}/><button className="estate-button">Submit enquiry</button>{message&&<p role="status">{message}</p>}</form></div>}</Shell>;}
const emptyArticle={title:"",summary:"",body:"",kind:"tip",category:"General",image_url:"",provider_id:""};
export { default as EstateWriterPage } from "./../components/publishing/EstateWriterStudio";
export function EstateEditorialPage() {
  const { data, refresh, error, loading } = useData("/review-queue");

  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState(null);

  const articles = Array.isArray(data) ? data : [];

  const review = async (item, status) => {
    if (busyId) return;

    let reason = null;

    if (status === "rejected") {
      reason = window.prompt(
        "Explain why this article is being rejected:"
      );

      if (!reason || !reason.trim()) {
        setMessage("A rejection reason is required.");
        return;
      }

      reason = reason.trim();
    }

    const action =
      status === "published" ? "publish" : "reject";

    if (!window.confirm(
      `Are you sure you want to ${action} "${item.title}"?`
    )) {
      return;
    }

    setBusyId(item.id);
    setMessage("");

    try {
      await estateRequest(
        `/articles/${item.id}/review`,
        {
          method: "POST",
          body: JSON.stringify({ status, reason })
        }
      );

      setMessage(
        status === "published"
          ? "Article published successfully."
          : "Article rejected. The author can review the feedback."
      );

      refresh();
    } catch (err) {
      setMessage(
        err.message || "The editorial decision could not be saved."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminLayout>
      <div className="afro-editorial-dashboard">
        <header className="afro-editorial-heading">
          <div>
            <p className="afro-editorial-eyebrow">
              AFRO TRUST / INSIGHTS & PUBLISHING
            </p>

            <h1>Editorial Approvals</h1>

            <p>
              Review submitted articles before they become
              visible to the public.
            </p>
          </div>

          <button
            type="button"
            className="afro-editorial-refresh"
            onClick={refresh}
            disabled={loading || Boolean(busyId)}
          >
            Refresh queue
          </button>
        </header>

        <section className="afro-editorial-summary">
          <div>
            <span>Pending articles</span>
            <strong>
              {loading ? "…" : error ? "—" : articles.length}
            </strong>
          </div>

          <p>
            Every article requires an authorized editorial
            decision before publication.
          </p>
        </section>

        {message && (
          <p className="afro-editorial-message" role="status">
            {message}
          </p>
        )}

        {error && (
          <div className="afro-editorial-error" role="alert">
            <strong>Unable to load the review queue.</strong>
            <p>{error}</p>
            <p>
              Check your administrator permissions and
              backend connection.
            </p>
          </div>
        )}

        {loading && (
          <p className="afro-editorial-empty">
            Loading articles awaiting review…
          </p>
        )}

        {!loading && !error && articles.length === 0 && (
          <div className="afro-editorial-empty">
            <h2>No pending articles</h2>
            <p>
              Submitted articles will appear here when
              they are ready for editorial review.
            </p>
          </div>
        )}

        {!loading && !error && articles.map(item => (
          <article
            className="afro-editorial-article"
            key={item.id}
          >
            <div className="afro-editorial-article-top">
              <span className="afro-editorial-status">
                Pending review
              </span>

              <small>
                {item.kind || "Article"} ·
                {" "}{item.category || "General"}
              </small>
            </div>

            <h2>{item.title}</h2>

            {item.summary && (
              <p className="afro-editorial-summary-text">
                {item.summary}
              </p>
            )}

            <div className="afro-editorial-meta">
              <span>
                Submitted:{" "}
                {item.created_at
                  ? new Date(item.created_at).toLocaleString()
                  : "Not available"}
              </span>

              <span>
                Author ID: {item.author_id || "Not available"}
              </span>
            </div>

            {item.image_url && (
              <img
                className="afro-editorial-image"
                src={item.image_url}
                alt=""
                loading="lazy"
              />
            )}

            <div className="afro-editorial-body">
              <SafeArticleBody body={item.body || ""} />
            </div>

            <div className="afro-editorial-actions">
              <button
                type="button"
                className="afro-editorial-publish"
                disabled={Boolean(busyId)}
                onClick={() => review(item, "published")}
              >
                {busyId === item.id
                  ? "Processing…"
                  : "Approve & Publish"}
              </button>

              <button
                type="button"
                className="afro-editorial-reject"
                disabled={Boolean(busyId)}
                onClick={() => review(item, "rejected")}
              >
                Reject Article
              </button>
            </div>
          </article>
        ))}
      </div>
    </AdminLayout>
  );
}
const blankInvestment={title:"",sector:"Real Estate",location:"",summary:"",description:"",image_url:"",investment_model:"Enquiry",stage:"Exploration"};
export function InvestmentOwnerPage(){const {data,refresh,error}=useData("/owner/investments");const enquiries=useData("/owner/enquiries");const [form,setForm]=useState(blankInvestment),[notice,setNotice]=useState(""),[editingId,setEditingId]=useState(null),[editorKey,setEditorKey]=useState(0),[busy,setBusy]=useState(false);const reset=()=>{setForm(blankInvestment);setEditingId(null);setEditorKey(k=>k+1);};const edit=item=>{setForm(Object.fromEntries(Object.keys(blankInvestment).map(k=>[k,item[k]??blankInvestment[k]])));setEditingId(item.id);setEditorKey(k=>k+1);window.scrollTo({top:0,behavior:"smooth"});};const create=async(e)=>{e.preventDefault();if(busy)return;setBusy(true);try{await estateRequest(editingId?`/owner/investments/${editingId}`:"/owner/investments",{method:editingId?"PUT":"POST",body:JSON.stringify(form)});reset();refresh();setNotice(editingId?"Investment updated":"Investment draft created");}catch(err){setNotice(err.message);}finally{setBusy(false);}};const status=async(id,next)=>{if(!window.confirm(`Set opportunity to ${next}?`))return;try{await estateRequest(`/owner/investments/${id}/status`,{method:"POST",body:JSON.stringify({status:next})});refresh();}catch(err){setNotice(err.message);}};return <AdminLayout><div className="afro-editorial-dashboard"><header className="afro-editorial-heading"><div><p className="afro-editorial-eyebrow">AFRO TRUST / INSIGHTS & PUBLISHING</p><h1>Investment Publishing</h1><p>Manage official investment opportunities and investor enquiries.</p></div></header><div className="estate-two-col"><form className="estate-form" onSubmit={create}><h2>{editingId?"Edit opportunity":"New opportunity"}</h2>{Object.keys(blankInvestment).map(k=><label key={k}>{k.replaceAll("_"," ")}{k==="description"?<AfroRichEditor value={form[k]} resetKey={editorKey} onChange={html=>setForm(f=>({...f,[k]:html}))}/>:k==="image_url"?<PublicImagePicker key={editorKey} value={form[k]} onChange={url=>setForm(f=>({...f,[k]:url}))}/>:<input required={!["location","summary","image_url"].includes(k)} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/>}</label>)}<button disabled={busy} className="estate-button">{editingId?"Save changes":"Save opportunity draft"}</button><button type="button" onClick={reset} disabled={busy}>Cancel / new draft</button><SafeArticleBody body={form.description}/>{notice&&<p>{notice}</p>}</form><section className="estate-form"><h2>Opportunity listings</h2>{error&&<p>{error}</p>}{data.map(item=><div className="estate-row" key={item.id}><b>{item.title}</b><small>{item.status}</small><button type="button" disabled={busy} onClick={()=>edit(item)}>Edit</button>{item.status==="published"&&<Link to={`/investments/${item.slug}`}>View public page</Link>}{item.status!=="published"&&<button onClick={()=>status(item.id,"published")}>Publish</button>}{item.status==="published"&&<button onClick={()=>status(item.id,"closed")}>Close</button>}</div>)}<h2>Investor enquiries</h2>{enquiries.data.map(q=><div className="estate-row" key={q.id}><b>{q.full_name}</b><small>{q.email}</small><p>{q.message}</p></div>)}</section></div></div></AdminLayout>;}
