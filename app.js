'use strict';
let db, cat = [], revision = 0, page = 0, selected = '', level = 1, busy = false;
const $ = id => document.getElementById(id);
const uid = () => crypto.randomUUID();
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const statusLabels = { valid: 'Présent', absent: 'Absent', insufficient: 'Résultat insuffisant', dispensed: 'Dispensé' };
const studentName = id => db.students.find(s => s.id === id)?.name || id;
const displayMark = value => value === null ? '—' : value.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2});
function showError(error) { $('message').textContent = error.message || String(error); $('message').hidden = false; }
function saved(record) { $('saved').textContent = `Enregistré sur cet appareil · ${new Date(record.savedAt).toLocaleTimeString('fr-FR')}`; }
async function commit(change) {
  if (busy) throw new Error('Enregistrement en cours. Réessayer dans un instant.');
  busy = true; $('saved').textContent = 'Enregistrement…';
  try {
    const next = structuredClone(db); change(next); validateDatabase(next, cat);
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

function render() {
  if (!db) return;
  $('nav').innerHTML = ['Élèves','Acquisitions','Rencontres','Évaluations','Sauvegarde'].map((label,i) =>
    `<button data-action="nav" data-page="${i}" ${page === i ? 'aria-current="page"' : ''}>${label}</button>`).join('');
  let html = '';
  if (page === 0) html = `<section><h2>Élèves</h2><p class="eps-muted">Groupe local · les acquisitions sont conservées entre les trois cycles.</p>
    <label for="cycle">Cycle évalué</label><select id="cycle" ${db.draft ? 'disabled' : ''}>${[1,2,3].map(c => `<option value="${c}" ${db.cycle === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
    ${db.draft ? '<p class="eps-muted">Terminer ou annuler le brouillon de rencontre pour changer de cycle.</p>' : ''}
    <form id="add-student"><label for="name">Nom et prénom</label><input id="name" maxlength="200" autocomplete="off" required>
      <div class="actions"><button type="submit">Ajouter un élève</button><button type="button" class="secondary" data-action="demo">Ajouter quatre élèves fictifs</button></div></form>
    <p>${db.students.length} élève${db.students.length > 1 ? 's' : ''}</p><ul class="list">${db.students.map(s => `<li>${esc(s.name)}</li>`).join('')}</ul></section>`;
  if (page === 1) html = `<section><h2>Acquisitions V4</h2><div class="fields"><label>Élève<select id="student"><option value="">Choisir un élève</option>${db.students.map(s => `<option value="${esc(s.id)}" ${selected === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
    <label>Niveau<select id="level">${[1,2,3].map(n => `<option value="${n}" ${level === n ? 'selected' : ''}>Niveau ${n}</option>`).join('')}</select></label></div>
    <p class="eps-muted">Protocole P1 : distribution non conforme rejouée, série consécutive remise à zéro en cas de faute. Zones matérialisées et adaptation pour les gauchers. Critères V4 expérimentaux.</p>
    ${selected ? cat.filter(c => c.niveau === level).map(c => {
      const done = acquiredIds(db,selected).includes(c.id);
      return `<article class="acquisition"><span class="badge">${c.famille} · ${c.points} point${c.points > 1 ? 's' : ''}</span><h3>${c.id} · ${esc(c.titre)}</h3><p>${esc(c.critere)}</p><button data-action="validate" data-id="${c.id}" ${done ? 'disabled' : ''}>${done ? 'Acquis ✓' : `Valider ${c.id}`}</button></article>`;
    }).join('') : '<p>Choisir un élève pour consulter et valider ses acquisitions.</p>'}</section>`;
  if (page === 2) html = meetingHTML() + `<section><h2>Historique · cycle ${db.cycle}</h2>${db.sessions.filter(s => s.cycle === db.cycle).map(s =>
    `<details><summary>${esc(s.mode)} · ${new Date(s.date).toLocaleDateString('fr-FR')} · coefficient ${s.weight}</summary><ul class="list">${s.rows.map(r => `<li>${esc(studentName(r.studentId))} · ${statusLabels[r.status]} · rang ${r.rank || '—'}${r.matches !== undefined ? ` · ${r.matches} matchs` : ''}${r.start !== undefined ? ` · tables ${r.start} → ${r.end}` : ''}</li>`).join('')}</ul>${(s.games || []).map(g => `<p>${esc(studentName(g.a))} ${g.x} : ${g.y} ${esc(studentName(g.b))}</p>`).join('')}</details>`).join('') || '<p>Aucune séance enregistrée dans ce cycle.</p>'}</section>`;
  if (page === 3) html = `<section><h2>Notes provisoires · cycle ${db.cycle}</h2><p class="eps-muted">Le seuil indicatif reste 4 séances valides et les 3 modalités. Aucune note définitive n’est produite dans cette version pilote.</p><div class="table-wrap"><table><caption>Le tiret indique une note non calculable, jamais un zéro automatique.</caption><thead><tr><th scope="col">Élève</th><th scope="col">Capital</th><th scope="col">Note /20</th><th scope="col">Séances</th></tr></thead><tbody>${db.students.map(s => {
    const result = evaluateStudent(db,cat,s.id);
    return `<tr><td>${esc(s.name)}</td><td>${result.capital}</td><td>${displayMark(result.grade)}</td><td>${result.n} · ${result.complete ? 'seuil indicatif atteint' : 'incomplet'}</td></tr>`;
  }).join('')}</tbody></table></div>${db.students.map(s => {
    const result = evaluateStudent(db,cat,s.id);
    return `<details><summary>Détail · ${esc(s.name)}</summary><p>Technique finale : ${displayMark(result.final)} · somme des coefficients : ${result.denominator}</p>${result.parts.map(p => `<p>${esc(p.mode)} : contribution protégée ${displayMark(p.session)} · gain de protection ${displayMark(p.protectionGain)} · valeurs brutes : technique ${displayMark(p.rawContinuous)}, relative ${displayMark(p.rawRelative)}, absolue ${displayMark(p.absolute)} · coefficient ${p.weight}</p>`).join('')}</details>`;
  }).join('')}</section>`;
  if (page === 4) html = `<section><h2>Sauvegarde locale</h2><p>Les données restent dans ce navigateur. Exporter régulièrement et avant de changer d’appareil ou d’adresse Web.</p>
    <button data-action="backup">Exporter JSON</button><label for="restore">Restaurer une sauvegarde JSON</label><input id="restore" type="file" accept=".json,application/json">
    <p class="eps-muted">La restauration remplace ce groupe après contrôle et confirmation. La sauvegarde existante est enregistrée localement jusqu’à la réussite de la transaction. Les anciennes sauvegardes v1 sont acceptées.</p>
    <button data-action="persist" class="secondary">Demander la conservation des données</button><p id="persist-status" role="status"></p>
    <p>Version ${TT_VERSION} · schéma ${TT_SCHEMA_VERSION} · référentiel V4</p><p>EPS Suite : intégration préparée, désactivée. Aucun relais ou échange automatique.</p></section>`;
  if (page === 5) html = `<section><h2>Installation et aide</h2><p>Sur ordinateur et Android : utiliser le bouton « Installer l’application » lorsqu’il est proposé, ou le menu d’installation du navigateur.</p><p>Sur iPhone et iPad : ouvrir cette adresse dans Safari, puis Partager → Sur l’écran d’accueil → Ajouter.</p><p>Ouvrir l’application une première fois en ligne et attendre « Hors connexion prêt ». Ensuite, les acquisitions, rencontres, évaluations et sauvegardes restent disponibles sans réseau.</p><p>Les données sont propres à cet appareil et à ce navigateur. Utiliser Exporter JSON, puis Restaurer pour les transférer.</p><p><a href="./">Ouvrir la version Web</a></p><p>La version pilote reprend le groupe et les trois modalités de TT-PWA-v02. Le classement ATP cumulé, les classes multiples, les clôtures définitives et les échanges EPS Suite restent à réaliser.</p></section>`;
  $('main').innerHTML = html;
}

async function startMeeting() {
  const mode = $('mode').value, weight = Number($('weight').value);
  await commit(next => { next.draft = { mode, weight, games: [], rows: next.students.map((s,i) => ({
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
}
async function action(button) {
  const name=button.dataset.action;
  if (name === 'light' || name === 'dark') { EPSTheme.set(name); return; }
  if (!db) return;
  if (name === 'nav') { page=Number(button.dataset.page); render(); return; }
  if (name === 'help') { page=5;render();return; }
  if (name === 'demo') {
    if (db.students.length && !confirm('Ajouter quatre élèves fictifs au groupe existant ?')) return;
    await commit(next => { for (const name of ['Alex Démo','Camille Démo','Sacha Démo','Lou Démo']) next.students.push({id:uid(),name}); });
  }
  if (name === 'validate') {
    assert(selected,'Choisir un élève'); const acquisitionId=button.dataset.id;
    if (!acquiredIds(db,selected).includes(acquisitionId)) await commit(next => next.events.push({id:uid(),studentId:selected,acquisitionId,date:new Date().toISOString(),referenceVersion:4}));
  }
  if (name === 'start-meeting') await startMeeting();
  if (name === 'add-game') await addGame();
  if (name === 'remove-game') await commit(next=>next.draft.games.splice(Number(button.dataset.index),1));
  if (name === 'cancel-meeting' && confirm('Abandonner ce brouillon ? Les séances enregistrées sont conservées.')) await commit(next=>{next.draft=null;});
  if (name === 'finish-meeting') await commit(next=>{next.sessions.push(finalizeMeeting(next.draft,next.cycle,uid(),new Date().toISOString()));next.draft=null;});
  if (name === 'backup') { downloadBackup(); return; }
  if (name === 'persist') {
    const granted=await navigator.storage?.persist?.(); $('persist-status').textContent=granted ? 'Conservation durable accordée par le navigateur. Garder aussi des exports JSON.' : 'Conservation durable non accordée. Conserver des exports JSON réguliers.'; return;
  }
  render();
}
document.addEventListener('click',event=>{const button=event.target.closest('[data-action]');if(button)action(button).catch(showError);});
document.addEventListener('submit',event=>{
  if (event.target.id !== 'add-student') return;event.preventDefault();
  const name=$('name').value.trim();if (!name) return;
  commit(next=>next.students.push({id:uid(),name})).then(render).catch(showError);
});
document.addEventListener('change',async event=>{
  const el=event.target;
  try {
    if (el.id === 'cycle') { assert(!db.draft,'Terminer le brouillon');await commit(next=>{next.cycle=Number(el.value);});render(); }
    if (el.id === 'student') { selected=el.value;render(); }
    if (el.id === 'level') { level=Number(el.value);render(); }
    if (el.id === 'restore') { await restore(el.files[0]);render(); }
    if (el.dataset.row !== undefined) {
      const index=Number(el.dataset.row), field=el.dataset.field, value=field === 'status' ? el.value : Number(el.value);
      await commit(next=>{next.draft.rows[index][field]=value;});
      if (field === 'status') render();
    }
  } catch(error) { showError(error); }
});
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
