// The recipe stores local provisional edits separately from confirmed EPS Suite heads.
export async function openRecipeOutbox(scope) {
  const request = indexedDB.open('tennis-de-table-eps:recipe:'+new URL(scope).pathname,1);
  request.onupgradeneeded = () => {
    const edits = request.result.createObjectStore('edits',{keyPath:'eventId'});
    edits.createIndex('parent',['entityId','payload.parentOperation'],{unique:true});
    request.result.createObjectStore('pending',{autoIncrement:true}).createIndex('operation','eventId',{unique:true});
  };
  const db = await new Promise((resolve,reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  db.onversionchange = () => db.close();
  function transaction(names,mode,work) {
    return new Promise((resolve,reject) => {
      const tx = db.transaction(names,mode);
      let result;
      tx.oncomplete = () => resolve(result?.result);
      tx.onabort = () => reject(tx.error || Error('Transaction interrompue'));
      try { result = work(tx); } catch (error) { tx.abort(); reject(error); }
    });
  }
  return {
    close: () => db.close(),
    async saveCorrection(operation) {
      if (operation.sourceApp !== 'tennis-de-table-eps' || operation.resource !== 'individual-tournament' ||
          operation.payload.profile !== 'eps.table-tennis-meeting.v1' || !operation.payload.parentOperation ||
          operation.revision !== operation.baseRevision+1) throw Error('Correction de recette attendue.');
      await transaction(['edits','pending'],'readwrite',tx => {
        tx.objectStore('edits').add(operation);
        tx.objectStore('pending').add(operation);
      });
    },
    readEdit: id => transaction('edits','readonly',tx => tx.objectStore('edits').get(id)),
    pending: () => transaction('pending','readonly',tx => tx.objectStore('pending').getAll()),
    async flush(publish) {
      for (const operation of await this.pending()) {
        const receipt = await publish(operation);
        if (receipt?.record?.envelope?.eventId !== operation.eventId ||
            receipt.record.envelope.sourceApp !== operation.sourceApp ||
            receipt.record.envelope.revision !== operation.revision) throw Error('Accusé de réception incohérent.');
        await transaction('pending','readwrite',tx => {
          const store = tx.objectStore('pending');
          const key = store.index('operation').getKey(operation.eventId);
          key.onsuccess = () => { if (key.result !== undefined) store.delete(key.result); };
        });
      }
    }
  };
}
