import {test} from 'node:test';import assert from 'node:assert/strict';import {sourceModule,config,seed} from './helpers.mjs';
const {parseImport,mergeImport}=await sourceModule('exchange');
test('개별·일괄·전체 백업 가져오기 형식',()=>{
  const c=seed();for(const v of [{kind:'component-studio-component',component:c},{kind:'component-studio-components',components:[c]},config(c)])assert.equal(parseImport(v).config.components[0].source,c.source);
  assert.throws(()=>parseImport({kind:'foreign'}));
});
test('중복 복제·태그 충돌 자동 해소·원본 유지',()=>{
  const c=seed();c.enabled=c.trusted=true;const a=config(c),result=mergeImport(a,config(c),'duplicate');assert.equal(a.components.length,1);assert.equal(result.components.length,2);assert.notEqual(result.components[1].tag,c.tag);assert.notEqual(result.components[1].id,c.id);assert.equal(result.components[1].originalSource,c.originalSource);assert.equal(result.components[1].trusted,false);assert.equal(result.components[1].enabled,false);
});
test('덮어쓰기·복원은 현재 저장 revision을 보존',()=>{
  const c=seed(),old=config(c);old.revision=7;const change=seed();change.name='가져온 버전';const incoming=config(change);incoming.revision=99;incoming.enabled=false;const over=mergeImport(old,incoming,'overwrite');assert.equal(over.components.length,1);assert.equal(over.revision,7);assert.equal(over.components[0].name,change.name);const restored=mergeImport(old,incoming,'restore');assert.equal(restored.enabled,false);assert.equal(restored.revision,7);assert.deepEqual(restored.components[0].scope,change.scope);
});
