import { applicable, emptyConfig, validateConfig, type Config } from './model';
import { escapeHtml, parseCalls, typedProps } from './parser';
import seed from '../components/SpyHUD.component.json';
declare const spindle: any;
const configFile='component-studio-v1.json';
const configs=new Map<string,Config>();
const queues=new Map<string,Promise<unknown>>();
const initial=():Config=>({...emptyConfig(),components:[structuredClone(seed.component) as any]});
async function load(userId:string):Promise<Config> {
  const key=userId||'owner';
  if(userId&&configs.has(key))return configs.get(key)!;
  const value=await spindle.userStorage.getJson(configFile,{fallback:initial(),userId});
  const cfg=validateConfig(value); if(userId)configs.set(key,cfg); return cfg;
}
function hex(s:string) {return Array.from(new TextEncoder().encode(s),b=>b.toString(16).padStart(2,'0')).join('');}
async function characterFor(chatId:string):Promise<string|null> {
  if(!chatId)return null;
  const chat=await spindle.chats.get(chatId);
  return chat?.character_id??null;
}
export async function display(ctx:any):Promise<{content:string}|undefined> {
  if(ctx.origin!=='render'||typeof ctx.content!=='string'||!ctx.content.includes('<')||ctx.extra?.role==='system')return;
  const cfg=await load(ctx.userId); if(!cfg.enabled)return;
  const charId=await characterFor(ctx.chatId);
  const components=cfg.components.filter(c=>applicable(c,cfg,ctx.chatId,charId) && (c.target==='both'||c.target===(ctx.isUser?'user':'assistant')));
  const calls=parseCalls(ctx.content,components.map(c=>c.tag));
  let content=ctx.content,changed=false;
  for(const call of calls.reverse()) {
    const c=components.find(c=>c.tag.toLowerCase()===call.tag.toLowerCase())!;
    if(call.error||!Object.entries(c.condition).every(([k,v])=>call.attrs[k]===v))continue;
    // Invalid calls remain source text; preview provides the exact diagnostic.
    try{typedProps(c,call.attrs);}catch{continue;}
    const packet=hex(JSON.stringify({id:c.id,chatId:ctx.chatId,characterId:charId,messageId:ctx.messageId,attrs:call.attrs,call:call.full,revision:cfg.revision}));
    const html=`<div data-no-island data-component-studio="${packet}"><span>${escapeHtml(call.full)}</span></div>`;
    content=content.slice(0,call.start)+'\n\n'+html+'\n\n'+content.slice(call.end);changed=true;
  }
  return changed?{content}:undefined;
}
export async function inject(messages:any[],context:any) {
  if(!context?.chatId||['quiet','impersonate'].includes(context.generationType))return messages;
  const cfg=await load(context.userId);if(!cfg.enabled)return messages;
  const charId=await characterFor(context.chatId); let result=[...messages];
  const list=cfg.components.filter(c=>applicable(c,cfg,context.chatId,charId)&&c.prompt.enabled&&c.prompt.text.trim()).sort((a,b)=>a.order-b.order);
  // Reverse start inserts to retain the configured component order.
  const start=list.filter(c=>c.prompt.position==='start');
  const before=list.filter(c=>c.prompt.position==='beforeLastUser');
  const end=list.filter(c=>c.prompt.position==='end');
  const notes=(items:typeof list)=>items.map(c=>({role:'system',content:c.prompt.text}));
  result.unshift(...notes(start));
  let idx=result.length;for(let i=result.length-1;i>=0;i--){if(result[i].role==='user'){idx=i;break;}}
  result.splice(idx,0,...notes(before));result.push(...notes(end));
  return result;
}
spindle.registerMessageContentProcessor(display,95);
spindle.registerInterceptor(inject,95);
spindle.onFrontendMessage((message:any,userId:string,frontendSessionId:string)=>{
  if(!message||message.channel!=='component-studio')return;
  const key=userId||'owner';
  const task=(queues.get(key)??Promise.resolve()).catch(()=>{}).then(async()=>{
    const reply=(payload:any)=>spindle.sendToFrontend({channel:'component-studio',requestId:message.requestId,...payload},userId,{frontendSessionId});
    try {
      const current=await load(userId);
      if(message.action==='load'){reply({ok:true,config:current});return;}
      if(message.action==='save'){
        if(message.expectedRevision!==current.revision)throw Error('다른 기기에서 설정이 변경되었습니다. 새로 불러온 뒤 다시 적용해 주세요.');
        const next=validateConfig(message.config);next.revision=current.revision+1;
        await spindle.userStorage.setJson(configFile,next,{userId,indent:2});configs.set(key,next);
        reply({ok:true,config:next});
        spindle.sendToFrontend({channel:'component-studio',event:'changed',revision:next.revision},userId);
      }
    }catch(e){reply({ok:false,error:(e as Error).message});}
  }); queues.set(key,task);
});
spindle.log.info('컴포넌트 스튜디오: 표시 전용 렌더러와 출력 지침 관리 준비 완료');
