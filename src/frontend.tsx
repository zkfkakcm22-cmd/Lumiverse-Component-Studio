import React from 'react';
import {createRoot} from 'react-dom/client';
import {StudioStore} from './store';
import {Studio} from './ui';
import {mountRenderer} from './renderer';
import styles from './studio.css.txt';
export function setup(ctx:any){
  const pending=new Map<string,{resolve:(v:any)=>void;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>}>();
  const request=(action:string,data:any={})=>new Promise<any>((resolve,reject)=>{
    const requestId=Date.now().toString(36)+Math.random().toString(36).slice(2);
    const timer=setTimeout(()=>{pending.delete(requestId);reject(Error('서버 응답을 받지 못했습니다. 확장 권한과 연결 상태를 확인해 주세요.'));},15000);
    pending.set(requestId,{resolve,reject,timer});ctx.sendToBackend({channel:'component-studio',requestId,action,...data});
  });
  const store=new StudioStore(request);
  const tab=ctx.ui.registerDrawerTab({id:'studio',title:'컴포넌트 스튜디오',shortName:'컴포넌트',iconSvg:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',description:'사용자 정의 JSX·HTML 상태창 관리',keywords:['Component Studio','컴포넌트','상태창','JSX']});
  const host=document.createElement('div');host.style.height='100%';tab.root.appendChild(host);
  const shadow=host.attachShadow({mode:'open'}),style=document.createElement('style');style.textContent=styles;shadow.appendChild(style);
  const container=document.createElement('div');container.className='cs-app';shadow.appendChild(container);
  const root=createRoot(container),renderer=mountRenderer(ctx,()=>store.config);
  const unsub=ctx.onBackendMessage((message:any)=>{
    if(message?.channel!=='component-studio')return;
    const p=pending.get(message.requestId);if(p){clearTimeout(p.timer);pending.delete(message.requestId);message.ok?p.resolve(message):p.reject(Error(message.error));}
    if(message.event==='changed'&&store.loaded&&message.revision!==store.config.revision&&!store.dirty&&!store.saving)void store.load();
  });
  const unsubStore=store.subscribe(renderer.refresh);
  root.render(<Studio store={store} ctx={ctx}/>);void store.load();
  const beforeUnload=()=>{void store.flush();};window.addEventListener('pagehide',beforeUnload);
  return()=>{window.removeEventListener('pagehide',beforeUnload);unsub();unsubStore();renderer.destroy();root.unmount();host.remove();tab.destroy();store.destroy();for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('확장이 종료되었습니다.'));}pending.clear();};
}
