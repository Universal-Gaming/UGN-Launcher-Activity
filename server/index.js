'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const app = '1587945360205152270';
const allowed = new Set(['https://activity.launcher.universalgaming.us', 'https://' + app + '.discordsays.com']);
const target = 'play.universalgaming.us:25565';
function loadKey() {
  const file = __dirname + '/.ticket-key.pem';
  if (!fs.existsSync(file)) {
    const {privateKey} = crypto.generateKeyPairSync('ed25519');
    fs.writeFileSync(file, privateKey.export({type:'pkcs8',format:'pem'}), {flag:'wx',mode:0o600});
  }
  return crypto.createPrivateKey(fs.readFileSync(file));
}
async function discord(auth) {
  const r = await fetch('https://discord.com/api/v10/oauth2/@me',{
    headers:{Authorization:auth}, redirect:'error', signal:AbortSignal.timeout(5000)
  });
  if (r.status===401 || r.status===403) return null;
  if (!r.ok) throw Error('Discord unavailable');
  return r.json();
}
function serve(key, lookup=discord) {
  const exchange=require('./oauth')();
  const attempts = new Map();
  let pending = 0, count = 0, windowStart = 0;
  const server = http.createServer({requestTimeout:10000,headersTimeout:8000,maxHeaderSize:16384},async (req,res)=>{
    const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))};
    const origin=req.headers.origin;
    if(origin && !allowed.has(origin)) return send(403,{error:'origin'});
    if(origin) res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Vary','Origin');
    if(req.method==='OPTIONS'){
      res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
      res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
      res.writeHead(204);return res.end();
    }
    const route=req.url.replace(/^\/api\//,'/');
    if(route==='/v1/token')return exchange(req,send);
    if(req.method==='GET' && route==='/health') return send(200,{service:'ugn-launcher-api',app,ok:true});
    if(req.method!=='POST'||route!=='/v1/tickets')return send(404,{error:'route'});
    if(req.headers['transfer-encoding'] || Number(req.headers['content-length']||0)!==0) return send(413,{error:'empty body required'});
    const auth=req.headers.authorization||'';
    if(!/^Bearer [A-Za-z0-9._~+\/=-]{12,4096}$/.test(auth))return send(401,{error:'bearer required'});
    const now=Date.now();
    if(now-windowStart>=60000){attempts.clear();windowStart=now;count=0}
    if(pending>=12 || ++count>240)return send(429,{error:'busy'});
    pending++;
    try {
      const info=await lookup(auth);
      if(info?.application?.id!==app || !Array.isArray(info.scopes) || !info.scopes.includes('identify') ||
          !/^\d{16,20}$/.test(info.user?.id||'') || !(Date.parse(info.expires)>Date.now()))
        return send(403,{error:'invalid launcher identity'});
      const sub=info.user.id;
      const n=(attempts.get(sub)||0)+1;
      attempts.set(sub,n);
      if(n>6)return send(429,{error:'slow down'});
      const exp=Date.now()+30000;
      const body=Buffer.from(JSON.stringify({app,sub,exp,target,jti:crypto.randomUUID()})).toString('base64url');
      const sig=crypto.sign(null,Buffer.from(body),key).toString('base64url');
      send(200,{ticket:body+'.'+sig,expiresAt:exp,target});
    }catch{send(503,{error:'identity provider unavailable'})}
    finally{pending--}
  });
  server.maxConnections=128;
  server.setTimeout(15000,s=>s.destroy());
  return server;
}
if(require.main===module){
  const key=loadKey();
  console.log('Gateway PUBLIC key:',crypto.createPublicKey(key).export({type:'spki',format:'der'}).toString('base64'));
  const port=Number(process.env.SERVER_PORT||process.env.PORT);
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('Missing allocated port');
  serve(key).listen(port,'0.0.0.0',()=>console.log('UGN Launcher API online on',port));
}
module.exports={serve};
