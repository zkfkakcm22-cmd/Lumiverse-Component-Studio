import { applicable, type Config } from './model';
import { sandboxHtml } from './compiler';
import type {Diagnostics} from './diagnostics';
export type Host=any;
type Packet={id:string;chatId:string;characterId:string|null;messageId?:string;attrs:Record<string,string>;call:string};
export function decodePacket(hex:string):Packet {
  if(hex.length>200000||hex.length%2||!/^[0-9a-f]+$/.test(hex))throw Error('잘못된 표시 데이터입니다.');
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(hex.match(/../g)!,x=>parseInt(x,16))));
}
export function mountRenderer(ctx:Host,getConfig:()=>Config,diagnostics?:Diagnostics){
  const log=(level:'정보'|'성공'|'오류',stage:string,message:string,details?:unknown)=>diagnostics?.add(level,stage,message,details);
  const frames=new Map<Element,{handle:any;signature:string;root:ShadowRoot;packet:Packet;cleanup:()=>void}>();
  const observed=new Set<Node>(); let stopped=false,scheduled=false;
  const componentSignatures=new WeakMap<object,string>();
  const observer=new MutationObserver(()=>schedule());
  const watch=(node:Node)=>{if(observed.has(node))return;observed.add(node);observer.observe(node,{childList:true,subtree:true,attributes:true,attributeFilter:['data-component-studio']});};
  function scanRoot(root:ParentNode,slots:Element[]) {
    const self=root as Element;
    if(self.shadowRoot&&!self.hasAttribute?.('data-component-studio')){watch(self.shadowRoot);scanRoot(self.shadowRoot,slots);}
    root.querySelectorAll('[data-component-studio]').forEach(el=>slots.push(el));
    // Host HTML islands and themes may add a shadow boundary above our marker.
    root.querySelectorAll('*').forEach(el=>{if(el.shadowRoot&&!el.hasAttribute('data-component-studio')){watch(el.shadowRoot);scanRoot(el.shadowRoot,slots);}});
  }
  function retire(el:Element){const old=frames.get(el);if(!old)return;old.cleanup();old.handle.destroy();old.root.replaceChildren(document.createTextNode(old.packet.call));frames.delete(el);}
  function scan(){
    scheduled=false;if(stopped)return;
    // Drop detached virtualized message roots instead of retaining every scrolled row.
    observer.disconnect();observed.clear();watch(document.body);
    let active:any;try{active=ctx.state?.get('chat.active');}catch(e){log('오류','현재 채팅',(e as Error).message);return;}
    const cfg=getConfig();
    for(const [el] of frames)if(!el.isConnected)retire(el);
    const slots:Element[]=[];
    // Limit discovery to public message roots; never read unrelated host UI.
    let roots:any[]=[];try{roots=ctx.dom.listMessageElements();for(const {element} of roots) {watch(element);scanRoot(element,slots);}}catch(e){log('오류','메시지 탐색',(e as Error).message);return;}
    log('정보','메시지 탐색','실제 DOM과 표시 마커 확인',{chatId:active?.chatId,characterId:active?.characterId,messageRoots:roots.length,uniqueMarkers:new Set(slots).size,frames:frames.size});
    for(const el of slots){
      let packet:Packet;try{packet=decodePacket(el.getAttribute('data-component-studio')||'');}catch(e){log('오류','마커 해석',(e as Error).message);continue;}
      const c=cfg.components.find(c=>c.id===packet.id);
      if(!c||!active||packet.chatId!==active.chatId||!applicable(c,cfg,packet.chatId,active.characterId??packet.characterId??null)) {log('정보','프런트엔드 범위','표시 마커의 연결 조건 불일치',{componentId:packet.id,packetChat:packet.chatId,activeChat:active?.chatId,activeCharacter:active?.characterId,found:!!c});retire(el);continue;}
      let sourceSignature=componentSignatures.get(c);if(!sourceSignature){sourceSignature=JSON.stringify(c);componentSignatures.set(c,sourceSignature);}
      const signature=sourceSignature+JSON.stringify(packet.attrs);if(frames.get(el)?.signature===signature)continue;
      retire(el);
      try{
        const shadow=el.shadowRoot??el.attachShadow({mode:'open'});shadow.replaceChildren();
        const handle=ctx.dom.createSandboxFrame({html:sandboxHtml(c,packet.attrs),minHeight:40,maxHeight:4000,autoResize:true});
        let confirmed=false,timer:ReturnType<typeof setTimeout>|undefined;
        const off=handle.onMessage?.((value:any)=>{if(value?.channel!=='component-studio-runtime')return;confirmed=true;clearTimeout(timer);log(value.type==='error'?'오류':'성공','프레임 실행',value.type==='error'?'컴포넌트 내부 실행 오류가 있습니다.':'샌드박스 내부 스크립트 실행 확인',{component:c.tag,messageId:packet.messageId,rootPresent:value.rootPresent});});
        timer=setTimeout(()=>{if(!confirmed&&c.trusted)log('오류','프레임 실행','프레임은 생성됐지만 내부 실행 응답이 없습니다. CSP·WebView 실행 상태를 확인하세요.',{component:c.tag,messageId:packet.messageId});},6000);
        handle.element.title=c.name+' 컴포넌트';shadow.appendChild(handle.element);frames.set(el,{handle,signature,root:shadow,packet,cleanup(){clearTimeout(timer);off?.();}});
        log('성공','프레임 마운트','호스트 샌드박스를 실제 메시지에 마운트했습니다.',{component:c.tag,messageId:packet.messageId});
      }catch(e){log('오류','프레임 마운트',(e as Error).message,{component:c.tag,messageId:packet.messageId});const target=el.shadowRoot??el;target.textContent='컴포넌트 오류: '+(e as Error).message+'\n'+packet.call;}
    }
  }
  function schedule(){if(!scheduled&&!stopped){scheduled=true;queueMicrotask(scan);}}
  watch(document.body);schedule();
  const unsubs=['MESSAGE_EDITED','MESSAGE_SWIPED','MESSAGE_DELETED','MESSAGE_SENT','GENERATION_ENDED','CHAT_SWITCHED'].map(e=>ctx.events.on(e,schedule));
  const unsub=ctx.state?.subscribe('chat.active',()=>{for(const [el]of frames)retire(el);schedule();});
  return {refresh:schedule,destroy(){stopped=true;observer.disconnect();unsubs.forEach(fn=>fn());unsub?.();for(const [el]of frames)retire(el);observed.clear();}};
}
