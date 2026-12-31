import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

// Run the actual Activity session with only the renderer and network stubbed.
const result=await build({entryPoints:['src/session.js'],bundle:true,write:false,format:'esm',
  plugins:[{name:'test-renderer',setup(b){
    b.onResolve({filter:/\/view\.js$/},()=>({path:'view',namespace:'fixture'}));
    b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export function viewport(){return {close(){}}}'}));
  }}]});
const {join}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));

async function open(t,hidden){
  const nodes=new Map(),actions=[];
  const node=id=>{if(!nodes.has(id))nodes.set(id,Object.assign(new EventTarget(),{replaceChildren(){},setAttribute(){}}));return nodes.get(id)};
  let socket;
  const globals={
    window:new EventTarget(),location:{host:'example.test'},
    document:Object.assign(new EventTarget(),{hidden,getElementById:node,querySelectorAll:()=>[]}),
    fetch:async()=>({ok:true,json:async()=>({ticket:'fixture'})}),
    WebSocket:class{
      constructor(){socket=this;this.readyState=1;this.bufferedAmount=0}
      send(s){if(s.startsWith('{'))actions.push(JSON.parse(s).action)}
      close(){this.readyState=3}
    }
  };
  const before=Object.fromEntries(Object.keys(globals).map(k=>[k,globalThis[k]]));
  Object.assign(globalThis,globals);
  t.after(()=>{node('leave').dispatchEvent(new Event('click'));Object.assign(globalThis,before)});
  await join('fixture',{},'123456789012345678');
  socket.onopen();
  return {actions,emit:(event,name)=>socket.onmessage({data:JSON.stringify({event,name})})};
}
for(const hidden of [false,true])test('auto-join verified profile once, background='+hidden,async t=>{
  const {actions,emit}=await open(t,hidden);
  emit('device');emit('progress');
  assert.deepEqual(actions,[]);
  emit('profile','TestPlayer');
  assert.deepEqual(actions,hidden?[]:['join']);
  document.hidden=false;
  document.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new Event('pageshow'));
  emit('profile','TestPlayer');
  assert.deepEqual(actions,['join']);
});
test('failed verification cannot launch',async t=>{
  const {actions,emit}=await open(t,false);
  emit('end');emit('profile','TestPlayer');
  assert.deepEqual(actions,['cancel']);
});
