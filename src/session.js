import {swing} from './workbench.mjs';
import {bag} from './bag.js';
import {viewport} from './view.js';
const el=id=>document.getElementById(id);
import {controls} from './controls.mjs';
import {remember as record,forget,previous} from './recovery.mjs';
export async function join(token,sdk,user,prior){
 const id=prior?.id||Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
 let kitReady=false,verifiedName='',joined=false,ack=!!prior,attempts=0,retry;
 function remember(){record(user,id)}

 const panel=el('session'),note=el('note'),canvas=el('world');
 const abort=new AbortController(),listen=(node,k,fn)=>node.addEventListener(k,fn,{signal:abort.signal});
 const text=s=>note.textContent=s;
 let ws,display,timer,yaw=0,pitch=0,closed=false,playing=false,expired=false;
 panel.hidden=false;el('menu').hidden=true;el('ready').hidden=true;el('authbox').hidden=true;
 el('pad').hidden=true;el('hud').textContent='';el('again').hidden=true;
 text(prior?'Restoring your Microsoft sign-in…':'Requesting a private UGN session…');
 const send=m=>{if(ws?.readyState===1&&ws.bufferedAmount<32768)ws.send(JSON.stringify(m))};
 const action=action=>send({action});
 const problem=el('problem');
 problem.hidden=true;
 function finish(msg,preserve=false,dismiss=false){
   if(closed)return;closed=true;clearTimeout(retry);
   if(preserve)remember();else{forget(id);action('cancel')}
   abort.abort();clearInterval(timer);clearTimeout(expired);input.reset();pack.clear();el('strike').textContent='Attack';
   ws?.close();display?.close();el('mscode').textContent='';
   for(const name of ['transfer','authbox','again','ready','pad'])el(name).hidden=true;
   el('hud').textContent='';
   const back=()=>{
     panel.hidden=true;el('menu').hidden=false;problem.hidden=true;
     el('leave').onclick=null;el('back').onclick=null;el('leave').textContent='Disconnect';
   };
   if(dismiss)back();
   else{
     text('Launcher · Sign-in status');
     el('failure').textContent=msg;problem.hidden=false;
     el('leave').textContent='Close';el('leave').onclick=back;el('back').onclick=back;
   }
   el('message').textContent=msg;el('play').disabled=false;
   el('play').textContent=previous(user)?'Resume Microsoft sign-in':'Sign in with Microsoft & play';
 }
 listen(window,'pagehide',e=>{
   if(e.persisted)window.addEventListener('pageshow',()=>location.reload(),{once:true});
   finish('Disconnected.',ack&&!joined,true);
 });
 listen(el('leave'),'click',()=>finish('Session closed. Sign in again to reconnect.',false,true));
 listen(el('openMs'),'click',()=>sdk.commands.openExternalLink({url:'https://www.microsoft.com/link'}).catch(()=>text('Open microsoft.com/link in your browser.')));
 function launchVerified(){
   if(closed||joined||!verifiedName||document.hidden||ws?.readyState!==1)return;
   try{display=viewport(canvas)}catch{return finish('Your Discord browser could not start WebGL 2. Try Discord desktop with hardware acceleration enabled.')}
   joined=true;forget(id);text('Joining UGN as '+verifiedName+'…');action('join');
 }
 listen(window,'pageshow',launchVerified);
 listen(el('again'),'click',()=>action('respawn'));
 listen(el('transfer'),'click',()=>action('transfer'));
 function look(dx,dy){
   yaw-=dx*.005;pitch=Math.max(-1.54,Math.min(1.54,pitch-dy*.005));display?.look(yaw,pitch)
 }
 let drawing=false,guarding=false;
 function cancelBow(){
   if(drawing||guarding){drawing=guarding=false;el('guard').textContent='Block';action('cancelDraw');el('strike').textContent='Attack'}
 }
 const motion=keys=>send({action:'move',keys,yaw,pitch});
 const input=controls(listen,canvas,()=>playing&&!closed&&!pack.open,look,slot=>send({action:'slot',slot}),act=>{
   if(act==='attack'&&!kitReady)return text('Waiting for Gateway inventory and combat support.');
   motion(input.read(0));action(act)
 },()=>{motion(0);cancelBow()});
 const pack=bag(listen,send,()=>input.reset());
 listen(document,'visibilitychange',()=>{
   if(ack&&!joined&&!closed&&document.hidden)remember();
   if(!document.hidden)launchVerified();
 });
 function update(m){
   if(['device','progress','profile'].includes(m.event)){if(joined)return;ack=true;remember();attempts=0}
   switch(m.event){
   case 'progress':
     el('authbox').hidden=true;el('mscode').textContent='';text(m.text);break;
   case 'device':
     el('authbox').hidden=false;el('mscode').textContent=m.code;text('Authorize UGN Rust Launcher on Microsoft’s site.');break;
   case 'profile':
     if(typeof m.name!=='string'||!/^\w{1,16}$/.test(m.name))return finish('Invalid Java profile. Please reconnect.');
     verifiedName=m.name;el('authbox').hidden=true;el('mscode').textContent='';
     text('Java profile verified. Return to Discord to play.');
     launchVerified();break;
   case 'guard':guarding=m.active;el('guard').textContent=guarding?'Lower':'Block';text(guarding?'Shield raised':'Shield lowered');break;
   case 'draw':drawing=m.active;el('strike').textContent=drawing?'Fire':'Attack';break;
   case 'bag':kitReady=true;pack.update(m);break;
   case 'feedback':if(m.text==='Swing sent')swing();pack.feedback(m.text);break;
   case 'notice':text(m.text);break;
   case 'spawn':
     input.reset();playing=true;el('transfer').hidden=false;el('ready').hidden=false;el('pad').hidden=false;el('again').hidden=true;
     yaw=m.yaw;pitch=m.pitch;display.look(yaw,pitch);text('Joined UGN · '+m.name);break;
   case 'map':display.map(m.blocks);break;
   case 'state':
     display.state(m.p,m.actors);const slot=m.slot;input.highlight(slot);
     el('hud').textContent='HP '+m.hp+'  ·  Food '+m.food+'  ·  '+(slot+1)+' '+m.hand+'  ·  Nearby '+m.near;break;
   case 'death':pack.clear();playing=false;el('transfer').hidden=true;input.reset();el('pad').hidden=true;el('again').hidden=false;text('You died.');break;
   case 'end':finish(!ack&&m.text?.startsWith('Microsoft sign-in failed')?'Microsoft did not issue a code to the Gateway. Try again in a minute. (MS01)':m.text);break;
   }
 }
 function retryConnection(code){
   if(closed)return;
   clearTimeout(expired);
   if(code===1008)return finish('The gateway rejected the session. Close any other Launcher session on this account, then try again. (1008)');
   if(joined||!ack||attempts>=3)return finish('Lost the gateway connection '+(joined?'during play':ack?'while restoring sign-in':'before Microsoft sent a code')+' ('+(code||'network')+').',ack&&!joined);
   verifiedName='';
   text('Restoring this sign-in. No new Microsoft code is needed.');
   if(document.hidden){
     remember();
     const onReturn=()=>{if(!document.hidden){document.removeEventListener('visibilitychange',onReturn);connect(true)}};
     listen(document,'visibilitychange',onReturn);
     return;
   }
   const delay=[1000,3500,8500][attempts++];
   clearTimeout(retry);retry=setTimeout(()=>connect(true),delay);
 }
 async function connect(resume){
   if(closed)return;
   try{
     const r=await fetch('/.proxy/api/v1/tickets',{method:'POST',headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000),cache:'no-store',redirect:'error'});
     if(closed)return;
     if(!r.ok)return finish(r.status===429?'Too many sign-in attempts. Wait one minute before retrying. (429)':'Discord session ticket failed ('+r.status+'). Reopen the Activity and sign in to Discord again.',resume);
     const {ticket}=await r.json();if(closed)return;
     const socket=ws=new WebSocket('wss://'+location.host+'/.proxy/gateway/v1/play');
     socket.onopen=()=>{
       if(closed||socket!==ws)return socket.close();
       socket.send(ticket+':'+id+':'+(resume?'resume':'new'));
       text(resume?'Restoring your sign-in…':'Waiting for Microsoft sign-in…')
     };
     expired=setTimeout(()=>socket.close(),45000);
     socket.onmessage=e=>{if(!closed&&socket===ws){clearTimeout(expired);try{update(JSON.parse(e.data))}catch{finish('Unable to display the session.')}}};
     socket.onclose=e=>{if(socket===ws)retryConnection(e?.code)};
   }catch{retryConnection()}
 }
 try{
   await connect(!!prior);
   if(closed)return;
   timer=setInterval(()=>{
     if(!playing)return;
     motion(pack.open?0:input.read(.08));
   },80);
 }catch{finish(display?'Could not contact Launcher services.':'WebGL 2 is unavailable. Enable hardware acceleration and reopen Discord.')}
}
