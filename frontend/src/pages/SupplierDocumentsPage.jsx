import BusinessSettings from "../components/business-documents/BusinessSettings";
import "../styles/afro-brand.css";
import BusinessDocumentsDashboard from "../components/business-documents/BusinessDocumentsDashboard";
import DocumentStatusBadge from "../components/business-documents/DocumentStatusBadge";
import BusinessDocumentCreator from "../components/marketplace/BusinessDocumentCreator";
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { api as sharedApi } from "../services/api";

const DOCUMENTS_BASE = "/api/supplier/business-documents";

const api = {
  async get(url) {
    const parsed = new URL(url, window.location.origin);
    const path = parsed.pathname;
    const params = Object.fromEntries(parsed.searchParams.entries());

    let data;

    if (path === DOCUMENTS_BASE) {
      data = await sharedApi.businessDocuments(params);

    } else if (path === `${DOCUMENTS_BASE}/business-profile`) {
      data = await sharedApi.businessDocumentProfile();

    } else if (path === `${DOCUMENTS_BASE}/settings`) {
      data = await sharedApi.businessDocumentSettings();

    } else if (path === `${DOCUMENTS_BASE}/templates`) {
      data = await sharedApi.businessDocumentTemplates();

    } else if (path.startsWith(`${DOCUMENTS_BASE}/`)) {
      const remainder = path.slice(DOCUMENTS_BASE.length + 1);

      if (remainder.endsWith("/events")) {
        data = await sharedApi.businessDocumentEvents(
          remainder.slice(0, -7)
        );
      } else {
        data = await sharedApi.businessDocument(remainder);
      }

    } else {
      throw new Error(`Unsupported endpoint: ${path}`);
    }

    return { data };
  },

  async post(url, payload = {}) {
    const parsed = new URL(url, window.location.origin);
    const path = parsed.pathname;

    if (!path.startsWith(`${DOCUMENTS_BASE}/`)) {
      throw new Error(`Unsupported POST endpoint: ${path}`);
    }

    const remainder = path.slice(DOCUMENTS_BASE.length + 1);

    if (remainder.endsWith("/issue")) {
      const id = remainder.slice(0, -6);
      return {
        data: await sharedApi.issueBusinessDocument(id)
      };
    }

    if (remainder.endsWith("/cancel")) {
      const id = remainder.slice(0, -7);
      return {
        data: await sharedApi.cancelBusinessDocument(
          id,
          payload.reason
        )
      };
    }

    throw new Error(`Unsupported POST endpoint: ${path}`);
  },

  async delete(url) {
    const parsed = new URL(url, window.location.origin);
    const path = parsed.pathname;

    if (!path.startsWith(`${DOCUMENTS_BASE}/`)) {
      throw new Error(`Unsupported DELETE endpoint: ${path}`);
    }

    const id = path.slice(DOCUMENTS_BASE.length + 1);

    if (!id || id.includes("/")) {
      throw new Error("Invalid document ID");
    }

    return {
      data: await sharedApi.deleteBusinessDocument(id)
    };
  }
};

import './SupplierDocumentsPage.css';



