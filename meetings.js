'use strict';
function meetingFieldIssues(draft) {
  if (!draft || draft.mode !== 'Montante-descendante') return [];
  const issues = [];
  for (const [row, result] of draft.rows.entries()) {
    if (result.status !== 'valid') continue;
    for (const [field, label] of [['start','table de départ'],['end','table finale'],['position','position finale (1 ou 2)']]) {
      if (field === 'position' && (result[field] === undefined || result[field] === 0)) continue;
      if (!Number.isInteger(result[field]) || result[field] < 1 || (field === 'position' && result[field] > 2)) issues.push({row,field,label});
    }
  }
  return issues;
}
function finalizeMeeting(draft, cycle, id, date) {
  const d = structuredClone(draft);
  if (!d || !['Montante-descendante', 'Poules', 'ATP'].includes(d.mode)) throw new Error('Modalité invalide');
  if (!Number.isFinite(d.weight) || d.weight < 1 || d.weight > 2) throw new Error('Coefficient entre 1 et 2');
  const active = d.rows.filter(r => r.status === 'valid');
  if (!d.rows.length) throw new Error('Ajouter des élèves avant la séance');
  if (d.games.some(g => !active.some(r => r.studentId === g.a) || !active.some(r => r.studentId === g.b))) {
    throw new Error('Retirer les matchs des élèves absents, dispensés ou insuffisants');
  }
  if (d.mode === 'Montante-descendante') {
    if (meetingFieldIssues(d).length) {
      throw new Error('Renseigner les tables ; la position finale est facultative (1 ou 2 si renseignée)');
    }
    const tiedTables = new Set(active.filter(r => !r.position).map(r => r.end));
    for (const r of active) r.rank = 1 + active.filter(o => o.end < r.end || (o.end === r.end && !tiedTables.has(r.end) && o.position < r.position)).length;
  } else if (d.mode === 'Poules') {
    if (active.some(r => !Number.isInteger(r.pool) || r.pool < 1)) throw new Error('Poule invalide');
    const seenPairs = new Set();
    for (const game of d.games) {
      const a = active.find(r => r.studentId === game.a), b = active.find(r => r.studentId === game.b);
      const key = [game.a,game.b].sort().join(':');
      if (a.pool !== b.pool || seenPairs.has(key)) throw new Error('Même poule et une seule rencontre par paire');
      seenPairs.add(key);
    }
    for (const r of active) {
      const peers = active.filter(o => o.pool === r.pool && o !== r);
      const games = d.games.filter(g => g.a === r.studentId || g.b === r.studentId);
      if (!peers.length || games.length !== peers.length) throw new Error('Compléter toutes les rencontres de chaque poule');
      r.matches = games.length;
      r.wins = games.filter(g => g.a === r.studentId ? g.x > g.y : g.y > g.x).length;
      r.diff = games.reduce((sum,g) => sum + (g.a === r.studentId ? g.x - g.y : g.y - g.x), 0);
    }
    for (const r of active) r.rank = 1 + active.filter(o => o.pool < r.pool ||
      (o.pool === r.pool && (o.wins > r.wins || (o.wins === r.wins && o.diff > r.diff)))).length;
  } else {
    for (const r of active) {
      const games = d.games.filter(g => g.a === r.studentId || g.b === r.studentId);
      if (d.games.length) {
        r.matches = games.length;
        r.opponents = new Set(games.map(g => g.a === r.studentId ? g.b : g.a)).size;
      }
      if (![r.rank,r.matches,r.opponents].every(Number.isInteger) || r.rank < 1 || r.rank > active.length ||
          r.matches < 0 || r.opponents < 0 || r.opponents > Math.min(r.matches, active.length - 1)) throw new Error('Bilan ATP invalide');
      if (r.matches < 4 || r.opponents < 3) r.status = 'insufficient';
    }
  }
  return { id, cycle, date, mode: d.mode, weight: d.weight, rows: d.rows, games: d.games };
}

