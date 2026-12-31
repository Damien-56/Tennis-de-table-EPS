'use strict';
let db, cat = [], revision = 0, page = 0, selected = '', level = 1, busy = false;
let listText = '', listPreview = null, listOpen = false;
let draftSavePromise = Promise.resolve(), draftSaving = false, pendingDraftEdits = null, finishingMeeting = false;
const $ = id => document.getElementById(id);
const uid = () => crypto.randomUUID();
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const statusLabels = { valid: 'Présent', absent: 'Absent', insufficient: 'Résultat insuffisant', dispensed: 'Dispensé' };
const studentName = id => db.students.find(s => s.id === id)?.name || id;
const displayMark = value => value === null ? '—' : value.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2});
function showError(error) {
  $('notice').hidden = true; $('message').textContent = error.message || String(error); $('message').hidden = false;
  if ($('meeting-feedback')) {
    $('meeting-feedback').textContent = error.message || String(error); $('meeting-feedback').hidden = false;
    for (const issue of error.meetingIssues || []) document.querySelector(`[data-row="${issue.row}"][data-field="${issue.field}"]`)?.setAttribute('aria-invalid','true');
    const first = error.meetingIssues?.[0];
    (first ? document.querySelector(`[data-row="${first.row}"][data-field="${first.field}"]`) : $('meeting-feedback'))?.focus();
  }
}
function showNotice(text) { $('message').hidden = true; $('notice').textContent = text; $('notice').hidden = false; }
function saved(record) { $('saved').textContent = `Enregistré sur cet appareil · ${new Date(record.savedAt).toLocaleTimeString('fr-FR')}`; }
async function commit(change) {
  if (busy) throw new Error('Enregistrement en cours. Réessayer dans un instant.');
  const next = structuredClone(db); change(next); validateDatabase(next, cat);
  busy = true; $('notice').hidden = true; $('saved').textContent = 'Enregistrement…';
  try {
    const record = await TTStore.write(next, revision);
    db = next; revision = record.revision; saved(record);
    $('message').hidden = true;
  } catch (error) { $('saved').textContent = 'Échec de l’enregistrement · exporter les données avant de fermer'; throw error; }
  finally { busy = false; }
}
function syncTheme() {
  for (const name of ['light','dark']) document.querySelector(`[data-action="${name}"]`).setAttribute('aria-pressed', String(EPSTheme.get() === name));
}
EPSTheme.subscribe(syncTheme); syncTheme();
function network() { $('network').textContent = navigator.onLine ? 'En ligne · données locales' : 'Hors connexion · données locales'; }
addEventListener('online',network); addEventListener('offline',network); network();

