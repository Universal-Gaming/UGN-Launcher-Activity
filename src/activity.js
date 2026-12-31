import {practice} from './practice.js';
import {join} from './session.js';
import {previous} from './recovery.mjs';
import {DiscordSDK} from '@discord/embedded-app-sdk';
import {queryServer} from './status.mjs';
const id='1587945360205152270';
const embedded=location.origin==='https://'+id+'.discordsays.com'&&window.parent!==window;
const $=s=>document.getElementById(s);
function show(name,value,kind=''){const e=$(name);e.textContent=value;e.className=kind}
const endpoint=role=>embedded?'/.proxy/'+role:'https://'+role+'.launcher.universalgaming.us';
async function health(role,url){
  try{
    const r=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(9000)});
    const data=await r.json();
    if(!r.ok||data.app!==id||(role!=='origin'&&(data.service!=='ugn-launcher-'+role||data[role==='api'?'ok':'configured']!==true)))throw Error();
    show(role,role==='gateway'?'Paired':'Connected','ok');
  }catch{show(role,'Check failed','bad')}
}
health('origin','./health.json');
for(const role of ['api','gateway'])health(role,endpoint(role)+'/health');
$('retry').onclick=()=>location.reload();
function participants({participants}){
  show('party',new Set(participants.map(p=>p.id)).size+' connected','ok');
}
let sdk,token;
async function signIn(){
  const {code}=await sdk.commands.authorize({client_id:id,response_type:'code',state:'',prompt:'none',scope:['identify']});
  if(!code)throw Error();
  const r=await fetch('/.proxy/api/v1/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code}),signal:AbortSignal.timeout(12000),cache:'no-store',redirect:'error'});
  if(!r.ok)throw Error('exchange');
  const {access_token}=await r.json();
  if(!access_token)throw Error();
  const auth=await sdk.commands.authenticate({access_token});
  if(!auth?.user?.id)throw Error();
  token=access_token;
  $('play').onclick=()=>{if(token){$('play').disabled=true;join(token,sdk,auth.user.id,previous(auth.user.id))}};
  show('discord',auth.user.username,'ok');
  const restore=previous(auth.user.id);
  if(restore&&$('session').hidden){
    show('message','Restoring your Microsoft sign-in…');
    $('play').disabled=true;join(token,sdk,auth.user.id,restore);
  }

  sdk.subscribe('ACTIVITY_INSTANCE_PARTICIPANTS_UPDATE',participants).catch(()=>{});
  const get=sdk.commands.getActivityInstanceConnectedParticipants??sdk.commands.getInstanceConnectedParticipants;
  if(get)Promise.resolve(get.call(sdk.commands)).then(participants).catch(()=>{});
  return !!restore;
}
async function test(){
  $('play').hidden=true;$('login').disabled=true;
  try{
    if(!token){show('message',previous()?'Reconnecting to Discord to restore your Microsoft sign-in…':'Waiting for Discord authorization…');if(await signIn())return}
    show('message','Checking the UGN server through your signed connection…');
    show('server','Contacting…');
    const online=await queryServer(token);
    show('server',online+' online','ok');
    show('message','Server replied through the gateway. The Activity count is separate from the in-game player count.');
  }catch(e){
    if(!token){
      show('discord','Sign-in incomplete','bad');
      show('message',previous()?'Select Sign in with Discord to resume the pending Microsoft sign-in.':e.message==='exchange'?'Discord code exchange failed. Check the Launcher API setup.':'Sign-in was cancelled or unavailable. Try again inside Discord.');
    }else{
      show('server','Test failed','bad');
      show('message','Signed in. The server check failed. Close other Launcher sessions and retry.');
      if(/\(40[13]\)/.test(e.message))token=undefined;
    }
  }finally{$('play').hidden=!token;$('login').disabled=false;$('login').textContent=token?'Test server again':'Sign in with Discord'}
}
async function start(){
  if(!embedded){show('discord','Open inside Discord');show('message','Open UGN Launcher in a Discord voice channel to sign in and test the multiplayer connection.');return}
  const timer=setTimeout(()=>show('message','Still waiting for Discord. Reopen the Activity if this continues.'),12000);
  try{
    sdk=new DiscordSDK(id);await sdk.ready();
    show('discord','Ready');show('message','Sign in to verify your Discord identity and test the connection to UGN.');
    $('login').onclick=test;$('login').hidden=false;
    if(previous()&&$('session').hidden)await test();
  }catch{show('discord','Unavailable','bad');show('message','Reopen UGN Launcher inside Discord.')}
  finally{clearTimeout(timer)}
}
if(embedded)$('session').classList.add('inDiscord');
$('practice').onclick=practice;
start();
