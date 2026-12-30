// Only a random request ID, Discord account ID and short deadline are retained.
// The gateway independently requires a fresh signed ticket for that account.
const key='ugn.pending.v3';
const stores=['localStorage','sessionStorage'];
const lifetime=150000;
export function previous(user){
  let result;
  for(const name of stores){
    try{
      const store=globalThis[name],raw=store.getItem(key);
      if(!raw)continue;
      const a=JSON.parse(raw);
      if(!Number.isFinite(a?.until)||a.until<=Date.now()||a.until>Date.now()+lifetime||
          !/^[0-9a-f]{64}$/.test(a.id)||!/^\d{16,20}$/.test(a.user)){
        store.removeItem(key);continue;
      }
      if((user===undefined||a.user===user)&&(!result||a.until>result.until))result=a;
    }catch{}
  }
  return result;
}
export function remember(user,id){
  const value=JSON.stringify({user,id,until:Date.now()+lifetime});
  for(const name of stores)try{globalThis[name].setItem(key,value)}catch{}
}
export function forget(id){
  for(const name of stores)try{
    const store=globalThis[name];
    if(JSON.parse(store.getItem(key))?.id===id)store.removeItem(key);
  }catch{}
}