function localDay(date) {
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
function meetingProgress() {
  if ($('ranking-preview')) $('ranking-preview').innerHTML=rankingPreview(db.draft.rows);
  if (!$('meeting-progress') || !db.draft) return;
  const incomplete = new Set(meetingFieldIssues(db.draft).map(issue=>issue.row)).size;
  const count = db.draft.rows.filter(row=>row.status==='valid').length;
  $('meeting-progress').textContent = `${count-incomplete} / ${count} élèves présents : résultats prêts à enregistrer. Position finale facultative. Les absents et dispensés ne nécessitent pas de résultat.`;
}
function saveDraftFields() {
  const controls = [...document.querySelectorAll('[data-row][data-field]')];
  if (!db?.draft || !controls.length) return Promise.resolve();
  pendingDraftEdits = controls.map(control=>({index:Number(control.dataset.row),field:control.dataset.field,
    studentId:db.draft.rows[Number(control.dataset.row)].studentId,value:control.dataset.field==='status'?control.value:Number(control.value)}));
  if (!draftSaving) {
    draftSaving=true;
    draftSavePromise=(async()=>{
      try {
        while (pendingDraftEdits) {
          const edits=pendingDraftEdits;pendingDraftEdits=null;
          assert(db.draft && edits.every(edit=>db.draft.rows[edit.index]?.studentId===edit.studentId),'Le brouillon a changé. Recharger avant de poursuivre.');
          if (!edits.some(edit=>db.draft.rows[edit.index][edit.field]!==edit.value)) continue;
          await commit(next=>{for(const edit of edits)next.draft.rows[edit.index][edit.field]=edit.value;});
          meetingProgress();
        }
      } finally { draftSaving=false; }
    })();
  }
  return draftSavePromise;
}
async function finishMeeting() {
  if (finishingMeeting) return;
  finishingMeeting=true;
  const button=document.querySelector('[data-action="finish-meeting"]');if(button)button.disabled=true;
  document.querySelectorAll('[data-row]').forEach(control=>{control.disabled=true;control.removeAttribute('aria-invalid');});
  try {
    await saveDraftFields();
    const issues=meetingFieldIssues(db.draft);
    if (issues.length) {
      const first=issues[0], fields=issues.filter(issue=>issue.row===first.row).map(issue=>issue.label).join(', ');
      const error=new Error(`Résultats à compléter pour ${studentName(db.draft.rows[first.row].studentId)} : ${fields}. Le brouillon est conservé.`);
      error.meetingIssues=issues;throw error;
    }
    const date=db.draft.poolEntry==='ranking' ? new Date(db.draft.playedOn+'T12:00:00') : new Date();
    const original=db.draft;
    const session=finalizeMeeting(original,db.cycle,original.id,date.toISOString());
    if(sharedHead(original)){
      assert(sharedStatus(original)!=='deleted','Rencontre retiree du partage. Examen manuel avant evaluation.');
      const history=await currentSharedHistory(original);
      if(history.pool)session.poolLog=history.log;else session.manual={...session.manual,log:history.log};
    }
    if (session.poolEntry==='ranking' && !session.replaces &&
        db.sessions.some(s=>s.mode==='Poules' && s.cycle===db.cycle && localDay(new Date(s.date))===session.playedOn) &&
        !confirm('Une séance de poules existe déjà ce jour-là. Ajouter une autre séance distincte ?')) return;
    await commit(next=>{
      assert(JSON.stringify(next.draft)===JSON.stringify(original),'Brouillon modifie');
      if(session.replaces){
        const index=next.sessions.findIndex(s=>s.id===session.replaces);
        assert(index>=0,'Séance introuvable');
        session.id=session.replaces;
        delete session.replaces;
        next.sessions[index]=session;
      } else next.sessions.push(session);
      next.draft=null;
    });
    render();showNotice(`${session.mode} : séance enregistrée. Les résultats sont disponibles dans l’historique et les évaluations.`);
  } finally {
    finishingMeeting=false;
    if(button?.isConnected)button.disabled=false;
    document.querySelectorAll('[data-row]').forEach(control=>{control.disabled=false;});
  }
}

function importSummary() {
  const entries = listPreview.entries, selectedCount = entries.filter(entry => entry.selected).length;
  const repeatedCount = entries.filter(entry => entry.repeatedFrom !== null).length, existingCount = entries.filter(entry => entry.existingActive || entry.existingRemoved).length;
  return `${entries.length} ligne${entries.length > 1 ? 's lues' : ' lue'} · ${selectedCount} élève${selectedCount > 1 ? 's' : ''} à ajouter · ${repeatedCount} ligne${repeatedCount > 1 ? 's répétées' : ' répétée'} · ${existingCount} nom${existingCount > 1 ? 's déjà présents' : ' déjà présent'}`;
}
function renderListPreview() {
  if (!$('list-preview')) return;
  $('list-preview').innerHTML = listPreview ? `<div class="import-preview"><p id="import-summary" role="status">${importSummary()}</p>
    <p class="eps-muted">Les répétitions et les noms déjà présents sont décochés. Cocher une ligne pour ajouter volontairement un homonyme, avec son propre historique. Aucune donnée existante n’est fusionnée.</p>
    <ul class="import-rows">${listPreview.entries.map((entry,index) => `<li><label class="check-row"><input type="checkbox" data-list-index="${index}" ${entry.selected ? 'checked' : ''}><span><strong>${esc(entry.name)}</strong><small>Ligne ${entry.line}${entry.repeatedFrom !== null ? ` · répétition de la ligne ${entry.repeatedFrom}` : ''}${entry.existingActive ? ' · nom déjà présent dans le groupe actif' : ''}${entry.existingRemoved ? ' · nom présent dans les élèves retirés : restauration possible ci-dessous' : ''}</small></span></label></li>`).join('')}</ul>
    <div class="actions"><button data-action="apply-list" ${listPreview.entries.some(entry => entry.selected) ? '' : 'disabled'}>Ajouter les élèves sélectionnés</button><button class="secondary" data-action="cancel-list">Annuler l’aperçu</button></div></div>` : '';
}
function render() {
  if (!db) return;
  const students = activeStudents(db), removed = db.students.filter(student => student.active === false);
  if (!students.some(student => student.id === selected)) selected = '';
  $('nav').innerHTML = ['Élèves','Acquisitions','Rencontres','Évaluations','Sauvegarde'].map((label,i) =>
    `<button data-action="nav" data-page="${i}" ${page === i ? 'aria-current="page"' : ''}>${label}</button>`).join('');
  let html = '';
  if (page === 0) html = `<section><h2>Élèves</h2><p class="eps-muted">Groupe local · les acquisitions sont conservées entre les trois cycles.</p>
    <label for="cycle">Cycle évalué</label><select id="cycle" ${db.draft ? 'disabled' : ''}>${[1,2,3].map(c => `<option value="${c}" ${db.cycle === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
    ${db.draft ? '<p class="eps-muted">Terminer ou annuler le brouillon de rencontre pour changer de cycle.</p>' : ''}
    <form id="add-student"><label for="name">Nom et prénom</label><input id="name" maxlength="200" autocomplete="off" required>
      <div class="actions"><button type="submit">Ajouter un élève</button><button type="button" class="secondary" data-action="demo">Ajouter quatre élèves fictifs</button></div></form>
    <details id="list-import" ${listOpen ? 'open' : ''}><summary>Ajouter une liste</summary><p>Coller un élève par ligne. Les accents et les noms composés sont conservés. Vérifier l’aperçu avant l’ajout.</p>
      <label for="student-list">Liste d’élèves</label><textarea id="student-list" rows="8" maxlength="200000" spellcheck="false" aria-describedby="list-help">${esc(listText)}</textarea>
      <p id="list-help" class="eps-muted">1 000 élèves maximum par ajout. Les nouvelles lignes créent de nouveaux élèves ; elles ne remplacent pas le groupe existant.</p>
      <button data-action="preview-list">Vérifier la liste</button><div id="list-preview"></div></details>
    <p id="student-count">${students.length} élève${students.length > 1 ? 's' : ''} dans le groupe actif</p><ul id="active-students" class="list roster">${students.map(s => `<li><span class="student-name">${esc(s.name)}</span><button class="secondary" data-action="remove-student" data-id="${esc(s.id)}" aria-label="Supprimer · ${esc(s.name)}">Supprimer</button></li>`).join('')}</ul>
    ${removed.length ? `<details id="removed-students"><summary>Élèves retirés (${removed.length})</summary><p class="eps-muted">Leurs acquisitions et anciennes rencontres sont conservées. Ils ne participent plus aux nouvelles séances. Restaurer réactive le même élève, avec son historique.</p><ul class="removed-roster roster">${removed.map(s => `<li><span class="student-name">${esc(s.name)}</span><button class="secondary" data-action="restore-student" data-id="${esc(s.id)}" aria-label="Restaurer · ${esc(s.name)}">Restaurer</button></li>`).join('')}</ul></details>` : ''}</section>`;
  if (page === 1) html = `<section><h2>Acquisitions V4</h2><div class="fields"><label>Élève<select id="student"><option value="">Choisir un élève</option>${students.map(s => `<option value="${esc(s.id)}" ${selected === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
    <label>Niveau<select id="level">${[1,2,3].map(n => `<option value="${n}" ${level === n ? 'selected' : ''}>Niveau ${n}</option>`).join('')}</select></label></div>
    <p class="eps-muted">Protocole P1 : distribution non conforme rejouée, série consécutive remise à zéro en cas de faute. Zones matérialisées et adaptation pour les gauchers. Critères V4 expérimentaux.</p>
    ${selected ? cat.filter(c => c.niveau === level).map(c => {
      const done = acquiredIds(db,selected).includes(c.id);
      return `<article class="acquisition"><span class="badge">${c.famille} · ${c.points} point${c.points > 1 ? 's' : ''}</span><h3>${c.id} · ${esc(c.titre)}</h3><p>${esc(c.critere)}</p><button data-action="validate" data-id="${c.id}" ${done ? 'disabled' : ''}>${done ? 'Acquis ✓' : `Valider ${c.id}`}</button></article>`;
    }).join('') : '<p>Choisir un élève pour consulter et valider ses acquisitions.</p>'}</section>`;
  if (page === 2) html = meetingHTML() + `<section><h2>Historique · cycle ${db.cycle}</h2>${db.sessions.filter(s => s.cycle === db.cycle).map(s =>
    s.poolEntry==='ranking' ? `<details><summary>Poules · ${esc(s.playedOn.split('-').reverse().join('/'))} · classement final · coefficient ${s.weight}</summary>
      ${rankingPreview(s.rows)}
      ${s.rows.filter(r=>r.status!=='valid').map(r=>`<p>${esc(studentName(r.studentId))} · ${statusLabels[r.status]}</p>`).join('')}
      <button data-action="edit-ranking" data-id="${esc(s.id)}" ${db.draft?'disabled':''}>Corriger les places</button></details>` :
    `<details><summary>${esc(s.mode)} · ${new Date(s.date).toLocaleDateString('fr-FR')} · coefficient ${s.weight}</summary><ul class="list">${s.rows.map(r => `<li>${esc(studentName(r.studentId))} · ${statusLabels[r.status]} · rang ${r.rank || '—'}${r.matches !== undefined ? ` · ${r.matches} matchs` : ''}${r.start !== undefined ? ` · tables ${r.start} → ${r.end}` : ''}</li>`).join('')}</ul>${(s.games || []).map(g => `<p>${esc(studentName(g.a))} ${g.x} : ${g.y} ${esc(studentName(g.b))}</p>`).join('')}${historyExchangeHTML(s)}</details>`).join('') || '<p>Aucune séance enregistrée dans ce cycle.</p>'}</section>`;
  if (page === 3) html = `<section><h2>Notes provisoires · cycle ${db.cycle}</h2><p class="eps-muted">Le seuil indicatif reste 4 séances valides et les 3 modalités. Aucune note définitive n’est produite dans cette version pilote.</p><div class="table-wrap"><table><caption>Le tiret indique une note non calculable, jamais un zéro automatique.</caption><thead><tr><th scope="col">Élève</th><th scope="col">Capital</th><th scope="col">Note /20</th><th scope="col">Séances</th></tr></thead><tbody>${students.map(s => {
    const result = evaluateStudent(db,cat,s.id);
    return `<tr><td>${esc(s.name)}</td><td>${result.capital}</td><td>${displayMark(result.grade)}</td><td>${result.n} · ${result.complete ? 'seuil indicatif atteint' : 'incomplet'}</td></tr>`;
  }).join('')}</tbody></table></div>${students.map(s => {
    const result = evaluateStudent(db,cat,s.id);
    return `<details><summary>Détail · ${esc(s.name)}</summary><p>Technique finale : ${displayMark(result.final)} · somme des coefficients : ${result.denominator}</p>${result.parts.map(p => `<p>${esc(p.mode)} : contribution protégée ${displayMark(p.session)} · gain de protection ${displayMark(p.protectionGain)} · valeurs brutes : technique ${displayMark(p.rawContinuous)}, relative ${displayMark(p.rawRelative)}, absolue ${displayMark(p.absolute)} · coefficient ${p.weight}</p>`).join('')}</details>`;
  }).join('')}</section>`;
  if (page === 4) html = `<section><h2>Sauvegarde locale</h2><p>Les données restent dans ce navigateur. Exporter régulièrement et avant de changer d’appareil ou d’adresse Web.</p>
    <button data-action="backup">Exporter JSON</button><label for="restore">Restaurer une sauvegarde JSON</label><input id="restore" type="file" accept=".json,application/json">
    <p class="eps-muted">La restauration remplace ce groupe après contrôle et confirmation. La sauvegarde existante est enregistrée localement jusqu’à la réussite de la transaction. Les anciennes sauvegardes v1 sont acceptées.</p>
    <button data-action="persist" class="secondary">Demander la conservation des données</button><p id="persist-status" role="status"></p>
    <p>Version ${TT_VERSION} · schéma ${TT_SCHEMA_VERSION} · référentiel V4</p><p>EPS Suite : intégration préparée, désactivée. Aucun relais ou échange automatique.</p></section>`;
  if (page === 5) html = `<section><h2>Installation et aide</h2><p>Sur ordinateur et Android : utiliser le bouton « Installer l’application » lorsqu’il est proposé, ou le menu d’installation du navigateur.</p><p>Sur iPhone et iPad : ouvrir cette adresse dans Safari, puis Partager → Sur l’écran d’accueil → Ajouter.</p><p>Ouvrir l’application une première fois en ligne et attendre « Hors connexion prêt ». Ensuite, les acquisitions, rencontres, évaluations et sauvegardes restent disponibles sans réseau.</p><p>Dans Élèves → Ajouter une liste, coller un nom complet par ligne, vérifier l’aperçu puis ajouter la sélection. Les homonymes peuvent être cochés explicitement.</p><p>Supprimer retire l’élève du groupe actif et conserve son historique. Élèves retirés → Restaurer permet de le retrouver. Terminer ou annuler une rencontre en brouillon avant de retirer un participant.</p><p>Les données sont propres à cet appareil et à ce navigateur. Utiliser Exporter JSON, puis Restaurer pour les transférer.</p><p><a href="./">Ouvrir la version Web</a></p><p>La version pilote reprend le groupe et les trois modalités de TT-PWA-v02. Le classement ATP cumulé, les classes multiples, les clôtures définitives et les échanges EPS Suite restent à réaliser.</p></section>`;
  $('main').innerHTML = html;
  if (page === 0) { renderListPreview(); meetingPackages($('main')) }
  if (page === 2) { meetingProgress(); if(db.draft?.mode==='Poules' && db.draft.poolEntry!=='ranking') manualPoolSection(); else if(['ATP','Montante-descendante'].includes(db.draft?.mode))meetingFiles(); }
}

async function startMeeting() {
  const mode = $('mode').value, weight = Number($('weight').value);
  assert(activeStudents(db).length >= 2, 'Ajouter au moins deux élèves au groupe actif.');
  if (mode === 'Poules' && $('pool-entry').value === 'ranking') {
    const playedOn = $('played-on').value;
    assert(playedOn && playedOn <= localDay(new Date()), 'Vérifier la date du tournoi.');
    const groups = parsePoolList($('pool-paste').value,activeStudents(db));
    await commit(next => {
      next.draft = {id:uid(),mode,weight,poolEntry:'ranking',playedOn,games:[],
        rows:activeStudents(next).map(s=>({
          studentId:s.id,status:'valid',pool:0,poolRank:0,...groups.get(s.id),
          ids:next.events.filter(e=>e.studentId===s.id && localDay(new Date(e.date))<=playedOn).map(e=>e.acquisitionId)
        }))};
    });
    return;
  }
  await commit(next => { next.draft = { id: uid(), mode, weight, games: [], rows: activeStudents(next).map((s,i) => ({
    studentId:s.id, status:'valid', rank:0, start:Math.floor(i/2)+1, end:0, position:0,
    pool:Math.floor(i/6)+1, matches:0, opponents:0, ids:acquiredIds(next,s.id)
  })) }; });
}
async function addGame() {
  const a=$('ga').value, b=$('gb').value, rawX=$('gx').value, rawY=$('gy').value, x=Number(rawX), y=Number(rawY);
  assert(a && b && a !== b && rawX !== '' && rawY !== '' && Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x !== y, 'Rencontre ou score invalide');
  const ra=db.draft.rows.find(r=>r.studentId===a), rb=db.draft.rows.find(r=>r.studentId===b);
  if (db.draft.mode === 'Poules') assert(ra.pool === rb.pool && !db.draft.games.some(g => (g.a === a && g.b === b) || (g.a === b && g.b === a)), 'Même poule et une seule rencontre par paire');
  await commit(next => next.draft.games.push({id:uid(),a,b,x,y}));
}
function downloadBackup() {
  const url=URL.createObjectURL(new Blob([JSON.stringify(makeBackup(db),null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=`tennis-de-table-eps-${new Date().toISOString().slice(0,10)}.backup.json`;
  document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
async function restore(file) {
  if (!file) return;
  assert(file.size <= 20 * 1024 * 1024, 'Sauvegarde trop volumineuse (20 Mo maximum)');
  const next=parseBackup(JSON.parse(await file.text()),cat);
  assertSharedHistory(db,next,true);
  for(const meeting of sharedMeetings(next).values()){
    if(meeting.session.poolLog)(await import("./pool-file.js")).validate(meeting.log);
    else await (await import("./meeting-file.js")).readMeeting(JSON.stringify(meeting.log),[],"tennis-de-table-eps");
  }
  if (!confirm(`Restaurer ${next.students.length} élèves, ${next.events.length} validations et ${next.sessions.length} séances ? Les données actuelles seront remplacées. Exporter d’abord pour les conserver.`)) return;
  await commit(d => { assertSharedHistory(d,next,true);for (const key of Object.keys(d)) delete d[key]; Object.assign(d,next); }); selected='';
  listPreview=null;listText='';listOpen=false;
}
async function action(button) {
  const name=button.dataset.action;
  if (name === 'light' || name === 'dark') { EPSTheme.set(name); return; }
  if (!db) return;
  if (name === 'finish-meeting') { await finishMeeting();return; }
  await saveDraftFields();
  if (name === 'nav') { page=Number(button.dataset.page); render(); return; }
  if (name === 'help') { page=5;render();return; }
  if(['export-shared','close-shared','withdraw-shared'].includes(name)){await handleSharedHistory(button,name);return;}
  if (name === 'preview-list') {
    listText=$('student-list').value;listOpen=true;
    listPreview={revision,entries:previewStudentList(listText,db.students)};renderListPreview();$('message').hidden=true;return;
  }
  if (name === 'cancel-list') { listPreview=null;renderListPreview();return; }
  if (name === 'apply-list') {
    assert(listPreview && listPreview.revision === revision,'Le groupe a changé. Vérifier à nouveau la liste avant l’ajout.');
    const entries=listPreview.entries.filter(entry=>entry.selected);assert(entries.length,'Sélectionner au moins une ligne.');
    await commit(next=>{for(const entry of entries)next.students.push({id:uid(),name:entry.name});});
    listPreview=null;listText='';listOpen=false;showNotice(`${entries.length} élève${entries.length>1?'s':''} ajouté${entries.length>1?'s':''} au groupe actif.`);
  }
  if (name === 'remove-student') {
    const id=button.dataset.id,student=db.students.find(item=>item.id===id);assert(student,'Élève introuvable');
    assert(!db.draft?.rows.some(row=>row.studentId===id),'Terminer ou annuler le brouillon de rencontre avant de supprimer cet élève de la liste.');
    if(!confirm(`Supprimer ${student.name} de la liste active ? Ses acquisitions et anciennes rencontres seront conservées. Il pourra être restauré dans « Élèves retirés ».`))return;
    await commit(next=>setStudentActive(next,id,false));if(selected===id)selected='';
    showNotice('Élève retiré du groupe actif. Son historique est conservé ; restauration possible dans « Élèves retirés ».');
  }
  if (name === 'restore-student') { await commit(next=>setStudentActive(next,button.dataset.id,true));showNotice('Élève restauré avec son historique.'); }
  if (name === 'demo') {
    if (db.students.length && !confirm('Ajouter quatre élèves fictifs au groupe existant ?')) return;
    await commit(next => { for (const name of ['Alex Démo','Camille Démo','Sacha Démo','Lou Démo']) next.students.push({id:uid(),name}); });
  }
  if (name === 'validate') {
    assert(activeStudents(db).some(student=>student.id===selected),'Choisir un élève actif'); const acquisitionId=button.dataset.id;
    if (!acquiredIds(db,selected).includes(acquisitionId)) await commit(next => next.events.push({id:uid(),studentId:selected,acquisitionId,date:new Date().toISOString(),referenceVersion:4}));
  }
  if (name === 'edit-ranking') await commit(next=>{
    const original=next.sessions.find(s=>s.id===button.dataset.id && s.cycle===next.cycle);
    assert(!next.draft && original?.poolEntry==='ranking','Correction indisponible');
    next.draft={...structuredClone(original),id:uid(),replaces:original.id};
  });
  if (name === 'start-meeting') await startMeeting();
  if (['add-game','remove-game'].includes(name) && (db.draft?.manual || db.draft?.poolLog)) throw Error('Rencontre partagée : conserver les matchs enregistrés');
  if (name === 'add-game') await addGame();
  if (name === 'remove-game') await commit(next=>next.draft.games.splice(Number(button.dataset.index),1));
  if (name === 'cancel-meeting' && confirm('Abandonner ce brouillon ? Les séances enregistrées sont conservées.')) await commit(next=>{next.draft=null;});
  if (name === 'backup') { downloadBackup(); return; }
  if (name === 'persist') {
    const granted=await navigator.storage?.persist?.(); $('persist-status').textContent=granted ? 'Conservation durable accordée par le navigateur. Garder aussi des exports JSON.' : 'Conservation durable non accordée. Conserver des exports JSON réguliers.'; return;
  }
  render();
}
document.addEventListener('click',event=>{const button=event.target.closest('[data-action]');if(button)action(button).catch(showError);});
document.addEventListener('submit',event=>{
  if (event.target.id !== 'add-student') return;event.preventDefault();
  const name=$('name').value.normalize('NFC').trim().replace(/\s+/gu,' ');if (!name) return;
  commit(next=>next.students.push({id:uid(),name})).then(render).catch(showError);
});
document.addEventListener('change',async event=>{
  const el=event.target;
  try {
    if (el.dataset.listIndex !== undefined && listPreview) {
      listPreview.entries[Number(el.dataset.listIndex)].selected=el.checked;
      $('import-summary').textContent=importSummary();document.querySelector('[data-action="apply-list"]').disabled=!listPreview.entries.some(entry=>entry.selected);
    }
    if (el.id === 'mode') $('pool-options').hidden=el.value!=='Poules';
    if (el.id === 'pool-entry') $('pool-paper').hidden=el.value!=='ranking';
    if (el.id === 'cycle') { assert(!db.draft,'Terminer le brouillon');await commit(next=>{next.cycle=Number(el.value);});render(); }
    if (el.id === 'student') { selected=el.value;render(); }
    if (el.id === 'level') { level=Number(el.value);render(); }
    if (el.id === 'restore') { await restore(el.files[0]);render(); }
    if(el.dataset.terminalSession!==undefined){await receiveSharedTerminal(el);return;}
    if (el.dataset.row !== undefined) {
      await saveDraftFields();
      if (el.dataset.field === 'status') render();
    }
  } catch(error) { showError(error); }
});
document.addEventListener('input',event=>{
  if(event.target.id==='student-list'){listText=event.target.value;listPreview=null;renderListPreview();}
  if(event.target.dataset.row!==undefined){
    if($('meeting-feedback'))$('meeting-feedback').hidden=true;
    event.target.removeAttribute('aria-invalid');saveDraftFields().catch(showError);
  }
});
document.addEventListener('toggle',event=>{if(event.target.id==='list-import')listOpen=event.target.open;},true);
async function boot() {
  try {
    const response=await fetch('./catalog.json');if(!response.ok)throw new Error('Catalogue indisponible');cat=await response.json();
    assert(cat.length === 60 && cat.reduce((sum,c)=>sum+c.points,0) === 100,'Référentiel incomplet');
    const record=await TTStore.load(cat);db=record.data;revision=record.revision;saved(record);render();
  } catch(error) {
    $('saved').textContent='Ouverture interrompue';showError(error);
    $('main').innerHTML='<section><h2>Ouverture impossible</h2><p>Les données existantes ont été conservées. Vérifier l’autorisation de stockage du navigateur puis recharger. Aucun groupe vide ne remplace des données illisibles.</p></section>';
  }
}
boot();

function meetingPackages(parent,format,open,local){
 if(location.origin!=='https://eps-lab.invalid')return
 const host=document.createElement('div')
 parent.append(host)
 Promise.all([import('./integration/eps-common/package-panel.mjs'),import('./decisions.js')])
  .then(([io,files])=>{if(host.isConnected)io.mountMeetings(host,{app:'tennis-de-table-eps',save:files.exportJSON,format,open,local})})
  .catch(e=>{host.textContent=e.message})
}

function sharedManualLog(io,current){
  const atp=current.mode==='ATP'
  const old=current.manual?.log||[]
  if(!atp){
   const payload=io.tables(current.id,current.rows.map(r=>({...r,position:r.position||0})))
   return io.appendMeeting(old,payload,'tennis-de-table-eps')
  }
  if(!old.length)throw Error('Recevoir le bilan initial de Tournois')
  const p=structuredClone(old.at(-1).payload),links=current.manual.links
  delete p.authorId;delete p.parentOperation;delete p.resolves
  if(current.games.length!==Object.keys(p.matches).length)throw Error('Liste de matchs modifiée')
  for(const g of current.games){
   const m=p.matches[g.id]
   if(!m||links[m.studentIds[0]]!==g.a||links[m.studentIds[1]]!==g.b)throw Error('Participants différents')
   m.score=[g.x,g.y]
  }
  for(const [remote,key] of Object.entries(links)){
   const r=current.rows.find(x=>x.studentId===key),result=p.results['r-'+remote]
   if(r.rank!==result.rank||r.matches!==result.matchCount||r.opponents!==Object.keys(p.atp.standings[remote].opponents).length)throw Error('Bilan local modifié')
  }
  return io.appendMeeting(old,p,'tennis-de-table-eps')
 }

function sharedHead(session){return (session.poolLog||session.manual?.log)?.at(-1)}
function sharedStatus(session){return sharedHead(session)?.payload.status}
function sameSharedContent(a,b){
 const stable=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x)
 const data=entry=>{const {status,authorId,parentOperation,resolves,...rest}=entry.payload;return rest}
 return stable(data(a))===stable(data(b))
}
async function currentSharedHistory(session){
 if(session.poolLog){const io=await import('./pool-file.js');return {log:io.fromDraft(session),mark:io.markPool,read:io.incoming,download:io.download,pool:true}}
 const io=await import('./meeting-file.js');return {log:sharedManualLog(io,session),mark:io.markMeeting,read:io.readMeeting,download:io.downloadMeeting,pool:false}
}
function saveSharedSessionLog(next,id,original,history,log){
 const record=next.sessions.find(s=>s.id===id)
 assert(record&&JSON.stringify(record)===JSON.stringify(original),'Seance modifiee. Recommencer.')
 if(history.pool)record.poolLog=log;else record.manual={...record.manual,log}
}
function historyExchangeHTML(session){
 const head=sharedHead(session);if(!head)return ''
 const status=head.payload.status
 const label={draft:'ouverte au partage',closed:'cloturee au partage',deleted:'retiree du partage'}[status]||status
 return '<p>Partage EPS : '+esc(label)+' · revision '+head.revision+'. Les donnees et notes locales restent conservees.</p>'+
 '<button data-action="export-shared" data-id="'+esc(session.id)+'">Exporter l’historique partage</button>'+
 (status==='draft'?'<button data-action="close-shared" data-id="'+esc(session.id)+'">Cloturer le partage</button>':'')+
 (status!=='deleted'?'<button class="secondary" data-action="withdraw-shared" data-id="'+esc(session.id)+'">Retirer du partage</button>':'')+
 '<label>Verifier une cloture ou un retrait recu<input type="file" accept=".json" data-terminal-session="'+esc(session.id)+'"></label>'
}
async function handleSharedHistory(button,name){
 const id=button.dataset.id,original=db.sessions.find(s=>s.id===id)
 assert(original&&sharedHead(original),'Historique introuvable')
 const history=await currentSharedHistory(original),before=sharedHead(original)
 const status=name==='close-shared'?'closed':name==='withdraw-shared'?'deleted':null
 if(status&&!confirm((status==='closed'?'Cloturer':'Retirer')+' cette rencontre dans les echanges EPS ? Les scores, acquisitions et evaluations locales restent conserves. Aucun envoi automatique.'))return
 const log=status?history.mark(history.log,status,'tennis-de-table-eps'):history.log
 if(log!== (original.poolLog||original.manual?.log))await commit(next=>saveSharedSessionLog(next,id,original,history,log))
 if(!status){history.download(log);showNotice('Historique prepare. Reception non confirmee.');return}
 render();showNotice('Etat partage enregistre. Exportez cet historique pour le transmettre.')
}
async function receiveSharedTerminal(input){
 const original=db.sessions.find(s=>s.id===input.dataset.terminalSession),file=input.files[0]
 input.value=''
 assert(original&&file&&file.size<=8000000,'Fichier ou seance incompatible')
 const history=await currentSharedHistory(original),persisted=original.poolLog||original.manual?.log
 assert(history.log===persisted,'Correction locale a exporter avant rapprochement')
 const log=history.read(await file.text(),persisted,'tennis-de-table-eps')
 if(!log){showNotice('Deja recu.');return}
 const head=log.at(-1),current=persisted.at(-1)
 assert(head.payload.status==='closed'||head.payload.status==='deleted','Ce fichier ne porte pas de cloture ou retrait.')
 assert(sameSharedContent(head,current),'Le fichier contient aussi des corrections sportives. Rapprochement explicite requis. Aucun score modifie.')
 if(!confirm('Enregistrer uniquement le nouvel etat de partage de la revision '+head.revision+' ? Donnees et notes locales conservees.'))return
 await commit(next=>saveSharedSessionLog(next,original.id,original,history,log))
 render();showNotice('Etat de partage recu. Aucun score modifie.')
}

function manualPoolSection(){
 const block=document.createElement('section')
 block.innerHTML='<h2>Poules · fichier de rencontre</h2><p>Vérifier les numéros avec Tournois. Le fichier ne contient pas les noms.</p><ol></ol><button type="button">Exporter les poules</button><label>Recevoir une correction<input type="file" accept=".json"></label><p role="status"></p>'
 const report=text=>{block.querySelector('[role=status]').textContent=text}
 for(const row of db.draft.rows){
  const li=document.createElement('li')
  li.textContent='Poule '+row.pool+' · '+studentName(row.studentId)
  block.querySelector('ol').append(li)
 }
 const original=db.draft.id
 const ready=async()=>{
  await saveDraftFields()
  if(db.draft?.id!==original)throw Error('Brouillon modifié')
  return import('./pool-file.js')
 }
 block.querySelector('button').onclick=async()=>{
  try{
   const io=await ready()
   const log=io.fromDraft(db.draft)
   if(log!==db.draft.poolLog)await commit(next=>{next.draft.poolLog=log})
   io.download(log)
   report('Fichier préparé. Réception non confirmée.')
  }catch(e){report(e.message)}
 }
 const input=block.querySelector('input')
 input.onchange=()=>receivePool(input.files[0])
 async function receivePool(file){
  try{
   if(!file||file.size>8000000)throw Error('Fichier incompatible')
   const text=await file.text(),io=await ready()
   const d=db.draft
   if(!d.poolLog||io.fromDraft(d)!==d.poolLog)throw Error('Exporter les scores locaux avant réception')
   const log=io.incoming(text,d.poolLog,'tennis-de-table-eps')
   if(!log)return report('Déjà reçu')
   const head=log.at(-1)
   if(head.payload.status!=='draft')throw Error('Cloture ou retrait recu : enregistrer la seance puis verifier son historique partage. Aucun score applique.')
   const changes=d.games.filter(g=>{const [x,y]=head.payload.matches[g.id].score;return x!==g.x||y!==g.y})
   if(!confirm('Appliquer la révision '+head.revision+' ?\n'+changes.map(g=>studentName(g.a)+' / '+studentName(g.b)+' : '+head.payload.matches[g.id].score.join(' – ')).join('\n')))return
   await commit(next=>{
    if(JSON.stringify(next.draft)!==JSON.stringify(d))throw Error('Brouillon modifié')
    for(const g of next.draft.games)[g.x,g.y]=head.payload.matches[g.id].score
    next.draft.poolLog=log
   })
   render()
   showNotice('Correction reçue et enregistrée')
  }catch(e){report(e.message)}finally{input.value=''}
 }
 $('main').prepend(block)
 meetingPackages(block,'poules',receivePool,async()=>{
  const io=await ready()
  if(db.draft.poolLog && io.fromDraft(db.draft)!==db.draft.poolLog)throw Error('Exporter les scores corrigés avant de les regrouper.')
  return db.draft.poolLog
 })
}

function meetingFiles(){
 const d=db.draft,mode=d.mode,atp=mode==='ATP'
 if(d.manual){
  const protectedFields=atp?'[data-row][data-field], [data-action="add-game"], [data-action="remove-game"]':'[data-row][data-field="status"]'
  for(const control of $('main').querySelectorAll(protectedFields))control.disabled=true
 }
 const box=document.createElement('section')
 box.innerHTML='<h2>Échange par fichier</h2><ol></ol><label>Recevoir le bilan<input type="file" accept=".json"></label><div></div><button type="button">Exporter le bilan</button><p role="status"></p>'
 const status=box.querySelector('p'),preview=box.querySelector('div'),input=box.querySelector('input')
 const notify=err=>{status.textContent=err.message}
 const button=(text,handler)=>{
  const b=document.createElement('button');b.type='button';b.textContent=text
  b.onclick=()=>Promise.resolve().then(handler).catch(notify);(text.startsWith('Corriger ')?box:preview).append(b)
 }
 for(const row of (atp?d.rows:[...d.rows].sort((a,b)=>a.studentId.localeCompare(b.studentId)))){
  const li=document.createElement('li');li.textContent=studentName(row.studentId)+' · '+row.studentId.slice(-6);box.querySelector('ol').append(li)
 }
 const ready=async()=>{
  await saveDraftFields()
  if(db.draft?.id!==d.id||db.draft.rows.some(r=>r.status!=='valid'))throw Error('Vérifier le brouillon et les présences')
  return import('./meeting-file.js')
 }
 function localLog(io,current){return sharedManualLog(io,current)}
 box.querySelector('button').onclick=async()=>{
  try{
   const io=await ready(),cur=db.draft,log=localLog(io,cur)
   if(log!==cur.manual?.log)await commit(next=>{next.draft.manual={...cur.manual,log}})
   io.downloadMeeting(log);status.textContent='Fichier préparé'
  }catch(e){notify(e)}
 }
 input.onchange=()=>receiveMeeting(input.files[0])
 async function receiveMeeting(file){
  preview.replaceChildren()
  try{
   if(!file||file.size>8000000)throw Error('Fichier incompatible')
   const text=await file.text(),io=await ready(),cur=structuredClone(db.draft),old=cur.manual?.log||[]
   const log=io.readMeeting(text,old,'tennis-de-table-eps')
   if(!log){status.textContent='Déjà reçu';return}
   const p=log.at(-1).payload,ids=(await import('./decisions.js')).playerOrder(p)
   if(p.status!=='draft')throw Error('Cloture ou retrait recu : verifier depuis l’historique de la seance. Aucun score applique.')
   if(p.format!==(atp?'atp':'montante-descendante')||ids.length!==cur.rows.length)throw Error('Format ou effectif différent')
   if(!old.length&&(!atp||cur.games.length||cur.rows.some(r=>r.rank||r.matches||r.opponents)))throw Error('Brouillon non vide ou non partagé')
   if(old.length&&localLog(io,cur)!==old)throw Error('Conserver la correction locale avant réception')
   const links={...cur.manual?.links}
   if(atp&&!old.length)ids.forEach((remote,i)=>{
    const label=document.createElement('label');label.textContent='Joueur '+(i+1)+' · '+remote.slice(-6)
    const select=document.createElement('select');select.add(new Option('À confirmer',''))
    for(const row of cur.rows)select.add(new Option(studentName(row.studentId)+' · '+row.studentId.slice(-6),row.studentId))
    select.onchange=()=>{links[remote]=select.value};label.append(select);preview.append(label)
   })
   status.textContent='Révision '+log.at(-1).revision+' à vérifier'
   button('Confirmer le bilan',async()=>{
    await ready()
    if(JSON.stringify(cur)!==JSON.stringify(db.draft))throw Error('Brouillon modifié')
    if(atp&&(ids.some(k=>!links[k])||new Set(Object.values(links)).size!==ids.length))throw Error('En attente — confirmer chaque joueur')
    if(atp&&!old.length)(await import('./decisions.js')).verifyNames(ids,links,cur.rows.map(r=>({id:r.studentId,name:studentName(r.studentId)})))
    const summary=ids.map((key,i)=>(i+1)+' · '+studentName(atp?links[key]:key)+' · rang '+p.results['r-'+key].rank)
    if(!confirm('Enregistrer ce bilan ?\n'+summary.join('\n')))return
    await commit(next=>{
     const draft=next.draft
     if(atp){
      if(old.length){
       if(draft.games.length!==Object.keys(p.matches).length)throw Error('Liste de matchs modifiee')
       draft.games=draft.games.map(g=>{const m=p.matches[g.id];if(!m||links[m.studentIds[0]]!==g.a||links[m.studentIds[1]]!==g.b)throw Error('Participants differents');return {...g,x:m.score[0],y:m.score[1]}})
      }else draft.games=Object.entries(p.matches).map(([id,m])=>({id,a:links[m.studentIds[0]],b:links[m.studentIds[1]],x:m.score[0],y:m.score[1]}))
     }
     for(const key of ids){
      const r=draft.rows.find(x=>x.studentId===(atp?links[key]:key))
      if(!r)throw Error('Identité inconnue')
      if(atp)Object.assign(r,{rank:p.results['r-'+key].rank,matches:p.results['r-'+key].matchCount,opponents:Object.keys(p.atp.standings[key].opponents).length})
      else Object.assign(r,{start:p.tables[key].initial,end:p.tables[key].final,position:p.tables[key].position})
     }
     draft.manual={links,log}
    })
    render();showNotice('Bilan enregistré')
   })
   button('Annuler la réception',()=>{preview.replaceChildren();status.textContent='Annulé'})
  }catch(e){notify(e)}finally{input.value=''}
 }
 if(atp&&d.manual)for(const game of d.games){
  button('Corriger '+studentName(game.a)+' / '+studentName(game.b),async()=>{
   const io=await ready(),value=prompt('Score dans le même ordre',game.x+'-'+game.y)
   if(value===null)return
   if(!/^\d{1,4}-\d{1,4}$/.test(value))throw Error('Score invalide')
   await commit(next=>{
    const g=next.draft.games.find(x=>x.id===game.id)
    ;[g.x,g.y]=value.split('-').map(Number)
    next.draft.manual.log=localLog(io,next.draft)
   })
   render();showNotice('Score corrigé')
  })
 }
 $('main').prepend(box)
 meetingPackages(box,atp?'atp':'montante-descendante',receiveMeeting,async()=>{
  const io=await ready(),current=db.draft
  if(current.manual?.log && localLog(io,current)!==current.manual.log)throw Error('Exporter le bilan corrigé avant de le regrouper.')
  return current.manual?.log
 })
}
