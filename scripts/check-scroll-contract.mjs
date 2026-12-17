// Optional check against a Lumiverse 1.3.0 source checkout. Uses JSDOM for
// event propagation and supplied dimensions, not browser layout or gestures.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import {sourceModule,seed,config} from '../tests/helpers.mjs';

const upstream=path.resolve(process.argv[2]??'../lumiverse-upstream','frontend/src');
const output=await build({
  stdin:{contents:`export {createSandboxFrame} from ${JSON.stringify(path.join(upstream,'lib/spindle/sandbox-frame.ts'))};
    export {shouldAdjustMessageListScrollOnResize} from ${JSON.stringify(path.join(upstream,'components/chat/messageListScrollAdjust.ts'))};`,resolveDir:process.cwd()},
  bundle:true,write:false,format:'esm',platform:'node',alias:{'@':upstream},
  plugins:[{name:'test uuid only',setup(b){
    b.onResolve({filter:/^@\/lib\/uuid$/},()=>({path:'uuid',namespace:'test'}));
    b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const uuidv7=()=>globalThis.crypto.randomUUID();'}));
  }}],
});
const {createSandboxFrame,shouldAdjustMessageListScrollOnResize}=await import('data:text/javascript;base64,'+Buffer.from(output.outputFiles[0].text).toString('base64'));
const {mountRenderer}=await sourceModule('renderer');
const {window}=new JSDOM('<main id="list"><div id="row"></div><div>유저 메시지</div></main>');
Object.assign(globalThis,{window,document:window.document,MutationObserver:window.MutationObserver,CustomEvent:window.CustomEvent});
const c=seed();c.enabled=true;c.scope.mode='global';
const current=config(c);
const row=document.getElementById('row');
const createMarker=()=>{
  const marker=document.createElement('div');
  Object.defineProperty(marker,'clientWidth',{value:360});
  const packet={id:c.id,chatId:'chat-a',messageId:'message-a',attrs:{turn:'1',mission:'🕊️'},call:'<SpyHUD turn="1" mission="🕊️" />'};
  marker.setAttribute('data-component-studio',Buffer.from(JSON.stringify(packet)).toString('hex'));
  row.append(marker);
  return marker;
};
const observed=[];
const handles=[];
const ctx={
  state:{get:()=>({chatId:'chat-a'}),subscribe:()=>()=>{}},
  events:{on:()=>()=>{}},
  dom:{listMessageElements:()=>[{messageId:'message-a',element:row}],createSandboxFrame(options){
    const handle=createSandboxFrame('component_studio',options);
    Object.defineProperty(handle.element,'clientWidth',{value:360});
    handles.push(handle);
    return handle;
  }},
};
let iframe;
const beforeMount=createMarker();
const renderer=mountRenderer(ctx,()=>current);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
try{
  await tick();
  iframe=handles[0].element;
  const signal=(navFrame,height)=>{
    // JSDOM does not execute srcdoc scripts. Deliver the same message through
    // the real SDK handler using the frame's source.
    const source=navFrame.contentWindow;
    window.dispatchEvent(new window.MessageEvent('message',{source,data:{
      __lumiverseSpindleSandbox:'__lumiverseSpindleSandbox',
      token:navFrame.getAttribute('data-spindle-sandbox-frame'),height,
    }}));
  };
  const root=document.querySelector('#list');
  root.addEventListener('lumiverse:message-content-layout',event=>observed.push({
    target:event.target,anchor:event.detail?.preserveScrollAnchor,before:iframe.style.height,
  }));
  assert.equal(iframe.style.height,'40px');
  assert.ok(iframe.srcdoc.includes('var AUTO_RESIZE=false;'));
  signal(iframe,232);
  await tick();
  assert.equal(iframe.style.height,'232px');
  assert.deepEqual(observed,[{target:beforeMount,anchor:true,before:'40px'}]);
  signal(iframe,232);
  await tick();
  assert.equal(observed.length,1,'equal height must not dispatch a layout event');
  const policy={delta:192,itemStart:100,itemEnd:400,scrollOffset:210,scrollDirection:'backward',hasMeasuredSize:true,isPinned:false,isStreamingTail:false,isProgrammaticContentReflow:true,isWarmDisplayReflow:true};
  assert.equal(shouldAdjustMessageListScrollOnResize(policy),false,'a visible warm row must not move by its full height delta');
  assert.equal(shouldAdjustMessageListScrollOnResize({...policy,scrollOffset:500}),true,'an offscreen row above the reader keeps its anchor');
  beforeMount.remove();
  await tick();
  const afterMount=createMarker();
  await tick();
  assert.equal(iframe.isConnected,false);
  iframe=handles.at(-1).element;
  assert.equal(afterMount.shadowRoot.firstElementChild,iframe);
  assert.equal(iframe.style.height,'232px','remount must begin at the measured height');
  signal(iframe,88);
  await tick();
  assert.equal(iframe.style.height,'88px','opening and closing must still resize');
  console.log('공식 Spindle 브리지: 40 → 232, 동일 높이 무시, 재진입 232, 접기 88');
  console.log('공식 스크롤 정책: 위쪽 행 앵커 보존, 화면과 겹치는 완료 행은 전체 높이로 위치 보정하지 않음');
  console.log('범위: 공식 소스 + JSDOM. Android 터치와 실제 레이아웃은 미검증.');
}finally{renderer.destroy();window.close();}
