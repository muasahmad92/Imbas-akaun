// Each revision and its data change commit in the same IndexedDB transaction.
// A tab with stale history may never overwrite or clear a newer revision.
function openHistory(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('imbas-akaun',1);
  request.onupgradeneeded=()=>{
   request.result.createObjectStore('records',{keyPath:'id'});
   request.result.createObjectStore('meta');
  };
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('blocked'));
  request.onsuccess=()=>{
   const db=request.result;
   db.onversionchange=()=>db.close();
   resolve(db);
  };
 });
}
function transaction(db,expected,run){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['records','meta'],'readwrite',{durability:'strict'});
  const meta=tx.objectStore('meta'),records=tx.objectStore('records');
  let failure,result={};
  tx.oncomplete=()=>resolve(result);
  tx.onabort=()=>reject(failure||tx.error||Error('abort'));
  const check=meta.get('version');
  check.onsuccess=()=>{
   const version=check.result||0;
   if(expected!==null && expected!==version){
    failure=Error('conflict');
    tx.abort();
    return;
   }
   try{
    result.version=version;
    run(records,result,()=>{
     result.version=version+1;
     meta.put(result.version,'version');
    });
   }catch(error){failure=error;tx.abort()}
  };
 });
}
async function restoreHistory(){
 const db=await openHistory();
 const legacy=JSON.parse(sessionStorage.getItem('imbas-v1')||'[]');
 const result=await transaction(db,null,(store,result,bump)=>{
  const all=store.getAll();
  all.onsuccess=()=>{
   const rows=all.result;
   let id=rows.length?rows[rows.length-1].id:0;
   if(legacy.length){
    const known=new Set(rows.map(r=>accountKey(r.code)));
    for(const record of legacy.slice().reverse()){
     if(known.has(accountKey(record.code)))continue;
     const row={...record,id:++id};
     store.add(row);
     rows.push(row);
    }
    bump();
   }
   result.rows=rows.reverse();
   result.lastId=id;
  };
 });
 if(legacy.length)sessionStorage.removeItem('imbas-v1');
 return {...result,db};
}
function storeChange(db,expected,action,row){
 // Capture text as it was at the time of this edit, even during fast typing.
 const snapshot=row && {...row};
 return transaction(db,expected,(store,result,bump)=>{
  if(action==='clear')store.clear();
  else if(action==='remove')store.delete(snapshot.id);
  else if(action==='add')store.add(snapshot);
  else if(action==='edit')store.put(snapshot);
  else throw Error('unknown action');
  bump();
 });
}
