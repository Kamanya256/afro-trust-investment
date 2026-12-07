import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {pages,brand,siteOrigin} from '../src/seo/catalog.js';
const origin=siteOrigin(process.env.VITE_PUBLIC_SITE_URL);
const api=process.env.SEO_API_URL;
if(!api){console.log('Dynamic SEO skipped: set SEO_API_URL to a trusted running API');process.exit(0)}
const base=new URL(api);if(!['http:','https:'].includes(base.protocol)||base.username||base.password||base.search||base.hash||base.pathname!=='/')throw Error('SEO_API_URL must be an API origin');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
const safeId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(s);
const image=s=>{try{const u=new URL(s,origin||base.origin);return u.protocol==='https:'?u.href:''}catch{return ''}};
const shell=await readFile('dist/seo-fallback.html','utf8');
async function get(path){const r=await fetch(new URL(path,base),{signal:AbortSignal.timeout(20000),redirect:'error'});if(!r.ok)throw Error('SEO API '+r.status+' '+path);return r.json()}
const rows=new Map();
function add(path,title,description,img,type,date){if(!clean(title))return;rows.set(path,{title:clean(title).slice(0,180),description:clean(description).slice(0,320)||clean(title),img:image(img||'/afro-trust-logo.jpg'),type,date});}
for(let p=1;p<=20;p++){const r=await get('/api/properties?limit=100&page='+p);if(!Array.isArray(r.data))throw Error('Unexpected property response');for(const x of r.data)if(safeId(x.id))add('/properties/'+x.id,x.title,x.description,x.cover_image?.image_url,'RealEstateListing');if(!r.pagination?.has_more)break;}
for(let p=1;p<=20;p++){const r=await get('/api/marketplace/products?page_size=50&page='+p);if(!Array.isArray(r.data))throw Error('Unexpected product response');for(const x of r.data)if(safeId(x.id))add('/marketplace/products/'+x.id,x.product_name,x.description,x.image_url,'Product');if(!r.pagination?.has_more)break;}
for(let p=0;p<20;p++){const r=await get('/api/investment-research?limit=60&offset='+p*60);if(!Array.isArray(r))throw Error('Unexpected research response');for(const x of r)if(safeId(x.slug))add('/investment-research/'+x.slug,x.title,x.summary,x.image_url,'Article',x.published_at);if(r.length<60)break;}
for(const [path,x] of rows){const title=x.title+' | '+brand;const url=origin+path;const schema={'@context':'https://schema.org','@type':x.type,name:x.title,description:x.description,url,...(x.img?{image:x.img}:{}),...(x.type==='Article'?{headline:x.title,publisher:{'@type':'Organization',name:brand},...(x.date?{datePublished:x.date}:{})}:{})};const tags=`<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(x.description)}"><meta property="og:type" content="${x.type==='Article'?'article':'website'}"><meta name="twitter:card" content="summary_large_image">`+(origin?`<link rel="canonical" href="${esc(url)}"><meta property="og:url" content="${esc(url)}">${x.img?`<meta property="og:image" content="${esc(x.img)}">`:''}<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>`:'');const html=shell.replace(/<title>.*?<\/title>/s,()=>`<title>${esc(title)}</title>`).replace(/<meta name="description"[^>]*>/,()=>`<meta name="description" content="${esc(x.description)}">`).replace(/<meta name="robots"[^>]*>/,()=>`<meta name="robots" content="${origin?'index,follow':'noindex,follow'}">`).replace('</head>',()=>tags+'</head>');const dir=join('dist',path.slice(1));await mkdir(dir,{recursive:true});await writeFile(join(dir,'index.html'),html);}
if(origin)await writeFile('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...Object.keys(pages),...rows.keys()].map(p=>`<url><loc>${esc(origin+p)}</loc></url>`).join('')+'</urlset>');
console.log(`Dynamic SEO: ${rows.size} detail pages (${origin?'production':'preview'})`);
