import {test} from 'node:test';import assert from 'node:assert/strict';import {sourceModule,config,seed,bootBackend} from './helpers.mjs';
const {transferRequest,splitConfig,manifest,assemble,CHUNK}=await sourceModule('transfer');
function wire(host,session='session-a',user='user-a'){
  let i=0;return async(action,data={})=>{
    const requestId=session+'-'+(++i);
    const bytes=Buffer.byteLength(JSON.stringify({type:'SPINDLE_BACKEND_MSG',extensionId:'test',payload:{channel:'component-studio',requestId,action,...data}}));
    assert.ok(bytes<1024*1024,'incoming frame '+bytes);
    host.message({requestId,action,...data},user,session);
    for(let n=0;n<200;n++){const item=host.replies.find(([r])=>r.requestId===requestId);if(item){const [r]=item;assert.ok(Buffer.byteLength(JSON.stringify(r))<1024*1024,'outgoing frame');if(!r.ok)throw Error(r.error);return r;}await new Promise(r=>setTimeout(r,1));}
    throw Error('response timeout');
  };
}
function large(){let c=seed();c.assets={};for(let i=0;i<7;i++)c.assets['font'+i+'.woff2']={name:'font'+i+'.woff2',mime:'font/woff2',data:'data:font/woff2;base64,'+'A'.repeat(1_600_000)};return config(c);}
test('11MB config roundtrip with atomic commit and small replies; lost acknowledgement retry is idempotent',async()=>{
 const start=config(seed()),host=await bootBackend(start),request=transferRequest(wire(host));
 const big=large();assert.ok(Buffer.byteLength(JSON.stringify(big))>10*1024*1024);
 const r=await request('save',{config:big,expectedRevision:0});assert.equal(r.config.revision,1);assert.equal(host.writes,1);
 const again=await request('save',{config:big,expectedRevision:0});assert.equal(again.config.revision,1);assert.equal(host.writes,1);
 const loaded=await request('load');assert.deepEqual(loaded.config,{...big,revision:1});
 const stale=structuredClone(big);stale.components[0].name='different';await assert.rejects(request('save',{config:stale,expectedRevision:0}),/다른 기기/);assert.equal(host.writes,1);
});
test('missing chunks do not write and session cannot use another session transfer',async()=>{
 const host=await bootBackend(config(seed())),a=wire(host),b=wire(host,'session-b');const raw=JSON.stringify(large()),h=manifest(raw);
 const {transferId}=await a('save_begin',{...h,expectedRevision:0});await assert.rejects(b('save_chunk',{transferId,index:0,chunk:raw.slice(0,CHUNK)}),/세션/);await assert.rejects(a('save_commit',{transferId}),/누락/);assert.equal(host.writes,0);
});
test('split/join preserves Korean, surrogate boundaries and detects changed data',()=>{
 const s='가'.repeat(CHUNK-1)+'😀'+'\\n'.repeat(100);const parts=splitConfig(s),h=manifest(s);assert.equal(assemble(h,parts),s);parts[0]='나'+parts[0].slice(1);assert.throws(()=>assemble(h,parts),/무결성/);
});
test('actual backup roundtrip (local optional fixture)',{skip:!process.env.CS_REAL_BACKUP},async()=>{
 const {readFileSync}=await import('node:fs');const backup=JSON.parse(readFileSync(process.env.CS_REAL_BACKUP,'utf8'));
 const host=await bootBackend({...backup,components:[],revision:backup.revision}),request=transferRequest(wire(host));
 await request('save',{config:backup,expectedRevision:backup.revision});const loaded=await request('load');
 assert.deepEqual(loaded.config,{...backup,revision:backup.revision+1});assert.equal(host.writes,1);
});
test('failed atomic replace leaves last committed state and retry succeeds',async()=>{
 const before=config(seed()),faults={move:true},host=await bootBackend(before,faults),request=transferRequest(wire(host));const next=structuredClone(before);next.components[0].name='changed';
 await assert.rejects(request('save',{config:next,expectedRevision:0}),/move failed/);assert.deepEqual(host.state,before);assert.equal(host.writes,0);
 faults.move=false;await request('save',{config:next,expectedRevision:0});assert.equal(host.writes,1);
});
test('existing file read failure must not seed or overwrite',async()=>{
 const before=config(seed()),host=await bootBackend(before,{read:'component-studio-v1.json'}),request=transferRequest(wire(host));
 await assert.rejects(request('load'),/read failed/);await assert.rejects(request('save',{config:before,expectedRevision:0}),/read failed/);assert.equal(host.writes,0);
});
