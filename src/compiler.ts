import { transform } from 'sucrase';
import type { Component } from './model';
import { escapeHtml, typedProps } from './parser';
// Bundled strings: never executed in the host document.
import runtime from '../generated/runtime.js.txt';
import utilities from '../generated/utilities.css.txt';
import frameSizing from './frame-sizing.js.txt';
export function compile(c:Component):string {
  if(c.format==='html')return c.source;
  try {
    return transform(c.source,{transforms:['jsx','typescript','imports'],production:true,jsxRuntime:'classic',filePath:c.tag+'.tsx'}).code;
  }catch(e){throw Error('코드 변환 오류: '+(e as Error).message);}
}
const json=(v:unknown)=>JSON.stringify(v).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
const script=(s:string)=>s.replace(/<\/script/gi,'<\\/script');
export function sandboxHtml(c:Component,attrs:Record<string,string>,measureContent=false):string {
  const sizing=measureContent?`<script>${frameSizing}</script>`:'';
  const props=typedProps(c,attrs),compiled=compile(c);
  if(!c.trusted) return `<style>body{font:14px/1.6 sans-serif;color:#c4cecb;padding:12px;background:#18211f;border-radius:10px}code{white-space:pre-wrap}</style><p>이 컴포넌트는 실행이 꺼져 있습니다. 편집기의 ‘컴포넌트 코드 실행’을 켜 주세요.</p>${sizing}`;
  const assetData=Object.fromEntries(Object.entries(c.assets).map(([k,v])=>[k,v.data]));
  const errorScript=`function studioSignal(type){try{window.spindleSandbox?.postMessage?.({channel:'component-studio-runtime',type,rootPresent:!!document.getElementById('cs-root')?.firstElementChild})}catch{}}document.addEventListener('DOMContentLoaded',()=>requestAnimationFrame(()=>requestAnimationFrame(()=>studioSignal('ready'))),{once:true});window.addEventListener('error',function(e){showError(e.message+(e.lineno?' (실행 '+e.lineno+'행)':''))});window.addEventListener('unhandledrejection',function(e){showError(String(e.reason&&e.reason.message||e.reason))});function showError(message){var n=document.getElementById('cs-error');if(!n){n=document.createElement('pre');n.id='cs-error';document.body.appendChild(n)}n.style.cssText='white-space:pre-wrap;color:#ffd0cc;background:#3a2228;padding:14px;border-radius:8px;font:13px/1.6 monospace';n.textContent='컴포넌트 실행 오류: '+message;studioSignal('error');${measureContent?'':'window.spindleSandbox&&window.spindleSandbox.requestResize()'}}`;
  const base=`<meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;min-height:0;height:auto;overflow-wrap:anywhere}body{font:14px/1.6 sans-serif;color:#e4e9e3}*{box-sizing:border-box}button,summary{touch-action:manipulation}img{max-width:100%}${utilities}\n${c.css.replace(/<\/style/gi,'<\\/style')}</style><script>${errorScript}</script>${sizing}`;
  if(c.format==='html') {
    const html=c.source.replace(/\{\{asset:([^}]+)\}\}/g,(_,k)=>escapeHtml(assetData[k]??'')).replace(/\{\{([A-Za-z_][\w.-]*)\}\}/g,(_,k)=>escapeHtml(props[k]));
    return `${base}<script>window.props=${json(props)};window.assets=${json(assetData)};</script>${html}`;
  }
  const body=`${runtime}\n(function(){const {React,ReactDOM,createRoot,Icons}=window.ComponentStudioRuntime;for(const [name,value] of Object.entries({...Icons,...React})){if(!(name in window))window[name]=value;}
  const require=(id)=>{if(id==='react')return React;if(id==='react-dom')return ReactDOM;if(id==='react-dom/client')return {createRoot};if(id==='lucide-react')return Icons;throw Error('지원하지 않는 모듈: '+id+' · React 또는 lucide-react를 사용하거나 코드를 함께 포함해 주세요.')};
  const exports={};const module={exports};const props=${json(props)};const assets=${json(assetData)};window.props=props;window.assets=assets;
  try{${compiled}\nconst Component=module.exports.default||module.exports[${json(c.entry||c.tag)}]||${/^[A-Za-z_$][\w$]*$/.test(c.entry||c.tag)?`(typeof ${c.entry||c.tag} !== 'undefined' ? ${c.entry||c.tag} : undefined)`:'undefined'};
  if(${json(c.format)}==='javascript'){const fn=module.exports.render||Component;if(typeof fn!=='function')throw Error('export default 또는 export function render(props, root)가 필요합니다.');const result=fn(props,document.getElementById('cs-root'),assets);if(typeof result==='string')document.getElementById('cs-root').innerHTML=result;else if(result instanceof Node)document.getElementById('cs-root').appendChild(result)}
  else{if(!Component)throw Error('컴포넌트 내보내기를 찾지 못했습니다. 기본 내보내기 또는 진입점 이름을 확인해 주세요.');class Boundary extends React.Component{constructor(p){super(p);this.state={error:null}}componentDidCatch(){studioSignal('error')}static getDerivedStateFromError(error){return {error:String(error.message||error)}}render(){return this.state.error?React.createElement('pre',{style:{whiteSpace:'pre-wrap',color:'#ffd0cc'}},'컴포넌트 실행 오류: '+this.state.error):this.props.children}}const root=createRoot(document.getElementById('cs-root'));const render=()=>root.render(React.createElement(Boundary,null,React.createElement(Component,props)));${measureContent?'ReactDOM.flushSync(render)':'render()'}}
  }catch(e){showError(e.message||String(e))}})();`;
  return `${base}<div id="cs-root"></div><script>${script(body)}</script>`;
}
