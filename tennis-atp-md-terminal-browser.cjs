const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const pw=require(process.env.EPS_TEST_PLAYWRIGHT),root=path.resolve('dist'),origin='https://eps-lab.invalid';
(async()=>{
 const io=await import(pathToFileURL(path.resolve('meeting-file.js')));
 const id=()=>crypto.randomUUID(),date='2026-12-30T12:00:00.000Z',tt='tennis-de-table-eps',ti='tournois-sport-individuel';
 const students=Array.from({length:6},(_,i)=>({id:id(),name:'LAB '+i})),remote=students.slice(0,5).map((_,i)=>({id:'remote-'+i}));
 const matches=remote.flatMap((a,i)=>remote.slice(i+1).map(b=>({id:id(),playerAId:a.id,playerBId:b.id,scoreA:11,scoreB:6,playedAt:date})));
 const atpId=id(),p=io.atp({id:atpId,pointsWin:3,pointsLoss:1,maxRankDiff:5,matches},remote);
 const logA=io.appendMeeting([],p,ti),links=Object.fromEntries(remote.map((r,i)=>[r.id,students[i].id]));
 const rowsA=remote.map((r,i)=>({studentId:links[r.id],status:'valid',rank:p.results['r-'+r.id].rank,matches:p.results['r-'+r.id].matchCount,opponents:Object.keys(p.atp.standings[r.id].opponents).length,ids:i===0?['TT-01']:[]}));
 const games=matches.map(m=>({id:m.id,a:links[m.playerAId],b:links[m.playerBId],x:m.scoreA,y:m.scoreB}));
 const draftA={id:id(),mode:'ATP',weight:1.5,rows:rowsA,games,manual:{links,log:logA}};
 const rowsM=students.map((s,i)=>({studentId:s.id,status:'valid',start:1+Math.floor(i/2),end:[2,3,1,1,2,3][i],position:[1,0,2,1,2,1][i],ids:i===0?['TT-01']:[]}));
 const draftM={id:id(),mode:'Montante-descendante',weight:2,rows:rowsM,games:[]};
 const logM=io.appendMeeting([],io.tables(draftM.id,rowsM),tt);draftM.manual={links:{},log:logM};
 const fixed={schemaVersion:2,appId:tt,students,sessions:[],events:[{id:id(),studentId:students[0].id,acquisitionId:'TT-01',date}],cycle:1,draft:null};
 for(const [kind,engine,opts] of [['Chrome',pw.chromium,{channel:'chrome',args:['--disable-background-networking']}],['WebKit',pw.webkit,{}]]){
 const b=await engine.launch(opts);try{
 for(const [format,draft,log,source] of [['ATP',draftA,logA,ti],['MD',draftM,logM,ti]]){
 const ctx=await b.newContext({serviceWorkers:'block'});try{
 await ctx.route('**/*',r=>{const u=new URL(r.request().url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(u.origin!==origin||!f.startsWith(root+path.sep)||!fs.existsSync(f))return r.abort();return r.fulfill({path:f,...(/\.m?js$/.test(f)?{contentType:'text/javascript'}:{})})});
 const page=await ctx.newPage();page.setDefaultTimeout(20000);const errors=[];let accept=true;page.on('dialog',d=>accept?d.accept():d.dismiss());page.on('pageerror',e=>errors.push(e.message));
 const ready=()=>page.getByRole('heading',{name:'Élèves',exact:true}).waitFor();await page.goto(origin+'/');await ready();
 const read=()=>page.evaluate(()=>TTStore.read());const until=async predicate=>{for(let i=0;i<100;i++){const r=await read();if(predicate(r))return r;await new Promise(r=>setTimeout(r,100))}throw Error(await page.locator('main').innerText())};
 const nav=n=>page.getByRole('button',{name:n,exact:true}).click();
 const backup={...fixed,draft};await nav('Sauvegarde');await page.locator('#restore').setInputFiles({name:'LAB.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});await until(r=>r.data.draft?.manual?.log.length===1);
 await nav('Rencontres');await page.getByRole('button',{name:'Enregistrer la séance',exact:true}).click();
 const saved=await until(r=>r.data.sessions.length===1&&!r.data.draft);assert.deepEqual(saved.data.sessions[0].manual.log,log);
 assert.deepEqual(saved.data.sessions[0].rows.map(r=>r.ids),draft.rows.map(r=>r.ids));assert.deepEqual(saved.data.events,fixed.events);
 assert.equal(saved.data.sessions[0].weight,draft.weight);
 const grade=async()=>{await nav('Évaluations');return page.locator('table').first().innerText()};const oldGrade=await grade();await nav('Rencontres');
 const history=()=>page.locator('details').filter({has:page.locator('[data-terminal-session]')}).last();
 const open=async()=>{if(!await history().evaluate(e=>e.open))await history().locator('summary').click()};
 const upload=async(data)=>{await open();await page.locator('[data-terminal-session]').setInputFiles({name:'LAB-terminal.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});};
 const strip=x=>{const y=structuredClone(x);delete y.sessions[0].manual.log;return y};
 const closeLog=io.markMeeting(log,'closed',source);
 // A valid sports correction plus closure is not silently projected into the finalized evaluation.
 const changed=structuredClone(log[0].payload);if(format==='ATP')Object.values(changed.matches)[0].score[1]=7;else{const changedRows=structuredClone(rowsM);changedRows[1].position=2;Object.assign(changed,io.tables(draft.id,changedRows))}
 const changeLog=io.markMeeting(io.appendMeeting(log,changed,source),'closed',source);
 await upload(changeLog);await page.locator('#message').getByText(/corrections sportives/).waitFor();assert.deepEqual(await read(),saved);
 accept=false;await upload(closeLog);await page.waitForTimeout(300);assert.deepEqual(await read(),saved);
 accept=true;await upload(closeLog);const closed=await until(r=>r.data.sessions[0].manual.log.at(-1).payload.status==='closed');assert.deepEqual(strip(closed.data),strip(saved.data));
 await open();await page.locator('[data-action=withdraw-shared]').click();const withdrawn=await until(r=>r.data.sessions[0].manual.log.at(-1).payload.status==='deleted');assert.deepEqual(strip(withdrawn.data),strip(saved.data));
 await open();const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-action=export-shared]').click()]);const exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.deepEqual(exported,withdrawn.data.sessions[0].manual.log);
 await upload(closeLog);await page.locator('#notice').getByText(/Deja recu/).waitFor();assert.deepEqual(await read(),withdrawn);
 assert.equal(await page.locator('[data-action=close-shared],[data-action=withdraw-shared]').count(),0);
 assert.equal(await grade(),oldGrade);await nav('Sauvegarde');await page.locator('#restore').setInputFiles({name:'LAB-older.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...fixed,draft:null,sessions:saved.data.sessions}))});await page.locator('#message').getByText(/Historique partag/).waitFor();assert.deepEqual(await read(),withdrawn);
 await page.reload();await ready();assert.deepEqual(await read(),withdrawn);assert.deepEqual(errors,[]);
 console.log('PASS',kind,format,'native session finalized, mixed sports correction refused, canceled closure, actual received closure, explicit withdrawal, old replay/restore refused, exact acquisitions and grade view preserved');
 }finally{await ctx.close()}}
 }finally{await b.close()}}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
