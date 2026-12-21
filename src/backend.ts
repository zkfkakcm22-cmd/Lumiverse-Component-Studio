import { applicable, emptyConfig, validateConfig, type Config } from './model';
import { escapeHtml, parseCalls, typedProps } from './parser';
import { CHUNK, TTL, splitConfig, manifest, checkManifest, assemble } from './transfer';
import seed from '../components/SpyHUD.component.json';
declare const spindle: any;
const configFile='component-studio-v1.json';
const configs=new Map<string,Config>();
const queues=new Map<string,Promise<unknown>>();
const logs=new Map<string,any[]>();
function record(userId:string,level:string,stage:string,message:string,details?:unknown){
  const key=userId||'unknown',entries=logs.get(key)??[];
  const entry={at:new Date().toISOString(),level,stage,message,details};
  const previous=entries.at(-1);
  if(previous?.stage===stage&&previous?.message===message&&JSON.stringify(previous.details)===JSON.stringify(details))return;
  entries.push(entry);logs.set(key,entries.slice(-100));
}
const initial=():Config=>({...emptyConfig(),components:[structuredClone(seed.component) as any]});
async function load(userId:string):Promise<Config> {
  const key=userId||'owner';
  if(userId&&configs.has(key))return configs.get(key)!;
  if(!userId)throw Error('사용자 식별 정보가 없습니다.');
  const value=await spindle.userStorage.exists(configFile,userId)?JSON.parse(await spindle.userStorage.read(configFile,userId)):initial();
  const cfg=validateConfig(value); if(userId)configs.set(key,cfg); return cfg;
}
function hex(s:string) {return Array.from(new TextEncoder().encode(s),b=>b.toString(16).padStart(2,'0')).join('');}
async function characterFor(chatId:string,userId:string):Promise<string|null> {
  if(!chatId)return null;
  const chat=await spindle.chats.get(chatId,userId);
  return chat?.character_id??null;
}
async function displayBody(ctx:any):Promise<{content:string}|undefined> {
  if(ctx.origin!=='render'||typeof ctx.content!=='string'||ctx.extra?.role==='system')return;
  record(ctx.userId,'정보',ctx.diagnosticProbe?'진단 재실행':'서버 render',ctx.diagnosticProbe?'저장 원문의 처리기를 수동 재실행했습니다.':'본체가 등록된 표시 처리기를 호출했습니다.',{chatId:ctx.chatId,messageId:ctx.messageId,origin:ctx.origin,isUser:ctx.isUser,role:ctx.extra?.role,userIdPresent:!!ctx.userId,length:ctx.content.length});
  if(!ctx.content.includes('<'))return;
  const cfg=await load(ctx.userId); if(!cfg.enabled){record(ctx.userId,'정보','적용 범위','전체 비활성화');return;}
  const charId=await characterFor(ctx.chatId,ctx.userId);
  const components=cfg.components.filter(c=>applicable(c,cfg,ctx.chatId,charId) && (c.target==='both'||c.target===(ctx.isUser?'user':'assistant')));
  const calls=parseCalls(ctx.content,components.map(c=>c.tag));
  record(ctx.userId,'정보','적용 범위','채팅·캐릭터 연결 판정',{chatId:ctx.chatId,characterId:charId,revision:cfg.revision,matched:components.map(c=>c.tag),registered:cfg.components.map(c=>({tag:c.tag,enabled:c.enabled,target:c.target,applies:applicable(c,cfg,ctx.chatId,charId)})),calls:calls.length});
  let content=ctx.content,changed=false;
  for(const call of calls.reverse()) {
    const c=components.find(c=>c.tag.toLowerCase()===call.tag.toLowerCase())!;
    if(call.error){record(ctx.userId,'오류','호출 파싱',call.error,{tag:c.tag,messageId:ctx.messageId});continue;}
    if(!Object.entries(c.condition).every(([k,v])=>call.attrs[k]===v)){record(ctx.userId,'정보','속성 조건','활성화 조건이 일치하지 않습니다.',{tag:c.tag});continue;}
    // Invalid calls remain source text; preview provides the exact diagnostic.
    try{typedProps(c,call.attrs);}catch(e){record(ctx.userId,'오류','속성 검사',(e as Error).message,{tag:c.tag});continue;}
    const packet=hex(JSON.stringify({id:c.id,chatId:ctx.chatId,characterId:charId,messageId:ctx.messageId,attrs:call.attrs,call:call.full,revision:cfg.revision}));
    const html=`<div data-no-island data-component-studio="${packet}"><span>${escapeHtml(call.full)}</span></div>`;
    content=content.slice(0,call.start)+'\n\n'+html+'\n\n'+content.slice(call.end);changed=true;
  }
  if(changed)record(ctx.userId,'성공','표시 마커','표시용 마커 생성 완료',{messageId:ctx.messageId,count:calls.length});
  return changed?{content}:undefined;
}
export async function display(ctx:any){try{return await displayBody(ctx);}catch(e){record(ctx.userId,'오류','서버 render',(e as Error).message,{chatId:ctx.chatId,messageId:ctx.messageId,userIdPresent:!!ctx.userId});spindle.log.warn?.('컴포넌트 스튜디오 표시 실패: '+(e as Error).message);return;}}
async function injectBody(messages:any[],context:any) {
  if(!context?.chatId||['quiet','impersonate'].includes(context.generationType))return messages;
  const cfg=await load(context.userId);if(!cfg.enabled){record(context.userId,'정보','출력 지침','전체 비활성화로 자동 주입을 건너뜁니다.');return messages;}
  const charId=await characterFor(context.chatId,context.userId); let result=[...messages];
  const list=cfg.components.filter(c=>applicable(c,cfg,context.chatId,charId)&&c.prompt.enabled&&c.prompt.text.trim()).sort((a,b)=>a.order-b.order);
  // Reverse start inserts to retain the configured component order.
  const start=list.filter(c=>c.prompt.position==='start');
  const before=list.filter(c=>c.prompt.position==='beforeLastUser');
  const end=list.filter(c=>c.prompt.position==='end');
  const notes=(items:typeof list)=>items.map(c=>({role:'system',content:c.prompt.text}));
  result.unshift(...notes(start));
  let idx=result.length;for(let i=result.length-1;i>=0;i--){if(result[i].role==='user'){idx=i;break;}}
  result.splice(idx,0,...notes(before));result.push(...notes(end));
  record(context.userId,'성공','출력 지침',list.length?'기존 생성 요청에 출력 지침을 추가했습니다.':'적용 범위 안에 자동 주입을 켠 지침이 없습니다.',{chatId:context.chatId,characterId:charId,generationType:context.generationType,dryRun:context.dryRun===true,injected:list.map(c=>({tag:c.tag,position:c.prompt.position,characters:c.prompt.text.length})),before:messages.length,after:result.length});
  return result;
}
export async function inject(messages:any[],context:any){try{return await injectBody(messages,context);}catch(e){record(context?.userId,'오류','출력 지침',(e as Error).message,{chatId:context?.chatId});spindle.log.warn?.('컴포넌트 스튜디오 지침 처리 실패: '+(e as Error).message);return messages;}}
type Transfer={id:string;at:number;meta:any;parts:string[];expected?:number};
const uploads=new Map<string,Transfer>(), downloads=new Map<string,Transfer>();
const transferId=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
function cleanTransfers(){const now=Date.now();for(const map of [uploads,downloads])for(const [k,v] of map)if(now-v.at>TTL)map.delete(k);}
function putTransfer(map:Map<string,Transfer>,key:string,value:Transfer){if(!map.has(key)&&map.size>=32)throw Error('동시 전송이 많습니다. 잠시 후 다시 시도해 주세요.');map.set(key,value);}
function getTransfer(map:Map<string,Transfer>,key:string,id:string){const t=map.get(key);if(!t||t.id!==id)throw Error('전송이 만료되었거나 다른 세션입니다. 다시 시도해 주세요.');t.at=Date.now();return t;}
async function persist(current:Config,raw:unknown,expected:number,userId:string){
  const next=validateConfig(raw);
  if(next.revision!==expected||!Number.isSafeInteger(expected))throw Error('잘못된 저장 revision');
  // If the previous commit succeeded but its acknowledgement was lost, the
  // exact same snapshot is safe to acknowledge without a second write.
  next.revision=expected+1;
  if(current.revision===next.revision&&JSON.stringify(current)===JSON.stringify(next))return current;
  if(current.revision!==expected)throw Error('다른 기기에서 설정이 변경되었습니다. 초안을 백업한 후 다시 불러와 주세요.');
  const tmp=configFile+'.pending';
  await spindle.userStorage.setJson(tmp,next,{userId,indent:0});
  const checked=validateConfig(JSON.parse(await spindle.userStorage.read(tmp,userId)));
  if(JSON.stringify(checked)!==JSON.stringify(next))throw Error('임시 저장 파일 검증 실패');
  await spindle.userStorage.move(tmp,configFile,userId);
  configs.set(userId,next);
  return next;
}
spindle.registerMessageContentProcessor(display,95);
spindle.registerInterceptor(inject,95);
spindle.onFrontendMessage((message:any,userId:string,frontendSessionId:string)=>{
  if(!message||message.channel!=='component-studio')return;
  const key=userId||'owner';
  const task=(queues.get(key)??Promise.resolve()).catch(()=>{}).then(async()=>{
    const reply=(payload:any)=>spindle.sendToFrontend({channel:'component-studio',requestId:message.requestId,...payload},userId,{frontendSessionId});
    try {
      if(!userId)throw Error('사용자 식별 정보가 없습니다.');
      const current=await load(userId), sessionKey=JSON.stringify([userId,frontendSessionId??'legacy']);
      cleanTransfers();
      if(message.action==='load_begin'){
        const text=JSON.stringify(current),meta=manifest(text),parts=splitConfig(text),id=transferId();
        putTransfer(downloads,sessionKey,{id,at:Date.now(),meta,parts});
        reply({ok:true,transferId:id,...meta,draftKey:userId});return;
      }
      if(message.action==='load_chunk'){
        const t=getTransfer(downloads,sessionKey,message.transferId),i=message.index;
        if(!Number.isSafeInteger(i)||i<0||i>=t.parts.length)throw Error('잘못된 다운로드 조각 번호');
        reply({ok:true,index:i,chunk:t.parts[i]});if(i===t.parts.length-1)downloads.delete(sessionKey);return;
      }
      if(message.action==='save_begin'){
        checkManifest(message);const expected=message.expectedRevision;
        if(!Number.isSafeInteger(expected)||expected<0||expected>current.revision||expected<current.revision-1)throw Error('저장 버전이 달라졌습니다. 초안을 백업해 주세요.');
        const id=transferId();putTransfer(uploads,sessionKey,{id,at:Date.now(),meta:{length:message.length,count:message.count,checksum:message.checksum},parts:[],expected});
        reply({ok:true,transferId:id});return;
      }
      if(message.action==='save_chunk'){
        const t=getTransfer(uploads,sessionKey,message.transferId),i=message.index,chunk=message.chunk;
        if(!Number.isSafeInteger(i)||i!==t.parts.length||i>=t.meta.count||typeof chunk!=='string'||chunk.length!==(i===t.meta.count-1?t.meta.length-i*CHUNK:CHUNK))throw Error('잘못된 업로드 조각');
        t.parts.push(chunk);reply({ok:true,index:i});return;
      }
      if(message.action==='save_commit'){
        const t=getTransfer(uploads,sessionKey,message.transferId);
        const next=await persist(current,JSON.parse(assemble(t.meta,t.parts)),t.expected!,userId);
        uploads.delete(sessionKey);reply({ok:true,revision:next.revision});
        spindle.sendToFrontend({channel:'component-studio',event:'changed',revision:next.revision},userId);return;
      }
      if(message.action==='load'){
        if(new TextEncoder().encode(JSON.stringify(current)).length>900_000)throw Error('분할 불러오기를 지원하는 새 확장을 사용해 주세요.');
        reply({ok:true,config:current});return;
      }
      if(message.action==='diagnostics'){reply({ok:true,entries:logs.get(key)??[]});return;}
      if(message.action==='inspect'){
        const chatId=message.chatId;
        if(typeof chatId!=='string'||!chatId)throw Error('열린 채팅방이 없습니다.');
        const charId=await characterFor(chatId,userId);
        if(!charId)throw Error('채팅방의 캐릭터를 확인하지 못했습니다.');
        const rows=await spindle.chat.getMessages(chatId,{tail:30,light:true,includeExtra:false,ownMetadataOnly:true});
        const summaries=[];
        for(const row of rows){const source=String(row.content??'');const calls=parseCalls(source,current.components.map(c=>c.tag));const escaped=current.components.some(c=>source.includes('&lt;'+c.tag));if(!calls.length&&!escaped)continue;
          const result=await display({origin:'render',diagnosticProbe:true,chatId,messageId:row.id,content:source,isUser:row.role==='user',extra:{role:row.role},userId});
          summaries.push({messageId:row.id,role:row.role,escapedTag:escaped,calls:calls.map(call=>({tag:call.tag,attributes:Object.keys(call.attrs),error:call.error??null})),markerProduced:!!result?.content.includes('data-component-studio=')});
        }
        record(userId,'정보','저장 원문 검사','최근 30개 메시지를 읽기 전용으로 검사했습니다.',{chatId,characterId:charId,messages:rows.length,withCalls:summaries});
        reply({ok:true,entries:logs.get(key)??[],summary:summaries});return;
      }
      if(message.action==='save'){
        if(message.expectedRevision!==current.revision)throw Error('다른 기기에서 설정이 변경되었습니다.');
        if(new TextEncoder().encode(JSON.stringify(message.config)).length>900_000)throw Error('분할 저장을 지원하는 새 확장을 사용해 주세요.');
        const next=await persist(current,message.config,message.expectedRevision,userId);
        reply({ok:true,config:next});
        spindle.sendToFrontend({channel:'component-studio',event:'changed',revision:next.revision},userId);
      }
    }catch(e){reply({ok:false,error:(e as Error).message});}
  }); queues.set(key,task);
});
spindle.log.info('컴포넌트 스튜디오: 표시 전용 렌더러와 출력 지침 관리 준비 완료');
