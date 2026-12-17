import {test} from 'node:test';import assert from 'node:assert/strict';import {JSDOM} from 'jsdom';import {sourceModule,config,seed} from './helpers.mjs';
const {mountRenderer}=await sourceModule('renderer');
const settle=()=>new Promise(r=>setTimeout(r,15));
function harness(){
  const dom=new JSDOM('<div id="message"></div>');globalThis.document=dom.window.document;globalThis.MutationObserver=dom.window.MutationObserver;globalThis.CustomEvent=dom.window.CustomEvent;
  let active={chatId:'chat-a',characterId:'char-a'},current=config(seed()),created=0,destroyed=0,subscriber,width=360;const options=[];current.components[0].enabled=true;current.components[0].scope.chats=['chat-a'];
  const ctx={state:{get:()=>active,subscribe:(_s,fn)=>(subscriber=fn,()=>{})},events:{on:()=>()=>{}},dom:{listMessageElements:()=>Array.from(document.querySelectorAll('[id="message"]')).map(element=>({messageId:'m',element})),createSandboxFrame:opts=>{created++;options.push(opts);const el=document.createElement('iframe');Object.defineProperty(el,'clientWidth',{get:()=>width});el.style.height=(opts.initialHeight??40)+'px';return {element:el,destroy(){destroyed++;el.remove();}};}}};
  function slot(attrs={turn:'1',mission:'🕊️'}){const el=document.createElement('div');Object.defineProperty(el,'clientWidth',{get:()=>width});const p={id:'cs_spyhud_field_link',chatId:'chat-a',messageId:'m',attrs,call:'<SpyHUD />'};el.setAttribute('data-component-studio',Buffer.from(JSON.stringify(p)).toString('hex'));document.querySelector('#message').appendChild(el);return el;}
  return {dom,slot,options,setWidth(value){width=value;},announce(){subscriber?.();},get cfg(){return current;},set cfg(v){current=v;},ctx,get created(){return created;},get destroyed(){return destroyed;},switch(){active={chatId:'chat-b',characterId:'char-b'};subscriber?.();}};
}
test('동일 메시지의 여러 위젯: 중복 프레임 없이 유지',async()=>{
  const h=harness(),a=h.slot(),b=h.slot();const r=mountRenderer(h.ctx,()=>h.cfg);try{await settle();assert.equal(h.created,2);assert.ok(a.shadowRoot.querySelector('iframe'));assert.ok(b.shadowRoot.querySelector('iframe'));r.refresh();await settle();assert.equal(h.created,2);}finally{r.destroy();h.dom.window.close();}
});
test('편집·리롤에 새 속성 반영, 삭제·가상화에서 프레임 해제',async()=>{
  const h=harness(),a=h.slot(),r=mountRenderer(h.ctx,()=>h.cfg);try{await settle();const p=JSON.parse(Buffer.from(a.getAttribute('data-component-studio'),'hex').toString());p.attrs.turn='2';a.setAttribute('data-component-studio',Buffer.from(JSON.stringify(p)).toString('hex'));await settle();assert.equal(h.created,2);assert.equal(h.destroyed,1);a.remove();await settle();assert.equal(h.destroyed,2);h.slot();await settle();assert.equal(h.created,3);}finally{r.destroy();h.dom.window.close();}
});
test('비활성화·방 이동·해제 시 호출문 복원 및 리소스 해제',async()=>{
  const h=harness(),a=h.slot(),r=mountRenderer(h.ctx,()=>h.cfg);try{await settle();h.cfg={...h.cfg,enabled:false};r.refresh();await settle();assert.equal(a.shadowRoot.textContent,'<SpyHUD />');assert.equal(h.destroyed,1);h.cfg={...h.cfg,enabled:true};r.refresh();await settle();assert.equal(h.created,2);h.switch();await settle();assert.equal(h.destroyed,2);assert.equal(a.shadowRoot.textContent,'<SpyHUD />');}finally{r.destroy();h.dom.window.close();}
});
test('메시지 루트 자체가 Shadow DOM인 경우에도 마커 탐색',async()=>{
  const h=harness(),slot=h.slot();document.querySelector('#message').attachShadow({mode:'open'}).appendChild(slot);const r=mountRenderer(h.ctx,()=>h.cfg);try{await settle();assert.equal(h.created,1);assert.ok(slot.shadowRoot.querySelector('iframe'));}finally{r.destroy();h.dom.window.close();}
});

test('가상화 재진입: 동일 메시지의 각 위젯은 이전 높이로 시작하고 너비가 달라지면 다시 측정',async()=>{
  const h=harness();
  const first=h.slot(),second=h.slot();
  const renderer=mountRenderer(h.ctx,()=>h.cfg);
  try{
    await settle();
    const iframe=el=>el.shadowRoot.querySelector('iframe');
    assert.equal(h.options[0].autoResize,false);
    assert.equal(iframe(first).style.height,'40px');
    iframe(first).style.height='184px';
    iframe(second).style.height='263px';
    await settle();
    first.remove();second.remove();
    await settle();
    assert.equal(h.destroyed,2);
    const again=h.slot(),againSecond=h.slot();
    await settle();
    assert.equal(iframe(again).style.height,'184px');
    assert.equal(iframe(againSecond).style.height,'263px');
    again.remove();againSecond.remove();
    await settle();
    h.setWidth(720);
    const rotated=h.slot();
    await settle();
    assert.equal(iframe(rotated).style.height,'40px');
  }finally{renderer.destroy();h.dom.window.close();}
});

test('같은 방 상태 갱신·목록 설명 편집은 iframe을 유지하고 채팅 행에 크기 변경을 전달',async()=>{
  const h=harness(),slot=h.slot();
  const row=h.dom.window.document.querySelector('#message');
  const island=row.attachShadow({mode:'open'});island.append(slot);
  const events=[];
  row.addEventListener('lumiverse:message-content-layout',event=>events.push({source:event.target,detail:event.detail,height:slot.shadowRoot?.querySelector('iframe')?.style.height}));
  const renderer=mountRenderer(h.ctx,()=>h.cfg);
  try{
    await settle();
    assert.equal(events[0].height,undefined);
    const iframe=slot.shadowRoot.querySelector('iframe');
    h.announce();
    h.cfg=structuredClone(h.cfg);h.cfg.components[0].description='목록 설명 변경';
    renderer.refresh();
    await settle();
    assert.equal(h.created,1);
    assert.equal(slot.shadowRoot.querySelector('iframe'),iframe);
    iframe.dispatchEvent(new h.dom.window.CustomEvent('lumiverse:message-content-layout',{bubbles:true,detail:{preserveScrollAnchor:true}}));
    assert.equal(events.length,2);
    assert.equal(events[1].source,row);
    assert.deepEqual(events[1].detail,{preserveScrollAnchor:true});
    assert.equal(events[1].height,'40px');
  }finally{renderer.destroy();h.dom.window.close();}
});
