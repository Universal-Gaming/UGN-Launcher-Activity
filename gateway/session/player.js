'use strict';
const {Authflow}=require('prismarine-auth');
const net=require('node:net');
const CLIENT='0e6147fc-b8bf-4c73-8c8a-49ca7aa7ddd2';
function memory(){
  let data={};
  return {async reset(){return data={}},async getCached(){return data},async setCached(v){data=v},async setCachedPartial(v){Object.assign(data,v)}};
}
function licensed(s){
  return !!s.token && /^[0-9a-f]{32}$/i.test(s.profile?.id||'') && /^\w{1,16}$/.test(s.profile?.name||'') &&
    !!s.entitlements?.items?.some(i=>['game_minecraft','product_minecraft'].includes(i.name));
}
const palette=[
 [/water/,0x247bbb],[/lava|magma/,0xe57036],[/leaves|vine|cactus/,0x317e64],[/grass|moss/,0x71ae68],
 [/snow|quartz|white/,0xe4edf3],[/log|wood/,0x785445],[/planks|fence|door|chest/,0xba8352],[/dirt|mud/,0x8b6251],
 [/sand|end_stone/,0xe4c888],[/torch|light|gold|lantern/,0xffcb53],[/deepslate|black|obsidian/,0x37354c],
 [/red|brick|nether/,0xac504d],[/purple|portal/,0x914cd0],[/glass|ice/,0x83d7dc],[/iron/,0xbbbecc]];
