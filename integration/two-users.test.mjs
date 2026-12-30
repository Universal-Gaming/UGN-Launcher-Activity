// Use two independent synthetic identities. No external requests or real credentials.
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import {once} from 'node:events';
import {generateKeyPairSync} from 'node:crypto';
import {createRequire} from 'node:module';
import api from '../server/index.js';
import gateway from '../gateway/index.js';
import {queryServer,request} from '../src/status.mjs';
const WS=createRequire(new URL('../gateway/index.js',import.meta.url))('ws');
const app='1587945360205152270',origin='https://'+app+'.discordsays.com';
test('two independent Discord code exchanges, tickets, concurrent sockets and fragmented server replies',{timeout:8000},async t=>{
 const real=global.fetch;
 const initial={WebSocket:global.WebSocket,location:global.location,fetch:real};
 process.env.DISCORD_CLIENT_SECRET='synthetic';
 t.after(()=>{Object.assign(global,initial);delete process.env.DISCORD_CLIENT_SECRET});
 async function listen(s){
   s.listen(0,'127.0.0.1');await once(s,'listening');
   t.after(()=>{s.closeAllConnections?.();s.close()});return s.address().port;
 }
 const peers=[];
 const game=await listen(net.createServer(socket=>{
   let raw=Buffer.alloc(0);
   socket.on('data',b=>{
     raw=Buffer.concat([raw,b]);if(raw.length<request.length)return;
     assert.deepEqual(raw,Buffer.from(request));
     peers.push(socket);
     if(peers.length===2)for(const peer of peers){
       const info=Buffer.from(JSON.stringify({version:{name:'fixture'},players:{online:2}}));
       peer.write(Buffer.from([info.length+2,0,info.length]));setImmediate(()=>peer.write(info));
     }
   });
 }));
 const {publicKey,privateKey}=generateKeyPairSync('ed25519');
 const ap=await listen(api.serve(privateKey));
 const gw=await listen(gateway.serve(publicKey,()=>net.connect(game,'127.0.0.1')));
 global.location=new URL(origin);
 const seen=new Set();
 global.fetch=async(url,opt)=>{
   if(url==='https://discord.com/api/oauth2/token'){
     assert.equal(opt.body.get('client_id'),app);
     const code=opt.body.get('code');
     return Response.json({scope:'identify',access_token:'synthetic-'+code});
   }
   if(url==='https://discord.com/api/v10/oauth2/@me'){
     const sub=opt.headers.Authorization.split('-').at(-1);seen.add(sub);
     return Response.json({application:{id:app},scopes:['identify'],user:{id:sub},expires:new Date(Date.now()+60000).toISOString()});
   }
   assert.equal(url,origin+'/.proxy/api/v1/tickets');
   return real('http://127.0.0.1:'+ap+'/v1/tickets',{...opt,headers:{...opt.headers,Origin:origin}});
 };
 global.WebSocket=class extends WS{
   constructor(url){
     assert.equal(url,'wss://'+location.host+'/.proxy/gateway/v1/connect');
     super('ws://127.0.0.1:'+gw+'/v1/connect',{origin});
   }
 };
 const result=await Promise.all(['111111111111111111','222222222222222222'].map(async code=>{
   const r=await real('http://127.0.0.1:'+ap+'/v1/token',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({code})});
   assert.equal(r.status,200);return queryServer((await r.json()).access_token);
 }));
 assert.deepEqual(result,[2,2]);assert.equal(seen.size,2);assert.equal(peers.length,2);
});
