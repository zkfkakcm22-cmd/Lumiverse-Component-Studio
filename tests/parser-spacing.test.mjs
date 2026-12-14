import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sourceModule,seed,config,bootBackend} from './helpers.mjs';
const {parseCalls,parseAttrs,typedProps}=await sourceModule('parser');
const {blankComponent}=await sourceModule('model');
const plain=attrs=>({...attrs});

test('공백 누락: SpyHUD 빈 속성·혼합 구분자와 원본 호출 보존',()=>{
  const raw='operationName=""objective="" cover=""comms=""';
  const source='앞 문장\n<SpyHUD '+raw+' />\n뒤 문장';
  const [call]=parseCalls(source,['SpyHUD']);
  assert.equal(call.error,undefined);
  assert.deepEqual(plain(call.attrs),{operationName:'',objective:'',cover:'',comms:''});
  assert.equal(call.full,'<SpyHUD '+raw+' />');
  assert.equal(source.slice(call.start,call.end),call.full);
  assert.equal(source,'앞 문장\n<SpyHUD '+raw+' />\n뒤 문장');
});

test('공백 누락: 문자열·숫자·불리언·JSON·리터럴의 모든 구분자 조합',()=>{
  const c=blankComponent();c.props={title:{type:'string'},n:{type:'number'},ok:{type:'boolean'},obj:{type:'json'},count:{type:'number'},flag:{type:'boolean'},tail:{type:'string'}};
  const parts=['title="일반 문자열 🌙"','n="-12.5"',"ok='false'",`obj='{"list":[1,true,null],"text":"내용"}'`,'count={2}','flag={true}',"tail='마지막'"];
  const expected={title:'일반 문자열 🌙',n:-12.5,ok:false,obj:{list:[1,true,null],text:'내용'},count:2,flag:true,tail:'마지막'};
  // Exercise all 64 patterns: every gap can independently be present or absent.
  for(let mask=0;mask<2**(parts.length-1);mask++){
    let raw=parts[0];for(let i=1;i<parts.length;i++)raw+=((mask>>(i-1))&1?' \n\t':'')+parts[i];
    assert.deepEqual(plain(typedProps(c,parseAttrs(raw))),expected,'separator mask '+mask);
  }
});

test('공백 누락: 따옴표 안의 속성처럼 보이는 텍스트와 중첩 JSON 보존',()=>{
  const text="operationName=''objective='' > count={2} 경로 C:\\hud";
  const json={text:'operationName=""objective=""',nested:{list:[{value:'x="1"y="2"'},false,null]},path:'C:\\hud',quote:'"인용"',newline:'첫 줄\n다음 줄'};
  const raw=`title="${text}"data='${JSON.stringify(json)}'tail="끝"`;
  const attrs=parseAttrs(raw);
  assert.equal(attrs.title,text);assert.equal(attrs.data,JSON.stringify(json));assert.equal(attrs.tail,'끝');
  const c=blankComponent();c.props={data:{type:'json'}};
  assert.deepEqual(typedProps(c,attrs).data,json);
  const [call]=parseCalls('<Other '+raw+'></Other>',['Other']);
  assert.equal(call.error,undefined);assert.deepEqual(plain(call.attrs),plain(attrs));assert.equal(call.full,'<Other '+raw+'></Other>');
});

test('공백 누락: 모든 등록 태그·기존 속성명 문법·일반 호출과의 호환',()=>{
  const parts=["_name='한글'",'data-id="2"',"ns:value='세 번째'",'obj.key="마지막"'];
  for(const raw of [parts.join(' '),parts.join(''),parts.join('\t\n')]){
    const calls=parseCalls('<First '+raw+'/>\n<SECOND '+raw+'></SECOND>\n<Unknown '+raw+'/>',['First','Second']);
    assert.equal(calls.length,2);assert.deepEqual(calls.map(c=>c.tag),['First','Second']);
    for(const call of calls){assert.equal(call.error,undefined);assert.deepEqual(plain(call.attrs),{_name:'한글','data-id':'2','ns:value':'세 번째','obj.key':'마지막'});}
  }
  // Entity decoding is unchanged for both normal and adjacent attributes.
  assert.deepEqual(plain(parseAttrs('title="&quot;인용&quot; &amp; &#39;"next="&lt;본문&gt;"')),plain(parseAttrs('title="&quot;인용&quot; &amp; &#39;" next="&lt;본문&gt;"')));
});

