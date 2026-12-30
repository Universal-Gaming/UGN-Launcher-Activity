'use strict';
const http=require('node:http');
const crypto=require('node:crypto');
const fs=require('node:fs');
const net=require('node:net');
const {WebSocketServer, WebSocket}=require('ws');
const app='1587945360205152270';
const origins=new Set(['https://activity.launcher.universalgaming.us','https://'+app+'.discordsays.com']);
const upstream=()=>net.createConnection({host:'37.230.138.163',port:25565});
function serve(key, dial=upstream){
  const server=http.createServer({headersTimeout:8000,requestTimeout:10000},(req,res)=>{
    const ok=req.method==='GET' && ['/health','/gateway/health'].includes(req.url);
    if(ok && origins.has(req.headers.origin))res.setHeader('Access-Control-Allow-Origin',req.headers.origin);
    res.writeHead(ok?(key?200:503):404,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify(ok?{service:'ugn-launcher-gateway',app,configured:Boolean(key)}:{error:'route'}));
  });
  server.maxConnections=128;
  server.setTimeout(15000,s=>s.destroy());
  const wss=new WebSocketServer({noServer:true,maxPayload:262144,perMessageDeflate:false,maxFragments:128,maxBufferedChunks:1024});
  const used=new Map(),active=new Map();
  let start=0, attempts=0;
  const sweep=setInterval(()=>{
    for(const [id,exp] of used)if(Date.now()>=exp)used.delete(id);
    for(const ws of wss.clients){
      if(!ws.alive) ws.terminate();
      else if(ws.readyState===WebSocket.OPEN){ws.alive=false;ws.ping()}
    }
  },25000);
  sweep.unref();
  server.on('close',()=>clearInterval(sweep));
  server.on('upgrade',(req,socket,head)=>{
    socket.on('error',()=>socket.destroy());
    if(Date.now()-start>=60000){start=Date.now();attempts=0}
    const playing=['/v1/play','/gateway/v1/play'].includes(req.url);
    if(!key || (!playing&&!['/v1/connect','/gateway/v1/connect'].includes(req.url)) ||
       !origins.has(req.headers.origin) || wss.clients.size>=64 || ++attempts>180)
      return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    wss.handleUpgrade(req,socket,head,ws=>{
      socket.setTimeout(0);
      let tcp,user,receive,ready=false,ended=false;
      let bytes=0,frames=0,last=Date.now();
      const authTimer=setTimeout(()=>stop(1008),8000);
      function stop(code){
        if(ended)return;
        ended=true;clearTimeout(authTimer);
        if(user&&active.get(user)===ws)active.delete(user);
        if(tcp)tcp.destroy();
        if(ws.readyState===WebSocket.OPEN)ws.close(code);
      }
      ws.alive=true;
      ws.on('pong',()=>{ws.alive=true});
      ws.on('close',()=>stop(1000));
      ws.on('error',()=>stop(1011));
      ws.on('message',(data,binary)=>{
        if(ended)return;
        if(!user){
          if(binary||data.length>1024)return stop(1008);
          try{
            const [token,proof='',mode='',extra]=data.toString('utf8').split(':');
            if(extra!==undefined||((proof||mode)&&(!playing||!/^[a-f0-9]{64}$/.test(proof)||!['new','resume'].includes(mode))))return stop(1008);
            const resume=playing&&mode==='resume';
            if(!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{86}$/.test(token))return stop(1008);
            const [body,sig]=token.split('.');
            if(!crypto.verify(null,Buffer.from(body),key,Buffer.from(sig,'base64url')))return stop(1008);
            const t=JSON.parse(Buffer.from(body,'base64url'));
            if(t.app!==app||t.target!=='play.universalgaming.us:25565'||!Number.isSafeInteger(t.exp)||
              t.exp<=Date.now()||t.exp>Date.now()+35000||!/^\d{16,20}$/.test(t.sub)||
              !t.jti||used.has(t.jti)||(active.has(t.sub)&&!resume))return stop(1008);
            used.set(t.jti,t.exp);user=t.sub;
            if(playing){
              clearTimeout(authTimer);
              receive=require('./session/bridge').open(user,ws,stop,proof,resume);
              if(receive)active.set(user,ws);
              return;
            }
            active.set(user,ws);tcp=dial();
            tcp.setNoDelay(true);
            tcp.setTimeout(120000,()=>stop(1001));
            tcp.once('connect',()=>{
              if(ended)return;
              clearTimeout(authTimer);ready=true;ws.send('ready');
            });
            tcp.on('error',()=>stop(1011));
            tcp.on('close',()=>stop(1000));
            tcp.on('data',chunk=>{
              if(ended)return;
              if(ws.bufferedAmount>2097152)return stop(1009);
              tcp.pause();
              ws.send(chunk,{binary:true},err=>err?stop(1011):tcp.resume());
            });
          }catch{stop(1008)}
          return;
        }
        if(receive)return receive(data,binary);
        if(!binary||!ready)return stop(1008);
        if(Date.now()-last>=1000){last=Date.now();bytes=frames=0}
        bytes+=data.length;
        if(bytes>2097152||++frames>512||tcp.writableLength>1048576)return stop(1009);
        if(!tcp.write(data)){ws.pause();tcp.once('drain',()=>ws.resume())}
      });
    });
  });
  return server;
}
if(require.main===module){
  const port=Number(process.env.SERVER_PORT||process.env.PORT);
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('Missing allocated port');
  const file=__dirname+'/api-public.txt';
  const encoded=process.env.LAUNCHER_PUBLIC_KEY||(fs.existsSync(file)?fs.readFileSync(file,'utf8').trim():'');
  const key=encoded?crypto.createPublicKey({key:Buffer.from(encoded,'base64'),format:'der',type:'spki'}):null;
  if(key&&key.asymmetricKeyType!=='ed25519')throw Error('Invalid public key');
  serve(key).listen(port,'0.0.0.0',()=>console.log('UGN Launcher Gateway',key?'online':'locked until paired',port));
}
module.exports={serve};
