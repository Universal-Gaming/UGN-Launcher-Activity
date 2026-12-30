// Call only with a Discord OAuth access token for the UGN Launcher application.
// Returns a binary transport. The client is responsible for Minecraft login and encryption.
export async function connectLauncher(accessToken,onBytes,onClose){
  if(!accessToken || typeof onBytes!=='function')throw Error('Discord token and receive handler required');
  const embedded=location.hostname==='1587945360205152270.discordsays.com';
  if(!embedded && location.origin!=='https://activity.launcher.universalgaming.us')throw Error('Invalid launcher origin');
  const base=embedded?location.origin+'/.proxy/api':'https://api.launcher.universalgaming.us';
  const url=embedded?'wss://'+location.host+'/.proxy/gateway':'wss://gateway.launcher.universalgaming.us';
  const r=await fetch(base+'/v1/tickets',{method:'POST',headers:{Authorization:'Bearer '+accessToken},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(9000)});
  if(!r.ok)throw Error('Launcher authorization failed ('+r.status+')');
  const {ticket}=await r.json();
  if(typeof ticket!=='string'||!ticket)throw Error('Missing gateway ticket');
  return new Promise((resolve,reject)=>{
    const ws=new WebSocket(url+'/v1/connect');
    let ready=false;
    ws.binaryType='arraybuffer';
    const timer=setTimeout(()=>{ws.close();reject(Error('Gateway timeout'))},12000);
    ws.onopen=()=>ws.send(ticket);
    ws.onclose=e=>{
      clearTimeout(timer);
      if(!ready)reject(Error('Gateway refused connection ('+e.code+')'));
      else onClose?.(e.code);
    };
    ws.onmessage=e=>{
      if(!ready){
        if(e.data!=='ready'){ws.close();return}
        ready=true;clearTimeout(timer);
        resolve({
          send(bytes){
            if(!(bytes instanceof Uint8Array))throw TypeError('Uint8Array required');
            if(ws.readyState!==WebSocket.OPEN||ws.bufferedAmount+bytes.length>1048576)throw Error('Gateway busy or closed');
            for(let n=0;n<bytes.length;n+=65536)ws.send(bytes.subarray(n,n+65536));
          },
          close(){ws.close(1000)}
        });
      }else if(e.data instanceof ArrayBuffer)onBytes(new Uint8Array(e.data));
      else ws.close();
    };
  });
}
