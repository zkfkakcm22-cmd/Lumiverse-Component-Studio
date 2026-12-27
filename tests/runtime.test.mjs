import {test} from 'node:test';import assert from 'node:assert/strict';import {JSDOM,VirtualConsole} from 'jsdom';
import {sourceModule,seed} from './helpers.mjs';
const {sandboxHtml,compile}=await sourceModule('compiler');const {parseCalls}=await sourceModule('parser');const {blankComponent}=await sourceModule('model');
async function mount(c,attrs){
  if(c.id==='cs_spyhud_field_link')attrs={turn:'1',mission:'🕊️',...attrs};
  const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
  const dom=new JSDOM('<!doctype html><body>'+sandboxHtml(c,attrs)+'</body>',{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){w.spindleSandbox={requestResize:()=>{}};}});
  await new Promise(r=>setTimeout(r,60));dom.window.document.querySelectorAll('script').forEach(s=>s.remove());return {dom,doc:dom.window.document,errors};
}
test('원본 JSX·전역 Hooks·lucide 아이콘·독립 접기 펼치기',async()=>{
  const c=seed();c.trusted=true;const attrs=parseCalls(c.preview,[c.tag])[0].attrs;const {dom,doc,errors}=await mount(c,attrs);
  try{assert.ok(doc.body.textContent.includes('FIELD LINK'));assert.ok(doc.querySelector('svg'));const buttons=doc.querySelectorAll('button');assert.equal(buttons.length,2);assert.equal(buttons[0].getAttribute('aria-expanded'),'false');buttons[0].click();await new Promise(r=>setTimeout(r,15));assert.equal(buttons[0].getAttribute('aria-expanded'),'true');assert.equal(buttons[1].getAttribute('aria-expanded'),'false');assert.ok(doc.body.textContent.includes('TIME LIMIT'));buttons[1].click();await new Promise(r=>setTimeout(r,15));assert.ok(doc.body.textContent.includes(attrs.wadeThought));assert.equal(doc.querySelectorAll('[aria-expanded="true"]').length,2);assert.deepEqual(errors,[]);}finally{dom.window.close();}
});
test('동일 ISO 순간의 베를린·뉴욕 날짜·서머타임 변환',async()=>{
  const c=seed();c.trusted=true;const attrs=parseCalls(c.preview,[c.tag])[0].attrs;const {dom,doc}=await mount(c,attrs);
  try{const text=doc.body.textContent;for(const expected of ['02:15','21:15','2026.03.16','2026.03.15','UTC+1','UTC-4'])assert.ok(text.includes(expected),expected);}finally{dom.window.close();}
});
test('유럽 서머타임 전환·미국 가을 전환·시간대 오류',async()=>{
  for(const [stamp,zone,time,offset]of [['2026-03-29T00:30:00Z','Europe/Berlin','01:30','UTC+1'],['2026-03-29T01:30:00Z','Europe/Berlin','03:30','UTC+2'],['2026-11-01T05:30:00Z','America/New_York','01:30','UTC-4'],['2026-11-01T06:30:00Z','America/New_York','01:30','UTC-5'],['2026-03-16T01:15:00','Asia/Seoul','--:--','기준 시각 미확인'],['2026-03-16T01:15:00Z','Bad/Zone','--:--','시간대 확인 필요']]){
    const c=seed();c.trusted=true;const {dom,doc}=await mount(c,{sceneTime:stamp,wadeTimeZone:zone});try{assert.ok(doc.body.textContent.includes(time),stamp);assert.ok(doc.body.textContent.includes(offset),offset);}finally{dom.window.close();}
  }
});
test('비임무·빈 제한시간·요청·빈 속성 조건부 표시',async()=>{
  const c=seed();c.trusted=true;let {dom,doc}=await mount(c,{mission:'🕊️',defaultPeopleOpen:'true'});try{assert.equal(doc.querySelectorAll('button').length,1);assert.ok(!doc.body.textContent.includes('임무 정보'));assert.ok(doc.body.textContent.includes('미확인'));}finally{dom.window.close();}
  ({dom,doc}=await mount(c,{mission:'🔫',defaultMissionOpen:'true',timeLimit:'',analysisTitle:'분석',analysisDetails:'세부 정보'}));try{assert.ok(!doc.body.textContent.includes('TIME LIMIT'));assert.ok(doc.body.textContent.includes('ANALYSIS NEEDED'));assert.ok(doc.body.textContent.includes('INTEL REQUEST'));assert.ok(doc.body.textContent.includes('세부 정보'));}finally{dom.window.close();}
});
test('일반 JSX·모듈 import·useState 이벤트 처리',async()=>{
  const c=blankComponent();c.trusted=true;const {dom,doc}=await mount(c,{title:'카드'});try{assert.ok(doc.body.textContent.includes('카드'));doc.querySelector('button').click();await new Promise(r=>setTimeout(r,15));assert.ok(doc.body.textContent.includes('컴포넌트 스튜디오에서'));}finally{dom.window.close();}
});
test('HTML 속성값의 스크립트 삽입 방지',async()=>{
  const c=blankComponent();Object.assign(c,{trusted:true,format:'html',source:'<p>{{title}}</p>'});const title='<script>window.pwned=true</script>';const {dom,doc}=await mount(c,{title});try{assert.equal(dom.window.pwned,undefined);assert.equal(doc.querySelector('p').textContent,title);}finally{dom.window.close();}
});
test('JSX 속성값의 스크립트 종료문과 태그를 텍스트로 처리',async()=>{
  const c=blankComponent();c.trusted=true;const title='</script><script>window.pwned=true</script>';const {dom,doc}=await mount(c,{title});try{assert.equal(dom.window.pwned,undefined);assert.ok(doc.body.textContent.includes(title));}finally{dom.window.close();}
});
test('JavaScript 렌더러·로컬 에셋·HTML 인라인 이벤트',async()=>{
  const c=blankComponent();Object.assign(c,{trusted:true,format:'javascript',source:'export function render(props, root, assets){const b=document.createElement("button");b.textContent=props.title;b.onclick=()=>b.textContent="변경";return b;}'});const {dom,doc}=await mount(c,{title:'JS 카드'});try{doc.querySelector('button').click();assert.equal(doc.querySelector('button').textContent,'변경');}finally{dom.window.close();}
});
test('구문 오류·실행 오류·미지원 모듈을 진단',async()=>{
  const c=blankComponent();c.source='export default function X( {';assert.throws(()=>compile(c),/코드 변환 오류/);c.trusted=true;c.source='import x from "unavailable-package"; export default function X(){return x}';const {dom,doc}=await mount(c,{});try{assert.ok(doc.body.textContent.includes('지원하지 않는 모듈'));}finally{dom.window.close();}
});
test('미승인 컴포넌트는 코드 실행 안 함',async()=>{
  const c=blankComponent();c.source='window.pwned=true';const {dom,doc}=await mount(c,{});try{assert.equal(dom.window.pwned,undefined);assert.ok(doc.body.textContent.includes('실행이 꺼져'));}finally{dom.window.close();}
});

