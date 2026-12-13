// SpyHUD renderer, ported from the user-supplied Riru JSX.
// Display only: never writes chat content or calls a model.
const keys = new Set('turn mission status sceneTime wadeTimeZone userTimeZone wadeLocation userLocation wadeWeather userWeather userName userOutfit userPose wadeOutfit wadePose wadeThought operationName objective cover comms exfil vitals timeLimit gear latestIntel analysisTitle analysisDetails intelTitle intelDetails defaultMissionOpen defaultPeopleOpen'.split(' '));
const clean = v => v == null ? '' : String(v).trim();
const escapeHtml = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const known = v => escapeHtml(clean(v)||'미확인');
const txt = v => escapeHtml(clean(v));
const decode = v => v.replace(/&(amp|quot|apos|lt|gt|#39|#34);/g,(_,c)=>({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>','#39':"'",'#34':'"'}[c]));
function parseAttrs(s){
 const result=Object.create(null); let i=0;
 while(i<s.length){
  const ws=/^\s+/.exec(s.slice(i)); if(ws) i+=ws[0].length;
  if(i===s.length)break;
  const m=/^([A-Za-z][A-Za-z0-9]*)\s*=\s*"([^"]*)"/.exec(s.slice(i));
  if(!m || !keys.has(m[1]) || Object.hasOwn(result,m[1])) return null;
  result[m[1]]=decode(m[2]); i+=m[0].length;
  if(i<s.length&&!/\s/.test(s[i]))return null;
 }
 return result;
}
function localTime(stamp,zone){
 stamp=clean(stamp);zone=clean(zone);
 const missing={time:'--:--',date:'날짜 미확인',zone:''};
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i.test(stamp))return {...missing,zone:'기준 시각 미확인'};
 if(!zone)return {...missing,zone:'시간대 미확인'};
 try{
 const instant=new Date(stamp);if(!Number.isFinite(instant.getTime()))return {...missing,zone:'기준 시각 확인 필요'};
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'shortOffset'}).formatToParts(instant).map(p=>[p.type,p.value]));
 const day={Mon:'월요일',Tue:'화요일',Wed:'수요일',Thu:'목요일',Fri:'금요일',Sat:'토요일',Sun:'일요일'};
 return {time:p.hour+':'+p.minute,date:p.year+'.'+p.month+'.'+p.day+' · '+(day[p.weekday]||p.weekday),zone:(p.timeZoneName||zone).replace('GMT','UTC')};
 }catch{return {...missing,zone:'시간대 확인 필요'};}
}
const CSS=`
.shud {box-sizing:border-box;width:100%;max-width:600px;min-width:0;margin:12px auto;border:1px solid #354039;border-radius:8px;overflow:hidden;background:#141918;color:#e4e9e3;color-scheme:dark;font:normal 14px/1.6 'Noto Sans KR','Apple SD Gothic Neo',sans-serif;text-align:left;overflow-wrap:anywhere;letter-spacing:normal;}
.shud * {box-sizing:border-box;min-width:0;}
.shud .mono {font-family:ui-monospace,SFMono-Regular,Consolas,monospace;}
.shud .muted {color:#afbdb1;}.shud .green {color:#a3bd9e;}
.shud .top {padding:16px 18px 13px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 14px;}
.shud .brand {font-size:12px;letter-spacing:.12em;display:flex;gap:8px;align-items:center;}
.shud .turn {font-size:11px;letter-spacing:.06em;white-space:nowrap;}.shud .turn b {font-weight:400;color:#e4e9e3;font-size:13px;margin-left:5px;}
.shud .badges {display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px;padding:0 18px 14px;}
.shud .badge {min-height:32px;padding:3px 10px;background:#1b2220;border:1px solid #354039;border-radius:5px;font-size:15px;}
.shud .locations {display:flex;flex-wrap:wrap;gap:1px;border-top:1px solid #354039;background:#354039;}
.shud .loc {flex:1 1 260px;padding:16px 18px 18px;background:#1b2220;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;}
.shud .loc-left {flex:1 1 0;}.shud .loc-name {display:flex;align-items:center;gap:7px;font-size:12px;margin-bottom:4px;}
.shud .place {font-size:13px;white-space:pre-wrap;}.shud .weather {margin-top:8px;font-size:12px;white-space:pre-wrap;}
.shud .clock {flex:0 1 auto;text-align:right;}.shud .clock-time {font-size:25px;line-height:1.2;white-space:nowrap;font-variant-numeric:tabular-nums;}.shud .date {font-size:12px;margin-top:5px;}.shud .zone {font-size:11px;margin-top:6px;}
.shud details {display:block;margin:0;padding:0;border:0;background:transparent;color:inherit;}
.shud summary {box-sizing:border-box;min-height:46px;display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 18px;border:0;border-top:1px solid #354039;background:#1b2220;color:#e4e9e3;cursor:pointer;list-style:none;font:inherit;font-size:12px;line-height:1.6;text-align:left;}
.shud summary::-webkit-details-marker {display:none;}.shud summary::marker {content:'';}
.shud .sum-left {display:flex;flex-wrap:wrap;align-items:center;gap:5px 9px;}.shud .sum-right {display:inline-flex;align-items:center;gap:5px;flex-shrink:0;font-size:11px;}
.shud .when-open {display:none;}.shud details[open]>summary .when-open {display:inline;}.shud details[open]>summary .when-closed {display:none;}
.shud .mission-body {padding:17px 18px 20px;}.shud .op {font-size:12px;letter-spacing:.05em;margin-bottom:14px;}
.shud dl {display:grid;grid-template-columns:84px minmax(0,1fr);gap:12px 10px;margin:0;padding:0;}.shud dt,.shud dd {margin:0;padding:0;white-space:pre-wrap;}.shud dt {font-size:11px;padding-top:2px;}.shud dd {font-size:13px;}
.shud .requests {display:flex;flex-wrap:wrap;gap:10px;margin-top:18px;padding-top:17px;border-top:1px solid #354039;}
.shud .request {flex:1 1 200px;min-height:66px;padding:12px;border:1px solid #354039;border-radius:5px;background:#1b2220;}.shud .request.active {background:#202924;}.shud .req-head {display:flex;align-items:center;gap:7px;font-size:11px;letter-spacing:.035em;}.shud .req-icon {font-size:16px;flex-shrink:0;}.shud .req-title {font-size:13px;font-weight:500;margin-top:8px;}.shud .req-text {font-size:12px;margin-top:5px;white-space:pre-wrap;}
.shud .people-body {padding:0 18px 18px;}.shud .person {padding:16px 0;}.shud .person+.person {border-top:1px solid #354039;}.shud .person-head {display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 9px;margin-bottom:9px;font-size:14px;font-weight:500;}.shud .person-head .mono {font-size:11px;font-weight:400;letter-spacing:.05em;}
.shud .person dl {grid-template-columns:30px minmax(0,1fr);gap:7px 10px;}.shud .thought {border-top:1px solid #354039;padding-top:14px;}.shud .thought-title {font-size:11px;margin-bottom:7px;}.shud .thought-body {border-left:2px solid #a3bd9e;padding-left:11px;font-size:13px;white-space:pre-wrap;}
`;
function renderHUD(a){
 const user=clean(a.userName)||'유저', mission=clean(a.mission).includes('🔫'), status=clean(a.status)||'⚪️';
 const analysis=!!(clean(a.analysisTitle)||clean(a.analysisDetails)), intel=!!(clean(a.intelTitle)||clean(a.intelDetails));
 const loc=(name,icon,place,weather,zone)=>{const t=localTime(a.sceneTime,zone);return `<div class="loc"><div class="loc-left"><div class="loc-name green"><span aria-hidden="true">${icon}</span><span>${txt(name)}</span></div><div class="place"><span>${known(place)}</span></div><div class="weather muted"><span>${known(weather)}</span></div></div><div class="clock"><div class="clock-time mono">${txt(t.time)}</div><div class="date muted">${txt(t.date)}</div><div class="zone mono muted">${txt(t.zone)}</div></div></div>`;};
 const row=(label,v,style='muted mono')=>`<dt class="${style}"><span>${label}</span></dt><dd${label==='TIME LIMIT'?' class="mono"':''}><span>${known(v)}</span></dd>`;
 const person=(name,label,outfit,pose)=>`<div class="person"><div class="person-head"><span>${txt(name)}</span><span class="muted mono">${label}</span></div><dl>${row('복장',outfit,'green')}${row('자세',pose,'green')}</dl></div>`;
 const request=(icon,label,active,title,description)=>`<section class="request${active?' active':''}" aria-label="${label}: ${active?'요청 있음':'요청 없음'}"><div class="req-head green mono"><span class="req-icon" aria-hidden="true">${icon}</span><span>${label}</span></div>${clean(title)?`<div class="req-title"><span>${txt(title)}</span></div>`:''}${clean(description)?`<div class="req-text muted"><span>${txt(description)}</span></div>`:''}</section>`;
 const disclosure=(label,content,open,extra='',alert='')=>`<details${open?' open':''}><summary><span class="sum-left"><span>${label}</span>${extra}${alert?`<span class="when-closed">${alert}</span>`:''}</span><span class="sum-right muted"><span class="when-closed">펼치기 ⌄</span><span class="when-open">접기 ⌃</span></span></summary>${content}</details>`;
 const missionRows=[['OBJECTIVE',a.objective],['COVER',a.cover],['COMMS',a.comms],['EXFIL',a.exfil],['VITALS',a.vitals],...(clean(a.timeLimit)?[['TIME LIMIT',a.timeLimit]]:[]),['GEAR',a.gear],['LATEST INTEL',a.latestIntel]];
 const op=mission?disclosure('임무 정보',`<div class="mission-body"><div class="op mono green"><span>OPERATION / ${known(a.operationName)}</span></div><dl>${missionRows.map(([k,v])=>row(k,v)).join('')}</dl><div class="requests">${request('🔍','ANALYSIS NEEDED',analysis,a.analysisTitle,a.analysisDetails)}${request('🌐','INTEL REQUEST',intel,a.intelTitle,a.intelDetails)}</div></div>`,a.defaultMissionOpen==='true'||a.defaultMissionOpen===true,clean(a.operationName)?`<span class="muted mono" style="font-size:11px">${txt(a.operationName)}</span>`:'',(analysis?'🔍':'')+(intel?'🌐':'')):'';
 const people=disclosure('인물과 속마음',`<div class="people-body">${person(user,'USER',a.userOutfit,a.userPose)}${person('웨이드 글로버','WADE GLOVER',a.wadeOutfit,a.wadePose)}<div class="thought"><div class="thought-title green">웨이드의 속마음</div><div class="thought-body"><span>${known(a.wadeThought)}</span></div></div></div>`,a.defaultPeopleOpen==='true'||a.defaultPeopleOpen===true);
 return `<section class="shud" aria-label="스파이 스릴러 상태창"><style>${CSS}</style><div class="top"><div class="brand mono green"><span aria-hidden="true">◉</span><span>FIELD LINK</span></div><div class="turn mono muted">TURN <b>${txt((clean(a.turn)||'1').replace(/^#|^T/i,'').padStart(2,'0'))}</b></div></div><div class="badges"><span class="badge" aria-label="${mission?'임무 진행 중':'비임무'}">${mission?'🔫':'🕊️'}</span><span class="badge" aria-label="현재 상태">${txt(status)}</span></div><div class="locations">${loc('웨이드','⌖',a.wadeLocation,a.wadeWeather,a.wadeTimeZone)}${loc(user,'🎧',a.userLocation,a.userWeather,a.userTimeZone)}</div>${op}${people}</section>`;
}
// Only a complete, standalone terminal tag; never examples or code fences.
function transform(content){
 if(typeof content!=='string'||!content.includes('<SpyHUD'))return content;
 const pattern=/(^|\n)[ \t]*<SpyHUD\b((?:\s+[A-Za-z][A-Za-z0-9]*\s*=\s*"[^"]*")*)\s*\/>[ \t\r\n]*$/;
 const m=pattern.exec(content); if(!m)return content;
 const prefix=content.slice(0,m.index); if((prefix.match(/^\s*```/gm)||[]).length%2 || (prefix.match(/^\s*~~~/gm)||[]).length%2)return content;
 const a=parseAttrs(m[2]); if(!a||!Object.hasOwn(a,'turn')||!Object.hasOwn(a,'mission'))return content;
 return prefix+'\n\n'+renderHUD(a);
}
if(typeof spindle!=='undefined'){
 spindle.registerMessageContentProcessor(async ctx=>{
  if(ctx.origin!=='render'||ctx.isUser|| (ctx.extra?.role && ctx.extra.role!=='assistant'))return;
  const content=transform(ctx.content); if(content!==ctx.content)return {content};
 },100);
 spindle.log.info('SpyHUD display renderer loaded');
}
