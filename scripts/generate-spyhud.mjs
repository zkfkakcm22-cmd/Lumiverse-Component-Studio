import fs from 'node:fs';
const original=fs.readFileSync('originals/SpyHUD-Lumiverse/dist/backend.js','utf8');
const base=original.slice(0,original.indexOf('// Only a complete'));
const jsxOriginal=fs.readFileSync('originals/SpyHUD-20261115.jsx.txt','utf8');
// Three documented label/attribute changes; raw original remains byte-for-byte intact.
const source=jsxOriginal.replace(/\bsituation\b/g,'wadeThought').replace('인물과 현재 상황','인물과 속마음').replace('>현재 상황<','>웨이드의 속마음<');
const preview=fs.readFileSync('originals/SpyHUD-Lumiverse/example-tag.txt','utf8').trim();
const keys=/const keys = new Set\('([^']+)'/.exec(base)[1].split(' ');
const props=Object.fromEntries(keys.map(k=>[k,{type:k.startsWith('default')?'boolean':'string',...(['turn','mission'].includes(k)?{required:true}:{})}]));
const component={id:'cs_spyhud_field_link',name:'SpyHUD · FIELD LINK',tag:'SpyHUD',description:'보존된 SpyHUD JSX 기반. situation→wadeThought 및 두 표제 변경. 최신 원본 전문 대조는 미검증.',tags:['상태창','스파이','예제'],folder:'예제',enabled:false,favorite:true,order:0,format:'jsx',source,css:'',originalSource:jsxOriginal,originalPrompt:'',entry:'SpyHUD',trusted:false,props,target:'assistant',scope:{mode:'chats',characters:[],chats:[],overrides:{}},condition:{},prompt:{text:'### 상태창 출력\n-매 응답 출력 순서:본문→최하단 SpyHUD 호출 1회\n-기존 텍스트 HUD·Footer·MISSION STATUS·요청 코드블록 출력 금지,SpyHUD로 통합\n-호출 태그는 코드블록 밖에서 한 줄로 출력\n-호출 앞뒤에 제목·설명·사용 안내 출력 금지\n-SpyHUD 호출 뒤 추가 문장 출력 금지\n-상태창 속성값은 한국어 사용,영문 고유명사·식별자·시간 형식·이모지 제외\n-상태창 속성값에는 본문의 영문 대사·한국어 번역 형식 적용 금지\n\n### 호출 규칙\n-컴포넌트명:SpyHUD\n-아래 속성을 매 응답 전달: '+keys.filter(x=>!x.startsWith('default')).join(', ')+'\n-sceneTime: 시간대 오프셋이 포함된 ISO 8601 기준 시각\n-wadeTimeZone, userTimeZone: IANA 시간대 이름\n-속성은 큰따옴표로 감싸고 값 안의 큰따옴표는 &quot;로 표기\n-호출 구조: <SpyHUD turn="1" mission="🔫" status="⚪️" sceneTime="2026-03-16T01:15:00Z" wadeTimeZone="Europe/Berlin" userTimeZone="America/New_York" />',enabled:false,position:'end'},preview,assets:{},createdAt:'2026-12-14T00:00:00Z',updatedAt:'2026-12-14T00:00:00Z'};
fs.mkdirSync('components',{recursive:true});fs.writeFileSync('components/SpyHUD.component.json',JSON.stringify({kind:'component-studio-component',schema:1,component},null,2));
