import {test} from 'node:test';import assert from 'node:assert/strict';import {sourceModule,config,seed} from './helpers.mjs';
const {StudioStore}=await sourceModule('store');
test('자동 저장 및 실행 취소·다시 실행 왕복',async()=>{
  let current=config(seed()),saved=0;const s=new StudioStore(async(action,data)=>action==='load'?{config:current}:(current={...data.config,revision:++saved},{config:current}));await s.load();s.change(cfg=>cfg.components[0].name='수정');assert.ok(s.canUndo);await s.flush();assert.equal(saved,1);assert.equal(s.config.revision,1);assert.equal(s.dirty,false);s.undo();assert.notEqual(s.config.components[0].name,'수정');assert.equal(s.config.revision,1);s.redo();assert.equal(s.config.components[0].name,'수정');await s.flush();s.destroy();
});
test('저장 중 타이핑한 변경도 순서대로 저장',async()=>{
  let current=config(seed()),release,saves=0;const s=new StudioStore(async(action,data)=>{if(action==='load')return{config:current};if(++saves===1)await new Promise(r=>release=r);current={...data.config,revision:saves};return{config:current};});await s.load();s.change(cfg=>cfg.components[0].name='첫 번째');const saving=s.flush();s.change(cfg=>cfg.components[0].name='두 번째');release();await saving;await new Promise(r=>setTimeout(r,20));assert.equal(saves,2);assert.equal(current.components[0].name,'두 번째');assert.equal(s.config.revision,2);s.destroy();
});
test('저장 실패는 초안을 유지하고 재시도 가능',async()=>{
  let fail=true;const s=new StudioStore(async(action,data)=>{if(action==='load')return{config:config(seed())};if(fail)throw Error('연결 끊김');return {config:{...data.config,revision:1}};});await s.load();s.change(cfg=>cfg.components[0].name='보존할 초안');await s.flush();assert.equal(s.dirty,true);assert.match(s.error,/연결/);assert.equal(s.config.components[0].name,'보존할 초안');fail=false;await s.flush();assert.equal(s.dirty,false);assert.equal(s.error,'');s.destroy();
});
test('다른 기기 설정을 불러오는 동안 작성한 초안을 덮어쓰지 않음',async()=>{
  let release,first=true;const s=new StudioStore(async()=>{if(first){first=false;return {config:config(seed())};}await new Promise(r=>release=r);return {config:config(seed())};});await s.load();const pending=s.load();s.change(cfg=>cfg.components[0].name='작업 중 초안');release();await pending;assert.equal(s.config.components[0].name,'작업 중 초안');assert.equal(s.dirty,true);assert.match(s.error,/초안/);s.destroy();
});
test('미저장 초안은 서버 revision이 일치할 때만 명시적으로 복구',async()=>{
 const current=config(seed()),draft=structuredClone(current);draft.components[0].name='복구할 초안';
 const rec={key:'old-tab',user:'user',at:1,config:draft},stale={...rec,key:'stale',config:{...draft,revision:99}};
 const writes=[],deleted=[],fake={list:async()=>[rec,stale],save:async(key,c)=>writes.push(structuredClone(c)),clear:async()=>{},remove:async key=>deleted.push(key)};
 const s=new StudioStore(async(action,data)=>action==='load'?{config:current,draftKey:'user'}:{config:{revision:data.expectedRevision+1}},fake);
 await s.load();assert.equal(s.recovery.length,2);assert.equal(s.dirty,false);s.recover(stale);assert.equal(s.dirty,false);s.recover(rec);assert.equal(s.config.components[0].name,'복구할 초안');assert.equal(s.dirty,true);await s.flush();await new Promise(r=>setTimeout(r,20));assert.equal(s.dirty,false);assert.ok(writes.some(x=>x.components[0].name==='복구할 초안'));assert.deepEqual(deleted,['old-tab']);s.destroy();
});
