# 컴포넌트 제작·외부 플랫폼 이식

## JSX 예제

호출 태그를 `MoodCard`, 진입점도 `MoodCard`로 설정하고 코드 형식을 JSX로 선택합니다.

```jsx
import React, { useState } from 'react';
import { Heart, ChevronDown } from 'lucide-react';

export default function MoodCard({ name = '유저', mood = '평온' }) {
  const [open, setOpen] = useState(false);
  return (
    <section style={{ background: '#182420', color: '#e4e9e3', padding: 16, borderRadius: 12 }}>
      <button onClick={() => setOpen(!open)} aria-expanded={open}>
        <Heart size={16} /> {name} <ChevronDown size={16} />
      </button>
      {open && <p>{mood}</p>}
    </section>
  );
}
```

호출문:

```xml
<MoodCard name="하니" mood="평온" />
```

Riru처럼 `function MoodCard(...) { ... }`만 있는 코드도 진입점 이름이 맞으면 동작합니다. `useState`와 lucide 아이콘의 전역 이름을 제공합니다. `Map`, `Infinity`처럼 브라우저 전역과 이름이 겹치는 아이콘은 위 예제처럼 import를 명시하세요.

## HTML 예제

```html
<section class="card">
  <button id="more">{{name}}의 상태 보기</button>
  <p id="mood" hidden>{{mood}}</p>
</section>
<script>
  document.getElementById('more').addEventListener('click', () => {
    const area = document.getElementById('mood');
    area.hidden = !area.hidden;
  });
</script>
```

별도 CSS 영역:

```css
.card { padding: 16px; background: #182420; color: #e4e9e3; border-radius: 12px; }
button { padding: 10px; }
```

`{{속성}}`은 HTML 이스케이프되어 값에 태그가 있어도 실행되지 않습니다. 원본 HTML 조각을 실행하려면 컴포넌트 코드가 의도적으로 처리해야 합니다. HTML의 인라인 스크립트에서는 `window.props`와 `window.assets`를 읽을 수 있습니다.

## JavaScript 렌더러

```javascript
export function render(props, root, assets) {
  const box = document.createElement('section');
  box.textContent = props.title || '제목 없음';
  return box;
}
```

DOM 노드, HTML 문자열을 반환하거나 `root`에 직접 붙일 수 있습니다. 문자열 반환은 HTML로 해석되므로 단순한 속성값에는 `textContent`를 사용하는 편이 적합합니다. TypeScript 타입 표기는 제거하지만 타입 검사를 별도로 수행하지는 않습니다.

## 속성 규칙

```json
{
  "name": { "type": "string", "required": true },
  "turn": { "type": "number", "default": "1" },
  "open": { "type": "boolean", "default": "false" },
  "people": { "type": "json" }
}
```

호출 예제:

```xml
<MoodCard name="하니" turn={2} open={true} people='[{"name":"웨이드"}]' />
```

- 따옴표로 감싼 문자열, `{true}`, `{false}`, 숫자를 지원합니다.
- 값 안의 큰따옴표는 `&quot;`로 넣거나 바깥에 작은따옴표를 사용하세요.
- `onClick={...}`, `{Date.now()}`, `{user.name}` 등 채팅에 포함된 표현식은 실행하지 않습니다.
- 필수 속성이 빠지거나 타입이 맞지 않으면 미리보기에서 원인을 표시합니다.
- 알려지지 않은 속성도 문자열로 전달해 기존 컴포넌트의 추가 속성을 임의로 지우지 않습니다.
- 빈 쌍 태그 `<MoodCard ...></MoodCard>`도 지원하지만 자식 JSX를 채팅 원문에서 실행하지는 않습니다.
- 호출 태그는 대소문자 구분 없이 충돌을 검사합니다. 동일 태그의 중복 등록은 금지합니다.

### 속성 사이 공백 누락 허용 · 0.1.4

`name="하니"mood="평온"`처럼 닫는 따옴표 직후 다음 속성명이 시작되어도 파싱합니다. 다음 이름과 `=`가 기존 속성명 문법에 맞아야 하며, 그 값은 기존 값 문법으로 검사합니다. `{2}`·`{true}`·`{false}` 리터럴 뒤에 공백이 빠진 경우도 동일하게 처리합니다.

```xml
<MoodCard name="하니"turn="2"open="true"people='[{"name":"웨이드"}]' />
```

