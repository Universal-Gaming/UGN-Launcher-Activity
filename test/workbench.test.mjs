import {ingredients,transfer} from '../src/workbench.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
test('recipe counts include split stacks and hotbar without changing inventory',()=>{
 const slots=Array(36).fill(null);
 slots[0]={name:'oak_planks',count:1};slots[35]={name:'oak_planks',count:2};
 const saved=structuredClone(slots);
 assert.deepEqual(ingredients(slots,{oak_planks:2,stick:1}),[
  {name:'oak_planks',have:3,need:2,missing:0},{name:'stick',have:0,need:1,missing:1}
 ]);
 assert.deepEqual(slots,saved);
});
test('quick transfers preserve the revision and only target nine hotbar cells',()=>{
 for(let i=1;i<=9;i++){
   assert.deepEqual(transfer(0,i,51),{from:0,to:26+i,revision:51,action:'swap'});
   assert.equal(transfer(26+i,i,51),null);
 }
 for(const i of [-1,0,1.5,10,NaN])assert.equal(transfer(0,i,10),null);
 assert.equal(transfer(-1,1,10),null);
});
