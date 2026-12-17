const {test,expect}=require('@playwright/test');
const fs=require('node:fs/promises');
async function open(page){await page.goto('./');await expect(page.getByRole('heading',{name:'Élèves',exact:true})).toBeVisible();await expect(page.locator('#offline-ready')).toBeVisible();}
async function saved(page){await expect(page.locator('#saved')).toContainText('Enregistré');}
async function demo(page){await page.getByRole('button',{name:'Ajouter quatre élèves fictifs'}).click();await expect(page.locator('.list li')).toHaveCount(4);await saved(page);}
async function backup(page){await page.getByRole('button',{name:'Sauvegarde',exact:true}).click();const download=page.waitForEvent('download');await page.getByRole('button',{name:'Exporter JSON'}).click();const d=await download;return JSON.parse(await fs.readFile(await d.path(),'utf8'));}
test('acquisitions, draft, scores, export and persistence after reopening page',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await open(page);await demo(page);
  await page.getByRole('button',{name:'Acquisitions',exact:true}).click();await page.locator('#student').selectOption({label:'Alex Démo'});
  await page.getByRole('button',{name:'Valider TT-01',exact:true}).click();await expect(page.getByRole('button',{name:'Acquis ✓',exact:true})).toBeDisabled();
  await page.reload();await expect(page.getByRole('heading',{name:'Élèves',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Rencontres',exact:true}).click();await page.getByRole('button',{name:'Préparer la séance'}).click();
  await expect(page.getByRole('heading',{name:'Montante-descendante',exact:true})).toBeVisible();
  const draftId = (await backup(page)).draft.id;
  expect(draftId).toBeTruthy();
  await page.getByRole('button',{name:'Rencontres',exact:true}).click();
  for(const [i,name]of['Alex Démo','Camille Démo','Sacha Démo','Lou Démo'].entries()){
    await page.getByRole('spinbutton',{name:`Table finale · ${name}`,exact:true}).fill(String(Math.floor(i/2)+1));await page.getByRole('spinbutton',{name:`Table finale · ${name}`,exact:true}).press('Tab');await saved(page);
    await page.getByRole('spinbutton',{name:`Position finale · ${name}`,exact:true}).fill(String(i%2+1));await page.getByRole('spinbutton',{name:`Position finale · ${name}`,exact:true}).press('Tab');await saved(page);
  }
  await page.reload();await page.getByRole('button',{name:'Rencontres',exact:true}).click();
  await expect(page.getByRole('spinbutton',{name:'Table finale · Sacha Démo',exact:true})).toHaveValue('2');
  await page.getByRole('button',{name:'Enregistrer la séance'}).click();await expect(page.getByRole('heading',{name:'Nouvelle rencontre'})).toBeVisible();
  await page.getByRole('button',{name:'Évaluations',exact:true}).click();await expect(page.getByRole('row').filter({hasText:'Alex Démo'})).toContainText('8,61');
  const exported=await backup(page);expect(exported.schemaVersion).toBe(2);expect(exported.events).toHaveLength(1);expect(exported.sessions).toHaveLength(1);
  expect(exported.sessions[0].id).toBe(draftId);
  // Close/reopen a page of the same browser context: IndexedDB must survive.
  const context=page.context(),url=page.url();await page.close();const reopened=await context.newPage();await reopened.goto(url);
  await expect(reopened.getByRole('heading',{name:'Élèves',exact:true})).toBeVisible();await expect(reopened.locator('.list li')).toHaveCount(4);
  expect(errors).toEqual([]);
});
test('offline reload and local writes; no external app or relay requests',async({page,context,baseURL})=>{
  const external=[];page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(baseURL).origin)external.push(r.url());});
  await open(page);await demo(page);await page.evaluate(()=>navigator.serviceWorker.ready);
  await context.setOffline(true);await page.reload();await expect(page.getByRole('heading',{name:'Élèves',exact:true})).toBeVisible();
  await expect(page.locator('#network')).toContainText('Hors connexion');
  await page.getByRole('textbox',{name:'Nom et prénom'}).fill('Essai hors connexion');await page.getByRole('button',{name:'Ajouter un élève',exact:true}).click();
  await expect(page.locator('.list li')).toHaveCount(5);await page.reload();await expect(page.locator('.list li')).toHaveCount(5);
  await page.getByRole('button',{name:'Évaluations',exact:true}).click();await expect(page.getByRole('table')).toContainText('Essai hors connexion');
  const b=await backup(page);expect(b.students).toHaveLength(5);expect(external).toEqual([]);
});
test('restore validates before replacement, then round-trips snapshot and rejects corrupted session',async({page})=>{
  await open(page);await demo(page);const original=await backup(page);
  await page.locator('#restore').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...original,sessions:[{id:'bad',weight:-1}]}))});
  await expect(page.locator('#message')).toBeVisible();expect((await backup(page)).students).toHaveLength(4);
  const fresh={...original,students:[{id:'new',name:'Restauré Démo'}],events:[],sessions:[]};
  page.once('dialog',dialog=>dialog.accept());await page.locator('#restore').setInputFiles({name:'valid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fresh))});
  await expect(page.locator('#message')).toBeHidden();await saved(page);const restored=await backup(page);expect(restored.students).toEqual(fresh.students);
});
test('theme, accessible controls, no horizontal overflow; Chromium installability diagnostics',async({page,context})=>{
  await open(page);await page.getByRole('button',{name:'Sombre',exact:true}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');await page.reload();await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.getByRole('button',{name:'Clair',exact:true}).click();await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await demo(page);for(const name of['Acquisitions','Rencontres','Évaluations','Sauvegarde']){await page.getByRole('button',{name,exact:true}).click();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
  const cdp=await context.newCDPSession(page);await cdp.send('Page.enable');
  const result=await cdp.send('Page.getInstallabilityErrors');expect(result.installabilityErrors).toEqual([]);
  const manifest=await cdp.send('Page.getAppManifest');expect(manifest.errors).toEqual([]);expect(JSON.parse(manifest.data).display).toBe('standalone');
});
test('simultaneous tabs cannot silently overwrite each other',async({page,context})=>{
  await open(page);const second=await context.newPage();await open(second);await demo(page);
  await second.getByRole('textbox',{name:'Nom et prénom'}).fill('Écriture périmée');await second.getByRole('button',{name:'Ajouter un élève',exact:true}).click();
  await expect(second.locator('#message')).toContainText('autre onglet');await second.reload();await expect(second.locator('.list li')).toHaveCount(4);
});

test('legacy v02 data migrates without erasing original bytes',async({page})=>{
  const legacy={schemaVersion:1,students:[{id:'a',name:'Migration Démo'}],cycle:2,events:[{id:'v',studentId:'a',acquisitionId:'TT-01',date:'2026-11-30T12:00:00Z'}],sessions:[]};
  await page.addInitScript(value=>localStorage.setItem('tt-eps.test.v1',JSON.stringify(value)),legacy);
  await page.goto('./');await expect(page.locator('#active-students .student-name')).toHaveText(['Migration Démo']);
  await expect(page.locator('#cycle')).toHaveValue('2');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('tt-eps.test.v1')))).toEqual(legacy);
  await page.getByRole('button',{name:'Acquisitions',exact:true}).click();await page.locator('#student').selectOption('a');await expect(page.getByRole('button',{name:'Acquis ✓'})).toBeDisabled();
  expect((await backup(page)).schemaVersion).toBe(2);
});