test('공백 누락 후에도 중복 속성·실제 문법 오류·임의 표현식 거부',()=>{
  for(const raw of ['x="1"x="2"',"x='1'x='2'",'x={1}x={2}'])assert.throws(()=>parseAttrs(raw),/속성 중복: x/);
  for(const raw of ['x="1"?y="2"','x="1"1y="2"','x="1"$y="2"','x="1"y','x="1"y"2"','x="1"y=','x="1"y=2','x="1"y={null}','x="1"y={fetch("url")}','x="1"y={{"a":1}}','x="1"y="닫히지 않음','x="1"y="2"/']){
    assert.throws(()=>parseAttrs(raw),/속성 사이에 공백|속성 문법 오류/,raw);
  }
});

test('공백 누락 후에도 잘못된 JSON·숫자·불리언·필수 속성 검증 유지',()=>{
  const c=blankComponent();c.props={obj:{type:'json',required:true},n:{type:'number'},ok:{type:'boolean'}};
  for(const value of ['{"a":}', '{"a":1,}', '[1,]', 'undefined']){
    const attrs=parseAttrs(`title="값"obj='${value}'n="2"ok="true"`);
    assert.equal(attrs.obj,value);assert.throws(()=>typedProps(c,attrs),/JSON 속성 오류: obj/);
  }
  assert.throws(()=>typedProps(c,parseAttrs(`obj='{}'n="숫자 아님"`)),/숫자 속성 오류: n/);
  assert.throws(()=>typedProps(c,parseAttrs(`obj='{}'ok="yes"`)),/참\/거짓 속성 오류: ok/);
  assert.throws(()=>typedProps(c,parseAttrs('title="값"n="2"')),/필수 속성 누락: obj/);
});

test('공백 누락 호출의 스트리밍·코드블록·이스케이프 처리 유지',()=>{
  for(const source of ['<A x="1"y="끝','<A x="1"y="2"','<A x="1"y='])assert.deepEqual(parseCalls(source,['A']),[]);
  const complete='<A x="1"y="2"/>';
  const source='```jsx\n'+complete+'\n```\n`'+complete+'`\n\\'+complete+'\n'+complete;
  const calls=parseCalls(source,['A']);assert.equal(calls.length,1);assert.equal(calls[0].error,undefined);assert.equal(calls[0].full,complete);
});

test('공백 누락 호출의 범용 render 변환·원문/설정 보존·JSON 오류 유지',async()=>{
  const spy=seed();spy.enabled=true;spy.scope.mode='global';
  const c=blankComponent();Object.assign(c,{id:'generic-spacing',tag:'Generic',enabled:true,scope:{mode:'global',characters:[],chats:[],overrides:{}},props:{n:{type:'number'},ok:{type:'boolean'},data:{type:'json'}}});
  const generic=`<Generic title="일반 카드"n="7"ok="false"data='{"text":"x=1y=2","list":[1,true]}' />`;
  const badJson=`<Generic title="오류 유지"data='{"a":}'n="7" />`;
  const duplicate='<Generic title="첫 값"title="둘째 값" />';
  const spyCall='<SpyHUD turn="1"mission="🕊️"operationName=""objective="" cover=""comms="" />';
  c.preview=generic;
  const initial=config(spy,c),before=structuredClone(initial),host=await bootBackend(initial);
  const source='앞 본문\n'+spyCall+'\n중간\n'+generic+'\n'+badJson+'\n'+duplicate+'\n뒤 본문';
  const request=Object.freeze({content:source});
  for(const origin of ['create','update','swipe_add','swipe_update'])assert.equal(await host.process({...request,origin}),undefined);
  const result=await host.process(request);
  const packets=Array.from(result.content.matchAll(/data-component-studio="([a-f0-9]+)"/g),m=>JSON.parse(Buffer.from(m[1],'hex').toString('utf8')));
  assert.equal(packets.length,2);
  assert.equal(packets[0].call,spyCall);assert.deepEqual(packets[0].attrs,{turn:'1',mission:'🕊️',operationName:'',objective:'',cover:'',comms:''});
  assert.equal(packets[1].id,c.id);assert.equal(packets[1].call,generic);
  assert.deepEqual(plain(typedProps(c,packets[1].attrs)),{title:'일반 카드',n:7,ok:false,data:{text:'x=1y=2',list:[1,true]}});
  assert.ok(result.content.includes(badJson));assert.ok(result.content.includes(duplicate));
  assert.ok(result.content.startsWith('앞 본문'));assert.ok(result.content.endsWith('뒤 본문'));
  assert.equal(request.content,source);assert.equal(host.writes,0);assert.deepEqual(host.state,before);assert.deepEqual(initial,before);
});
