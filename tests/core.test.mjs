import {test} from 'node:test';import assert from 'node:assert/strict';
import {sourceModule,seed,config,bootBackend} from './helpers.mjs';
const {parseCalls,parseAttrs,typedProps}=await sourceModule('parser');
const {validateConfig,applicable,blankComponent}=await sourceModule('model');
test('여러 호출·따옴표 안의 >·엔티티·서로 다른 태그',()=>{
  const text='본문\n<A title="a > b &quot;인용&quot;" count={2} />\n중간\n<B ok={true}></B>';
  const calls=parseCalls(text,['A','B']);assert.equal(calls.length,2);assert.equal(calls[0].attrs.title,'a > b "인용"');assert.equal(calls[1].attrs.ok,'true');assert.equal(text.slice(calls[0].start,calls[0].end),calls[0].full);
});
test('펜스·인라인 코드·이스케이프 호출은 실행하지 않음',()=>{
  assert.equal(parseCalls('```jsx\n<A />\n```\n`<A />`\n\\<A />\n<A />',['A']).length,1);
  assert.equal(parseCalls('~~~\n<A/>\n~~~\n<A/>',['A']).length,1);
});
test('스트리밍 미완성 태그를 임의로 완성하지 않음',()=>{
  for(const text of ['<A title="끝','<A title="값"','<A>','<A title={window.x} />'])assert.ok(parseCalls(text,['A']).every(c=>c.error)||parseCalls(text,['A']).length===0);
});
test('허용하지 않은 속성 표현식과 중복 속성 진단',()=>{
  assert.throws(()=>parseAttrs('title={fetch("url")}'));assert.throws(()=>parseAttrs('title="x" title="y"'),/중복/);
  assert.equal(parseCalls('<A x="1"?y="2"/>',['A'])[0].error,'속성 사이에 공백이 필요합니다.');
});
test('호출 속성 원형·기본값·필수·숫자·불리언·JSON',()=>{
  const c=blankComponent();c.props={n:{type:'number',required:true},ok:{type:'boolean'},obj:{type:'json'},text:{type:'string',default:'기본'}};
  const p=typedProps(c,{n:'2',ok:'false',obj:'[1,2]'});assert.equal(p.n,2);assert.equal(p.ok,false);assert.deepEqual(p.obj,[1,2]);assert.equal(p.text,'기본');assert.throws(()=>typedProps(c,{}),/필수/);assert.throws(()=>typedProps(c,{n:'a'}),/숫자/);
});
test('태그 대소문자 충돌 및 잘못된 백업 검사',()=>{
  const a=seed(),b=seed();b.id='other';b.tag='spyhud';assert.throws(()=>validateConfig(config(a,b)),/충돌/);assert.throws(()=>validateConfig({schema:2}),/버전/);
  b.tag='Other';b.scope.overrides={bad:'true'};assert.throws(()=>validateConfig(config(b)),/방별/);
});
test('여러 캐릭터·채팅방·방별 예외·전체 비활성화',()=>{
  const c=seed();c.enabled=true;c.scope={mode:'characters',characters:['char-a','char-b'],chats:[],overrides:{'chat-off':false,'chat-extra':true}};const cfg=config(c);
  assert.ok(applicable(c,cfg,'chat-a','char-a'));assert.ok(applicable(c,cfg,'chat-b','char-b'));assert.ok(!applicable(c,cfg,'chat-off','char-a'));assert.ok(!applicable(c,cfg,'chat-c','char-c'));assert.ok(applicable(c,cfg,'chat-extra','char-c'));cfg.enabled=false;assert.ok(!applicable(c,cfg,'chat-a','char-a'));
});
test('캐릭터 연결 뒤 추가 채팅방 연결을 함께 유지',()=>{
  const c=seed();c.enabled=true;c.scope={mode:'characters',characters:['char-a'],chats:['chat-extra'],overrides:{}};const cfg=config(c);assert.ok(applicable(c,cfg,'chat-a','char-a'));assert.ok(applicable(c,cfg,'chat-extra','char-b'));assert.ok(!applicable(c,cfg,'other','char-b'));
});
test('렌더링 이외의 create/update/swipe에는 결과와 저장 쓰기 없음',async()=>{
  const c=seed();c.enabled=true;c.scope.mode='global';const host=await bootBackend(config(c));
  for(const origin of ['create','update','swipe_add','swipe_update'])assert.equal(await host.process({origin,content:c.preview}),undefined);
  assert.equal(host.writes,0);
});
test('본문과 원문 보존·표시 변환 중복 없음·다중 호출',async()=>{
  const c=seed();c.enabled=true;c.scope.mode='global';const host=await bootBackend(config(c));const original='앞 본문\n'+c.preview+'\n중간 본문\n'+c.preview+'\n뒤 본문';const result=await host.process({content:original});
  assert.equal((result.content.match(/data-component-studio=/g)||[]).length,2);assert.ok(result.content.startsWith('앞 본문'));assert.ok(result.content.endsWith('뒤 본문'));assert.equal(await host.process({content:result.content}),undefined);assert.equal(host.writes,0);assert.equal(host.state.components[0].preview,c.preview);
});
test('다른 방·대상·조건·불완전 호출에 변환 없음',async()=>{
  const c=seed();c.enabled=true;c.scope.chats=['chat-a'];c.condition={status:'⚪️'};const host=await bootBackend(config(c));
  assert.equal(await host.process({chatId:'chat-b',content:c.preview}),undefined);assert.equal(await host.process({isUser:true,extra:{role:'user'},content:c.preview}),undefined);assert.equal(await host.process({content:c.preview.replace('status="⚪️"','status="🟢"')}),undefined);assert.equal(await host.process({content:c.preview.slice(0,-2)}),undefined);
});
test('자동 주입은 기존 메시지·서사·히스토리 식별자 보존',async()=>{
  const c=seed();c.enabled=true;c.scope.chats=['chat-a'];c.prompt={text:'정확한 원문 지침 🔫',enabled:true,position:'beforeLastUser'};const host=await bootBackend(config(c));
  const messages=[{role:'system',content:'원래 프롬'},{role:'assistant',content:'서사',sourceMessageId:'m',__isChatHistory:true},{role:'user',content:'다음'}],before=JSON.stringify(messages);const result=await host.inject(messages);
  assert.equal(JSON.stringify(messages),before);assert.deepEqual(result[1],messages[1]);assert.equal(result[2].content,c.prompt.text);assert.equal(result[3].role,'user');assert.deepEqual(await host.inject(messages,{chatId:'chat-b'}),messages);assert.deepEqual(await host.inject(messages,{generationType:'quiet'}),messages);assert.equal(host.writes,0);
});
test('저장 충돌·세션 지정 응답·확장 전용 설정만 기록',async()=>{
  const c=seed(),host=await bootBackend(config(c));host.message({action:'save',requestId:'a',expectedRevision:0,config:config(c)});await new Promise(r=>setTimeout(r,20));
  assert.equal(host.writes,1);assert.equal(host.state.revision,1);assert.equal(host.replies[0][2].frontendSessionId,'session-a');host.message({action:'save',requestId:'b',expectedRevision:0,config:config(c)});await new Promise(r=>setTimeout(r,20));assert.equal(host.writes,1);assert.match(host.replies.at(-1)[0].error,/다른 기기/);
});
test('백업 왕복에 원본 코드·지침·에셋·연결 모두 유지',()=>{
  const c=seed();c.originalPrompt='원문 유지\n반드시';c.assets={'x.png':{name:'x.png',mime:'image/png',data:'data:image/png;base64,YQ=='}};const a=config(c);assert.deepEqual(validateConfig(JSON.parse(JSON.stringify(a))),a);
});