test('채팅 프레임은 이전 뷰포트 높이와 무관하게 접히며 같은 높이를 반복 전송하지 않음',async()=>{
  const c=blankComponent();
  Object.assign(c,{trusted:true,format:'html',source:'<details open><summary>전환</summary><p>정보</p></details>'});
  const sizes=[];
  let width=360;
  let notifyResize;
  const dom=new JSDOM('<!doctype html><body>'+sandboxHtml(c,{},true)+'</body>',{
    runScripts:'dangerously',
    beforeParse(w){
      w.spindleSandbox={requestResize:height=>sizes.push(height)};
      w.ResizeObserver=class{constructor(callback){notifyResize=callback;} observe(){}};
      // Models a frame mounted outside the viewport with no animation frames.
      w.requestAnimationFrame=()=>0;
    },
  });
  const {window:w}=dom;
  const {document:doc}=w;
  const details=doc.querySelector('details');
  const intrinsicHeight=()=>details.open?(width===360?280:220):88;
  Object.defineProperty(doc.documentElement,'scrollHeight',{value:400});
  Object.defineProperty(doc.documentElement,'clientWidth',{get:()=>width});
  Object.defineProperty(doc.body,'scrollHeight',{get:intrinsicHeight});
  doc.body.getBoundingClientRect=()=>({height:intrinsicHeight(),top:0});
  const flush=()=>new Promise(resolve=>setTimeout(resolve,35));
  try{
    await flush();
    assert.deepEqual(sizes,[280]);
    details.querySelector('summary').click();
    notifyResize();notifyResize();
    await flush();
    assert.deepEqual(sizes,[280,88]);
    w.dispatchEvent(new w.Event('resize'));notifyResize();
    await flush();
    assert.deepEqual(sizes,[280,88]);
    details.querySelector('summary').click();
    await flush();
    assert.deepEqual(sizes,[280,88,280]);
    width=720;
    w.dispatchEvent(new w.Event('resize'));
    await flush();
    assert.deepEqual(sizes,[280,88,280,220]);
  }finally{dom.window.close();}
});

test('chat frame restricts document scrolling only below the SDK cap and preserves nested lists', async () => {
  const script = (await import('node:fs')).readFileSync('src/frame-sizing.js.txt','utf8');
  const sizes=[];
  const dom=new JSDOM('<!doctype html><html style="padding-bottom:6px"><body style="margin:0"><div style="overflow-y:auto"></div></body></html>',{runScripts:'outside-only'});
  const w=dom.window, d=w.document;
  try {
    Object.defineProperty(d.documentElement,'clientWidth',{value:360});
    let h=180.2;
    d.body.getBoundingClientRect=()=>({top:0,height:h});
    w.spindleSandbox={requestResize:n=>sizes.push(n)};
    w.eval(script);
    for(const [next,mode] of [[180.2,'hidden'],[4020,'auto'],[3994,'hidden'],[120,'hidden']]){
      h=next;
      d.body.dataset.height=String(next);
      await new Promise(resolve=>setTimeout(resolve,45));
      assert.equal(d.documentElement.style.overflowY,mode);
      assert.equal(d.body.firstChild.style.overflowY,'auto');
    }
    assert.deepEqual(sizes,[187,4000,126]);
  } finally {w.close();}
});