function meetingHTML() {
  const d = db.draft;
  if (!d) return `<section><h2>Nouvelle rencontre</h2>
    <label for="mode">Modalité</label><select id="mode">${TT_MODES.map(m => `<option>${m}</option>`).join('')}</select>
    <label for="weight">Coefficient</label><input id="weight" type="number" min="1" max="2" step="0.1" value="1">
    <button data-action="start-meeting" ${!activeStudents(db).length ? 'disabled' : ''}>Préparer la séance</button>
    <p class="eps-muted">${activeStudents(db).length ? 'Le brouillon est enregistré sur cet appareil.' : 'Ajouter des élèves actifs pour préparer une séance.'}</p></section>`;
  const number = (i, key, title, min = 1) => `<label>${title}<input data-row="${i}" data-field="${key}" aria-label="${title} · ${esc(studentName(d.rows[i].studentId))}" type="number" min="${min}" ${key === 'position' ? 'max="2"' : ''} step="1" ${d.mode === 'Montante-descendante' && key !== 'position' ? 'required' : ''} value="${d.rows[i][key] || ''}" placeholder="${key === 'position' ? 'Facultative' : 'À renseigner'}">${key === 'position' ? '<small>Facultative · 1 = premier, 2 = second</small>' : ''}</label>`;
  const options = d.rows.filter(r => r.status === 'valid').map(r => `<option value="${esc(r.studentId)}">${esc(studentName(r.studentId))}</option>`).join('');
  return `<section><h2>${esc(d.mode)}</h2><p>Cycle ${db.cycle} · coefficient ${d.weight} · brouillon enregistré</p>
    ${d.mode === 'Montante-descendante' ? '<p>Renseigner la table de départ et la table finale de chaque élève présent. Table 1 : table la plus haute. La position finale est facultative : 1 = premier à cette table, 2 = second. Si une position manque à une table, ses élèves sont ex æquo.</p><p id="meeting-progress" role="status"></p>' : ''}
    ${d.mode === 'ATP' ? '<p class="eps-muted">Saisir le rang sportif de votre classement ATP. Le capital ATP cumulé n’est pas calculé dans cette version. Sans matchs détaillés, saisir les compteurs du bilan.</p>' : ''}
    ${d.rows.map((r,i) => `<fieldset><legend>${esc(studentName(r.studentId))}</legend>
      <label>Présence<select data-row="${i}" data-field="status" aria-label="Présence · ${esc(studentName(r.studentId))}">
      ${Object.entries(statusLabels).map(([v,t]) => `<option value="${v}" ${r.status === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      ${r.status !== 'valid' ? '' : `<div class="fields">${d.mode === 'Montante-descendante'
        ? number(i,'start','Table de départ') + number(i,'end','Table finale') + number(i,'position','Position finale')
        : d.mode === 'Poules' ? number(i,'pool','Poule')
        : number(i,'rank','Rang final') + number(i,'matches','Matchs',0) + number(i,'opponents','Adversaires distincts',0)}</div>`}</fieldset>`).join('')}
    ${d.mode === 'Montante-descendante' ? '' : `<h3>Matchs ${d.mode === 'ATP' ? '(facultatifs si bilan saisi)' : ''}</h3><div class="fields">
      <label>Joueur A<select id="ga">${options}</select></label><label>Score A<input id="gx" type="number" min="0"></label>
      <label>Joueur B<select id="gb">${options}</select></label><label>Score B<input id="gy" type="number" min="0"></label></div>
      <button data-action="add-game">Ajouter le match</button><ul>${d.games.map((g,i) => `<li>${esc(studentName(g.a))} ${g.x} : ${g.y} ${esc(studentName(g.b))} <button class="secondary" data-action="remove-game" data-index="${i}">Retirer le match ${i+1}</button></li>`).join('')}</ul>`}
    <div id="meeting-feedback" class="eps-feedback" data-state="error" role="alert" tabindex="-1" hidden></div>
    <div class="actions"><button data-action="finish-meeting">Enregistrer la séance</button><button class="secondary" data-action="cancel-meeting">Annuler le brouillon</button></div></section>`;
}
if (typeof module !== 'undefined') module.exports = { finalizeMeeting, meetingFieldIssues };
