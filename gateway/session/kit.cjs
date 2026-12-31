'use strict';
const recipes=[
 ['oak_planks',4,false,{oak_log:1}],['stick',4,false,{oak_planks:2}],
 ['crafting_table',1,false,{oak_planks:4}],['torch',4,false,{coal:1,stick:1}],
 ['wooden_sword',1,true,{oak_planks:2,stick:1}],['stone_sword',1,true,{cobblestone:2,stick:1}],
 ['wooden_pickaxe',1,true,{oak_planks:3,stick:2}],['stone_pickaxe',1,true,{cobblestone:3,stick:2}],
 ['iron_sword',1,true,{iron_ingot:2,stick:1}],['bread',1,true,{wheat:3}],
 ['bow',1,true,{stick:3,string:3}],['arrow',4,true,{flint:1,stick:1,feather:1}],
 ['chest',1,true,{oak_planks:8}],['shield',1,true,{oak_planks:6,iron_ingot:1}],
 ['furnace',1,true,{cobblestone:8}],['iron_pickaxe',1,true,{iron_ingot:3,stick:2}],
 ['iron_axe',1,true,{iron_ingot:3,stick:2}],['iron_shovel',1,true,{iron_ingot:1,stick:2}],
 ...['iron','leather','diamond'].flatMap(material=>['helmet','chestplate','leggings','boots'].map((part,i)=>
   [material+'_'+part,1,true,{[material==='iron'?'iron_ingot':material]:[5,8,7,4][i]}]))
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
const gearSlots=[5,6,7,8,45];
const parts=['Helmet','Chestplate','Leggings','Boots','Offhand'];
function fits(name,index){
 return !!name&&(index===4||index>=0&&index<4&&name.endsWith('_'+parts[index].toLowerCase()));
}
function operations(bot,send){
 let guarding=false,chest=null,origin=null,drawing=false,closeRequested=false;
 const simplify=i=>i?{name:i.name,count:i.count}:null;
 function cancel(){
   if(guarding){guarding=false;bot.deactivateItem();send({event:'guard',active:false})}
   if(!drawing)return;
   drawing=false;
   const current=bot.quickBarSlot;bot.setQuickBarSlot((current+1)%9);bot.setQuickBarSlot(current);
   send({event:'draw',active:false});
 }
 function validChest(){
   return chest&&bot.currentWindow===chest&&bot.entity.position.distanceTo(origin)<5&&bot.blockAt(origin)?.name==='chest';
 }
 function close(){
   if(busy){closeRequested=true;return}
   const win=chest;chest=null;origin=null;
   if(win&&win===bot.currentWindow)win.close();
 }
 async function open(block){
   if(busy||drawing||bot.currentWindow||block?.name!=='chest')return;
   busy=true;
   try{
     const win=await bot.openContainer(block);
     if(bot.currentWindow!==win)return;
     if(!['container.chest','container.chestDouble'].includes(win.title?.translate)||![27,54].includes(win.inventoryStart)||!/^minecraft:(generic_9x[36]|chest)$/.test(win.type)){
       win.close();return note('Unsupported chest window.');
     }
     chest=win;origin=block.position;
   }catch{if(bot.currentWindow)bot.closeWindow(bot.currentWindow);note('Could not open this chest.')}
   finally{busy=false;if(closeRequested){closeRequested=false;close()}snapshot(true)}
 }
 let revision=0,last='',busy=false,lastHit=-Infinity;
 const note=text=>send({event:'feedback',text});
 function table(){
   const b=bot.blockAtCursor(4);
   return b?.name==='crafting_table'?b:null;
 }
 function snapshot(force=false){
   if(busy)return;
   if(guarding&&bot.inventory.slots[45]?.name!=='shield')cancel();
   if(chest&&!validChest())close();
   const start=chest?.inventoryStart??9,items=chest?.slots??bot.inventory.slots;
   const slots=items.slice(start,start+36).map(simplify);
   const gear=gearSlots.map(i=>simplify(bot.inventory.slots[i]));
   const storage=chest?items.slice(0,start).map(simplify):null;
   const atTable=!chest&&!!table(),key=JSON.stringify([slots,atTable,gear,storage,chest?.id]);
   if(key!==last||force){
     if(key!==last)revision++;
     last=key;send({event:'bag',slots,gear,storage,table:atTable,revision});
   }
 }
 async function perform(m){
   if(busy)return;
   if(m.action==='cancelDraw'){cancel();return}
   if(m.action==='guard'){
     if(guarding||drawing){cancel();return}
     if(bot.inventory.slots[45]?.name!=='shield'||bot.currentWindow||bot.targetDigBlock)return;
     bot.activateItem(true);guarding=true;send({event:'guard',active:true});return;
   }
   if(drawing){
     if(m.action==='attack'&&bot.heldItem?.name==='bow'){
       drawing=false;bot.deactivateItem();lastHit=Date.now();send({event:'draw',active:false});note('Bow released');
     }else cancel();
     return;
   }
   if(m.action==='store'){
     snapshot();
     if(!validChest()||m.revision!==revision||chest.selectedItem||!Number.isInteger(m.from)||!['take','put'].includes(m.direction))return;
     const n=chest.inventoryStart,take=m.direction==='take';
     if(m.from<0||m.from>=(take?n:36))return;
     const src=m.from+(take?0:n),dst=chest.slots.findIndex((v,i)=>!v&&i>=(take?n:0)&&i<(take?n+36:n));
     if(dst<0)return note('Free a destination slot first.');
     if(!chest.slots[src])return;
     busy=true;
     try{
       await bot.clickWindow(src,0,0);
       if(validChest()&&chest.selectedItem&&!chest.slots[dst])await bot.clickWindow(dst,0,0);
       if(validChest()&&chest.selectedItem&&!chest.slots[src])await bot.clickWindow(src,0,0);
     }finally{busy=false;if(closeRequested){closeRequested=false;close()}snapshot(true)}
     return;
   }
   if(bot.currentWindow||bot.inventory.selectedItem||bot.targetDigBlock)return note('Finish the current interaction first.');
   if(m.action==='attack'){
     const now=Date.now();
     if(now-lastHit<650)return;
     if(bot.heldItem?.name==='bow'){
       if(!bot.inventory.slots.slice(9,46).some(i=>i?.name==='arrow'))return note('Carry arrows to use a bow.');
       bot.activateItem();drawing=true;send({event:'draw',active:true});note('Bow drawn · Attack again to release.');return;
     }
     const target=bot.entityAtCursor(3);
     if(!target||target.position.distanceTo(bot.entity.position)>3||target===bot.entity||target.isValid===false||!['mob','animal','hostile','passive','player'].includes(target.type))return note('Aim at a nearby target.');
     lastHit=now;bot.attack(target);note('Swing sent');return;
   }
   snapshot();
   if(m.revision!==revision)return note('Inventory changed. Select again.');
   busy=true;
   try{
     if(m.action==='gear'){
       if(!Number.isInteger(m.part)||m.part<0||m.part>=gearSlots.length)return;
       const dest=gearSlots[m.part],items=bot.inventory.slots;
       if(m.from===-1){
         const free=items.findIndex((v,i)=>!v&&i>=9&&i<45);
         if(free<0)return note('Free a bag slot first.');
         if(items[dest])await bot.moveSlotItem(dest,free);
       }else if(Number.isInteger(m.from)&&m.from>=0&&m.from<36&&fits(items[m.from+9]?.name,m.part)){
         await bot.moveSlotItem(m.from+9,dest);
       }
     }else if(m.action==='swap'){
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
   finally{busy=false;closeRequested=false;snapshot(true)}
 }
 return {snapshot,perform,open,close,cancel,get guarding(){return guarding},get drawing(){return drawing},get busy(){return busy}};
}
module.exports={recipes,label,preview,operations,parts,fits};
