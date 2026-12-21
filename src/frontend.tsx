import React from 'react';
import {createRoot} from 'react-dom/client';
import {StudioStore} from './store';
import {Studio} from './ui';
import {mountRenderer} from './renderer';
import styles from './studio.css.txt';
import {transferRequest} from './transfer';
import {DraftStorage} from './draft';
import {Diagnostics} from './diagnostics';
export function setup(ctx:any){
  const diagnostic=new Diagnostics();
  diagnostic.add('정보','프런트엔드','컴포넌트 스튜디오 0.1.8 시작',{host:ctx.host?.lumiverseVersion??'미확인',apis:{messages:typeof ctx.dom?.listMessageElements,sandbox:typeof ctx.dom?.createSandboxFrame,invalidate:typeof ctx.display?.invalidate}});
  const pending=new Map<string,{resolve:(v:any)=>void;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>}>();
  const request=(action:string,data:any={})=>new Promise<any>((resolve,reject)=>{
    const requestId=Date.now().toString(36)+Math.random().toString(36).slice(2);
    const timer=setTimeout(()=>{pending.delete(requestId);reject(Error('서버 응답 시간 초과 ('+action+'). 연결 상태를 확인하고 다시 저장해 주세요.'));},15000);
    pending.set(requestId,{resolve,reject,timer});try{ctx.sendToBackend({channel:'component-studio',requestId,action,...data});}catch(e){clearTimeout(timer);pending.delete(requestId);reject(e);}
  });
  const store=new StudioStore(transferRequest(request),new DraftStorage());
  const tab=ctx.ui.registerDrawerTab({id:'studio',title:'컴포넌트 스튜디오',shortName:'컴포넌트',iconSvg:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',description:'사용자 정의 JSX·HTML 상태창 관리',keywords:['Component Studio','컴포넌트','상태창','JSX']});
  // Official TabPanelContent sizes its container, but the returned extension root is unstyled.
  // Carry the definite height through every owned wrapper before introducing overflow.
  Object.assign(tab.root.style,{height:'100%',minHeight:'0',width:'100%',display:'flex',flexDirection:'column',overflow:'hidden'});
  const host=document.createElement('div');host.style.cssText='height:100%;min-height:0;width:100%;display:flex;flex-direction:column;overflow:hidden;flex:1 1 0';tab.root.appendChild(host);
  const shadow=host.attachShadow({mode:'open'}),style=document.createElement('style');style.textContent=styles;shadow.appendChild(style);
  const container=document.createElement('div');container.className='cs-app';shadow.appendChild(container);
  // Keep native scrolling within this owned surface; do not cancel defaults or multi-touch zoom.
  const wheel=(e:WheelEvent)=>{if(!e.ctrlKey)e.stopPropagation();};
  const touch=(e:TouchEvent)=>{if(e.touches.length===1)e.stopPropagation();};
  container.addEventListener('wheel',wheel,{passive:true});container.addEventListener('touchmove',touch,{passive:true});
  const root=createRoot(container),renderer=mountRenderer(ctx,()=>store.config,diagnostic);
  const invalidate=()=>{try{if(typeof ctx.display?.invalidate==='function'){ctx.display.invalidate(['*']);diagnostic.add('성공','표시 캐시','공개 API로 표시 캐시를 갱신했습니다.');}else diagnostic.add('오류','표시 캐시','이 빌드에 표시 캐시 갱신 API가 없습니다. 채팅방을 다시 열어 주세요.');renderer.refresh();}catch(e){diagnostic.add('오류','표시 캐시',(e as Error).message);}};
  const unsub=ctx.onBackendMessage((message:any)=>{
    if(message?.channel!=='component-studio')return;
    const p=pending.get(message.requestId);if(p){clearTimeout(p.timer);pending.delete(message.requestId);message.ok?p.resolve(message):p.reject(Error(message.error));}
    if(message.event==='changed'&&store.loaded&&message.revision!==store.config.revision&&!store.dirty&&!store.saving)void store.load();
  });
  let revision=-1;
  const unsubStore=store.subscribe(()=>{renderer.refresh();if(store.loaded&&!store.dirty&&revision!==store.config.revision){revision=store.config.revision;invalidate();}});
  const controller={diagnostic,request,refresh:invalidate,layout:()=>{const scroller=container.querySelector('.studio') as HTMLElement|null;return {placementHeight:tab.root.clientHeight,wrapperHeight:host.clientHeight,scrollClientHeight:scroller?.clientHeight,scrollContentHeight:scroller?.scrollHeight,overflowY:scroller?window.getComputedStyle(scroller).overflowY:null};}};
  root.render(<Studio store={store} ctx={ctx} diagnostics={controller}/>);void store.load();
  const beforeUnload=()=>{void store.flush();};window.addEventListener('pagehide',beforeUnload);
  return()=>{window.removeEventListener('pagehide',beforeUnload);container.removeEventListener('wheel',wheel);container.removeEventListener('touchmove',touch);unsub();unsubStore();renderer.destroy();root.unmount();host.remove();tab.destroy();store.destroy();for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('확장이 종료되었습니다.'));}pending.clear();};
}
