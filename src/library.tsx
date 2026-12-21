import React,{useState} from 'react';
import {registerAsset,removeShared,usersOf,validateConfig,type Config,type Component,type Asset} from './model';
import type {StudioStore} from './store';

async function read(file:File):Promise<Asset>{
  if(file.size>2_000_000)throw Error('에셋 한 개는 2MB 이내여야 합니다.');const ext=file.name.split('.').pop()?.toLowerCase();const mime=({'woff':'font/woff','woff2':'font/woff2','ttf':'font/ttf','otf':'font/otf'} as Record<string,string>)[ext??'']||file.type;const bytes=new Uint8Array(await file.arrayBuffer());let binary='';for(const b of bytes)binary+=String.fromCharCode(b);
  return {name:file.name,mime,data:'data:'+mime+';base64,'+btoa(binary)};
}
export function Library({store,component:c}:{store:StudioStore;component?:Component}){
  const cfg=store.config,pool:Record<string,Asset>=cfg.sharedAssets??{};
  const [query,search]=useState(''),[message,notify]=useState('');
  function change(fn:(s:Config,t:Component)=>void){
    try{
      store.change(s=>{
        const t=s.components.find(x=>x.id===c?.id);
        if(c&&!t)throw Error('컴포넌트가 삭제되었습니다.');
        fn(s,t!);
        if(t)t.updatedAt=new Date().toISOString();
        validateConfig(s);
      });
      notify('반영했습니다. 상단 저장 상태를 확인해 주세요.');
    }catch(e){notify((e as Error).message);}
  }
  function upload(shared:boolean){
    return <label>{shared?'공용에 추가':'이 컴포넌트에만 추가'}
      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.woff,.woff2,.ttf,.otf"
        multiple disabled={!store.loaded} onChange={async e=>{
          const files=Array.from(e.target.files??[]);e.target.value='';
          if(!files.length)return;
          try{
            const batch:Asset[]=[];
            for(const f of files)batch.push(await read(f));
            change((s,t)=>{
              for(const a of batch){
                if(shared){registerAsset(s,a);continue;}
                if(Object.hasOwn(t.sharedRefs??{},a.name)||Object.hasOwn(Object.prototype,a.name))
                  throw Error('사용 중인 파일명입니다 · '+a.name);
                if(Object.hasOwn(t.assets,a.name)&&!confirm(a.name+' 파일을 교체할까요?'))throw Error('추가를 취소했습니다.');
                t.assets[a.name]=a;
              }
            });
          }catch(err){notify((err as Error).message);}
        }}/>
    </label>;
  }
  function info(a:Asset){
    return <>{a.mime?.startsWith('image/')&&<img src={a.data} alt=""/>}
      <div style={{overflowWrap:'anywhere'}}><strong>{a.name}</strong>
      <small>{a.mime} · 약 {Math.ceil(a.data.length*.75/1024)} KB</small></div></>;
  }
  return <section>
    {c&&<><h2>개별 에셋</h2>{upload(false)}
      {Object.entries(c.assets).map(([key,a])=><div className="asset" key={key}>{info(a)}
        <div className="bar wrap"><button onClick={()=>change((s,t)=>{
          (t.sharedRefs??={})[key]=registerAsset(s,{...t.assets[key],name:key});delete t.assets[key];
        })}>공용으로 이동</button>
        <button onClick={()=>confirm(key+' 파일을 삭제할까요?')&&change((s,t)=>{delete t.assets[key];})}>삭제</button></div></div>)}
      <h2>연결한 공용 에셋</h2>
      <p className="hint">코드에서는 assets['파일명'], HTML에서는 {'{{asset:파일명}}'}을 사용하세요. 폰트는 @font-face 설정이 필요합니다.</p>
      {Object.entries(c.sharedRefs??{}).map(([alias,key])=><div key={alias}>
        <strong>{alias}</strong> · {key}
        {pool[key]?.mime.startsWith('font/')&&<details><summary>JSX 폰트 적용 예시</summary>
          <p className="hint">CSS 템플릿 문자열에 첫 줄을 넣고, 적용할 요소의 스타일에 둘째 줄을 넣으세요.</p>
          <textarea readOnly rows={4} value={'@font-face { font-family: "MyFont"; src: url("${assets['+JSON.stringify(alias)+']}"); }\nfont-family: "MyFont", sans-serif;'} />
        </details>}
        <div className="bar wrap"><button onClick={()=>change((s,t)=>{
          t.assets[alias]={...s.sharedAssets![key],name:alias};delete t.sharedRefs![alias];
        })}>개별로 전환</button>
        <button onClick={()=>confirm(alias+' 연결을 해제하면 이 컴포넌트에서 사용할 수 없습니다. 계속할까요?')&&change((s,t)=>{delete t.sharedRefs![alias];})}>연결 해제</button></div>
      </div>)}</>}
    <h2>공용 에셋 · {Object.keys(pool).length}개</h2>
    <p className="hint">내 계정에서만 공유됩니다. 같은 내용은 한 번만 등록됩니다. {c?'사용할 파일을 연결하세요.':'각 컴포넌트의 에셋 탭에서 연결하세요.'}</p>
    {upload(true)}
    {message&&<p role="status">{message}</p>}
    <input aria-label="공용 에셋 검색" placeholder="파일명 검색" value={query} onChange={e=>search(e.target.value)}/>
    {Object.entries(pool).filter(([k])=>k.toLowerCase().includes(query.toLowerCase())).map(([key,a])=>{
      const users=usersOf(cfg,key);
      return <div key={key} className="asset" style={{flexWrap:'wrap'}}>{info(a)}
        <div><small>{users.length}개 연결 · {users.map(x=>x.name).join(', ')||'사용 안 함'}</small>
        <div className="bar wrap">{c&&<button onClick={()=>{
          const alias=prompt('코드에서 사용할 파일명',key)?.trim();
          if(!alias)return;
          change((s,t)=>{
            if(Object.hasOwn(t.assets,alias)||Object.hasOwn(t.sharedRefs??{},alias)||Object.hasOwn(Object.prototype,alias))
              throw Error('이미 사용 중인 이름입니다 · '+alias);
            (t.sharedRefs??={})[alias]=key;
          });
        }}>연결</button>}
        <button disabled={!!users.length} onClick={()=>confirm(key+' 공용 파일을 삭제할까요?')&&change(s=>removeShared(s,key))}>삭제</button></div></div>
      </div>;
    })}
  </section>;
}
