# GitHub 업로드와 배포

## 설치 주소

```text
https://github.com/zkfkakcm22-cmd/Lumiverse-Component-Studio
```

Lumiverse 확장 목록에 위 주소를 넣습니다. 저장소 루트의 `spindle.json`이 이름·최소 버전·권한·backend/frontend 경로를 지정합니다. 이미 빌드된 `dist/backend.js`, `dist/frontend.js`를 포함하므로 사용자 기기에서 별도로 npm 빌드를 할 필요가 없습니다.

이 주소의 저장소에 코드와 빌드가 존재하는 것과, 사용자의 실제 Lumiverse·Android 앱에 설치해 실행한 것은 별개입니다. 후자는 아직 미검증입니다. 0.1.1의 수정·업데이트 절차는 [수정 보고서](FIX-0.1.1.md)에 있습니다.

## 포함할 파일

- `spindle.json`, `dist/`
- `src/`, `scripts/`, `tests/`
- `package.json`, `package-lock.json`, `tsconfig.json`
- `components/`, `originals/`
- `README.md`, `docs/`, `licenses/`, `THIRD-PARTY-NOTICES.md`
- 독립 데모를 사용할 경우 `demo/`

`node_modules`, `.test-build`, 임시 업로드 데이터, 개인 키·토큰·사용자의 실제 대화 데이터는 올리지 않습니다. `generated/`는 빌드할 때 다시 만들어집니다. 참고 스크린샷은 원래 PNG 바이트를 포함하는 HTML로 보관했습니다.

## 직접 올리는 방법

1. 이 프로젝트 전체 소스를 내려받습니다.
2. GitHub 저장소의 **Add file → Upload files**에서 폴더 구조를 유지해 올립니다. `spindle.json`은 저장소 루트에 두세요.
3. PC에서 Git을 쓰는 경우 아래 명령으로 올릴 수 있습니다.

```bash
git clone https://github.com/zkfkakcm22-cmd/Lumiverse-Component-Studio.git
cd Lumiverse-Component-Studio
# 수정할 파일을 편집한 뒤
npm ci
npm run build
npm run check
npm test
git add .
git commit -m "Update Component Studio"
git push
```

로그인·GitHub 권한이 필요하면 본인의 GitHub 인증 방식을 사용합니다. 토큰을 파일이나 매니페스트에 넣지 않습니다.

## 업데이트

1. 수정 후 빌드·타입 검사·테스트를 실행합니다.
2. `dist/`도 함께 커밋합니다. `dist/`가 있는 저장소는 소스 변경만으로 설치본이 갱신되지 않습니다.
3. 배포 버전을 바꾸면 `package.json`과 `spindle.json`의 version을 같이 갱신합니다.
4. Lumiverse 확장 목록에서 해당 확장의 **업데이트**를 누릅니다.
5. 설정 파일은 코드와 별도 저장소에 있으므로 일반 코드 업데이트로 덮어쓰지 않습니다.

## 공식 본체 계약 다시 확인하기

공식 Lumiverse 소스를 별도 폴더에 준비한 뒤:

```bash
CS_VERIFICATION_BUN=bun node scripts/check-upstream.mjs ../Lumiverse
```

이 명령은 별도로 설치된 Bun과 공식 소스가 있어야 합니다. 스캐너·HTML 정화기·샌드박스 출력만 검사하며 본체 전체 설치 테스트를 대신하지 않습니다.
