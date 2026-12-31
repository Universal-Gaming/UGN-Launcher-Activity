'use strict';
const recipes=[
 ['oak_planks',4,false,{oak_log:1}],['stick',4,false,{oak_planks:2}],
 ['crafting_table',1,false,{oak_planks:4}],['torch',4,false,{coal:1,stick:1}],
 ['wooden_sword',1,true,{oak_planks:2,stick:1}],['stone_sword',1,true,{cobblestone:2,stick:1}],
 ['wooden_pickaxe',1,true,{oak_planks:3,stick:2}],['stone_pickaxe',1,true,{cobblestone:3,stick:2}],
 ['iron_sword',1,true,{iron_ingot:2,stick:1}],['bread',1,true,{wheat:3}]
];
const label=s=>s.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
function preview(slots,recipe,table){
 if(!recipe||recipe[2]&&!table)return null;
 const next=slots.map(i=>i&&{...i});
 for(const [name,n] of Object.entries(recipe[3])){
   let need=n;
   next.forEach((item,i)=>{
     if(item?.name!==name||!need)return;
     const used=Math.min(need,item.count);need-=used;item.count-=used;
     if(!item.count)next[i]=null;
   });
   if(need)return null;
 }
 const [name,count]=recipe;
 const index=next.indexOf(null);
 if(index<0)return null;
 next[index]={name,count};return next;
}
// Only fixed recipes and inventory slots from the current server snapshot are accepted.
function operations(bot,send){
 let revision=0,last='',busy=false,lastHit=-Infinity;
 const note=text=>send({event:'feedback',text});
 function table(){
   const b=bot.blockAtCursor(4);
   return b?.name==='crafting_table'?b:null;
 }
 function snapshot(force=false){
   if(busy)return;
   const slots=bot.inventory.slots.slice(9,45).map(i=>i?{name:i.name,count:i.count}:null);
   const atTable=!!table(),key=JSON.stringify([slots,atTable]);
   if(key!==last||force){
     if(key!==last)revision++;
     last=key;send({event:'bag',slots,table:atTable,revision});
   }
 }
 async function perform(m){
   if(busy)return;
   if(bot.currentWindow||bot.inventory.selectedItem||bot.targetDigBlock)return note('Finish the current interaction first.');
   if(m.action==='attack'){
     const now=Date.now();
     if(now-lastHit<650)return;
     const target=bot.entityAtCursor(3);
     if(!target||target.position.distanceTo(bot.entity.position)>3||target===bot.entity||target.isValid===false||!['mob','animal','hostile','passive','player'].includes(target.type))return note('Aim at a nearby target.');
     lastHit=now;bot.attack(target);note('Swing sent');return;
   }
   snapshot();
   if(m.revision!==revision)return note('Inventory changed. Select again.');
   busy=true;
   try{
     if(m.action==='swap'){
       const {from,to}=m;
       if(![from,to].every(n=>Number.isInteger(n)&&n>=0&&n<36)||from===to||!bot.inventory.slots[from+9])return;
       await bot.moveSlotItem(from+9,to+9);
     }else if(m.action==='craft'){
       const spec=Number.isInteger(m.recipe)&&recipes[m.recipe];
       if(!spec)return;
       const [name,count,required,cost]=spec;
       const block=required?table():null;
       if(required&&!block)return note('Aim at a crafting table within reach.');
       if(!bot.inventory.slots.slice(9,45).includes(null))return note('Free one slot first.');
       const recipe=bot.recipesFor(bot.registry.itemsByName[name].id,null,count,block).find(r=>{
         const inputs=r.delta.filter(d=>d.count<0);
         return r.result.count===count&&inputs.length===Object.keys(cost).length&&inputs.every(d=>cost[bot.registry.items[d.id].name]===-d.count);
       });
       if(!recipe)return note('Missing ingredients or recipe unavailable.');
       await bot.craft(recipe,1,block);note('Crafted '+label(name));
     }
   }catch{note('Inventory action failed. Check your items.')}
   finally{busy=false;snapshot(true)}
 }
 return {snapshot,perform,get busy(){return busy}};
}
module.exports={recipes,label,preview,operations};
