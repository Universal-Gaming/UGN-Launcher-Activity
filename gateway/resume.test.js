const test=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {authorize}=require('./session/authorize');
test('Xbox refusal cannot start a second Microsoft prompt or leak provider details',async()=>{
  let calls=0;
  const flow={async getMsaToken(){calls++;return 'private'},xbl:{async getUserToken(){throw Error('private')}}};
  const {error}=await authorize(flow,()=>{},()=>true);
  assert.equal(calls,1);assert.match(error,/Xbox Live/);assert.ok(!error.includes('private'));
});
test('one approval completes profile verification',async()=>{
 const flow={getMsaToken:async()=>'a',xbl:{getUserToken:async()=>'u',getDeviceToken:async()=>'d',getXSTSToken:async()=>({})},mca:{getAccessToken:async()=>'t',fetchEntitlements:async()=>({}),fetchProfile:async()=>({name:'Test'}),fetchCertificates:async()=>({})}};
 const result=await authorize(flow,()=>{},()=>true,async()=>Response.json({privileges:{multiplayerServer:{enabled:true}}}));
 assert.equal(result.session.profile.name,'Test');
});
test('resumption reuses one worker, rejects wrong user and nonce and terminates on cancel',t=>{
 const child=Object.assign(new EventEmitter(),{connected:true,kill(){this.killed=true}});
 let count=0;
 t.mock.method(require('node:child_process'),'fork',()=>{count++;return child});
 const {open}=require('./session/bridge');
 function sock(){return Object.assign(new EventEmitter(),{readyState:1,send(m){this.last=JSON.parse(m)},close(){this.emit('close')},bufferedAmount:0})}
 const s=sock(),s2=sock(),bad=sock(),stop=()=>{};
 open('1',s,stop,'a');child.emit('message',{event:'device',code:'fixture'});s.close();
 child.emit('message',{event:'profile',name:'Test'});
 open('2',bad,stop,'a',true);assert.equal(bad.last.event,'end');
 open('1',bad,stop,'b',true);assert.equal(bad.last.event,'end');
 const receive=open('1',s2,stop,'a',true);
 assert.equal(s2.last.event,'profile');assert.equal(count,1);
 receive('{"action":"cancel"}',false);assert.ok(child.killed);
});
test('Xbox device proof reaches XSTS and provider response stays private',async()=>{
 let seen;
 const flow={options:{deviceType:'Win32'},getMsaToken:async()=>'msa',xbl:{
   getUserToken:async()=>'user',getDeviceToken:async opts=>opts.deviceType==='Win32'?'device':null,
   getXSTSToken:async tokens=>{seen=tokens;return {}}
 },mca:{getAccessToken:async()=>{throw Error('403 Forbidden private provider body')}}};
 const result=await authorize(flow,()=>{},()=>true);
 assert.deepEqual(seen,{userToken:'user',deviceToken:'device'});
 assert.match(result.error,/HTTP 403 DENIED/);
 assert.ok(!result.error.includes('private'));
 for(const [body,expected] of [['Invalid app registration','APP'],['<!DOCTYPE html>','WEB']]){
   flow.mca.getAccessToken=async()=>{throw Error('403 Forbidden '+body+' sensitive')};
   const {error}=await authorize(flow,()=>{},()=>true);
   assert.ok(error.includes('HTTP 403 '+expected+'.'));assert.ok(!error.includes('sensitive'));
 }
});
