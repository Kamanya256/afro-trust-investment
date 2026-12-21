import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {pages,brand,siteOrigin} from '../src/seo/catalog.js';
const origin=process.env.VITE_INDEXING_APPROVED === "yes" ? siteOrigin(process.env.VITE_PUBLIC_SITE_URL) : "";
if(process.env.VITE_INDEXING_APPROVED === "yes"&&!origin)throw Error('VITE_PUBLIC_SITE_URL must be the final HTTPS origin');
const shell=await readFile('dist/index.html','utf8');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
for(const [path,[title,desc]] of Object.entries(pages)){
 const full=title+' | '+brand;
 const tags=`<meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website"><meta property="og:site_name" content="${brand}"><meta name="twitter:card" content="summary"><meta name="twitter:title" content="${esc(full)}"><meta name="twitter:description" content="${esc(desc)}">`+(origin?`<link rel="canonical" href="${esc(origin+path)}"><meta property="og:url" content="${esc(origin+path)}"><meta property="og:image" content="${esc(origin+'/afro-trust-logo.jpg')}">`:'');
 const html=shell.replace(/<title>.*?<\/title>/s,`<title>${esc(full)}</title>`).replace(/<meta name="description"[^>]*>/,`<meta name="description" content="${esc(desc)}">`).replace(/<meta name="robots"[^>]*>/,`<meta name="robots" content="${origin?'index,follow':'noindex,follow'}">`).replace('</head>',tags+'</head>').replace('<div id="root"></div>',()=>`<div id="root"><main><h1>${esc(title)}</h1><p>${esc(desc)}</p><nav>${Object.entries(pages).map(([p,[t]])=>`<a href="${esc(p)}">${esc(t)}</a> `).join('')}</nav></main></div>`);
 const dir=join('dist',path.slice(1));await mkdir(dir,{recursive:true});await writeFile(join(dir,'index.html'),html);
}
await writeFile('dist/seo-fallback.html',shell);
await writeFile('dist/robots.txt',origin?`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`:'User-agent: *\nDisallow: /\n');
if(origin)await writeFile('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+Object.keys(pages).map(p=>`<url><loc>${esc(origin+p)}</loc></url>`).join('')+'</urlset>');
console.log('SEO: '+Object.keys(pages).length+' public metadata shells; '+(origin?'sitemap generated':'preview only; configure production origin'));
