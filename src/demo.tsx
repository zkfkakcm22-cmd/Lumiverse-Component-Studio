import React from 'react';
import {createRoot} from 'react-dom/client';
import {StudioStore} from './store';
import {Studio} from './ui';
import {validateConfig,emptyConfig} from './model';
import seed from '../components/SpyHUD.component.json';
import styles from './studio.css.txt';
const key='component-studio-demo-v1';
let cfg=(()=>{try{return validateConfig(JSON.parse(localStorage.getItem(key)!));}catch{return {...emptyConfig(),components:[seed.component as any]};}})();
const store=new StudioStore(async(action,data)=>{
  if(action==='load')return {config:structuredClone(cfg)};
  if(data.expectedRevision!==cfg.revision)throw Error('미리보기의 다른 탭에서 설정이 바뀌었습니다.');
  cfg=validateConfig(data.config);cfg.revision++;localStorage.setItem(key,JSON.stringify(cfg));return {config:structuredClone(cfg)};
});
// Standalone demonstration only. Installed extension always calls ctx.dom.createSandboxFrame.
const ctx={state:{get:()=>({chatId:'demo-chat',characterId:'demo-character'}),subscribe:()=>()=>{}},dom:{createSandboxFrame(options:any){
  const frame=document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts');frame.style.cssText='width:100%;border:0;height:180px;display:block';
  const token=String(Math.random());
  const bridge=`<script>window.spindleSandbox={requestResize:function(){parent.postMessage({csDemo:${JSON.stringify(token)},height:document.body.scrollHeight},'*')}};new ResizeObserver(()=>window.spindleSandbox.requestResize()).observe(document.documentElement);</script>`;
  frame.srcdoc=`<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:; connect-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none';"><style>html,body{margin:0;padding:0}</style></head><body>${bridge}${options.html}</body></html>`;
  const listen=(e:MessageEvent)=>{if(e.source===frame.contentWindow&&e.data?.csDemo===token&&Number.isFinite(e.data.height))frame.style.height=Math.max(40,Math.min(4000,e.data.height))+'px';};window.addEventListener('message',listen);
  return {element:frame,destroy(){window.removeEventListener('message',listen);frame.remove();}};
}}};
const style=document.createElement('style');style.textContent=styles;document.head.appendChild(style);
createRoot(document.getElementById('app')!).render(<Studio store={store} ctx={ctx}/>);void store.load();
