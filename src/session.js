import {viewport} from './view.js';
const el=id=>document.getElementById(id);
const controls=['KeyW','KeyS','KeyA','KeyD','Space','ShiftLeft','ControlLeft'];
import {remember as record,forget,previous} from './recovery.mjs';
export async function join(token,sdk,user,prior){
 const id=prior?.id||Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
 let verifiedName='',joined=false,ack=!!prior,attempts=0,retry;
 function remember(){record(user,id)}

 const panel=el('session'),note=el('note'),canvas=el('world'),keys=new Set();
 const abort=new AbortController(),listen=(node,k,fn)=>node.addEventListener(k,fn,{signal:abort.signal});
 const text=s=>note.textContent=s;
 let ws,display,timer,yaw=0,pitch=0,closed=false,playing=false,slot=0,drag,expired=false;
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
   abort.abort();clearInterval(timer);clearTimeout(expired);keys.clear();
   ws?.close();display?.close();el('mscode').textContent='';
   for(const name of ['authbox','again','ready','pad'])el(name).hidden=true;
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
 function select(i){slot=(i+9)%9;send({action:'slot',slot})}
 listen(canvas,'pointerdown',e=>{canvas.setPointerCapture(e.pointerId);drag=[e.pointerId,e.clientX,e.clientY]});
 listen(canvas,'pointermove',e=>{if(drag?.[0]===e.pointerId){look(e.clientX-drag[1],e.clientY-drag[2]);drag=[e.pointerId,e.clientX,e.clientY]}});
 listen(canvas,'lostpointercapture',()=>drag=null);
 listen(canvas,'wheel',e=>{e.preventDefault();select(slot+Math.sign(e.deltaY))});
 listen(window,'keydown',e=>{
   if(!playing||e.altKey||e.metaKey)return;
   if(controls.includes(e.code)||e.code.startsWith('Arrow')){e.preventDefault();keys.add(e.code)}
   if(e.repeat)return;
   if(/^Digit[1-9]$/.test(e.code))select(+e.code[5]-1);
   if(e.code==='KeyF')action('use');if(e.code==='KeyQ')action('dig');
 });
 listen(window,'keyup',e=>keys.delete(e.code));
 listen(window,'blur',()=>keys.clear());
 listen(document,'visibilitychange',()=>{
   keys.clear();
   if(ack&&!joined&&!closed&&document.hidden)remember();
   if(!document.hidden)launchVerified();
 });

 for(const b of document.querySelectorAll('#pad [data-key]')){
   listen(b,'pointerdown',e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.key)});
   listen(b,'lostpointercapture',()=>keys.delete(b.dataset.key));
 }
 for(const b of document.querySelectorAll('#pad [data-act]'))listen(b,'click',()=>action(b.dataset.act));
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
   case 'notice':text(m.text);break;
   case 'spawn':
     playing=true;el('ready').hidden=false;el('pad').hidden=false;el('again').hidden=true;
     yaw=m.yaw;pitch=m.pitch;display.look(yaw,pitch);text('Joined UGN · '+m.name);break;
   case 'map':display.map(m.blocks);break;
   case 'state':
     display.state(m.p,m.actors);slot=m.slot;
     el('hud').textContent='HP '+m.hp+'  ·  Food '+m.food+'  ·  '+(slot+1)+' '+m.hand+'  ·  Nearby '+m.near;break;
   case 'death':playing=false;keys.clear();el('again').hidden=false;text('You died.');break;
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
     look(13*(keys.has('ArrowRight')-keys.has('ArrowLeft')),13*(keys.has('ArrowDown')-keys.has('ArrowUp')));
     send({action:'move',keys:controls.reduce((n,k,i)=>keys.has(k)?n|(1<<i):n,0),yaw,pitch});
   },80);
 }catch{finish(display?'Could not contact Launcher services.':'WebGL 2 is unavailable. Enable hardware acceleration and reopen Discord.')}
}
