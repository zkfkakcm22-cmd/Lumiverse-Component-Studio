import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const result=await build({stdin:{contents:"export * from './src/model';export * from './src/exchange';",resolveDir:process.cwd()},write:false,bundle:true,format:'esm'});
const {blankComponent,emptyConfig,registerAsset,portable,usersOf,removeShared,parseImport,mergeImport,validateConfig,collection}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
const font={name:'sample.woff',mime:'font/woff',data:'data:font/woff;base64,QUJD'};
function sample(){
  const cfg=emptyConfig();
  const key=registerAsset(cfg,font);
  for(const tag of ['First','Second'])cfg.components.push({...blankComponent(),tag,sharedRefs:{'alias.woff':key}});
  return validateConfig(cfg);
}
test('only referenced data travels with components, without changing originals',()=>{
  const cfg=sample(),c=cfg.components[0];
  assert.equal(registerAsset(cfg,{...font,name:'copy.woff'}),font.name);
  assert.equal(usersOf(cfg,font.name).length,2);
  assert.throws(()=>removeShared(cfg,font.name));
  registerAsset(cfg,{name:'unused.png',mime:'image/png',data:'data:image/png;base64,QUJD'});
  const out=collection(cfg);
  assert.deepEqual(Object.keys(out.sharedAssets),[font.name]);
  assert.equal(JSON.stringify(out).split(font.data).length,2);
  const single=portable(cfg,c);
  assert.equal(single.assets['alias.woff'].data,font.data);
  assert.ok(!single.sharedRefs);
  assert.deepEqual(c.assets,{});
  assert.equal(parseImport({kind:'component-studio-component',component:single}).config.components.length,1);
  assert.deepEqual(mergeImport(emptyConfig(),cfg,'restore').sharedAssets,cfg.sharedAssets);
});
test('merge preserves conflicting files and aliases, rollback on missing links',()=>{
  const current=emptyConfig();
  registerAsset(current,{...font,data:'data:font/woff;base64,REVG'});
  const cfg=sample();
  const merged=mergeImport(current,parseImport(collection(cfg)).config,'duplicate');
  assert.equal(Object.keys(merged.sharedAssets).length,2);
  assert.equal(portable(merged,merged.components[0]).assets['alias.woff'].data,font.data);
  assert.equal(merged.sharedAssets[font.name].data,current.sharedAssets[font.name].data);
  cfg.components[0].assets['alias.woff']=font;
  assert.throws(()=>validateConfig(cfg));
  cfg.components[0].assets={};
  delete cfg.sharedAssets;
  assert.throws(()=>validateConfig(cfg));
  assert.doesNotThrow(()=>validateConfig({...emptyConfig(),components:[blankComponent()]}));
});
