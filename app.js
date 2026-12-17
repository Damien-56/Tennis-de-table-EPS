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
    const session=finalizeMeeting(db.draft,db.cycle,db.draft.id,date.toISOString());
    if (session.poolEntry==='ranking' && !session.replaces &&
        db.sessions.some(s=>s.mode==='Poules' && s.cycle===db.cycle && localDay(new Date(s.date))===session.playedOn) &&
        !confirm('Une séance de poules existe déjà ce jour-là. Ajouter une autre séance distincte ?')) return;
    await commit(next=>{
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
    `<details><summary>${esc(s.mode)} · ${new Date(s.date).toLocaleDateString('fr-FR')} · coefficient ${s.weight}</summary><ul class="list">${s.rows.map(r => `<li>${esc(studentName(r.studentId))} · ${statusLabels[r.status]} · rang ${r.rank || '—'}${r.matches !== undefined ? ` · ${r.matches} matchs` : ''}${r.start !== undefined ? ` · tables ${r.start} → ${r.end}` : ''}</li>`).join('')}</ul>${(s.games || []).map(g => `<p>${esc(studentName(g.a))} ${g.x} : ${g.y} ${esc(studentName(g.b))}</p>`).join('')}</details>`).join('') || '<p>Aucune séance enregistrée dans ce cycle.</p>'}</section>`;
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
  if (page === 0) renderListPreview();
  if (page === 2) meetingProgress();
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
  if (!confirm(`Restaurer ${next.students.length} élèves, ${next.events.length} validations et ${next.sessions.length} séances ? Les données actuelles seront remplacées. Exporter d’abord pour les conserver.`)) return;
  await commit(d => { for (const key of Object.keys(d)) delete d[key]; Object.assign(d,next); }); selected='';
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
