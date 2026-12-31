import test from 'node:test';
import assert from 'node:assert/strict';
import {direction,controls} from '../src/controls.mjs';
test('joystick has a dead zone and supports diagonal movement',()=>{
 assert.equal(direction(.05,-.14),0);
 assert.deepEqual([[0,-1],[0,1],[-1,0],[1,0],[-1,-1],[1,1]].map(v=>direction(...v)),[1,2,4,8,5,10]);
});
test('stick, camera, jump, sprint and hotbar work together and reset on focus loss',t=>{
 const nodes=new Map();
 function node(id){
   if(!nodes.has(id))nodes.set(id,{style:{},dataset:{key:id},setPointerCapture(){},setAttribute(){},getBoundingClientRect(){return {left:0,top:0,width:100,height:100}}});
   return nodes.get(id)
 }
 globalThis.window=node('window');
 globalThis.document={getElementById:node,querySelectorAll:s=>s.includes('data-key')?[node('Space'),node('ControlLeft')]:s.includes('slots')?Array.from({length:9},(_,i)=>node(i)):[]};
 t.after(()=>{delete globalThis.window;delete globalThis.document});
 const listen=(obj,event,fn)=>obj[event]=fn;
 let aim,picked,stopped=false;
 const pad=controls(listen,node('canvas'),()=>true,(x,y)=>aim=[x,y],i=>picked=i,()=>{},()=>stopped=true);
 node('stick').pointerdown({pointerId:1,clientX:50,clientY:0});
 node('canvas').pointerdown({pointerId:2,clientX:10,clientY:50,button:0});
 node('Space').pointerdown({pointerId:3});node('ControlLeft').pointerdown({pointerId:4});
 node('canvas').pointermove({pointerId:2,clientX:38,clientY:30});
 assert.deepEqual(aim,[28,-20]);assert.equal(pad.read(0),1|16|64);
 node(8).click();assert.equal(picked,8);
 node('Space').pointercancel({pointerId:3});assert.equal(pad.read(0),65);
 window.blur();assert.equal(pad.read(0),0);assert.ok(stopped);
 node('stick').pointermove({pointerId:1,clientX:0,clientY:50});assert.equal(pad.read(0),0);
});
