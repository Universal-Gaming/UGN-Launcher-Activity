'use strict';
const {fork}=require('node:child_process');
const workers=new Map(),recent=new Map();
const diagnosticEnd=require('node:fs').statSync(__filename).mtimeMs+20*60*1000;
const send=(ws,m)=>{if(ws?.readyState===1&&ws.bufferedAmount<1024*1024)ws.send(JSON.stringify(m))};
function open(user,ws,stop,proof='',resume=false){
  const now=Date.now();
  for(const [k,v] of recent)if(v<now)recent.delete(k);
  const last=workers.get(user);
  function reject(text){send(ws,{event:'end',text});stop(1013)}
  if(resume){
    if(!last||!proof||last.proof!==proof||last.joining)return reject('The previous sign-in is no longer available. Start a new sign-in.');
    return last.attach(ws,stop);
  }
  if(workers.size>=2||last||recent.has(user))return reject('A session is active or the two-player preview is busy. Close the other session before retrying.');
  recent.set(user,now+20000);
  const child=fork(__dirname+'/player.js',[],{env:{NODE_ENV:'production',PATH:process.env.PATH},execArgv:['--max-old-space-size=448'],stdio:['ignore','ignore','ignore','ipc']});
  // Launcher diagnostic window. Only fixed labels, never payloads.
  const log=label=>{if(Date.now()<diagnosticEnd)console.log('[Launch]',new Date().toISOString().slice(11,19),child.pid,label)};
  log('started');
  let transferred=false,world=false;
  const stages=['Xbox Live sign-in','Xbox device authorization','Xbox multiplayer authorization','Minecraft Services sign-in','Checking Java Edition ownership','Checking multiplayer access','Preparing Java profile'];
  child.on('message',m=>{
    if(m.event==='progress'){const stage=stages.find(s=>m.text===s+'…');if(stage)log(stage)}
    if(m.event==='device')log('code issued');
    if(m.event==='profile')log('Java verified');
    if(m.event==='spawn'){world=false;log(transferred?'spawn after transfer request':'UGN spawn')}
    if(m.event==='map'&&!world){world=true;log('world data')}
    if(m.event==='notice'&&m.text==='Requested Universal SMP'){transferred=true;log('SMP requested')}
    if(m.event==='notice'&&m.text==='Connecting to UGN…')log('joining UGN');
    if(m.event==='end')log('session ended '+(m.text?.match(/HTTP [45][0-9][0-9](?: APP| WEB| DENIED)?/)?.[0]||''));
  });
  child.once('exit',()=>log('worker stopped'));
  const state={proof,joining:false,attach};
  workers.set(user,state);
  let halted=false,deadline,grace,latest,current,terminate;
  function limit(ms){clearTimeout(deadline);deadline=setTimeout(()=>end('Session expired.'),ms)}
  function end(text){
    if(halted)return;halted=true;
    clearTimeout(deadline);clearTimeout(grace);workers.delete(user);
    if(text)send(current,{event:'end',text});
    latest=null;child.kill('SIGKILL');terminate?.(1000);
  }
  function attach(socket,finish){
    const old=current;
    current=socket;terminate=finish;clearTimeout(grace);
    if(old&&old!==socket)old.close(1000);
    function detach(){
      if(halted||current!==socket)return;
      current=null;terminate=null;
      if(state.joining||!proof)return end();
      grace=setTimeout(()=>end(),150000);
    }
    socket.once('close',detach);socket.once('error',detach);
    if(latest)send(current,latest);
    let lastTime=0,n=0;
    return function receive(data,binary){
      if(halted||current!==socket)return;
      if(Date.now()-lastTime>=1000){lastTime=Date.now();n=0}
      if(binary||data.length>300||++n>40)return end();
      try{
        const m=JSON.parse(data);
        if(m.action==='cancel')return end();
        if(m.action==='join'){
          if(latest?.event!=='profile'||state.joining)return;
          state.joining=true;latest=null;limit(60000);
        }else if(!state.joining||!['move','slot','gear','store','closeChest','cancelDraw','guard','attack','swap','craft','dig','use','transfer','respawn'].includes(m.action))return end();
        if(child.connected)child.send(m);
      }catch{end()}
    };
  }
  child.once('error',()=>end('Session process unavailable.'));
  child.once('exit',()=>end('The Java session ended.'));
  child.on('message',m=>{
    if(halted)return;
    if(m.event==='end')return end(m.text);
    if(!state.joining&&['device','profile','progress'].includes(m.event))latest=m;
    if(m.event==='profile')limit(5*60000);
    if(m.event==='spawn')limit(45*60000);
    send(current,m);
  });
  limit(10*60000);
  return attach(ws,stop);
}
module.exports={open};
