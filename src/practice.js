import {viewport} from './view.js';
import {controls} from './controls.mjs';

// Standalone input range. No identity, tickets, sockets or server objects.
export function practice(){
 const el=id=>document.getElementById(id),canvas=el('world'),abort=new AbortController();
 const listen=(node,event,fn)=>node.addEventListener(event,fn,{signal:abort.signal});
 if(!el('session').hidden)return;
 let display;
 try{display=viewport(canvas,true)}catch{el('message').textContent='Practice needs WebGL 2. Try a hardware-accelerated browser.';return}
 el('menu').hidden=true;
 for(const id of ['session','ready','pad'])el(id).hidden=false;
 el('leave').textContent='Exit';
 let x=0,y=0,z=3,yaw=0,pitch=-.18,v=0,slot=0,raf,prev=0,ground=true,done=false;
 const tiles=[],colors=[0x40ecff,0xffc26d,0xcab0ff,0x89ffbd,0xff8498,0xffffff,0x7386ff,0xff9de5,0x28d7b8];
 for(let i=-4;i<=4;i++)for(let j=-9;j<=5;j++){
   const edge=Math.abs(i)===4;
   tiles.push([i,-.5,j,edge?0x444077:Math.abs(i)<=1&&j%2===0?0x427da2:(i+j)%2?0x293761:0x343f72]);
   if(Math.abs(i)===2)tiles.push([i,.012,j,0x77faff,.09,.024,.89]);
   if(edge&&j%3===0)tiles.push([i,1,j,0x7364cf,.6,2,.6],[i,2.15,j,0x67fff1,.7,.3,.7]);
 }
 for(const a of [-1,1])tiles.push([a*1.65,1.6,-7,0x28e6ce,.35,3.2,.5]);
 tiles.push([0,3.25,-7,0x28e6ce,3.65,.3,.5],[0,.02,-7,0x28e6ce,3,.04,1]);
 for(const i of [-3,3])for(let j=-8;j<=4;j+=3)tiles.push([i,.7,j,0x544899,1,1.4,1]);
 let barrier=true,beacon=false;
 function draw(){display.map([...tiles,...(barrier?[[0,.45,-1,0xff9e44,3,.9,1]]:[]),...(beacon?[[0,1.6,-7,colors[slot],2.8,3,.08]]:[])])}
 function hint(){
   el('note').textContent='Practice · '+(done?'Gate reached! Use to light it.':barrier?'Jump the orange hurdle or dig nearby.':'Walk through the cyan gate.');
 }
 function action(a){
   if(a==='dig'&&barrier&&Math.abs(x)<2&&Math.abs(z+1)<3&&y<.2){barrier=false;draw();hint()}
   else if(a==='use'&&done){beacon=true;draw();el('note').textContent='Practice complete · Gate lit!'}
   else el('note').textContent=a==='dig'?'Practice · Move closer to the orange hurdle.':'Practice · Reach the gate first.';
 }
 function reset(){x=0;y=0;z=3;v=0;ground=true;done=false;barrier=true;beacon=false;yaw=0;pitch=-.18;draw();hint()}
 const input=controls(listen,canvas,()=>true,(dx,dy)=>{yaw-=dx*.005;pitch=Math.max(-1.54,Math.min(1.54,pitch-dy*.005))},
    i=>{slot=i;draw()},action,()=>{});
 input.highlight(0);reset();
 function step(now){
   const elapsed=Math.max(0,Math.min(.25,(now-prev)/1000));prev=now;
   if(document.hidden){raf=requestAnimationFrame(step);return}
   const k=input.read(elapsed),f=(k&1?1:0)-(k&2?1:0),r=(k&8?1:0)-(k&4?1:0);
   const steps=Math.max(1,Math.ceil(elapsed*60)),dt=elapsed/steps;
   for(let n=0;n<steps;n++){
   const speed=k&32?1.4:k&64?5.6:4.3,d=dt*speed/Math.max(1,Math.hypot(f,r));
   if(ground&&(k&16)){v=8;ground=false}
   v-=24*dt;
   const nx=x+(Math.cos(yaw)*r-Math.sin(yaw)*f)*d,nz=z-(Math.cos(yaw)*f+Math.sin(yaw)*r)*d;
   const obstacle=(a,b)=>barrier&&Math.abs(a)<1.78&&Math.abs(b+1)<.78;
   const clear=(a,b)=>!(Math.abs(Math.abs(a)-1.65)<.45&&Math.abs(b+7)<.5)&&Math.abs(a)<3.72&&b<5.2&&b> -9.2&&(!obstacle(a,b)||y>=.9)&&
     !(Math.abs(a)>2.22&&Math.abs(a)<3.78&&[-8,-5,-2,1,4].some(c=>Math.abs(b-c)<.78));
   if(clear(nx,z))x=nx;if(clear(x,nz))z=nz;
   const floor=obstacle(x,z) ? .9 : 0;
   y=Math.max(floor,y+v*dt);ground=y===floor;if(ground)v=0;
   if(!done&&Math.abs(x)<1.5&&Math.abs(z+7)<.7){done=true;hint()}
   }
   display.look(yaw,pitch);display.state([x,y,z],[]);
   const label=(ground?(k&32?'Sneak':k&64?'Sprint':f||r?'Walk':'Ready'):'Jump')+'  ·  Slot '+(slot+1);
   if(el('hud').textContent!==label)el('hud').textContent=label;
   raf=requestAnimationFrame(step)
 }
 function exit(){
   abort.abort();cancelAnimationFrame(raf);display.close();input.reset();
   for(const id of ['session','ready','pad'])el(id).hidden=true;
   el('menu').hidden=false;el('leave').textContent='Disconnect';el('hud').textContent='';
 }
 listen(el('leave'),'click',exit);listen(window,'pagehide',exit);
 listen(window,'keydown',e=>{if(e.code==='Escape')exit()});
 raf=requestAnimationFrame(step)
}
