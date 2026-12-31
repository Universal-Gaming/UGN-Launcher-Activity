// Wire order matches the Launcher Gateway's existing movement mask.
const codes=['KeyW','KeyS','KeyA','KeyD','Space','ShiftLeft','ControlLeft'];
export function direction(x,y){
 const length=Math.hypot(x,y);
 if(length<.2)return 0;
 return (Math.abs(y)/length>.38?(y<0?1:2):0)|(Math.abs(x)/length>.38?(x<0?4:8):0);
}
export function controls(listen,canvas,active,look,select,act,stop){
 const el=id=>document.getElementById(id),keys=new Set(),pressed=new Map();
 const stick=el('stick'),knob=el('knob');
 let thumb,drag,axis=0,slot=0,shown=-1;
 const slots=Array.from(document.querySelectorAll('#slots button'));
 function highlight(i){
   slot=i;if(i===shown)return;shown=i;slots.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
 }
 function pick(i){if(active()){highlight((i+9)%9);select(slot)}}
 slots.forEach((b,i)=>listen(b,'click',()=>pick(i)));
 function center(){thumb=null;axis=0;knob.style.transform=''}
 function reset(){
   keys.clear();pressed.clear();drag=null;
   if(thumb!=null)center();
   if(active())stop();
 }
 function move(e){
   if(e.pointerId!==thumb)return;
   const r=stick.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*2-1,y=(e.clientY-r.top)/r.height*2-1;
   const scale=r.width*.31/Math.max(1,Math.hypot(x,y));
   knob.style.transform='translate('+x*scale+'px,'+y*scale+'px)';
   axis=direction(x,y);
 }
 listen(stick,'pointerdown',e=>{
   if(!active()||thumb!=null)return;
   thumb=e.pointerId;stick.setPointerCapture(thumb);move(e)
 });
 listen(stick,'pointermove',move);
 for(const event of ['pointerup','pointercancel','lostpointercapture']){
   listen(stick,event,e=>{if(e.pointerId===thumb)center()});
   listen(canvas,event,e=>{if(e.pointerId===drag?.id)drag=null});
 }
 listen(canvas,'pointerdown',e=>{
   if(!active()||drag||e.button!==0)return;
   canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY}
 });
 listen(canvas,'pointermove',e=>{
   if(drag?.id!==e.pointerId||!active())return;
   look(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY
 });
 listen(canvas,'contextmenu',e=>{e.preventDefault();if(active()&&e.pointerType==='mouse'&&e.button===2)act('attack')});
 listen(canvas,'wheel',e=>{e.preventDefault();pick(slot+Math.sign(e.deltaY))});
 for(const b of document.querySelectorAll('#pad [data-key]')){
   listen(b,'pointerdown',e=>{if(active()){b.setPointerCapture(e.pointerId);pressed.set(e.pointerId,b.dataset.key)}});
   for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(b,event,e=>pressed.delete(e.pointerId));
 }
 for(const b of document.querySelectorAll('#pad [data-act]'))listen(b,'click',()=>{if(active())act(b.dataset.act)});
 listen(window,'keydown',e=>{
   if(!active()||e.altKey||e.metaKey||e.isComposing)return;
   if(codes.includes(e.code)||e.code.startsWith('Arrow')){e.preventDefault();keys.add(e.code)}
   if(e.repeat)return;
   if(/^Digit[1-9]$/.test(e.code))pick(+e.code[5]-1);
   if(e.code==='KeyG'&&!el('guard').hidden)act('guard');
   if(e.code==='KeyR')act('attack');
   if(e.code==='KeyF')act('use');if(e.code==='KeyQ')act('dig');
 });
 listen(window,'keyup',e=>keys.delete(e.code));
 listen(window,'blur',reset);listen(document,'visibilitychange',reset);
 listen(window,'resize',reset);
 listen(el('ready'),'contextmenu',e=>e.preventDefault());
 return {reset,highlight,read(dt){
   const x=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')),y=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));
   if(x||y)look(x*dt*220,y*dt*220);
   let bits=axis;
   for(const key of [...keys,...pressed.values()]){const i=codes.indexOf(key);if(i>=0)bits|=1<<i}
   return bits;
 }};
}
