import { emptyConfig, validateConfig, type Config } from './model';
export class StudioStore {
  config=emptyConfig(); loaded=false; dirty=false; saving=false; error='';
  private listeners=new Set<()=>void>(); private undoStack:string[]=[]; private redoStack:string[]=[];
  private timer:ReturnType<typeof setTimeout>|undefined; private lastCheckpoint=0;
  private request:(action:string,data?:any)=>Promise<any>;
  constructor(request:(action:string,data?:any)=>Promise<any>){this.request=request;}
  subscribe=(fn:()=>void)=>{this.listeners.add(fn);return()=>{this.listeners.delete(fn);};};
  notify=()=>this.listeners.forEach(fn=>fn());
  async load(){const before=JSON.stringify(this.config);try{const r=await this.request('load');if(this.loaded&&JSON.stringify(this.config)!==before)throw Error('불러오는 중 편집 내용이 바뀌어 초안을 유지했습니다. 백업하거나 다시 저장해 주세요.');this.config=validateConfig(r.config);this.loaded=true;this.dirty=false;this.error='';this.undoStack=[];this.redoStack=[];}catch(e){this.error=(e as Error).message;}this.notify();}
  change(fn:(cfg:Config)=>void,checkpoint=true){
    if(!this.loaded)return;
    const previous=JSON.stringify(this.config),next=structuredClone(this.config);fn(next);
    if(previous===JSON.stringify(next))return;
    if(checkpoint||Date.now()-this.lastCheckpoint>1500){this.undoStack.push(previous);this.undoStack=this.undoStack.slice(-60);this.lastCheckpoint=Date.now();}
    this.redoStack=[];this.config=next;this.schedule();
  }
  private schedule(){this.dirty=true;this.error='';clearTimeout(this.timer);this.timer=setTimeout(()=>void this.flush(),700);this.notify();}
  async flush(){
    clearTimeout(this.timer);if(!this.dirty||this.saving)return;
    let snapshot:Config;try{snapshot=validateConfig(this.config);}catch(e){this.error=(e as Error).message;this.notify();return;}
    this.saving=true;this.notify();const sent=JSON.stringify(snapshot);
    try{const r=await this.request('save',{config:snapshot,expectedRevision:snapshot.revision});
      const unchanged=JSON.stringify(this.config)===sent;this.config={...this.config,revision:r.config.revision};this.dirty=!unchanged;this.error='';
    }catch(e){this.error=(e as Error).message;}finally{this.saving=false;this.notify();if(this.dirty&&!this.error)void this.flush();}
  }
  undo(){const s=this.undoStack.pop();if(!s)return;this.redoStack.push(JSON.stringify(this.config));const rev=this.config.revision;this.config=JSON.parse(s);this.config.revision=rev;this.schedule();}
  redo(){const s=this.redoStack.pop();if(!s)return;this.undoStack.push(JSON.stringify(this.config));const rev=this.config.revision;this.config=JSON.parse(s);this.config.revision=rev;this.schedule();}
  get canUndo(){return this.undoStack.length>0;}get canRedo(){return this.redoStack.length>0;}
  destroy(){clearTimeout(this.timer);this.listeners.clear();}
}
