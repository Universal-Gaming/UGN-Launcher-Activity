const test=require('node:test'),assert=require('node:assert/strict');
const {licensed,memory,map}=require('./session/player');
const {Authflow}=require('prismarine-auth');
const {Vec3}=require('vec3');
const {once}=require('events');
const {generateKeyPairSync}=require('crypto');
const {serve}=require('./index');
const WS=require('ws');
test('session credentials stay separate and ownership is required',async()=>{
 const x=memory(),y=memory();await x.setCachedPartial({key:1});assert.deepEqual(await y.getCached(),{});
 const flow=new Authflow('fixture',memory,{flow:'msal',authTitle:'0e6147fc-b8bf-4c73-8c8a-49ca7aa7ddd2',deviceType:'Win32'});
 assert.equal(flow.msa.msaClientId,'0e6147fc-b8bf-4c73-8c8a-49ca7aa7ddd2');
 const s={token:'fixture',profile:{id:'a'.repeat(32),name:'player'}};
 assert.equal(licensed(s),false);s.entitlements={items:[{name:'game_minecraft'}]};assert.equal(licensed(s),true);
 assert.ok(require('mineflayer').testedVersions.includes('1.21.8'));
});
test('map uses player-relative block positions',()=>{
 const blocks=map({blockAt:p=>p.x===30&&p.z===18&&p.y===64?{name:'grass_block',shapes:[[0,0,0,1,1,1]]}:null},new Vec3(30,65,18));
 assert.deepEqual(blocks,[[.5,-.5,.5,0x71ae68,1,1,1]]);
});
test('play requires signed ticket before opening a process',async t=>{
 const server=serve(generateKeyPairSync('ed25519').publicKey);
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>server.close());
 const ws=new WS('ws://127.0.0.1:'+server.address().port+'/v1/play',{origin:'https://1587945360205152270.discordsays.com'});
 await once(ws,'open');ws.send('{}');assert.equal((await once(ws,'close'))[0],1008);
});
