const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const code=fs.readFileSync(__dirname+'/../dist/backend.js','utf8');
let hook;
const ctx=vm.createContext({spindle:{registerMessageContentProcessor:fn=>hook=fn,log:{info(){}}}});
vm.runInContext(code,ctx);
const tag='<SpyHUD turn="1" mission="🔫" status="⚪️" sceneTime="2026-03-16T01:15:00Z" wadeTimeZone="Europe/Berlin" userTimeZone="America/New_York" operationName="NIGHT GLASS" analysisTitle="테스트" intelTitle="" />';
(async()=>{
const h=await hook({origin:'render',isUser:false,extra:{role:'assistant'},content:'본문\n\n'+tag});
for(const s of ['본문','02:15','21:15','2026.03.16 · 월요일','2026.03.15 · 일요일','UTC+1','UTC-4','NIGHT GLASS','ANALYSIS NEEDED','INTEL REQUEST','인물과 속마음','<details>'])assert(h.content.includes(s),s);
assert(!h.content.includes('<SpyHUD'));assert(!h.content.includes('<dt class="muted mono"><span>TIME LIMIT'));
const peace=await hook({origin:'render',isUser:false,content:tag.replace('🔫','🕊️')});assert(!peace.content.includes('OPERATION /'));assert(!peace.content.includes('ANALYSIS NEEDED'));
const opened=await hook({origin:'render',isUser:false,content:tag.replace(' />',' defaultPeopleOpen="true" timeLimit="00:18:40" />')});assert(opened.content.includes('<details open>'));assert(opened.content.includes('00:18:40'));
assert.equal(await hook({origin:'update',content:tag}),undefined);assert.equal(await hook({origin:'render',isUser:true,content:tag}),undefined);assert.equal(await hook({origin:'render',content:'```\n'+tag}),undefined);
const escaped=await hook({origin:'render',content:tag.replace('테스트','<img src=x onerror=alert(1)>')});assert(escaped.content.includes('&lt;img'));assert(!escaped.content.includes('<img'));
const wrong=await hook({origin:'render',content:tag.replace('Europe/Berlin','Bad/Zone')});assert(wrong.content.includes('시간대 확인 필요'));
const winter=vm.runInContext('localTime("2026-12-28T22:42:00Z","America/New_York")',ctx);assert.equal(winter.time,'17:42');assert.equal(winter.zone,'UTC-5');
console.log('PASS: render-only, both clocks/date/DST, conditional mission, requests, disclosure, escaping, invalid zone, user/write exclusion.');
fs.writeFileSync(__dirname+'/../preview.html','<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SpyHUD preview</title><body style="background:#111;padding:12px">'+opened.content+'</body></html>');
})().catch(e=>{console.error(e);process.exit(1)});
