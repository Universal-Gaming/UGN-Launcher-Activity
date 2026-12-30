import { DiscordSDK } from '@discord/embedded-app-sdk';
const id='1587945360205152270';
const $=s=>document.getElementById(s);
const embedded=window.parent!==window || new URLSearchParams(location.search).has('frame_id');
const status=(name,value,kind='')=>{const el=$(name);el.textContent=value;el.className=kind};
async function check(){
  try{
    const response=await fetch('./health.json',{cache:'no-store',signal:AbortSignal.timeout(9000)});
    if(!response.ok || (await response.json()).app!==id) throw Error();
    status('origin','Connected','ok');
  }catch{status('origin','Check failed','bad')}
}
async function connect(){
  if(!embedded){status('discord','Open inside Discord');return}
  try{
    const sdk=new DiscordSDK(id);
    const timeout=setTimeout(()=>status('discord','Waiting for Discord','bad'),12000);
    await sdk.ready();
    clearTimeout(timeout);
    status('discord','Connected','ok');
    $('message').textContent='Discord is connected. The game client is still in development.';
  }catch{status('discord','Connection failed','bad')}
}
$('retry').onclick=()=>location.reload();
check();connect();
