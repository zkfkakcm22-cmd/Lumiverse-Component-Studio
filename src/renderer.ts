import { applicable, type Config } from './model';
import { sandboxHtml } from './compiler';
export type Host=any;
type Packet={id:string;chatId:string;characterId:string|null;messageId?:string;attrs:Record<string,string>;call:string};
export function decodePacket(hex:string):Packet {
  if(hex.length>200000||hex.length%2||!/^[0-9a-f]+$/.test(hex))throw Error('잘못된 표시 데이터입니다.');
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(hex.match(/../g)!,x=>parseInt(x,16))));
}
export function mountRenderer(ctx:Host,getConfig:()=>Config){
  const frames=new Map<Element,{handle:any;signature:string;root:ShadowRoot;packet:Packet}>();
  const observed=new Set<Node>(); let stopped=false,scheduled=false;
  const componentSignatures=new WeakMap<object,string>();
  const observer=new MutationObserver(()=>schedule());
  const watch=(node:Node)=>{if(observed.has(node))return;observed.add(node);observer.observe(node,{childList:true,subtree:true,attributes:true,attributeFilter:['data-component-studio']});};
  function scanRoot(root:ParentNode,slots:Element[]) {
    root.querySelectorAll('[data-component-studio]').forEach(el=>slots.push(el));
    // Host HTML islands and themes may add a shadow boundary above our marker.
    root.querySelectorAll('*').forEach(el=>{if(el.shadowRoot&&!el.hasAttribute('data-component-studio')){watch(el.shadowRoot);scanRoot(el.shadowRoot,slots);}});
  }
  function retire(el:Element){const old=frames.get(el);if(!old)return;old.handle.destroy();old.root.replaceChildren(document.createTextNode(old.packet.call));frames.delete(el);}
  function scan(){
    scheduled=false;if(stopped)return;
    // Drop detached virtualized message roots instead of retaining every scrolled row.
    observer.disconnect();observed.clear();watch(document.body);
    const cfg=getConfig(),active=ctx.state?.get('chat.active');
    for(const [el] of frames)if(!el.isConnected)retire(el);
    const slots:Element[]=[];
    // Limit discovery to public message roots; never read unrelated host UI.
    for(const {element} of ctx.dom.listMessageElements()) {watch(element);scanRoot(element,slots);}
    for(const el of slots){
      let packet:Packet;try{packet=decodePacket(el.getAttribute('data-component-studio')||'');}catch{continue;}
      const c=cfg.components.find(c=>c.id===packet.id);
      if(!c||!active||packet.chatId!==active.chatId||!applicable(c,cfg,packet.chatId,active.characterId??null)) {retire(el);continue;}
      let sourceSignature=componentSignatures.get(c);if(!sourceSignature){sourceSignature=JSON.stringify(c);componentSignatures.set(c,sourceSignature);}
      const signature=sourceSignature+JSON.stringify(packet.attrs);if(frames.get(el)?.signature===signature)continue;
      retire(el);
      const shadow=el.shadowRoot??el.attachShadow({mode:'open'});shadow.replaceChildren();
      try{
        const handle=ctx.dom.createSandboxFrame({html:sandboxHtml(c,packet.attrs),minHeight:40,maxHeight:4000,autoResize:true});
        handle.element.title=c.name+' 컴포넌트';shadow.appendChild(handle.element);frames.set(el,{handle,signature,root:shadow,packet});
      }catch(e){shadow.textContent='컴포넌트 오류: '+(e as Error).message+'\n'+packet.call;}
    }
  }
  function schedule(){if(!scheduled&&!stopped){scheduled=true;queueMicrotask(scan);}}
  watch(document.body);schedule();
  const unsubs=['MESSAGE_EDITED','MESSAGE_SWIPED','MESSAGE_DELETED','CHAT_SWITCHED'].map(e=>ctx.events.on(e,schedule));
  const unsub=ctx.state?.subscribe('chat.active',()=>{for(const [el]of frames)retire(el);schedule();});
  return {refresh:schedule,destroy(){stopped=true;observer.disconnect();unsubs.forEach(fn=>fn());unsub?.();for(const [el]of frames)retire(el);observed.clear();}};
}
