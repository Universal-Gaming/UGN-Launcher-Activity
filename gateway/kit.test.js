const test=require('node:test'),assert=require('node:assert/strict');
const {recipes,preview,operations}=require('./session/kit.cjs');
const registry=require('minecraft-data')('1.21.8');
function world(){
 const messages=[],calls=[],slots=Array(46).fill(null);
 const bot={registry,entity:{position:{}},inventory:{slots,count(id){
   return slots.slice(9,45).reduce((n,item)=>n+(item?.name===registry.items[id].name?item.count:0),0)
 }},blockAtCursor:()=>null,entityAtCursor:()=>null,attack:t=>calls.push(t),
 moveSlotItem:async(i,j)=>{calls.push([i,j]);[slots[i],slots[j]]=[slots[j],slots[i]]}};
 require('mineflayer/lib/plugins/craft')(bot);
 bot.craft=async(r,n,table)=>calls.push([r.result.id,n,table]);
 const game=operations(bot,m=>messages.push(m));
 return {game,bot,slots,messages,calls}
}
test('all starter recipes match the installed 1.21.8 recipe data and practice costs',async()=>{
 for(const [recipe,spec] of recipes.entries()){
   const {game,bot,slots,calls}=world();
   const table={name:'crafting_table'};
   if(spec[2])bot.blockAtCursor=()=>table;
   Object.entries(spec[3]).forEach(([name,count],i)=>slots[9+i]={name,count});
   const result=preview(slots.slice(9,45),spec,true);
   assert.equal(result.find(i=>i)?.name,spec[0]);
   game.snapshot();await game.perform({action:'craft',recipe,revision:1});
   assert.deepEqual(calls,[[registry.itemsByName[spec[0]].id,1,spec[2]?table:null]],spec[0])
 }
});
test('missing table, stale inventory and missing ingredients do not craft',async()=>{
 const {game,slots,calls}=world();slots[9]={name:'oak_planks',count:2};slots[10]={name:'stick',count:1};
 game.snapshot();await game.perform({action:'craft',recipe:4,revision:1});
 await game.perform({action:'craft',recipe:0,revision:1});
 slots[9].count=3;await game.perform({action:'craft',recipe:1,revision:1});
 assert.deepEqual(calls,[])
});
test('only normal inventory and hotbar slots can be moved',async()=>{
 const {game,slots,calls}=world();slots[9]={name:'stick',count:3};game.snapshot();
 for(const to of [-1,36,1.5,'27',27])await game.perform({action:'swap',from:0,to,revision:1});
 assert.deepEqual(calls,[[9,36]]);assert.equal(slots[36].count,3)
});
test('melee uses only in-range cursor targets and enforces cooldown',async()=>{
 const {game,bot,calls}=world();
 const hit={action:'attack',target:123};
 await game.perform(hit);
 let distance=4;const target={position:{distanceTo:()=>distance},type:'hostile'};
 bot.entityAtCursor=()=>target;await game.perform(hit);assert.equal(calls.length,0);
 distance=2;await game.perform(hit);await game.perform(hit);assert.deepEqual(calls,[target])
});
test('armor and offhand equip, reject wrong armor type, remove to empty slot',async()=>{
 const {bot,slots,game,calls}=world();
 slots[9]={name:'iron_helmet',count:1};slots[10]={name:'shield',count:1};
 game.snapshot();
 await game.perform({action:'gear',part:2,from:0,revision:1});
 assert.equal(calls.length,0);
 await game.perform({action:'gear',part:0,from:0,revision:1});
 await game.perform({action:'gear',part:4,from:1,revision:2});
 assert.equal(slots[5].name,'iron_helmet');assert.equal(slots[45].name,'shield');
 await game.perform({action:'gear',part:0,from:-1,revision:3});
 assert.equal(slots[9].name,'iron_helmet');assert.equal(slots[5],null);
});
for(const n of [27,54])test('chest '+n+' transfers only in a matching open window',async()=>{
 const {game,bot,messages}=world();
 const block={name:'chest',position:{}};
 const win={id:4,type:'minecraft:generic_9x'+n/9,title:{translate:n===27?'container.chest':'container.chestDouble'},inventoryStart:n,slots:Array(n+36).fill(null),selectedItem:null,close(){bot.currentWindow=null}};
 win.slots[0]={name:'stone',count:23};
 bot.entity.position.distanceTo=()=>2;bot.blockAt=()=>block;
 bot.openContainer=async()=>bot.currentWindow=win;
 bot.clickWindow=async i=>{[win.selectedItem,win.slots[i]]=[win.slots[i],win.selectedItem]};
 await game.open(block);
 assert.equal(messages.at(-1).storage.length,n);
 const take={action:'store',direction:'take',from:0,revision:1};
 await game.perform({...take,revision:0});assert.equal(win.slots[n],null);
 await game.perform(take);assert.equal(win.slots[n].count,23);assert.equal(win.slots[0],null);
 await game.perform({...take,direction:'put',revision:2});assert.equal(win.slots[0].count,23);
 bot.entity.position.distanceTo=()=>8;
 await game.perform({...take,revision:3});assert.equal(win.slots[n],null);assert.equal(bot.currentWindow,null);
});
test('bow needs ammunition and a second player input, cancellation never fires',async()=>{
 const {game,bot,slots,calls}=world();
 bot.heldItem={name:'bow'};bot.quickBarSlot=1;
 bot.activateItem=()=>calls.push('draw');bot.deactivateItem=()=>calls.push('fire');
 bot.setQuickBarSlot=i=>calls.push(i);
 const attack={action:'attack'};
 await game.perform(attack);assert.equal(calls.length,0);
 slots[45]={name:'arrow',count:8};
 await game.perform(attack);assert.equal(game.drawing,true);
 game.cancel();assert.deepEqual(calls,['draw',2,1]);
 await game.perform(attack);await game.perform(attack);
 assert.deepEqual(calls,['draw',2,1,'draw','fire']);
});
test('shield requires an equipped offhand and releases on cancel',async()=>{
 const {bot,game,calls,slots}=world();
 bot.activateItem=off=>calls.push(off);bot.deactivateItem=()=>calls.push('stop');
 await game.perform({action:'guard'});assert.equal(calls.length,0);
 slots[45]={name:'shield',count:1};
 await game.perform({action:'guard'});game.cancel();
 assert.deepEqual(calls,[true,'stop']);
});
test('ignore server menus masquerading as chest windows',async()=>{
 const {bot,game,messages}=world();
 const win={inventoryStart:27,type:'minecraft:generic_9x3',title:{text:'Server menu'},close(){bot.currentWindow=null}};
 bot.openContainer=async()=>bot.currentWindow=win;
 await game.open({name:'chest'});
 assert.equal(bot.currentWindow,null);assert.equal(messages.at(-1).storage,null)
});
