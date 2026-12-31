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
test('all ten recipes match the installed 1.21.8 recipe data and practice costs',async()=>{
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
