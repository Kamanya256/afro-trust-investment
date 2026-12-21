// Paste into the existing Google Apps Script project. Run setup manually in Script Properties.
// Required properties: AFRO_API_ORIGIN, AFRO_INTELLIGENCE_KEY.
// Sheet: ResearchQueue; columns A:F title, sector, country, summary, body, sources_json;
// G: status (READY to submit), H: result, I: attempts.
function afroDeliverResearch() {
 const lock=LockService.getScriptLock(); if(!lock.tryLock(1000)) return;
 try {
  const p=PropertiesService.getScriptProperties();
  const origin=(p.getProperty('AFRO_API_ORIGIN')||'').replace(/\/$/,'');
  const key=p.getProperty('AFRO_INTELLIGENCE_KEY');
  if(!/^https:\/\/[^/]+$/.test(origin)||!key) throw Error('Configure HTTPS origin and integration key');
  const sh=SpreadsheetApp.getActiveSpreadsheet().getSheetByName('ResearchQueue');
  if(!sh) throw Error('ResearchQueue missing');
  const rows=sh.getDataRange().getValues(); let count=0;
  for(let i=1;i<rows.length && count<10;i++) {
   const r=rows[i]; if(!['READY','RETRY'].includes(r[6])||Number(r[8]||0)>=5) continue;
   count++; const attempts=Number(r[8]||0)+1;
   try {
    const data={title:r[0],sector:r[1],country:r[2],summary:r[3],body:r[4],sources:JSON.parse(r[5])};
    const res=UrlFetchApp.fetch(origin+'/api/investment-research/integration/drafts',{method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+key},payload:JSON.stringify(data),muteHttpExceptions:true,followRedirects:false});
    const code=res.getResponseCode();
    if(code>=200&&code<300){const out=JSON.parse(res.getContentText()); if(!out.id) throw Error('Missing article ID'); sh.getRange(i+1,7,1,3).setValues([['IMPORTED',out.id,attempts]]);}
    else sh.getRange(i+1,7,1,3).setValues([[code>=500||code===429?'RETRY':'ERROR','HTTP '+code,attempts]]);
   } catch(e){sh.getRange(i+1,7,1,3).setValues([['RETRY','Delivery or JSON error',attempts]]);}
  }
 } finally {lock.releaseLock();}
}
