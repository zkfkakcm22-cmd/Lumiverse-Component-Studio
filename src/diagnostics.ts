export type DiagnosticEntry={at:string;level:'정보'|'성공'|'오류';stage:string;message:string;details?:unknown};
/** Session-local metadata only: never retain chat prose, prop values, source code or prompts. */
export class Diagnostics {
  entries:DiagnosticEntry[]=[]; private listeners=new Set<()=>void>();
  add=(level:DiagnosticEntry['level'],stage:string,message:string,details?:unknown)=>{
    const last=this.entries.at(-1),encoded=JSON.stringify(details);
    if(last&&last.stage===stage&&last.message===message&&JSON.stringify(last.details)===encoded)return;
    this.entries.push({at:new Date().toISOString(),level,stage,message,...(details!==undefined?{details}:{})});
    this.entries=this.entries.slice(-160);this.listeners.forEach(fn=>fn());
  };
  subscribe=(fn:()=>void)=>{this.listeners.add(fn);return()=>{this.listeners.delete(fn);};};
  clear=()=>{this.entries=[];this.listeners.forEach(fn=>fn());};
  report=(ctx:any)=>({version:'0.1.8',host:ctx.host?.lumiverseVersion??'호스트 버전 정보 없음',capabilities:ctx.host?.capabilities??{},active:ctx.state?.get('chat.active'),apis:{messages:typeof ctx.dom?.listMessageElements,sandbox:typeof ctx.dom?.createSandboxFrame,invalidate:typeof ctx.display?.invalidate},entries:this.entries});
}
