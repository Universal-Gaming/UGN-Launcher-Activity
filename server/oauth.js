'use strict';
const fs=require('node:fs');
const app='1587945360205152270';
function secret(){
  try{return (process.env.DISCORD_CLIENT_SECRET||fs.readFileSync(__dirname+'/.discord-client-secret','utf8')).trim()}
  catch{return ''}
}
module.exports=function oauth(){
  let start=0,count=0,pending=0;
  return async function exchange(req,send){
    if(req.headers.origin!=='https://'+app+'.discordsays.com')return send(403,{error:'origin'});
    if(req.method!=='POST')return send(405,{error:'POST required'});
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'json'});
    if(Date.now()-start>=60000){start=Date.now();count=0}
    if(++count>120||pending>=8)return send(429,{error:'busy'});
    pending++;
    try{
      let body='';
      for await(const chunk of req){
        if(body.length+chunk.length>1024)return send(413,{error:'size'});
        body+=chunk;
      }
      let code;
      try{code=JSON.parse(body).code}catch{}
      if(typeof code!=='string'||!/^[a-zA-Z0-9._~-]{8,512}$/.test(code))return send(400,{error:'code'});
      const client_secret=secret();
      if(!client_secret)return send(503,{error:'setup'});
      const r=await fetch('https://discord.com/api/oauth2/token',{method:'POST',redirect:'error',
        signal:AbortSignal.timeout(7000),headers:{'Content-Type':'application/x-www-form-urlencoded'},
        body:new URLSearchParams({client_id:app,client_secret,grant_type:'authorization_code',code})});
      if(!r.ok)return send(r.status===400?401:502,{error:'exchange'});
      const t=await r.json();
      if(t.scope!=='identify'||typeof t.access_token!=='string'||!t.access_token)return send(403,{error:'scope'});
      return send(200,{access_token:t.access_token});
    }catch{return send(502,{error:'unavailable'})}
    finally{pending--}
  };
};
