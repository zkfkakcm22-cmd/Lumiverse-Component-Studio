import {portable} from './model';
import { applicable, type Component, type Config } from './model';
import { sandboxHtml } from './compiler';
import type { Diagnostics } from './diagnostics';

export type Host = any;
type Packet = {id:string;chatId:string;characterId:string|null;messageId?:string;attrs:Record<string,string>;call:string};
type MountedFrame = {handle:any;signature:string;root:ShadowRoot;packet:Packet;cleanup:()=>void};
const marker = 'data-component-studio';
const layoutEvent = 'lumiverse:message-content-layout';
const maxCachedHeights = 160;

export function decodePacket(hex:string):Packet {
  if(hex.length>200000||hex.length%2||!/^[0-9a-f]+$/.test(hex))throw Error('잘못된 표시 데이터입니다.');
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(hex.match(/../g)!,x=>parseInt(x,16))));
}

function notifyLayout(el:Element) {
  el.dispatchEvent(new CustomEvent(layoutEvent, {
    bubbles:true,
    composed:true,
    detail:{preserveScrollAnchor:true},
  }));
}

export function mountRenderer(ctx:Host,getConfig:()=>Config,diagnostics?:Diagnostics){
  const log=(level:'정보'|'성공'|'오류',stage:string,message:string,details?:unknown)=>diagnostics?.add(level,stage,message,details);
  const frames=new Map<Element,MountedFrame>();
  const heights=new Map<string,{signature:string;height:number}>();
  const componentSignatures=new WeakMap<Component,string>();
  const observed=new Set<Node>();
  let stopped=false,scheduled=false;
  let activeChatId:string|undefined;
  const observer=new MutationObserver(()=>schedule());
  const watch=(node:Node)=>{
    if(observed.has(node))return;
    observed.add(node);
    observer.observe(node,{childList:true,subtree:true,attributes:true,attributeFilter:[marker]});
  };

  function scanRoot(root:ParentNode,slots:Set<Element>) {
    const visitShadow=(el:Element)=>{
      if(el.shadowRoot&&!el.hasAttribute(marker)){
        watch(el.shadowRoot);
        scanRoot(el.shadowRoot,slots);
      }
    };
    const self=root as Element;
    if(self.hasAttribute?.(marker))slots.add(self);
    if(self.shadowRoot)visitShadow(self);
    root.querySelectorAll('*').forEach(el=>{
      if(el.hasAttribute(marker))slots.add(el);
      else visitShadow(el);
    });
  }

  function retire(el:Element, restore=true) {
    const old=frames.get(el);
    if(!old)return;
    old.cleanup();
    if(restore&&el.isConnected)notifyLayout(el);
    old.handle.destroy();
    old.root.replaceChildren(document.createTextNode(old.packet.call));
    frames.delete(el);
  }

  function mount(el:Element,packet:Packet,c:Component,signature:string,cacheKey:string|undefined) {
    const width=el.clientWidth;
    const cached=cacheKey&&width?heights.get(JSON.stringify([cacheKey,width])):undefined;
    const initialHeight=cached&&cached.signature===signature?cached.height:undefined;
    // Build first, so a failed compilation leaves the current display intact
    // until the error path restores the source.
    const html=sandboxHtml(c,packet.attrs,true);
    const handle=ctx.dom.createSandboxFrame({html,minHeight:40,maxHeight:4000,autoResize:false,initialHeight});
    const iframe:HTMLIFrameElement=handle.element;
    let shadow:ShadowRoot;
    try{
      if(el.isConnected)notifyLayout(el);
      shadow=el.shadowRoot??el.attachShadow({mode:'open'});
    }catch(error){
      handle.destroy();
      throw error;
    }
    let confirmed=false;
    let timer:ReturnType<typeof setTimeout>|undefined;
    const off=handle.onMessage?.((value:any)=>{
      if(value?.channel!=='component-studio-runtime')return;
      confirmed=true;
      clearTimeout(timer);
      log(value.type==='error'?'오류':'성공','프레임 실행',value.type==='error'?'컴포넌트 내부 실행 오류가 있습니다.':'샌드박스 내부 스크립트 실행 확인',{component:c.tag,messageId:packet.messageId,rootPresent:value.rootPresent});
    });
    timer=setTimeout(()=>{
      if(!confirmed&&c.trusted)log('오류','프레임 실행','프레임은 생성됐지만 내부 실행 응답이 없습니다. CSP·WebView 실행 상태를 확인하세요.',{component:c.tag,messageId:packet.messageId});
    },6000);
    // The SDK emits a non-composed event before setting iframe.style.height.
    // Forward it from our marker so it can reach the virtual list outside our shadow.
    const onLayout=(event:Event)=>{
      if(!event.composed&&el.isConnected)notifyLayout(el);
    };
    iframe.addEventListener(layoutEvent,onLayout);
    const sizeObserver=new MutationObserver(()=>{
      const height=parseInt(iframe.style.height,10);
      const width=iframe.clientWidth;
      if(!cacheKey||!iframe.isConnected||!width||!Number.isFinite(height)||height<40||height>4000)return;
      const key=JSON.stringify([cacheKey,width]);
      heights.delete(key);
      heights.set(key,{signature,height});
      if(heights.size>maxCachedHeights)heights.delete(heights.keys().next().value!);
    });
    sizeObserver.observe(iframe,{attributes:true,attributeFilter:['style']});
    iframe.title=c.name+' 컴포넌트';
    retire(el,false);
    shadow.replaceChildren(iframe);
    frames.set(el,{handle,signature,root:shadow,packet,cleanup(){
      clearTimeout(timer);
      off?.();
      sizeObserver.disconnect();
      iframe.removeEventListener(layoutEvent,onLayout);
    }});
    log('성공','프레임 마운트','호스트 샌드박스를 실제 메시지에 마운트했습니다.',{component:c.tag,messageId:packet.messageId,initialHeight:initialHeight??40,cached:initialHeight!==undefined});
  }

  function scan(){
    scheduled=false;
    if(stopped)return;
    observer.disconnect();
    observed.clear();
    watch(document.body);
    let active:any;
    try{active=ctx.state?.get('chat.active');}catch(e){log('오류','현재 채팅',(e as Error).message);return;}
    if(activeChatId!==active?.chatId){
      activeChatId=active?.chatId;
      heights.clear();
      for(const [el] of frames)retire(el);
    }
    const cfg=getConfig();
    const slots=new Set<Element>();
    let roots:any[];
    try{
      roots=ctx.dom.listMessageElements();
      for(const {element} of roots){watch(element);scanRoot(element,slots);}
    }catch(e){log('오류','메시지 탐색',(e as Error).message);return;}
    for(const [el] of frames)if(!el.isConnected||!slots.has(el))retire(el);
    log('정보','메시지 탐색','실제 DOM과 표시 마커 확인',{chatId:active?.chatId,messageRoots:roots.length,uniqueMarkers:slots.size,frames:frames.size});
    const occurrences=new Map<string,number>();
    for(const el of slots){
      let packet:Packet;
      try{packet=decodePacket(el.getAttribute(marker)||'');}catch(e){retire(el);log('오류','마커 해석',(e as Error).message);continue;}
      const raw=cfg.components.find(c=>c.id===packet.id);
      const c=raw && portable(cfg,raw);
      if(!c||!active||packet.chatId!==active.chatId||!applicable(c,cfg,packet.chatId,active.characterId??packet.characterId??null)){
        log('정보','프런트엔드 범위','표시 마커의 연결 조건 불일치',{componentId:packet.id,packetChat:packet.chatId,activeChat:active?.chatId,activeCharacter:active?.characterId,found:!!c});
        retire(el);
        continue;
      }
      let sourceSignature=componentSignatures.get(c);
      if(!sourceSignature){
        sourceSignature=JSON.stringify([c.id,c.format,c.entry,c.tag,c.trusted,c.source,c.css,c.props,c.assets]);
        componentSignatures.set(c,sourceSignature);
      }
      const signature=sourceSignature+JSON.stringify(packet.attrs);
      const messageKey=JSON.stringify([packet.messageId,packet.id]);
      const index=occurrences.get(messageKey)??0;
      occurrences.set(messageKey,index+1);
      const cacheKey=packet.messageId?JSON.stringify([messageKey,index]):undefined;
      const mounted=frames.get(el);
      if(mounted?.signature===signature){
        mounted.packet=packet;
        mounted.handle.element.title=c.name+' 컴포넌트';
        continue;
      }
      try{mount(el,packet,c,signature,cacheKey);}catch(e){
        retire(el);
        log('오류','프레임 마운트',(e as Error).message,{component:c.tag,messageId:packet.messageId});
        const target=el.shadowRoot??el;
        target.textContent='컴포넌트 오류: '+(e as Error).message+'\n'+packet.call;
      }
    }
  }

  function schedule(){
    if(scheduled||stopped)return;
    scheduled=true;
    queueMicrotask(scan);
  }
  watch(document.body);
  schedule();
  const unsubs=['MESSAGE_EDITED','MESSAGE_SWIPED','MESSAGE_DELETED','MESSAGE_SENT','GENERATION_ENDED','CHAT_SWITCHED'].map(e=>ctx.events.on(e,schedule));
  const unsub=ctx.state?.subscribe('chat.active',schedule);
  return {refresh:schedule,destroy(){
    stopped=true;
    observer.disconnect();
    unsubs.forEach(fn=>fn());
    unsub?.();
    for(const [el]of frames)retire(el);
    heights.clear();
    observed.clear();
  }};
}
