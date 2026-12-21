import {build} from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
export async function sourceModule(name){
  const entry=fs.existsSync(`src/${name}.ts`)?`src/${name}.ts`:`src/${name}.tsx`;
  const out=await build({entryPoints:[entry],bundle:true,write:false,platform:'node',format:'esm',loader:{'.txt':'text'},packages:'external'});
  fs.mkdirSync('.test-build',{recursive:true});const dest=path.resolve(`.test-build/${name}-${Math.random().toString(36).slice(2)}.mjs`);fs.writeFileSync(dest,out.outputFiles[0].text);
  return import('file://'+dest);
}
export const seed=()=>structuredClone(JSON.parse(fs.readFileSync('components/SpyHUD.component.json','utf8')).component);
export const config=(...components)=>({schema:1,enabled:true,revision:0,components});
export async function bootBackend(initial,faults={}){
  let state=structuredClone(initial),processor,interceptor,frontend;const files=new Map([["component-studio-v1.json",JSON.stringify(state)]]);const replies=[];let writes=0;
  globalThis.spindle={userStorage:{exists:async p=>files.has(p),read:async p=>{if(faults.read===p)throw Error("read failed");if(!files.has(p))throw Error("missing file");return files.get(p);},setJson:async(p,next)=>{files.set(p,JSON.stringify(next));},move:async(from,to)=>{if(faults.move)throw Error("move failed");files.set(to,files.get(from));files.delete(from);state=JSON.parse(files.get(to));writes++;}},chats:{get:async (id,userId)=>{if(!userId)throw Error('userId is required for operator-scoped extensions');return {id,character_id:id==='chat-b'?'char-b':'char-a'};}},chat:{getMessages:async()=>[{id:"message-a",role:"assistant",content:state.components[0]?.preview??""}]},registerMessageContentProcessor:fn=>processor=fn,registerInterceptor:fn=>interceptor=fn,onFrontendMessage:fn=>frontend=fn,sendToFrontend:(...args)=>replies.push(args),log:{info:()=>{},warn:()=>{}}};
  await import('../dist/backend.js?'+Math.random());
  return {process:ctx=>processor({origin:'render',chatId:'chat-a',messageId:'message-a',isUser:false,userId:'user-a',extra:{role:'assistant'},...ctx}),inject:(messages,ctx={})=>interceptor(messages,{chatId:'chat-a',userId:'user-a',generationType:'normal',...ctx}),message:(msg,user='user-a',session='session-a')=>frontend({channel:'component-studio',...msg},user,session),replies,get writes(){return writes;},get state(){return state;}};
}
