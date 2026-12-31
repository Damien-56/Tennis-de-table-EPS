const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const pw=require(process.env.EPS_TEST_PLAYWRIGHT),root=path.resolve('dist'),origin='https://eps-lab.invalid';
(async()=>{
 const {fromDraft,revised,markPool}=await import(pathToFileURL(path.resolve('pool-file.js')));
 const id=()=>crypto.randomUUID(),rows=[6,7,8].flatMap((n,i)=>Array.from({length:n},()=>({studentId:id(),status:'valid',pool:i+1,ids:[]})));
 const games=rows.flatMap((a,i)=>rows.slice(i+1).filter(b=>b.pool===a.pool).map(b=>({id:id(),a:a.studentId,b:b.studentId,x:11,y:4})));
 const draft={id:id(),mode:'Poules',weight:1,rows,games};draft.poolLog=fromDraft(draft);
 const changed=structuredClone(games);changed[0].y=8;const second=revised(draft.poolLog,changed,'tournois-sport-individuel');
 const backup={schemaVersion:2,appId:'tennis-de-table-eps',students:rows.map((r,i)=>({id:r.studentId,name:'LAB '+i})),sessions:[],events:[],cycle:1,draft};
 for(const [kind,engine,opts] of [['Chrome',pw.chromium,{channel:'chrome',args:['--disable-background-networking']}],['WebKit',pw.webkit,{}]]){
 const b=await engine.launch(opts);try{
 const ctx=await b.newContext({serviceWorkers:'block'});await ctx.route('**/*',r=>{const u=new URL(r.request().url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(u.origin!==origin||!f.startsWith(root+path.sep)||!fs.existsSync(f))return r.abort();return r.fulfill({path:f,...(/\.m?js$/.test(f)?{contentType:'text/javascript'}:{})})});
 const p=await ctx.newPage();p.setDefaultTimeout(20000);p.on('dialog',d=>d.accept());p.on('pageerror',e=>console.log('PAGE',e.message));
 const ready=()=>p.getByRole('heading',{name:'Élèves',exact:true}).waitFor();await p.goto(origin+'/');await ready();
 const read=()=>p.evaluate(()=>TTStore.read()); const until=async predicate=>{for(let i=0;i<100;i++){const r=await read();if(predicate(r))return r;await new Promise(r=>setTimeout(r,100))}throw Error(await p.locator("main").innerText())};
 assert.equal((await read()).schemaVersion,3);
 const nav=async n=>p.getByRole('button',{name:n,exact:true}).click();
 await nav('Sauvegarde');await p.locator('#restore').setInputFiles({name:'LAB.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
 await until(r=>r.data.draft?.poolLog?.length===1);await nav('Rencontres');
 const panel=p.locator('[data-meetings]');await panel.locator('[role=status]').waitFor();await panel.locator('input[type=file]').setInputFiles({name:'LAB-correction.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(second))});await panel.locator('[role=status]').getByText(/Journal enregistr/).waitFor();
 const before=await read();assert.equal(before.data.draft.poolLog.length,1);assert.equal(before.data.draft.games[0].y,4);
 await panel.getByRole('button',{name:'Vérifier dans cet écran',exact:true}).click();
 const applied=await until(r=>r.data.draft?.poolLog?.length===2);assert.deepEqual(applied.data.draft.poolLog,second);assert.equal(applied.data.draft.games[0].y,8);
 await p.reload();await ready();assert.deepEqual((await read()).data,applied.data);
 await nav('Sauvegarde');await p.locator('#restore').setInputFiles({name:'LAB-old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});await p.locator('#message').getByText(/Historique partag/).waitFor();assert.deepEqual(await read(),applied);
 await nav('Rencontres');await p.locator('[data-action=cancel-meeting]').click();await p.locator('#message').getByText(/Historique partag/).waitFor();assert.deepEqual(await read(),applied);
 await p.getByRole('button',{name:'Enregistrer la séance',exact:true}).click();const closed=await until(r=>r.data.sessions.length===1&&!r.data.draft);
 assert.deepEqual(closed.data.sessions[0].poolLog,second);assert.equal(closed.data.sessions[0].games[0].y,8);assert.equal(closed.data.sessions[0].games.length,64);
 const beforeTerminal=structuredClone(closed.data);const originalLog=closed.data.sessions[0].poolLog;
 const closeLog=markPool(originalLog,'closed','tournois-sport-individuel')
 await p.locator('details').filter({has:p.locator('[data-terminal-session]')}).last().locator('summary').click();
 const input=p.locator('[data-terminal-session]');await input.setInputFiles({name:'LAB-close.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(closeLog))});
 const terminal=await until(r=>r.data.sessions[0].poolLog.at(-1).payload.status==='closed');
 const strip=x=>{const y=structuredClone(x);delete y.sessions[0].poolLog;return y};assert.deepEqual(strip(terminal.data),strip(beforeTerminal))
 await p.locator('details').filter({has:p.locator('[data-terminal-session]')}).last().locator('summary').click();
 await p.locator('[data-action=withdraw-shared]').click();const withdrawn=await until(r=>r.data.sessions[0].poolLog.at(-1).payload.status==='deleted')
 assert.deepEqual(strip(withdrawn.data),strip(beforeTerminal));assert.equal(withdrawn.data.sessions[0].poolLog.at(-1).action,'delete')
 await p.locator('details').filter({has:p.locator('[data-terminal-session]')}).last().locator('summary').click();
 const [download]=await Promise.all([p.waitForEvent('download'),p.locator('[data-action=export-shared]').click()]);
 const exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.deepEqual(exported,withdrawn.data.sessions[0].poolLog)
 await p.reload();await ready();assert.deepEqual((await read()).data,withdrawn.data)
 await nav('Élèves');const journal=p.locator('[data-meetings]');await journal.locator('[role=status]').waitFor();await journal.locator('input[type=file]').setInputFiles({name:'LAB-terminal.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});await journal.locator('[role=status]').getByText(/Journal enregistr/).waitFor()
 await journal.getByRole('button',{name:'Verifier l’état terminal'}).click();await journal.locator('[data-terminal-review]').getByText(/64 matchs et 21 resultats conserves/).waitFor();assert.deepEqual((await read()).data,withdrawn.data)
 console.log('PASS',kind,'finalized local 64 matches, remote close, explicit withdrawal, native export, read-only journal review, no local data or evaluations changed')

 await nav('Élèves');await p.evaluate(()=>localStorage.setItem('tt-eps.test.v1','LAB-legacy-changed'));await p.getByRole('textbox',{name:'Nom et prénom'}).fill('LAB stale');await p.getByRole('button',{name:'Ajouter un élève',exact:true}).click();await p.locator('#message').getByText(/Ancienne version Tennis modifi/).waitFor();assert.deepEqual(await read(),withdrawn);
 console.log('PASS',kind,'native Tennis draft corrected through shared panel, old restore/cancel refused, finalized record retains 64 matches / three pools, stale legacy modification refused.');
 }finally{await b.close()}}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