const colors=new Map();
function color(name){
  if(!colors.has(name))colors.set(name,palette.find(([r])=>r.test(name))?.[1]||0x80879b);
  return colors.get(name);
}
function map(bot,at){
  const out=[],p=at.clone();
  for(let x=-9;x<=9;x++)for(let z=-9;z<=9;z++)for(let y=-5;y<=9;y++){
    p.set(at.x+x,at.y+y,at.z+z);
    const b=bot.blockAt(p,false);
    if(!b||b.name.match(/^(air|void_air|cave_air)$/)||b.name==='barrier'||b.name==='light')continue;
    const shape=b.shapes?.[0]||(/water|lava/.test(b.name)?[0,0,0,1,.88,1]:null);
    if(!shape)continue;
    const [a,c,d,e,f,g]=shape;
    out.push([x+(a+e)/2,y+(c+f)/2,z+(d+g)/2,color(b.name),e-a,f-c,g-d]);
  }
  return out;
}
function play(session,send,exit){
  const bot=require('mineflayer').createBot({
    username:session.profile.name,host:'play.universalgaming.us',port:25565,version:'1.21.8',
    viewDistance:4,respawn:false,hideErrors:true,logErrors:false,brand:'UGN Launcher',
    auth(client,options){
      Object.assign(client,session.certificates||{});
      client.session={accessToken:session.token,selectedProfile:session.profile,availableProfile:[session.profile]};
      client.username=session.profile.name;options.haveCredentials=true;options.accessToken=session.token;
      client.emit('session',client.session);
      options.connect(client);
    },
    connect(client){client.setSocket(net.connect(25565,'37.230.138.163'))}
  });
  let spawned=false,lastMap='',stamp=0,lastAction=0,lastInput=0,first=true,lastTransfer=0;
  const kit=require('./kit.cjs').operations(bot,send);
  let nextBag=0;
  const inputs=['forward','back','left','right','jump','sneak','sprint'];
  bot.on('error',()=>exit('Connection failed. Check Java multiplayer access.'));
  bot.on('kicked',()=>exit('UGN declined the login or disconnected the session.'));
  bot.on('end',()=>exit('Disconnected from UGN.'));
  bot.on('death',()=>{kit.cancel();kit.close();spawned=false;send({event:'death'})});
  bot.on('respawn',()=>{kit.cancel();kit.close();spawned=false;lastMap=''});
  function transfer(){if(spawned&&Date.now()-lastTransfer>5000){lastTransfer=Date.now();bot.chat('/server universal-smp');send({event:'notice',text:'Requested Universal SMP'})}}
  bot.on('spawn',()=>{
    spawned=true;lastMap='';nextBag=0;
    send({event:'spawn',name:bot.username,yaw:bot.entity.yaw,pitch:bot.entity.pitch});
    if(first){first=false;setTimeout(transfer,1600)}
  });
  bot.on('messagestr',(str,where)=>{if(where==='system'&&typeof str==='string')send({event:'notice',text:str.slice(0,110)})});
  setInterval(()=>{
    if(!spawned||!bot.entity)return;
    const pos=bot.entity.position,at=pos.floored(),now=Date.now();
    if(!Number.isFinite(pos.x+pos.y+pos.z))return;
    if(lastInput&&now-lastInput>650){bot.clearControlStates();lastInput=0}
    const tag=at.toString();
    if((tag!==lastMap&&now-stamp>220)||now-stamp>1400){
      const blocks=map(bot,at);lastMap=tag;stamp=now;
      send({event:'map',blocks});
    }else if(tag!==lastMap)return;
    if(now>=nextBag){kit.snapshot(nextBag===0);nextBag=now+350}
    const actors=[];
    for(const e of Object.values(bot.entities)){
      if(e===bot.entity||!e.position||e.position.distanceTo(pos)>11||e.isValid===false||!['player','mob','animal','hostile','passive'].includes(e.type))continue;
      const {x,y,z}=e.position.minus(at);
      actors.push([x,y+.85,z,e.type==='player'?0x00e7fa:0xf69486,.58,1.7,.58]);
      if(actors.length>=100)break;
    }
    send({event:'state',p:pos.minus(at).toArray(),actors,hp:Math.round(bot.health),food:bot.food,
      hand:bot.heldItem?.displayName||'Empty hand',slot:bot.quickBarSlot,near:Object.values(bot.players).filter(p=>p.entity&&p.entity!==bot.entity&&p.entity.position.distanceTo(pos)<15).length});
  },100);
  return m=>{
    if(m.action==='respawn'&&bot.health<=0){bot.respawn();return}
    if(!spawned)return;
    if(m.action==='move'&&Number.isInteger(m.keys)&&Number.isFinite(m.yaw)&&Number.isFinite(m.pitch)){
      lastInput=Date.now();
      inputs.forEach((k,i)=>bot.setControlState(k,!!(m.keys&(1<<i))));
      bot.look(m.yaw%(Math.PI*2),Math.max(-1.55,Math.min(1.55,m.pitch)),true).catch(()=>{});
      return;
    }
    if(m.action==='closeChest'){kit.close();kit.snapshot(true);return}
    if(m.action==='cancelDraw'){kit.cancel();return}
    if(kit.busy)return;
    if(kit.guarding&&m.action!=='guard')kit.cancel();
    if(kit.drawing&&m.action!=='attack')kit.cancel();
    if(m.action==='guard'){kit.perform(m).catch(()=>{});return}
    if(['attack','craft','swap','gear','store'].includes(m.action)){
      if(m.action!=='attack'&&Date.now()-lastAction<200)return send({event:'feedback',text:'Wait a moment and try again.'});
      lastAction=Date.now();
      kit.perform(m).catch(()=>send({event:'feedback',text:'Action unavailable.'}));return;
    }
    if(bot.currentWindow||Date.now()-lastAction<200)return;
    lastAction=Date.now();
    if(m.action==='transfer')transfer();
    if(m.action==='slot'&&Number.isInteger(m.slot)&&m.slot>=0&&m.slot<9)bot.setQuickBarSlot(m.slot);
    if(m.action==='dig'&&!bot.targetDigBlock){
      const block=bot.blockAtCursor(4);
      if(block&&bot.canDigBlock(block))bot.dig(block,false).catch(()=>{});
    }
    if(m.action==='use'){
      const b=bot.blockAtCursor(4);
      if(b?.name==='chest'){kit.open(b).catch(()=>{});return}
      if(bot.heldItem?.name==='bow'){send({event:'feedback',text:'Use Attack to draw and release.'});return}
      if(b?.name==='crafting_table'){kit.snapshot(true);send({event:'feedback',text:'Open Bag → Craft while aiming here.'})}
      else if(b&&['crafting_table','chest'].includes(bot.heldItem?.name)){
        const up=b.position.offset(0,1,0).minus(b.position);
        bot.placeBlock(b,up).catch(()=>send({event:'feedback',text:'Cannot place that block here.'}));
      }
      else if(b)bot.activateBlock(b).catch(()=>{});else bot.activateItem();
    }
  };
}
async function run(){
  const send=m=>{if(process.connected)process.send(m)};
  let closed=false;
  const end=text=>{if(closed)return;closed=true;send({event:'end',text});setTimeout(()=>process.exit(0),100)};
  process.on('disconnect',()=>process.exit(0));
  let controller,session;
  process.on('message',m=>{
    if(!m||closed)return;
    if(m.action==='join'&&session){
      const approved=session;session=null;send({event:'notice',text:'Connecting to UGN…'});
      controller=play(approved,send,end);
    }else controller?.(m);
  });
  const flow=new Authflow('session',memory,{flow:'msal',authTitle:CLIENT,deviceType:'Win32'},info=>{
    if(!/^[A-Z0-9-]{6,16}$/i.test(info.userCode))throw Error('device');
    send({event:'device',code:info.userCode});
  });
  const result=await require('./authorize').authorize(flow,send,licensed);
  if(result.error)return end(result.error);
  session=result.session;send({event:'profile',name:session.profile.name});
}
if(require.main===module)run().catch(()=>{if(process.connected)process.send({event:'end',text:'Microsoft or Xbox sign-in failed. Check your account permissions.'});setTimeout(()=>process.exit(1),150)});
module.exports={licensed,memory,map};
