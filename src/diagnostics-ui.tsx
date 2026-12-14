import React,{useEffect,useRef,useState} from 'react';
import type {Diagnostics} from './diagnostics';
export type DiagnosticController={diagnostic:Diagnostics;request:(action:string,data?:any)=>Promise<any>;refresh:()=>void;layout?:()=>unknown};
export function DiagnosticPanel({controller,ctx}:{controller:DiagnosticController;ctx:any}){
  const [,redraw]=useState(0),[server,setServer]=useState<any[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const area=useRef<HTMLDivElement>(null),smoke=useRef<any>(null);
  useEffect(()=>controller.diagnostic.subscribe(()=>redraw(x=>x+1)),[controller]);
  useEffect(()=>()=>smoke.current?.destroy(),[]);
  async function check(inspect=false){setBusy(true);setError('');try{const active=ctx.state?.get('chat.active');const result=await controller.request(inspect?'inspect':'diagnostics',inspect?{chatId:active?.chatId}:{});setServer(result.entries??[]);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
  function testFrame(){
    smoke.current?.destroy();area.current?.replaceChildren();
    try{const frame=ctx.dom.createSandboxFrame({html:`<p style="color:#d3e4c2;font:14px sans-serif;background:#17271d;padding:16px">샌드박스 테스트 화면</p><script>document.addEventListener('DOMContentLoaded',()=>window.spindleSandbox.postMessage({channel:'component-studio-runtime',type:'ready'}));</script>`,minHeight:60});
      const off=frame.onMessage?.((v:any)=>{if(v?.channel==='component-studio-runtime')controller.diagnostic.add('성공','독립 샌드박스','현재 클라이언트에서 프레임 내부 스크립트 실행을 확인했습니다.');});
      const original=frame.destroy.bind(frame);frame.destroy=()=>{off?.();original();};smoke.current=frame;area.current?.appendChild(frame.element);
      controller.diagnostic.add('정보','독립 샌드박스','테스트 프레임을 생성했습니다. 내부 응답 여부를 확인하세요.');
    }catch(e){controller.diagnostic.add('오류','독립 샌드박스',(e as Error).message);}
  }
  const report={...controller.diagnostic.report(ctx),scroll:controller.layout?.(),server};
  return <details className="diagnostics"><summary>렌더링 진단 · 0.1.4</summary><p className="hint">호출 파싱 → 적용 범위 → 표시 마커 → 메시지 탐색 → 프레임 실행 단계를 확인합니다. 원문·속성값·코드·지침은 보고서에 넣지 않습니다. 검사 버튼은 모델을 호출하지 않습니다.</p><div className="bar wrap"><button disabled={busy} onClick={()=>void check()}>서버 진단 불러오기</button><button disabled={busy} onClick={()=>void check(true)}>현재 채팅 원문 검사</button><button onClick={controller.refresh}>표시 다시 처리</button><button onClick={testFrame}>샌드박스 테스트</button></div><div ref={area}/>{error&&<p className="error-box">{error}</p>}<label>진단 보고서<textarea className="mono" aria-label="진단 보고서" rows={12} readOnly value={JSON.stringify(report,null,2)}/></label><button onClick={()=>controller.diagnostic.clear()}>화면 진단 기록 지우기</button></details>;
}
