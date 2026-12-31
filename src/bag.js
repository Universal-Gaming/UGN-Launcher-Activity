import {ingredients,transfer} from './workbench.mjs';
import kit from '../gateway/session/kit.cjs';
const {recipes,preview,label}=kit;
const el=id=>document.getElementById(id);
export function bag(listen,send,reset,training=false){
 const modal=el('pack'),grid=el('items'),list=el('recipes'),info=el('itemNote');
 const strip=el('quickMove'),filter=el('filterRecipes');
 let readyOnly=false;
 let data,selected=-1,open=false,craft=false;
 const quick=Array.from(document.querySelectorAll('#slots button'));
 function describe(i){return i?label(i.name)+' ×'+i.count:'Empty'}
 function equip(number){
   if(!open||craft||!data||selected<0)return;
   const command=transfer(selected,number,data.revision);
   selected=-1;
   if(command)send(command);
   render()
 }
 function render(){
   filter.hidden=!craft;
   filter.setAttribute('aria-pressed',String(readyOnly));
   strip.hidden=selected<0||craft;
   strip.replaceChildren();
   if(!strip.hidden){
     quick.forEach((key,i)=>{
       const b=document.createElement('button');
       b.textContent=String(i+1);
       b.title='Hotbar '+(i+1)+' · '+describe(data.slots[27+i]);
       b.setAttribute('aria-label',b.title);
       b.onclick=()=>equip(i+1);strip.append(b)
     })
   }
   grid.hidden=craft;list.hidden=!craft;
   el('itemsTab').setAttribute('aria-pressed',String(!craft));
   el('craftTab').setAttribute('aria-pressed',String(craft));
   grid.replaceChildren();list.replaceChildren();
   if(!data){info.textContent='Waiting for Gateway inventory…';return}
   const {slots,table,revision}=data;
   info.textContent=craft?(table?'Crafting table in reach':'Hand crafting · Aim at a table for tools'):(selected<0?'Pick a stack, then a destination. Cyan slots are your hotbar.':describe(slots[selected])+' · Choose a slot or use 1–9 below.');
   if(craft){
     let available=0;
     recipes.forEach((r,i)=>{
       const b=document.createElement('button'),[name,count,needs,cost]=r;
       b.disabled=!preview(slots,r,table)||!slots.includes(null);
       if(!b.disabled)available++;
       if(readyOnly&&b.disabled)return;
       b.textContent=label(name)+' ×'+count;
       const line=document.createElement('span');
       for(const part of ingredients(slots,cost)){
         const tag=document.createElement('span');
         tag.className=part.missing?'short':'enough';
         tag.textContent=label(part.name)+' '+part.have+'/'+part.need;
         line.append(tag)
       }
       if(needs&&!table)line.append(' · Table required');
       b.append(line);
       b.onclick=()=>send({action:'craft',recipe:i,revision});
       list.append(b);
     });
     filter.textContent=(readyOnly?'✓ ':'')+'Craftable only ('+available+'/'+recipes.length+')';
     if(readyOnly&&!available)info.textContent='No recipes ready. Turn off the filter to see missing ingredients.';
     if(!slots.includes(null))info.textContent='Free a slot before crafting.';
     return;
   }
   slots.forEach((item,i)=>{
     const b=document.createElement('button');
     b.setAttribute('aria-label','Slot '+(i+1)+' '+describe(item));
     b.setAttribute('aria-pressed',String(selected===i));
     b.textContent=item?label(item.name):i>=27?String(i-26):'·';
     if(item){const n=document.createElement('strong');n.textContent='×'+item.count;b.append(n)}
     b.onclick=()=>{
       if(selected<0){if(item)selected=i}
       else{
         const from=selected;selected=-1;
         if(from!==i)send({action:'swap',from,to:i,revision});
       }
       render();
     };
     grid.append(b)
   })
 }
 function toggle(show){
   reset();readyOnly=false;open=show;modal.hidden=!open;selected=-1;
   if(open){craft=false;render();el('closeBag').focus()}
 }
 function update(m){
   if(!Array.isArray(m.slots)||m.slots.length!==36)return;
   data=m;selected=-1;
   quick.forEach((b,i)=>{
     const item=m.slots[27+i];
     b.textContent=item?item.name.split('_').map(w=>w.slice(0,2)).join('').slice(0,4).toUpperCase()+'\n'+item.count:String(i+1);
     b.title=describe(item);b.setAttribute('aria-label','Slot '+(i+1)+' '+describe(item));
   });
   if(open)render();
 }
 listen(filter,'click',()=>{readyOnly=!readyOnly;render()});
 listen(el('bag'),'click',()=>toggle(true));
 listen(el('closeBag'),'click',()=>toggle(false));
 listen(el('itemsTab'),'click',()=>{selected=-1;craft=false;render()});
 listen(el('craftTab'),'click',()=>{selected=-1;craft=true;render()});
 listen(window,'keydown',e=>{
   if(e.repeat||e.altKey||e.metaKey||e.ctrlKey||el('pad').hidden)return;
   if(open&&selected>=0&&/^Digit[1-9]$/.test(e.code)){e.preventDefault();equip(Number(e.code[5]));return}
   if(e.code==='KeyE'||(open&&e.code==='Escape')){e.preventDefault();toggle(!open)}
 });
 function clear(){
   strip.replaceChildren();open=false;modal.hidden=true;data=null;selected=-1;
   grid.replaceChildren();list.replaceChildren();
   quick.forEach((b,i)=>{b.textContent=String(i+1);b.title='';b.setAttribute('aria-label','Slot '+(i+1))})
 }
 el('packTitle').textContent=training?'Training kit':'Inventory';
 return {update,clear,get open(){return open},feedback(t){(open?info:el('note')).textContent=t}};
}
