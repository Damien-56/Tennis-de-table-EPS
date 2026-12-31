import {mount} from './pool.js';
mount('tennis-de-table-eps',{
  inspect(){},
  async capture(){
    await saveDraftFields();
    const m=db.draft||db.sessions.at(-1);
    if(m?.mode!=='Poules'||m.poolEntry==='ranking'||new Set(m.rows.filter(x=>x.status==='valid').map(x=>x.pool)).size!==1)throw Error('Ouvrir une seule poule match par match');
    if(!confirm('Partager cette poule avec les identifiants locaux confirmés, sans les noms ni les évaluations ?'))throw Error('Partage annulé');
    return {...structuredClone(m),closed:!db.draft};
  },
  async apply(head){
    await draftSavePromise;
    if(!confirm('Remplacer les scores du brouillon correspondant par ceux de la révision '+head.revision+' ?'))throw Error('Report annulé');
    await commit(next=>{
      const d=next.draft, matches=head.payload.matches;
      if(d?.id!==head.entityId||d.mode!=='Poules'||d.games.length!==Object.keys(matches).length)throw Error('Aucun brouillon correspondant · rapprochement requis');
      for(const g of d.games){
        const m=matches[g.id];
        if(!m||m.studentIds[0]!==g.a||m.studentIds[1]!==g.b)throw Error('Identité de match différente');
        [g.x,g.y]=m.score;
      }
    });render();
  }
});

// The native draft remains local. Edit in place before the first shared revision.
function enableDraftCorrection(){
  if(!db?.draft||db.draft.mode!=='Poules')return;
  for(const remove of document.querySelectorAll('[data-action="remove-game"]')){
    if(remove.parentElement.querySelector('[data-edit-score]'))continue;
    const game=db.draft.games[Number(remove.dataset.index)];
    if(!game)continue;
    const edit=document.createElement('button');
    edit.type='button';edit.dataset.editScore=game.id;edit.textContent='Corriger le score';
    edit.onclick=async()=>{
      try{
        const shared=JSON.parse(localStorage.getItem('eps.poules.recette.v1.tennis-de-table-eps')||'{}');
        if(shared.events?.some(e=>e.entityId===db.draft.id))throw Error('Utiliser Poule partagée, puis Reporter dans le brouillon TT.');
        const input=prompt('Score A – B (ex. 11-8)',game.x+'-'+game.y);
        if(input===null)return;
        const parts=input.match(/^\s*(\d{1,4})\s*[-:–]\s*(\d{1,4})\s*$/);
        if(!parts||Number(parts[1])===Number(parts[2]))throw Error('Score invalide');
        await saveDraftFields();
        await commit(next=>{
          const g=next.draft.games.find(row=>row.id===game.id);
          if(!g)throw Error('Match introuvable');
          g.x=Number(parts[1]);g.y=Number(parts[2]);
        });
        render();showNotice('Score corrigé sans changer le match.');
      }catch(error){showError(error)}
    };
    remove.before(edit);
  }
}
new MutationObserver(enableDraftCorrection).observe(document.getElementById('main'),{childList:true,subtree:true});
enableDraftCorrection();

