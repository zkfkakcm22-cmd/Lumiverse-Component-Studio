export type PropRule = { type: 'string'|'number'|'boolean'|'json'; required?: boolean; default?: string };
export type Component = {
  id: string; name: string; tag: string; description: string; tags: string[]; folder: string;
  enabled: boolean; favorite: boolean; order: number; format: 'jsx'|'html'|'javascript';
  source: string; css: string; originalSource: string; originalPrompt: string;
  entry: string; trusted: boolean; props: Record<string, PropRule>;
  target: 'assistant'|'user'|'both';
  scope: { mode: 'global'|'characters'|'chats'; characters: string[]; chats: string[]; overrides: Record<string, boolean> };
  condition: Record<string, string>;
  prompt: { text: string; enabled: boolean; position: 'start'|'end'|'beforeLastUser' };
  preview: string; sharedRefs?: Record<string,string>; assets: Record<string, { name: string; mime: string; data: string }>;
  createdAt: string; updatedAt: string;
};
export type Asset = Component["assets"][string];
export type Config = { sharedAssets?: Record<string,Asset>; schema: 1; revision: number; enabled: boolean; components: Component[] };
export const uid = () => 'cs_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 12);
export function blankComponent(): Component {
  return { id: uid(), name: '새 컴포넌트', tag: 'MyCard', description: '', tags: [], folder: '',
    enabled: false, favorite: false, order: 0, format: 'jsx', entry: 'MyCard', trusted: false,
    source: `import React, { useState } from 'react';\nexport default function MyCard({ title = '안녕하세요' }) {\n  const [open, setOpen] = useState(false);\n  return <section style={{padding:16,background:'#182121',color:'#e9eeed',borderRadius:12}}>\n    <button onClick={() => setOpen(!open)}>{title} · {open ? '접기' : '펼치기'}</button>\n    {open && <p>컴포넌트 스튜디오에서 만든 카드입니다.</p>}\n  </section>;\n}`,
    css: '', originalSource: '', originalPrompt: '', props: { title: { type:'string' } }, target:'assistant',
    scope: { mode:'chats', characters:[], chats:[], overrides:{} }, condition:{},
    prompt:{ text:'본문 아래에 <MyCard title="제목" /> 형식으로 출력.', enabled:false, position:'end' },
    preview:'<MyCard title="첫 번째 카드" />', assets:{}, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() };
}
export const emptyConfig = (): Config => ({ schema:1, revision:0, enabled:true, components:[] });