test('paste preview detects duplicates, allows explicit homonyms and persists offline without implicit merging',async({page,context})=>{
  await open(page);await page.getByText('Ajouter une liste',{exact:true}).click();
  const lines=Array.from({length:23},(_,i)=>`FICTIF COMPOSÉ Élève ${String(i+1).padStart(2,'0')}`);lines.splice(18,0,lines[17]);
  await page.getByRole('textbox',{name:'Liste d’élèves',exact:true}).fill(lines.join('\n'));
  await page.getByRole('button',{name:'Vérifier la liste'}).click();
  await expect(page.locator('#import-summary')).toContainText('24 lignes lues · 23 élèves à ajouter · 1 ligne répétée');
  await expect(page.getByRole('checkbox')).toHaveCount(24);await expect(page.getByRole('checkbox').nth(18)).not.toBeChecked();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByRole('button',{name:'Ajouter les élèves sélectionnés'}).click();await expect(page.locator('#active-students > li')).toHaveCount(23);
  await expect(page.locator('#notice')).toContainText('23 élèves ajoutés');
  await context.setOffline(true);await page.reload();await expect(page.locator('#active-students > li')).toHaveCount(23);
  await page.getByText('Ajouter une liste',{exact:true}).click();await page.getByRole('textbox',{name:'Liste d’élèves',exact:true}).fill(lines[0]);
  await page.getByRole('button',{name:'Vérifier la liste'}).click();await expect(page.getByRole('button',{name:'Ajouter les élèves sélectionnés'})).toBeDisabled();
  await expect(page.locator('#import-summary')).toContainText('0 élève à ajouter');await page.getByRole('checkbox').check();
  await page.getByRole('button',{name:'Ajouter les élèves sélectionnés'}).click();await expect(page.locator('#active-students > li')).toHaveCount(24);
  const data=await backup(page);expect(new Set(data.students.map(s=>s.id)).size).toBe(24);
  expect(data.students.filter(s=>s.name===lines[0])).toHaveLength(2);expect(data.events).toEqual([]);
});

