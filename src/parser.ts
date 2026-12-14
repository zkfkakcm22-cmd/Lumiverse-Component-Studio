import type { Component } from './model';
export const escapeHtml = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]!));
const decode = (s: string) => s.replace(/&(?:amp|quot|apos|lt|gt|#\d+|#x[\da-f]+);/gi, x => {
  const names: Record<string,string> = {'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>'};
  if (names[x.toLowerCase()]) return names[x.toLowerCase()];
  const n = x[2].toLowerCase()==='x' ? parseInt(x.slice(3,-1),16) : parseInt(x.slice(2,-1),10);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : x;
});
export function parseAttrs(raw: string): Record<string,string> {
  const attrs: Record<string,string> = Object.create(null); let i=0;
  while (i < raw.length) {
    const ws = /^\s+/.exec(raw.slice(i)); if (ws) i+=ws[0].length;
    if(i===raw.length) break;
    const m = /^([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{(true|false|-?\d+(?:\.\d+)?)\})/.exec(raw.slice(i));
    if (!m) throw Error(`호출 속성 문법 오류: ${i+1}번째 문자. 속성값은 따옴표로 감싸 주세요.`);
    if(Object.hasOwn(attrs,m[1])) throw Error(`속성 중복: ${m[1]}`);
    attrs[m[1]]=decode(m[2]??m[3]??m[4]); i+=m[0].length;
    // Accept a missing separator only at a completed value boundary followed by
    // another attribute assignment. Leave quoted strings/JSON and source intact;
    // the next iteration still validates its value and rejects duplicate names.
    if(i<raw.length&&!/\s/.test(raw[i])&&!/^[A-Za-z_][\w.:-]*\s*=/.test(raw.slice(i))) throw Error('속성 사이에 공백이 필요합니다.');
  }
  return attrs;
}
export type Call = { start:number; end:number; tag:string; attrs:Record<string,string>; full:string; error?:string };
/** Parse literal calls only. Never execute an expression from a chat. */
export function parseCalls(text: string, tags: string[]): Call[] {
  const known = new Map(tags.map(t=>[t.toLowerCase(), t])); const calls: Call[]=[];
  let i=0, fence='', inline=0;
  while(i<text.length) {
    if(i===0 || text[i-1]==='\n') {
      const f=/^[ \t]{0,3}(`{3,}|~{3,})[^\n]*(?:\n|$)/.exec(text.slice(i));
      if(f) { if(!fence) fence=f[1]; else if(f[1][0]===fence[0]&&f[1].length>=fence.length) fence=''; i+=f[0].length; continue; }
    }
    if(fence) { i++; continue; }
    if(text[i]==='`') { const n=/^`+/.exec(text.slice(i))![0].length; inline=inline===n?0:!inline?n:inline; i+=n; continue; }
    if(inline || text[i]!=='<' || text[i-1]==='\\') { i++; continue; }
    const m=/^<([A-Za-z][\w-]*)\b/.exec(text.slice(i));
    if(!m || !known.has(m[1].toLowerCase())) {i++;continue;}
    let j=i+m[0].length, quote='';
    for(;j<text.length;j++) { const ch=text[j]; if(quote) {if(ch===quote) quote='';} else if(ch==='"'||ch==="'") quote=ch; else if(ch==='>') break; }
    if(j===text.length) break; // Streaming partial remains untouched until complete.
    const opening=text.slice(i,j+1), self=/\/\s*>$/.test(opening);
    let end=j+1;
    if(!self) {const close=new RegExp(`^\\s*</${m[1]}\\s*>`,'i').exec(text.slice(j+1)); if(!close){i=j+1;continue;} end+=close[0].length;}
    const raw=opening.slice(m[0].length).replace(/\/\s*>$|>$/,'');
    const call: Call={start:i,end,tag:known.get(m[1].toLowerCase())!,attrs:{},full:text.slice(i,end)};
    try {call.attrs=parseAttrs(raw);} catch(e) {call.error=String((e as Error).message);}
    calls.push(call); i=end;
  }
  return calls;
}
export function typedProps(c: Component, attrs: Record<string,string>): Record<string,unknown> {
  const out: Record<string,unknown>=Object.create(null);
  for(const [key,value] of Object.entries(attrs)) out[key]=value;
  for(const [key,rule] of Object.entries(c.props)) {
    const value=attrs[key]??rule.default;
    if(value===undefined) {if(rule.required) throw Error(`필수 속성 누락: ${key}`);continue;}
    if(rule.type==='number') {const n=Number(value);if(!Number.isFinite(n)||value.trim()==='') throw Error(`숫자 속성 오류: ${key}`);out[key]=n;}
    else if(rule.type==='boolean') {if(!['true','false'].includes(value))throw Error(`참/거짓 속성 오류: ${key}`);out[key]=value==='true';}
    else if(rule.type==='json') {try{out[key]=JSON.parse(value);}catch{throw Error(`JSON 속성 오류: ${key}`);}}
    else out[key]=value;
  }
  return out;
}
