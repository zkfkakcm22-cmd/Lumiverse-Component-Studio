import {test} from 'node:test';import assert from 'node:assert/strict';import {sourceModule,seed,config,bootBackend} from './helpers.mjs';
const {Diagnostics}=await sourceModule('diagnostics');
test('기본 operator 설치의 사용자 ID 전달·render·지침 주입 회귀',async()=>{
  const c=seed();c.enabled=true;c.scope.mode='characters';c.scope.characters=['char-a'];c.prompt.enabled=true;c.prompt.text='반드시 출력';const h=await bootBackend(config(c));
  assert.ok((await h.process({content:c.preview})).content.includes('data-component-studio='));assert.ok((await h.inject([{role:'user',content:'진행'}])).some(m=>m.content==='반드시 출력'));
  h.message({action:'diagnostics',requestId:'diag'});await new Promise(r=>setTimeout(r,20));const response=h.replies.find(r=>r[0].requestId==='diag')[0];assert.ok(response.entries.some(e=>e.stage==='서버 render'));assert.ok(response.entries.some(e=>e.stage==='출력 지침'&&e.details.injected.length===1));assert.equal(h.writes,0);
});
test('연결·필수 속성·파싱 실패를 한국어 단계별로 노출',async()=>{
  const c=seed();c.enabled=true;c.scope.mode='global';const h=await bootBackend(config(c));await h.process({content:'<SpyHUD mission="🔫" />'});await h.process({content:'<SpyHUD turn="1" mission={foo} />'});h.message({action:'diagnostics',requestId:'diag'});await new Promise(r=>setTimeout(r,20));const entries=h.replies.find(r=>r[0].requestId==='diag')[0].entries;assert.ok(entries.some(e=>e.stage==='속성 검사'&&e.message.includes('turn')));assert.ok(entries.some(e=>e.stage==='호출 파싱'));assert.ok(!JSON.stringify(entries).includes(c.preview));
});
test('세션 진단은 기록 수 제한·중복 제거·설정 분리',()=>{
  const d=new Diagnostics();for(let n=0;n<200;n++)d.add('정보','테스트','동작',{n});assert.equal(d.entries.length,160);d.add('정보','테스트','동작',{n:199});assert.equal(d.entries.length,160);const report=d.report({host:{lumiverseVersion:'1.3.0'},state:{get:()=>({chatId:'x'})},dom:{}});assert.equal(report.host,'1.3.0');d.clear();assert.equal(d.entries.length,0);
});
test('현재 원문 검사는 읽기 전용이며 자동 render 호출로 오인하지 않음',async()=>{
  const c=seed();c.enabled=true;c.scope.mode='global';const h=await bootBackend(config(c));const before=JSON.stringify(h.state);h.message({action:'inspect',chatId:'chat-a',requestId:'inspect'});await new Promise(r=>setTimeout(r,20));const result=h.replies.find(r=>r[0].requestId==='inspect')[0];assert.equal(result.ok,true);assert.equal(result.summary[0].markerProduced,true);assert.ok(result.entries.some(e=>e.stage==='진단 재실행'));assert.ok(!result.entries.some(e=>e.stage==='서버 render'));assert.equal(JSON.stringify(h.state),before);assert.equal(h.writes,0);
});