숫자·불리언·JSON은 컴포넌트에 등록된 속성 타입 규칙으로 변환합니다. 값 내부의 속성처럼 보이는 문자열이나 중첩 JSON은 공백을 삽입하거나 재작성하지 않습니다. HTML 엔티티 디코딩은 기존과 같습니다. 중복 속성, 닫히지 않은 따옴표, 임의 JavaScript 표현식, 유효하지 않은 JSON은 계속 거부하며 스트리밍 미완성 호출을 임의로 완성하지 않습니다. 저장된 메시지 원문은 바꾸지 않습니다.

조건 JSON `{"mode":"mission"}`은 호출 속성 `mode="mission"`이 정확히 일치할 때에만 적용합니다. 문자열 비교이며 동적 JavaScript 조건식을 실행하지 않습니다.

## 출력 지침

AI가 컴포넌트의 코드를 읽거나 실행하는 것이 아닙니다. AI는 지정한 호출문을 출력하고, 스튜디오가 이를 화면으로 바꿉니다.

예시:

```text
매 응답 본문 마지막에 <MoodCard name="인물 이름" mood="현재 감정" />를 1회 출력.
호출문은 코드블록 밖 한 줄로 출력.
속성은 현재 장면의 상태를 반영.
```

이미 원본 캐릭터 지침에 포함되어 있으면 자동 주입을 끕니다. 자동 주입은 원문 그대로 별도 시스템 메시지로 추가하며, 시작·끝·마지막 유저 메시지 앞 중에서 선택할 수 있습니다. 추가된 텍스트는 원래 요청의 입력 토큰에 포함되지만, 스튜디오가 별도의 모델 요청을 만들지는 않습니다.

플랫폼별 시스템 메시지 병합·프리필·캐시 규칙에 따라 선택한 위치의 실제 효과는 다를 수 있습니다. 정확한 주입 결과는 Lumiverse의 프롬프트 확인 화면에서 살펴볼 수 있습니다.

## 이미지와 폰트

에셋 탭에서 파일을 추가합니다. 이름은 파일명 그대로 사용합니다.

JSX:

```jsx
<img src={assets['portrait.webp']} alt="인물" />
```

HTML:

```html
<img src="{{asset:portrait.webp}}" alt="인물">
```

폰트는 JSX 안의 스타일 요소에서 `assets['font.woff2']`를 참조하거나 HTML 안의 스타일에 에셋 템플릿을 넣을 수 있습니다.

```html
<style>
@font-face { font-family: MyFont; src: url('{{asset:font.woff2}}') format('woff2'); }
.card { font-family: MyFont, sans-serif; }
</style>
```

지원 에셋: PNG/JPEG/GIF/WebP/SVG, WOFF/WOFF2/TTF/OTF. 네트워크 주소에 의존하지 않도록 데이터 URL로 저장하고 JSON 파일에 함께 넣습니다. 단일 2MB, 전체 백업 16MB 제한입니다.

## 외부 JSX를 옮길 때

1. 원본 코드를 **원본 보관본**에 저장합니다. 이번 배포의 SpyHUD처럼 보관본과 편집본을 구분합니다.
2. 코드에 필요한 import와 전역 함수를 확인합니다. React·react-dom·lucide-react는 지원합니다.
3. 다른 플랫폼의 전송 API·저장소 API·호스트 UI 접근을 찾습니다. 이 API는 Lumiverse 샌드박스에 존재하지 않습니다. 해당 기능을 새로 연결하지 않은 상태를 성공으로 표시하면 안 됩니다.
4. 외부 폰트·이미지는 에셋 탭으로 옮겨 참조를 바꿉니다.
5. Tailwind 일반 클래스는 번들 일부를 사용할 수 있지만 임의 값·플러그인 등은 원본 수치에 맞는 CSS로 변환합니다. 자동으로 모든 Tailwind 클래스가 지원된다고 가정하지 않습니다.
6. 코드·속성·기본값을 보존하고 미리보기 호출문으로 비교합니다. 원본 스크린샷과 모바일 화면, 접기·펼치기, 빈 값, 날짜 경계를 각각 확인합니다.
7. 지침·호출 형식·미리보기·에셋·설정을 JSON으로 내보냅니다. 이를 다른 사용자가 가져오기 위해 새 저장소를 만들 필요는 없습니다.

원본에 있던 기능이 아직 호환되지 않으면 해당 코드와 원본을 지운 뒤 완료로 처리하지 마세요. 변환이 필요한 부분과 미검증 상태를 명시해 두세요.