// Pass the project's authenticated API client as `api` (Axios-like: get/post/delete).
export default function SupplierDocumentsPage() {
  const [records, setRecords] = useState([]);
  const [business, setBusiness] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [downloadError, setDownloadError] = useState("");

  const base = '/api/supplier/business-documents';

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ page: String(page), page_size: '20' });
      if (search.trim()) params.set('search', search.trim());
      if (status) params.set('status', status);
      if (kind) params.set('document_type', kind);
      const [docs, profile] = await Promise.all([
        api.get(`${base}?${params}`), api.get(`${base}/business-profile`),
      ]);
      setRecords(docs.data.items || []);
      setTotal(docs.data.total || 0);
      setBusiness(profile.data.business || null);
    } catch (e) { setError(e.response?.data?.detail || e.message || 'Unable to load documents'); }
    finally { setLoading(false); }
  }, [page, search, status, kind]);

  useEffect(() => { const timer = setTimeout(load, 300); return () => clearTimeout(timer); }, [load]);

  async function view(doc) {
    try { const res = await api.get(`${base}/${doc.id}`); setSelected(res.data); }
    catch (e) { setError(e.response?.data?.detail || 'Could not open document'); }
  }
  async function action(doc, type) {
    if (!window.confirm(type === 'issue' ? 'Issue this document? It will become immutable.' : 'Delete this draft?')) return;
    setBusyId(doc.id); setError('');
    try {
      if (type === 'delete') await api.delete(`${base}/${doc.id}`);
      else await api.post(`${base}/${doc.id}/issue`, {});
      setSelected(null); await load();
    } catch (e) { setError(e.response?.data?.detail || e.message); }
    finally { setBusyId(null); }
  }
  async function cancel(doc) {
    const reason = window.prompt('Cancellation reason (minimum 5 characters):');
    if (reason === null) return;
    if (reason.trim().length < 5) { setError('Provide a reason of at least five characters'); return; }
    setBusyId(doc.id);
    try { await api.post(`${base}/${doc.id}/cancel`, { reason: reason.trim() }); setSelected(null); await load(); }
    catch (e) { setError(e.response?.data?.detail || e.message); }
    finally { setBusyId(null); }
  }
  const formatMoney = (n, c) => `${c || 'UGX'} ${Number(n || 0).toLocaleString(undefined, {maximumFractionDigits: 2})}`;

  async function downloadPdf(doc) {
    if (!doc?.id || downloadingId) return;

    setDownloadingId(doc.id);
    setDownloadError("");
    setError("");

    let objectUrl = null;

    try {
      const blob = await sharedApi.downloadBusinessDocument(doc.id);

      if (!blob.size) {
        throw new Error("The generated PDF is empty.");
      }

      const reference = doc.document_number
        || `draft-${String(doc.id).slice(0, 8)}`;

      const kind = doc.document_type || "document";

      const filename = `${kind}-${reference}`
        .replace(/[^a-zA-Z0-9_-]/g, "-")
        .slice(0, 120) + ".pdf";

      objectUrl = window.URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = objectUrl;
      link.download = filename;

      document.body.appendChild(link);
      link.click();
      link.remove();

    } catch (error) {
      const message =
        error.message || "Failed to download business document.";

      setDownloadError(message);
      setError(message);

    } finally {
      if (objectUrl) {
        setTimeout(() => {
          window.URL.revokeObjectURL(objectUrl);
        }, 30000);
      }

      setDownloadingId(null);
    }
  }

  const print = () => window.print();
  return (
    <main className="afro-documents">
      <header className="doc-header"><div><span className="eyebrow">AFRO TRUST INVESTMENTS</span><h1>Business Documents</h1><p>Manage invoices, receipts, quotations and delivery notes.</p></div><div className="business-label">{business?.name || 'Verified supplier'}<small>{business?.phone || ''}</small></div></header>
      <BusinessDocumentsDashboard
          records={records}
          total={total}
          loading={loading}
        />
        <BusinessSettings onSaved={load} />
        <BusinessDocumentCreator onCreated={load} />
        <div className="doc-controls">
        <input aria-label="Search document number" placeholder="Search document number…" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        <select aria-label="Document type" value={kind} onChange={e => { setKind(e.target.value); setPage(1); }}><option value="">All types</option>{['invoice','receipt','proforma','quotation','delivery_note','purchase_order','credit_note','statement'].map(x => <option key={x} value={x}>{x.replaceAll('_',' ')}</option>)}</select>
        <select aria-label="Document status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option><option>draft</option><option>issued</option><option>cancelled</option></select>
        <button onClick={load}>Refresh</button>
      </div>
      {error && <p role="alert" className="doc-error">{error}</p>}
      <div className="doc-table-wrap"><table><thead><tr><th>Number</th><th>Type</th><th>Status</th><th>Created</th><th>Total</th><th>Actions</th></tr></thead><tbody>
        {records.map(doc => <tr key={doc.id}><td>{doc.document_number || 'Draft · unnumbered'}</td><td>{doc.document_type?.replaceAll('_',' ')}</td><td><DocumentStatusBadge status={doc.status} /></td><td>{doc.created_at ? new Date(doc.created_at).toLocaleDateString() : '—'}</td><td>{formatMoney(doc.total_amount ?? (Number(doc.subtotal || 0) + Number(doc.delivery_fee || 0) + Number(doc.additional_charges || 0) + Number(doc.tax_amount || 0) - Number(doc.discount_amount || 0)), doc.currency)}</td><td><button onClick={() => view(doc)}>View</button>
<button
  type="button"
  className="doc-download-button"
  disabled={Boolean(downloadingId)}
  onClick={() => downloadPdf(doc)}
>
  {downloadingId === doc.id ? "Downloading..." : "Download PDF"}
</button>
{doc.status === 'draft' && <><button disabled={busyId === doc.id} onClick={() => action(doc,'issue')}>Issue</button><button disabled={busyId === doc.id} onClick={() => action(doc,'delete')}>Delete</button></>}{doc.status === 'issued' && <button disabled={busyId === doc.id} onClick={() => cancel(doc)}>Cancel</button>}</td></tr>)}
        {!loading && !records.length && <tr><td colSpan="6">No documents found. Create drafts from your order workflow using the Business Documents API.</td></tr>}
      </tbody></table></div>
      <footer className="doc-pagination"><span>{loading ? 'Loading…' : `${total} document(s)`}</span><div><button disabled={page === 1} onClick={() => setPage(p => p-1)}>Previous</button><span>Page {page}</span><button disabled={page*20 >= total} onClick={() => setPage(p => p+1)}>Next</button></div></footer>
      {selected && <div className="doc-modal-backdrop" onClick={() => setSelected(null)}><section className="doc-preview" onClick={e => e.stopPropagation()}><div className="doc-preview-tools">
<button
  type="button"
  className="doc-download-button"
  disabled={Boolean(downloadingId)}
  onClick={() => downloadPdf(selected)}
>
  {downloadingId === selected.id
    ? "Downloading..."
    : "Download PDF"}
</button>
<button type="button" onClick={print}>Print</button>
<button onClick={() => setSelected(null)}>Close</button></div>
    {downloadError && (
      <p role="alert" className="doc-error">
        {downloadError}
      </p>
    )}
    <div className="doc-paper"><header><div><h2>{selected.supplier_snapshot?.name || business?.name}</h2><p>{selected.supplier_snapshot?.address}<br/>{selected.supplier_snapshot?.phone}<br/>{selected.supplier_snapshot?.email}</p></div><div><h2>{selected.document_type?.replaceAll('_',' ').toUpperCase()}</h2><p>{selected.document_number || 'DRAFT'}<br/>{selected.status?.toUpperCase()}</p></div></header><hr/><p><strong>Bill to:</strong> {selected.customer_snapshot?.name || selected.customer_snapshot?.display_name || 'Customer'}</p><table><thead><tr><th>Description</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead><tbody>{(selected.items || []).map((x,i) => <tr key={x.id || i}><td>{x.description}</td><td>{x.quantity}</td><td>{formatMoney(x.unit_price, selected.currency)}</td><td>{formatMoney(x.line_total ?? Number(x.quantity)*Number(x.unit_price), selected.currency)}</td></tr>)}</tbody></table><div className="doc-totals"><p>Subtotal: {formatMoney(selected.subtotal, selected.currency)}</p><p>Delivery: {formatMoney(selected.delivery_fee, selected.currency)}</p><p>Additional: {formatMoney(selected.additional_charges, selected.currency)}</p><p>Tax: {formatMoney(selected.tax_amount, selected.currency)}</p><p>Discount: {formatMoney(selected.discount_amount, selected.currency)}</p><strong>Total: {formatMoney(selected.total_amount ?? (Number(selected.subtotal || 0) + Number(selected.delivery_fee || 0) + Number(selected.additional_charges || 0) + Number(selected.tax_amount || 0) - Number(selected.discount_amount || 0)), selected.currency)}</strong></div><p>{selected.supplier_snapshot?.payment_instructions || ''}</p><small>Generated through Afro Trust Investments</small></div></section></div>}
    </main>
  );
}
