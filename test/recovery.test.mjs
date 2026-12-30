import test from 'node:test';
import assert from 'node:assert/strict';
import {previous,remember,forget} from '../src/recovery.mjs';
const storage=()=>{
 const data=new Map();
 return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
};
const a='123456789012345678',b='123456789012345679',id='1'.repeat(64);
test('Android relaunch preserves only the matching pending request',()=>{
 globalThis.sessionStorage=storage();globalThis.localStorage=storage();
 remember(a,id);globalThis.sessionStorage=storage();
 assert.equal(previous(a).id,id);
 assert.deepEqual(Object.keys(previous()).sort(),['id','until','user']);
 assert.equal(previous(b),undefined);
 forget('2'.repeat(64));assert.equal(previous(a).id,id);
 forget(id);assert.equal(previous(),undefined);
});
test('expires and fails safely if one storage area is blocked',t=>{
 globalThis.localStorage=null;globalThis.sessionStorage=storage();
 const start=Date.now();t.mock.method(Date,'now',()=>start);
 remember(a,id);assert.equal(previous(a).id,id);
 Date.now.mock.mockImplementation(()=>start+150001);
 assert.equal(previous(a),undefined);
});
