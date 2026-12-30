'use strict';
const {fork}=require('node:child_process');
const workers=new Map(),recent=new Map();
function open(user,ws,stop){
  const now=Date.now();
  for(const [k,v] of recent)if(v<now)recent.delete(k);
  const send=m=>{if(ws.readyState===1&&ws.bufferedAmount<1024*1024)ws.send(JSON.stringify(m))};
  if(workers.size>=2||workers.has(user)||recent.has(user)){
    send({event:'end',text:'Two-player preview busy or reconnecting. Wait 20 seconds.'});stop(1013);return;
  }
  recent.set(user,now+20000);
  const child=fork(__dirname+'/player.js',[],{silent:true,env:{NODE_ENV:'production',PATH:process.env.PATH},execArgv:['--max-old-space-size=448'],stdio:['ignore','ignore','ignore','ipc']});
  workers.set(user,child);
  let halted=false,deadline,last=0,n=0;
  function limit(ms){clearTimeout(deadline);deadline=setTimeout(()=>{send({event:'end',text:'Session expired.'});close();stop(1000)},ms)}
  function close(){
    if(halted)return;halted=true;clearTimeout(deadline);
    if(workers.get(user)===child)workers.delete(user);
    child.kill('SIGKILL');
  }
  ws.once('close',close);ws.once('error',close);
  child.once('error',()=>{close();stop(1011)});
  child.once('exit',()=>{if(!halted){close();stop(1000)}});
  child.on('message',m=>{
    if(halted)return;
    if(m.event==='profile')limit(90000);
    if(m.event==='spawn')limit(45*60000);
    send(m);
  });
  limit(10*60000);
  return function receive(data,binary){
    if(halted)return;
    if(Date.now()-last>=1000){last=Date.now();n=0}
    if(binary||data.length>300||++n>40){close();return stop(1008)}
    try{
      const m=JSON.parse(data);
      if(!['move','join','slot','dig','use','transfer','respawn'].includes(m.action))throw Error();
      if(child.connected)child.send(m);
    }catch{close();stop(1008)}
  };
}
module.exports={open};