test('list edits invalidate preview and an intervening group change requires a fresh preview',async({page})=>{
  await open(page);await page.getByText('Ajouter une liste',{exact:true}).click();
  const input=page.getByRole('textbox',{name:'Liste d’élèves',exact:true});await input.fill('FICTIF Élève ajouté en liste');
  await page.getByRole('button',{name:'Vérifier la liste'}).click();
  await page.getByRole('textbox',{name:'Nom et prénom',exact:true}).fill('FICTIF Élève individuel');await page.getByRole('button',{name:'Ajouter un élève',exact:true}).click();
  await expect(page.locator('#active-students > li')).toHaveCount(1);
  await page.getByRole('button',{name:'Ajouter les élèves sélectionnés'}).click();await expect(page.locator('#message')).toContainText('Le groupe a changé');
  await page.getByRole('button',{name:'Vérifier la liste'}).click();await input.fill('FICTIF Nouvelle ligne');await expect(page.locator('#import-summary')).toHaveCount(0);
  await page.getByRole('button',{name:'Vérifier la liste'}).click();await page.getByRole('button',{name:'Ajouter les élèves sélectionnés'}).click();
  await expect(page.locator('#active-students .student-name')).toHaveText(['FICTIF Élève individuel','FICTIF Nouvelle ligne']);
});

