import {registerAsset,uid,validateConfig,type Config,type Component} from './model';
export function parseImport(value:any):{config:Config;full:boolean}{
  let next:Config;
  if(value?.kind==='component-studio-component')next={schema:1,revision:0,enabled:true,components:[value.component]};
  else if(value?.kind==='component-studio-components')next={schema:1,revision:0,enabled:true,sharedAssets:value.sharedAssets,components:value.components};
  else next=value;
  return {config:validateConfig(next),full:!value?.kind};
}
export function mergeImport(current:Config,incoming:Config,mode:'overwrite'|'duplicate'|'restore'):Config{
  const next=structuredClone(current);
  if(mode==='restore'){
    next.sharedAssets=structuredClone(incoming.sharedAssets??{});
    next.components=structuredClone(incoming.components);next.enabled=incoming.enabled;
    for(const c of next.components)c.trusted=false;
  }else for(const imported of incoming.components){
    const item=structuredClone(imported);
    for(const [alias,key] of Object.entries(item.sharedRefs??{})){
      const asset=incoming.sharedAssets![key];
      let name=key,n=2;
      while(Object.hasOwn(next.sharedAssets??{},name)&&next.sharedAssets![name].data!==asset.data)name=n+++'-'+key;
      item.sharedRefs![alias]=registerAsset(next,{...asset,name});
    }
    const conflicts=next.components.filter(c=>c.id===item.id||c.tag.toLowerCase()===item.tag.toLowerCase());
    if(conflicts.length&&mode==='overwrite')next.components=next.components.filter(c=>!conflicts.some(x=>x.id===c.id));
    if(conflicts.length&&mode==='duplicate'){
      item.id=uid();item.name+=' 가져온 복사';const old=item.tag;let n=2;while(next.components.some(c=>c.tag.toLowerCase()===item.tag.toLowerCase()))item.tag=old+n++;
      item.preview=item.preview.replaceAll('<'+old,'<'+item.tag).replaceAll('</'+old,'</'+item.tag);
    }
    item.trusted=false;item.enabled=false;next.components.push(item);
  }
  return validateConfig(next);
}
