import { emptyConfig, validateConfig, type Config } from './model';
import type {DraftRecord,DraftStorage} from './draft';
export class StudioStore {
  config=emptyConfig(); loaded=false; dirty=false; saving=false; error='';
  private listeners=new Set<()=>void>(); private undoStack:string[]=[]; private redoStack:string[]=[];
  private timer:ReturnType<typeof setTimeout>|undefined; private lastCheckpoint=0;
  private request:(action:string,data?:any)=>Promise<any>;
  private loading=false; private recovered?:DraftRecord; private draftKey=''; private draftQueue=Promise.resolve(); draftWarning=''; recovery:DraftRecord[]=[];
  constructor(request:(action:string,data?:any)=>Promise<any>,private drafts?:DraftStorage){this.request=request;}
  private checkpointDraft(clear=false){
    if(!this.drafts||!this.draftKey)return;
    const key=this.draftKey, snapshot=this.config;
    this.draftQueue=this.draftQueue.catch(()=>{}).then(async()=>{
      if(clear)await this.drafts!.clear(key);else await this.drafts!.save(key,snapshot);
      this.draftWarning='';
    }).catch(()=>{this.draftWarning='기기 임시 백업에 실패했습니다. 전체 백업을 내려받아 주세요.';}).finally(()=>this.notify());
  }
  get hasRecovery(){return this.recovery.length>0;}
  recover(record:DraftRecord){
    if(this.saving||this.dirty||record.config.revision!==this.config.revision){this.error='서버 버전과 초안이 다릅니다. 초안 다운로드 후 가져오기로 복원해 주세요.';this.notify();return;}
    this.config=validateConfig(record.config);this.recovered=record;this.schedule();
  }
  async discardRecovery(record:DraftRecord){
    try{await this.drafts?.remove(record.key);this.recovery=this.recovery.filter(x=>x.key!==record.key);}
    catch{this.draftWarning='기기 초안을 삭제하지 못했습니다.';}this.notify();
  }
  subscribe=(fn:()=>void)=>{this.listeners.add(fn);return()=>{this.listeners.delete(fn);};};
  notify=()=>this.listeners.forEach(fn=>fn());
  async load(discard=false){
    if(this.loading||this.saving||this.dirty&&!discard)return;
    this.loading=true;
    const before=JSON.stringify(this.config),wasLoaded=this.loaded;
    try{
      const r=await this.request('load');
      if(this.saving||this.loaded&&JSON.stringify(this.config)!==before)throw Error('불러오는 중 편집 내용이 바뀌어 초안을 유지했습니다. 백업하거나 다시 저장해 주세요.');
      const next=validateConfig(r.config);
      this.config=next;this.loaded=true;this.dirty=false;this.error='';this.undoStack=[];this.redoStack=[];
      clearTimeout(this.timer);
      if(r.draftKey&&this.drafts){
        this.draftKey=r.draftKey;
        if(!wasLoaded){try{const records=await this.drafts.list(this.draftKey);
          this.recovery=records.filter(row=>{try{const d=validateConfig(row.config);return JSON.stringify({...d,revision:next.revision})!==JSON.stringify(next);}catch{return false;}});
        }catch{this.draftWarning='기기 임시 백업을 읽을 수 없습니다.';}}
        else if(discard)this.checkpointDraft(true);
      }
    }catch(e){this.error=(e as Error).message;}finally{this.loading=false;}this.notify();
  }
  change(fn:(cfg:Config)=>void,checkpoint=true){
    if(!this.loaded)return;
    const previous=JSON.stringify(this.config),next=structuredClone(this.config);fn(next);
    if(previous===JSON.stringify(next))return;
    if(checkpoint||Date.now()-this.lastCheckpoint>1500){this.undoStack.push(previous);this.undoStack=this.undoStack.slice(-60);this.lastCheckpoint=Date.now();}
    this.redoStack=[];this.config=next;this.schedule();
  }
  private schedule(){this.dirty=true;this.error='';this.checkpointDraft();clearTimeout(this.timer);this.timer=setTimeout(()=>void this.flush(),700);this.notify();}
  async flush(){
    clearTimeout(this.timer);if(!this.dirty||this.saving)return;
    let snapshot:Config;try{snapshot=validateConfig(this.config);}catch(e){this.error=(e as Error).message;this.notify();return;}
    this.saving=true;this.notify();const sent=JSON.stringify(snapshot);
    try{const r=await this.request('save',{config:snapshot,expectedRevision:snapshot.revision});
      const unchanged=JSON.stringify(this.config)===sent;this.config={...this.config,revision:r.config.revision};this.dirty=!unchanged;this.error='';this.checkpointDraft(unchanged);if(unchanged&&this.recovered){const row=this.recovered;this.recovered=undefined;void this.discardRecovery(row);}
    }catch(e){this.error=(e as Error).message;}finally{this.saving=false;this.notify();if(this.dirty&&!this.error)void this.flush();}
  }
  undo(){const s=this.undoStack.pop();if(!s)return;this.redoStack.push(JSON.stringify(this.config));const rev=this.config.revision;this.config=JSON.parse(s);this.config.revision=rev;this.schedule();}
  redo(){const s=this.redoStack.pop();if(!s)return;this.undoStack.push(JSON.stringify(this.config));const rev=this.config.revision;this.config=JSON.parse(s);this.config.revision=rev;this.schedule();}
  get canUndo(){return this.undoStack.length>0;}get canRedo(){return this.redoStack.length>0;}
  destroy(){clearTimeout(this.timer);this.listeners.clear();}
}