test('remove and restore retain historical results and backup; draft participants are protected',async({page,context})=>{
  await open(page);await demo(page);const snapshot=await backup(page);
  snapshot.events=[{id:'validation-demo',studentId:snapshot.students[0].id,acquisitionId:'TT-01',date:'2026-11-30T12:00:00Z'}];
  snapshot.sessions=[{id:'session-demo',cycle:1,mode:'Montante-descendante',weight:1,date:'2026-11-30T12:00:00Z',games:[],
    rows:snapshot.students.map((s,i)=>({studentId:s.id,status:'valid',rank:i+1,ids:i===0?['TT-01']:[]}))}];
  page.once('dialog',dialog=>dialog.accept());await page.locator('#restore').setInputFiles({name:'demo.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(snapshot))});await saved(page);
  await page.getByRole('button',{name:'Évaluations',exact:true}).click();const before=await page.getByRole('row').filter({hasText:'Camille Démo'}).innerText();
  await page.getByRole('button',{name:'Élèves',exact:true}).click();page.once('dialog',dialog=>dialog.dismiss());await page.getByRole('button',{name:'Supprimer · Alex Démo',exact:true}).click();await expect(page.locator('#active-students > li')).toHaveCount(4);
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Supprimer · Alex Démo',exact:true}).click();await expect(page.locator('#active-students > li')).toHaveCount(3);
  await context.setOffline(true);await page.reload();await expect(page.locator('#active-students > li')).toHaveCount(3);
  await page.getByRole('button',{name:'Acquisitions',exact:true}).click();await expect(page.locator('#student option')).toHaveCount(4);await expect(page.locator('#student')).not.toContainText('Alex Démo');
  await page.getByRole('button',{name:'Évaluations',exact:true}).click();await expect(page.getByRole('row')).toHaveCount(4);expect(await page.getByRole('row').filter({hasText:'Camille Démo'}).innerText()).toBe(before);
  await page.getByRole('button',{name:'Rencontres',exact:true}).click();await page.getByText('Montante-descendante ·',{exact:false}).click();await expect(page.locator('main')).toContainText('Alex Démo');
  await page.getByRole('button',{name:'Préparer la séance'}).click();await page.getByRole('button',{name:'Élèves',exact:true}).click();
  await page.getByRole('button',{name:'Supprimer · Camille Démo',exact:true}).click();await expect(page.locator('#message')).toContainText('brouillon');await expect(page.locator('#active-students > li')).toHaveCount(3);
  const retired=await backup(page);expect(retired.students).toHaveLength(4);expect(retired.students[0]).toEqual({...snapshot.students[0],active:false});expect(retired.sessions).toEqual(snapshot.sessions);expect(retired.events).toEqual(snapshot.events);expect(retired.draft.rows).toHaveLength(3);
  page.once('dialog',dialog=>dialog.accept());await page.locator('#restore').setInputFiles({name:'retired.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(retired))});await saved(page);
  await page.getByRole('button',{name:'Élèves',exact:true}).click();await page.locator('#removed-students summary').click();await page.getByRole('button',{name:'Restaurer · Alex Démo',exact:true}).click();
  await expect(page.locator('#active-students > li')).toHaveCount(4);const restored=await backup(page);expect(restored.students[0]).toEqual({...snapshot.students[0],active:true});expect(restored.events).toEqual(snapshot.events);expect(restored.sessions).toEqual(snapshot.sessions);
});

test('Poules scores and explicit ATP sporting summary are usable through the UI',async({page})=>{
  await open(page);await demo(page);await page.getByRole('button',{name:'Rencontres',exact:true}).click();
  await page.locator('#mode').selectOption('Poules');await page.getByRole('button',{name:'Préparer la séance'}).click();
  const names=['Alex Démo','Camille Démo','Sacha Démo','Lou Démo'];
  let count=0;
  for(let a=0;a<4;a++)for(let b=a+1;b<4;b++){
    await page.locator('#ga').selectOption({label:names[a]});await page.locator('#gb').selectOption({label:names[b]});
    await page.getByRole('spinbutton',{name:'Score A',exact:true}).fill('11');await page.getByRole('spinbutton',{name:'Score B',exact:true}).fill('9');
    await page.getByRole('button',{name:'Ajouter le match',exact:true}).click();await expect(page.getByRole('button',{name:/Retirer le match/})).toHaveCount(++count);
  }
  await page.getByRole('button',{name:'Enregistrer la séance'}).click();await expect(page.getByRole('heading',{name:'Nouvelle rencontre'})).toBeVisible();
  await page.locator('#mode').selectOption('ATP');await page.getByRole('button',{name:'Préparer la séance'}).click();
  for(const [i,name]of names.entries())for(const [field,value]of[['Rang final',i+1],['Matchs',4],['Adversaires distincts',3]]){
    const input=page.getByRole('spinbutton',{name:`${field} · ${name}`,exact:true});await input.fill(String(value));await input.press('Tab');await saved(page);
  }
  await page.getByRole('button',{name:'Enregistrer la séance'}).click();await expect(page.getByRole('heading',{name:'Nouvelle rencontre'})).toBeVisible();
  const data=await backup(page);expect(data.sessions).toHaveLength(2);expect(data.sessions[0].games).toHaveLength(6);expect(data.sessions[1].rows.every(r=>r.status==='valid'&&r.matches===4)).toBe(true);
});

test('Montante saves the last focused value in one click while draft writes are slow',async({page,context})=>{
  await open(page);await demo(page);
  await page.evaluate(()=>{const write=TTStore.write;TTStore.write=async(...args)=>{await new Promise(resolve=>setTimeout(resolve,150));return write(...args);};});
  await page.getByRole('button',{name:'Rencontres',exact:true}).click();await page.getByRole('button',{name:'Préparer la séance'}).click();
  await expect(page.getByRole('heading',{name:'Montante-descendante',exact:true})).toBeVisible();
  const names=['Alex Démo','Camille Démo','Sacha Démo','Lou Démo'];
  for(const [i,name] of names.entries()){
    await page.getByRole('spinbutton',{name:`Table finale · ${name}`,exact:true}).fill(String(Math.floor(i/2)+1));
    await page.getByRole('spinbutton',{name:`Position finale · ${name}`,exact:true}).fill(String(i%2+1));
  }
  // Click straight from the last field, without Tab or an artificial wait for each save.
  await page.getByRole('button',{name:'Enregistrer la séance',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Nouvelle rencontre',exact:true})).toBeVisible();
  const data=await backup(page);expect(data.sessions).toHaveLength(1);expect(data.sessions[0].rows.map(r=>[r.end,r.position,r.rank])).toEqual([[1,1,1],[1,2,2],[2,1,3],[2,2,4]]);expect(data.draft).toBeNull();
  await context.setOffline(true);await page.reload();await page.getByRole('button',{name:'Rencontres',exact:true}).click();await expect(page.locator('main details')).toHaveCount(1);
});

test('Montante explains incomplete fields beside Save and input persists without leaving the field',async({page})=>{
  await open(page);await demo(page);await page.getByRole('button',{name:'Rencontres',exact:true}).click();await page.getByRole('button',{name:'Préparer la séance'}).click();
  await page.getByRole('button',{name:'Enregistrer la séance',exact:true}).click();
  await expect(page.locator('#meeting-feedback')).toContainText('Alex Démo');await expect(page.locator('#saved')).not.toContainText('Échec');
  const first=page.getByRole('spinbutton',{name:'Table finale · Alex Démo',exact:true});await expect(first).toBeFocused();await expect(first).toHaveAttribute('aria-invalid','true');
  await first.fill('2');await saved(page);await page.reload();await page.getByRole('button',{name:'Rencontres',exact:true}).click();await expect(first).toHaveValue('2');
  await page.getByRole('spinbutton',{name:'Position finale · Alex Démo',exact:true}).fill('3');await page.getByRole('button',{name:'Enregistrer la séance',exact:true}).click();
  await expect(page.locator('#meeting-feedback')).toContainText('position finale');await expect(page.getByRole('spinbutton',{name:'Position finale · Alex Démo',exact:true})).toHaveAttribute('aria-invalid','true');
  const data=await backup(page);expect(data.sessions).toEqual([]);expect(data.draft.rows[0].end).toBe(2);
});

test('Montante can be recorded with every final position empty and preserves table ties',async({page})=>{
  await open(page);await demo(page);await page.getByRole('button',{name:'Rencontres',exact:true}).click();await page.getByRole('button',{name:'Préparer la séance'}).click();
  for(const [i,name] of ['Alex Démo','Camille Démo','Sacha Démo','Lou Démo'].entries()){
    await page.getByRole('spinbutton',{name:`Table finale · ${name}`,exact:true}).fill(String(Math.floor(i/2)+1));
    await expect(page.getByRole('spinbutton',{name:`Position finale · ${name}`,exact:true})).not.toHaveAttribute('required');
  }
  await page.getByRole('button',{name:'Enregistrer la séance',exact:true}).click();await expect(page.getByRole('heading',{name:'Nouvelle rencontre',exact:true})).toBeVisible();
  const data=await backup(page);expect(data.sessions).toHaveLength(1);expect(data.sessions[0].rows.map(row=>row.rank)).toEqual([1,1,3,3]);expect(data.sessions[0].rows.map(row=>row.position)).toEqual([0,0,0,0]);expect(data.draft).toBeNull();
});

test('0.2.3 IndexedDB draft migrates once and finalizes offline with the same identity', async ({page,context}) => {
  await open(page);
  const old = {
    students: [{id:'a',name:'A'}, {id:'b',name:'B'}], cycle:1, events:[], sessions:[],
    draft: {mode:'Montante-descendante',weight:1,games:[],
      rows:['a','b'].map(studentId => ({studentId,status:'valid',ids:[],start:1,end:1}))}
  };
  await page.evaluate(async data => {
    const record = await TTStore.read();
    await TTStore.write(data, record.revision);
  }, old);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#active-students > li')).toHaveCount(2);
  const read = () => page.evaluate(async () => TTStore.read());
  const migrated = await read();
  const id = migrated.data.draft.id;
  expect(id).toBeTruthy();
  expect(migrated.data).toEqual({...old,draft:{...old.draft,id}});
  await page.reload();
  await expect(page.locator('#active-students > li')).toHaveCount(2);
  expect((await read()).revision).toBe(migrated.revision);
  await page.getByRole('button',{name:'Rencontres',exact:true}).click();
  await page.getByRole('button',{name:'Enregistrer la séance'}).click();
  await expect(page.getByRole('heading',{name:'Nouvelle rencontre'})).toBeVisible();
  const {data} = await read();
  expect(data.sessions.map(session => session.id)).toEqual([id]);
  expect(data.sessions[0].rows.map(row => row.rank)).toEqual([1,1]);
  expect(data.draft).toBeNull();
});

test('Classement papier, reprise hors ligne et correction unique',async({page,context})=>{
  await open(page);await demo(page);
  const meetings=page.getByRole('button',{name:'Rencontres',exact:true});
  await meetings.click();
  await page.locator('#mode').selectOption('Poules');
  await page.locator('#pool-entry').selectOption('ranking');
  await page.locator('#pool-paste').fill('Sacha, Alex\nLou, Camille');
  await page.locator('[data-action=start-meeting]').click();
  await expect(page.locator('#ranking-preview')).toContainText('3. Lou Démo');
  await context.setOffline(true);
  await page.reload();await meetings.click();
  await expect(page.locator('#ranking-preview')).toContainText('1. Sacha Démo');
  const finish=page.locator('[data-action=finish-meeting]');
  await finish.click();
  const summary=page.locator('summary').filter({hasText:'classement final'});
  await summary.click();
  await page.locator('[data-action=edit-ranking]').click();
  await page.getByLabel('Place · Alex Démo').fill('1');
  await page.getByLabel('Place · Sacha Démo').fill('2');
  await finish.click();
  await expect(summary).toHaveCount(1);
  await summary.click();
  await expect(page.locator('details .ranking-line').first()).toContainText('1. Alex Démo');
  await context.setOffline(false);
});
