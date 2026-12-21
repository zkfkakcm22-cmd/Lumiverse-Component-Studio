// Each JSON-escaped chunk stays below even the host's 1 MiB default frame limit.
export const CHUNK=128*1024;
export const MAX_TEXT=16_000_000;
export const TTL=120_000;
export function splitConfig(text:string){if(!text.length||text.length>MAX_TEXT)throw Error('설정 전송 크기 제한 초과');const parts:string[]=[];for(let i=0;i<text.length;i+=CHUNK)parts.push(text.slice(i,i+CHUNK));return parts;}
export function checksum(text:string){let hash=2166136261;for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);return (hash>>>0).toString(16).padStart(8,'0');}
export function manifest(text:string){return {length:text.length,count:Math.ceil(text.length/CHUNK),checksum:checksum(text)};}
export function checkManifest(m:any){if(!Number.isSafeInteger(m?.length)||m.length<1||m.length>MAX_TEXT||m.count!==Math.ceil(m.length/CHUNK)||typeof m.checksum!=='string'||!/^[0-9a-f]{8}$/.test(m.checksum))throw Error('잘못된 분할 전송 정보');}
export function assemble(m:any,parts:string[]){checkManifest(m);if(parts.length!==m.count||parts.some((s,i)=>typeof s!=='string'||s.length!==(i===m.count-1?m.length-i*CHUNK:CHUNK)))throw Error('설정 전송 조각 누락 또는 길이 불일치');const text=parts.join('');if(checksum(text)!==m.checksum)throw Error('설정 전송 무결성 검사 실패');return text;}
export type Request=(action:string,data?:any)=>Promise<any>;
export function transferRequest(wire:Request):Request{
  return async(action,data)=>{
    if(action==='load'){
      const h=await wire('load_begin');checkManifest(h);
      const parts=[];for(let i=0;i<h.count;i++){const r=await wire('load_chunk',{transferId:h.transferId,index:i});if(r.index!==i||typeof r.chunk!=='string')throw Error('불러오기 조각 순서 오류');parts.push(r.chunk);}
      const config=JSON.parse(assemble(h,parts));return {config,draftKey:h.draftKey};
    }
    if(action==='save'){
      const text=JSON.stringify(data.config),parts=splitConfig(text),h=manifest(text);
      const {transferId}=await wire('save_begin',{...h,expectedRevision:data.expectedRevision});
      for(let i=0;i<parts.length;i++){const r=await wire('save_chunk',{transferId,index:i,chunk:parts[i]});if(r.index!==i)throw Error('저장 조각 수신 확인 실패');}
      const r=await wire('save_commit',{transferId});
      if(!Number.isSafeInteger(r.revision)||r.revision!==data.expectedRevision+1)throw Error('저장 완료 확인에 실패했습니다.');
      return {config:{revision:r.revision}};
    }
    return wire(action,data);
  };
}
