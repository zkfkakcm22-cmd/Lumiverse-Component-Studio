import type {Config} from './model';
export type DraftRecord={key:string;user:string;at:number;config:Config};
export class DraftStorage{
  private db?:Promise<IDBDatabase>;
  private tab=Date.now().toString(36)+Math.random().toString(36).slice(2);
  private open(){return this.db??=new Promise((resolve,reject)=>{const r=indexedDB.open('component-studio-drafts-v1',1);r.onupgradeneeded=()=>{r.result.createObjectStore('drafts',{keyPath:'key'}).createIndex('user','user');};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('초안 저장소가 잠겨 있습니다.'));});}
  private async tx<T>(mode:IDBTransactionMode,fn:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
    const db=await this.open();return new Promise((resolve,reject)=>{const tx=db.transaction('drafts',mode),req=fn(tx.objectStore('drafts'));tx.oncomplete=()=>resolve(req.result);tx.onabort=tx.onerror=()=>reject(tx.error??req.error??Error('초안 저장 실패'));});
  }
  async list(user:string):Promise<DraftRecord[]>{return (await this.tx('readonly',s=>s.index('user').getAll(user))).sort((a,b)=>b.at-a.at);}
  async save(user:string,config:Config){await this.tx('readwrite',s=>s.put({key:user+':'+this.tab,user,at:Date.now(),config}));}
  async clear(user:string){await this.remove(user+':'+this.tab);}
  async remove(key:string){await this.tx('readwrite',s=>s.delete(key));}
}