export function applicable(c: Component, config: Config, chatId: string, characterId: string|null): boolean {
  if (!config.enabled || !c.enabled || !chatId) return false;
  if (Object.hasOwn(c.scope.overrides, chatId)) return c.scope.overrides[chatId];
  return c.scope.mode === 'global' || (c.scope.mode === 'chats' ? c.scope.chats.includes(chatId) : c.scope.chats.includes(chatId) || !!characterId && c.scope.characters.includes(characterId));
}
export function validateConfig(value: unknown): Config {
  if (!value || typeof value !== 'object') throw Error('백업 형식이 올바르지 않습니다.');
  const cfg = value as Config;
  if (cfg.schema !== 1 || !Array.isArray(cfg.components) || typeof cfg.enabled !== 'boolean') throw Error('지원하지 않는 백업 버전입니다.');
  if (cfg.components.length > 300) throw Error('컴포넌트는 최대 300개까지 저장할 수 있습니다.');
  if (cfg.sharedAssets !== undefined) {
    checkMap(cfg.sharedAssets);
    for (const [key,a] of Object.entries(cfg.sharedAssets)) {
      if (!a || a.name!==key || typeof a.mime!=='string' || typeof a.data!=='string' ||
          !a.data.startsWith('data:'+a.mime+';base64,') || !validData(a.data))
        throw Error('공용 에셋 형식 오류 · '+key);
    }
  }
  const ids = new Set<string>(), tags = new Set<string>();
  for (const c of cfg.components) {
    if (!c || typeof c.id !== 'string' || ids.has(c.id)) throw Error('컴포넌트 ID가 누락되거나 중복되었습니다.');
    if (typeof c.tag !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(c.tag)) throw Error('호출 태그는 영문으로 시작하는 영문·숫자·밑줄·하이픈 64자 이내여야 합니다.');
    if (tags.has(c.tag.toLowerCase())) throw Error(`호출 태그 충돌: ${c.tag}`);
    ids.add(c.id); tags.add(c.tag.toLowerCase());
    for (const key of ['name','description','folder','source','css','originalSource','originalPrompt','entry','preview','createdAt','updatedAt'] as const) if(typeof c[key] !== 'string') throw Error(`문자열 설정 누락: ${key}`);
    if (!['jsx','html','javascript'].includes(c.format) || !['assistant','user','both'].includes(c.target)) throw Error('코드 형식 또는 적용 대상이 올바르지 않습니다.');
    if (!c.scope || !['global','characters','chats'].includes(c.scope.mode) || !Array.isArray(c.scope.characters) || !Array.isArray(c.scope.chats) || !c.scope.overrides || typeof c.scope.overrides !== 'object') throw Error('연결 설정이 올바르지 않습니다.');
    if (![...c.scope.characters,...c.scope.chats].every(x=>typeof x==='string') || !Object.values(c.scope.overrides).every(x=>typeof x==='boolean')) throw Error('연결 ID 또는 방별 상태가 올바르지 않습니다.');
    if (!c.props || typeof c.props !== 'object' || !c.condition || typeof c.condition !== 'object' || !Object.values(c.condition).every(x=>typeof x==='string')) throw Error('속성·조건 설정이 올바르지 않습니다.');
    for (const [key, rule] of Object.entries(c.props)) if (!/^[A-Za-z_][\w.-]*$/.test(key) || !rule || !['string','number','boolean','json'].includes(rule.type)) throw Error(`속성 규칙 오류: ${key}`);
    if (!c.prompt || typeof c.prompt.text !== 'string' || typeof c.prompt.enabled !== 'boolean' || !['start','end','beforeLastUser'].includes(c.prompt.position)) throw Error('출력 지침 설정이 올바르지 않습니다.');
    if (typeof c.enabled !== 'boolean' || typeof c.trusted !== 'boolean' || typeof c.favorite !== 'boolean' || !Number.isFinite(c.order) || !Array.isArray(c.tags) || !c.tags.every(t=>typeof t==='string')) throw Error('컴포넌트 설정이 올바르지 않습니다.');
    if (!c.assets || typeof c.assets !== 'object' || Object.values(c.assets).some(a=>!a || typeof a.data !== 'string' || !validData(a.data))) throw Error('에셋은 지원되는 이미지·폰트 데이터 형식이어야 합니다.');
    if(c.sharedRefs!==undefined){
      checkMap(c.sharedRefs);
      for(const [alias,key] of Object.entries(c.sharedRefs)){
        if(typeof key!=='string'||!Object.hasOwn(cfg.sharedAssets??{},key)||Object.hasOwn(c.assets,alias))
          throw Error(c.name+' · 공용 에셋 연결이 없거나 이름이 겹칩니다 · '+alias);
      }
    }
    if (c.source.length > 1_000_000 || c.css.length > 300_000) throw Error('컴포넌트 코드가 크기 제한을 초과했습니다.');
  }
  if (JSON.stringify(cfg).length > 16_000_000) throw Error('백업은 16MB 이내여야 합니다.');
  return JSON.parse(JSON.stringify(cfg));
}

function validData(data:string){return /^data:(image\/(png|jpeg|gif|webp|svg\+xml)|font\/(woff2?|ttf|otf));base64,[A-Za-z0-9+/=]+$/.test(data);}
function checkMap(map:object){
  if(!map||typeof map!=='object'||Array.isArray(map)||Object.keys(map).some(k=>!k.trim()||Object.hasOwn(Object.prototype,k)))
    throw Error('공용 에셋 이름 또는 목록 형식이 잘못되었습니다.');
}
export function registerAsset(cfg:Config,a:Asset){
  const pool:Record<string,Asset> = cfg.sharedAssets??={};
  const same=Object.keys(pool).find(k=>pool[k].data===a.data);
  if(same)return same;
  if(Object.hasOwn(pool,a.name)||Object.hasOwn(Object.prototype,a.name)||!a.name.trim())
    throw Error('파일명을 바꿔서 다시 추가해 주세요 · '+a.name);
  pool[a.name]={...a};
  return a.name;
}
export function usersOf(cfg:Config,key:string){
  return cfg.components.filter(c=>Object.values(c.sharedRefs??{}).includes(key));
}
export function removeShared(cfg:Config,key:string){
  if(usersOf(cfg,key).length)throw Error('연결을 먼저 해제해 주세요.');
  delete cfg.sharedAssets?.[key];
}
export function portable(cfg:Config,c:Component):Component{
  if(!c.sharedRefs)return c;
  const result={...c,assets:{...c.assets}};
  for(const [alias,key] of Object.entries(c.sharedRefs)){
    const a=cfg.sharedAssets?.[key];
    if(!a)throw Error('공용 에셋 누락 · '+key);
    result.assets[alias]={...a,name:alias};
  }
  delete result.sharedRefs;
  return result;
}
export function collection(cfg:Config){
  const sharedAssets=Object.fromEntries(Object.entries(cfg.sharedAssets??{}).filter(([key])=>usersOf(cfg,key).length));
  return {kind:'component-studio-components',schema:1,components:cfg.components,sharedAssets};
}
