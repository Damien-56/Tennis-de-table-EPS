const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const pw=require(process.env.EPS_TEST_PLAYWRIGHT),origin='https://eps-lab.invalid',TT='tennis-de-table-eps',TI='tournois-sport-individuel';
(async()=>{
 const {fromDraft,revised}=await import(pathToFileURL(path.resolve('pool-file.js')));
 const id=()=>crypto.randomUUID(),rows=Array.from({length:6},()=>({studentId:id(),status:'valid',pool:1,ids:[]}));
 const games=rows.flatMap((a,i)=>rows.slice(i+1).map(b=>({id:id(),a:a.studentId,b:b.studentId,x:11,y:4})));
 const draft={id:id(),mode:'Poules',weight:1,rows,games},first=fromDraft(draft),changed=structuredClone(games);changed[0].y=8;
 const second=revised(first,changed,TI);
 const relayRoot=path.resolve('../../../relais-contrat-v2-labo/src/interop');const {RoutingRelay}=await import(pathToFileURL(path.join(relayRoot,'relay.ts')));const {receipts,retryBatch,deliveryPage}=await import(pathToFileURL(path.join(relayRoot,'transport-v2.mjs')));
 for(const [kind,engine,opts] of [['Chrome',pw.chromium,{channel:'chrome',args:['--disable-background-networking']}],['WebKit',pw.webkit,{}]]){
 const b=await engine.launch(opts);try{
 const ctx=await b.newContext({serviceWorkers:'block'}),relay=new RoutingRelay(undefined,{tableTennisRecipe:true}),policy={rules:[]},calls=new Map();
 const caps=['individual-tournament','individual-result','recipe:eps.table-tennis-meeting.v1'];
 for(const app of [TT,TI,'tableau-de-bord-eps','gestion-sns'])relay.register({appId:app,version:'lab',capabilities:caps,registeredAt:'2026-12-01T10:00:00Z'});
 const pageFor=(app,after,subscription)=>deliveryPage({policy,state:relay.exportState()},app,new URLSearchParams({after:String(after),...(subscription?{subscription}:{})}),{tableTennisRecipe:true});
 const subscriptions=Object.fromEntries([TT,TI].map(app=>[app,pageFor(app,0).subscription]));
 await ctx.exposeBinding('labDeposit',async(_,app,items)=>{assert(items.every(e=>e.sourceApp===app&&e.target===undefined));const states=items.map(e=>relay.publish(e).duplicate?'duplicate':'stored'),n=(calls.get(app)||0)+1;calls.set(app,n);if(n===1)return {status:503,body:retryBatch(items)};const status=states.includes('stored')?201:200;return {status,body:receipts(items,status,states,relay.exportState())};});
 await ctx.exposeBinding('labPage',async(_,app,after,sub)=>{const body=pageFor(app,after,sub);return {status:body.status,body};});
 const roots={tt:path.resolve('integration/eps-common'),ti:path.resolve('../ti/src/eps-common')};
 await ctx.route('**/*',r=>{const u=new URL(r.request().url()),parts=u.pathname.split('/'),kind=parts[1];if(u.origin!==origin||!roots[kind])return r.abort();if(parts[2]==='index.html'){
 const app=kind==='tt'?TT:TI;return r.fulfill({contentType:'text/html',body:'<!doctype html><div id="host"></div><script type="module">import {mountMeetings} from "./package-panel.mjs";mountMeetings(document.querySelector("#host"),{app:'+JSON.stringify(app)+',save:data=>window.labDownload=data});</script>'});}
 const f=path.resolve(roots[kind],parts.slice(2).join('/'));if(!f.startsWith(roots[kind]+path.sep)||!fs.existsSync(f))return r.abort();return r.fulfill({path:f,contentType:'text/javascript'});});
 await ctx.addInitScript(({subscriptions})=>{window.labFail=false;window.epsLabV2={open:(appId,mode)=>({appId,mode,active:true,subscription:subscriptions[appId],starts:{[appId+':tennis-profile:cursor']:0},deposit:items=>window.labDeposit(appId,items),page:({after,subscription})=>window.labPage(appId,after,subscription)})};
 const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(v,k){if(window.labFail&&v?.relay?.entries&&v.attempts?.length&&Object.entries(v.relay.entries).some(([key,raw])=>key.endsWith(':v2')&&JSON.parse(raw).cursor===1)){window.labFail=false;this.transaction.abort();return;}return put.call(this,v,k);};
 },{subscriptions});
 const launch=async(which)=>{const p=await ctx.newPage();p.setDefaultTimeout(20000);p.on('dialog',d=>d.accept());p.on('pageerror',e=>console.log('PAGE',e.message));await p.goto(origin+'/'+which+'/index.html');await p.locator('[data-meetings] [role=status]').getByText(/0 rencontre/).waitFor();return p;};
 const journal=(p,which,app)=>p.evaluate(async([which,app])=>{const m=await import('/'+which+'/journal-durable-lab.mjs');const j=await m.openTestJournal('synthetic-'+app+'-packages');try{return JSON.parse(j.exportJSON());}finally{j.close();}},[which,app]);
 const upload=async(p,ops)=>{await p.locator('input[type=file]').setInputFiles({name:'LAB.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(ops))});await p.locator('[role=status]').getByText(/Journal enregistr/).waitFor();};
 const button=(p,n)=>p.getByRole('button',{name:n,exact:true}),status=p=>p.locator('[role=status]');
 const tt=await launch('tt'),ti=await launch('ti');
 await upload(tt,first);await tt.locator('input[type=checkbox]').check();await button(tt,'Préparer relais Tennis').click();await status(tt).getByText(/1 opération/).waitFor();const before=await journal(tt,'tt',TT);
 await button(tt,'Déposer relais Tennis').click();await status(tt).getByText(/Arr.t/).waitFor();assert.deepEqual(await journal(tt,'tt',TT),before);
 await button(tt,'Déposer relais Tennis').click();await status(tt).getByText(/D.p.t confirm/).waitFor();assert.equal((await journal(tt,'tt',TT)).relay.queue.length,0);assert.equal(calls.get(TT),2);
 await ti.evaluate(()=>window.labFail=true);await button(ti,'Recevoir relais Tennis').click();await status(ti).getByText(/Arr.t/).waitFor();const partial=await journal(ti,'ti',TI);assert.equal(partial.attempts.length,1);assert.equal(JSON.parse(partial.relay.entries[TI+':tennis-profile:cursor:v2']).cursor,0);
 await ti.reload();await status(ti).getByText(/1 rencontre/).waitFor();await button(ti,'Recevoir relais Tennis').click();await status(ti).getByText(/Curseur 1/).waitFor();const received=await journal(ti,'ti',TI);assert.equal(received.attempts.length,1);
 await upload(ti,second);await ti.locator('input[type=checkbox]').check();await button(ti,'Préparer relais Tennis').click();await status(ti).getByText(/1 opération/).waitFor();await button(ti,'Déposer relais Tennis').click();await status(ti).getByText(/Arr.t/).waitFor();await button(ti,'Déposer relais Tennis').click();await status(ti).getByText(/D.p.t confirm/).waitFor();
 await button(tt,'Recevoir relais Tennis').click();await status(tt).getByText(/Curseur 2/).waitFor();const final=await journal(tt,'tt',TT);assert.equal(final.attempts.length,2);assert.equal(final.attempts.at(-1).envelope.revision,2);assert.deepEqual(final.attempts.at(-1).envelope.payload.matches,second[1].payload.matches);
 await button(tt,'Recevoir relais Tennis').click();await status(tt).getByText(/Curseur 2/).waitFor();assert.deepEqual(await journal(tt,'tt',TT),final);
 await tt.locator('input[type=checkbox]').check();await tt.locator('input[type=password]').fill('LAB-only-test');await button(tt,'Exporter la sélection en un paquet').click();await tt.waitForFunction(()=>window.labDownload?.schema==='eps.interop-encrypted-package');
 const readback=await tt.evaluate(async()=>{const {readFileText}=await import('/tt/meeting-package.mjs');return readFileText(JSON.stringify(window.labDownload),'LAB-only-test');});assert.deepEqual(readback,second);
 assert.equal(relay.exportState().records.length,2);assert.deepEqual(pageFor('gestion-sns',0).entries,[{type:'skip',from:1,to:2,reason:'not-destined'}]);
 console.log('PASS',kind,'actual shared panel TT/TI, 15 matches, lost acknowledgement both ways, receipt before cursor abort and exact replay, no other app delivery, encrypted backup, no business auto application.');
 }finally{await b.close()}}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
