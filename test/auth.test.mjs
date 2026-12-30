import {test} from 'node:test';
import assert from 'node:assert/strict';
import {serve} from '../server/index.js';
import {queryServer,request} from '../src/status.mjs';
import {once} from 'node:events';
import {generateKeyPairSync} from 'node:crypto';
test('authorization exchange restricts origin, code, scope and token response',async t=>{
 const app='1587945360205152270', origin='https://'+app+'.discordsays.com';
 const server=serve(generateKeyPairSync('ed25519').privateKey);
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const real=fetch;
 const send=(code='samplecode',o=origin)=>real('http://127.0.0.1:'+server.address().port+'/api/v1/token',{method:'POST',headers:{origin:o,'content-type':'application/json'},body:JSON.stringify({code})});
 t.after(()=>{global.fetch=real;delete process.env.DISCORD_CLIENT_SECRET;server.close()});
 let scope='identify';
 process.env.DISCORD_CLIENT_SECRET='synthetic';
 global.fetch=async(url,opt)=>{
   assert.equal(url,'https://discord.com/api/oauth2/token');assert.equal(opt.body.get('client_id'),app);
   assert.equal(opt.body.get('client_secret'),'synthetic');
   return Response.json({scope,access_token:'test-only',refresh_token:'never-return'});
 };
 assert.equal((await send('samplecode','https://other.invalid')).status,403);
 assert.equal((await send('')).status,400);
 const r=await send();assert.equal(r.headers.get('cache-control'),'no-store');
 assert.deepEqual(await r.json(),{access_token:'test-only'});
 scope='identify guilds';assert.equal((await send()).status,403);
});
test('fragmented Java server status and cleanup',async()=>{
 let closed=false;
 const data=Buffer.from(JSON.stringify({version:{name:'test'},players:{online:0}}));
 const response=Buffer.from([data.length+2,0,data.length,...data]);
 assert.equal(await queryServer('fixture',async(_,bytes)=>({
   send(b){assert.deepEqual(b,request);assert.equal(b.at(-5)*256+b.at(-4),25565);for(const v of response)bytes(Uint8Array.of(v))},
   close(){closed=true}
 })),0);assert.ok(closed);
});
