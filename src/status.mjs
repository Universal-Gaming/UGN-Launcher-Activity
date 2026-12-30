import {connectLauncher} from './client.mjs';
const host=new TextEncoder().encode('play.universalgaming.us');
// Java status handshake, protocol -1 for discovery. Never sends a player login.
const hello=[0,255,255,255,255,15,host.length,...host,99,221,1];
export const request=Uint8Array.of(hello.length,...hello,1,0);
function read(a,i){
  let n=0;
  for(let s=0;s<28;s+=7){
    if(i>=a.length)return;
    const b=a[i++];n+=(b&127)<<s;
    if(!(b&128))return [n,i];
  }
  throw Error('Packet size');
}
export function parse(a){
  const frame=read(a,0);if(!frame)return;
  const [len,pos]=frame;
  if(len>1048576||len<3)throw Error('Frame length');
  if(a.length<len+pos)return;
  if(a[pos]!==0)throw Error('Response ID');
  const [size,start]=read(a,pos+1)||[];
  if(start+size!==len+pos)throw Error('String length');
  const info=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(a.subarray(start,start+size)));
  if(typeof info.version?.name!=='string'||!Number.isInteger(info.players?.online)||info.players.online<0)throw Error('Status format');
  return info.players.online;
}
export async function queryServer(token,connect=connectLauncher){
  let channel,timer,done=false;
  const buf=new Uint8Array(1048580);
  let length=0;
  try{
    return await new Promise((resolve,reject)=>{
      const fail=()=>reject(Error('No server response'));
      connect(token,chunk=>{
        if(done)return;
        try{
          buf.set(chunk,length);length+=chunk.length;
          const n=parse(buf.subarray(0,length));
          if(n!==undefined)resolve(n);
        }catch{fail()}
      },fail).then(c=>{
        if(done){c.close();return}
        channel=c;
        timer=setTimeout(fail,9000);
        c.send(request);
      }).catch(reject);
    });
  }finally{done=true;clearTimeout(timer);channel?.close()}
}
