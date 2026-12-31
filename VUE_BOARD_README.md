# Vue 3 문의사항 게시판

기존 GitHub Pages 포트폴리오의 게시판을 Vue 3 (Options API)로 교체한 프로젝트입니다.
기존 경력, 이력서 및 RESTful API 페이지는 유지됩니다.

## 1. GitHub Pages에 반영

1. 기존 최신 경력 수정본을 먼저 적용합니다.
2. 이 압축 파일의 내용물을 `new` 프로젝트 최상위에 덮어씁니다.
3. Eclipse F5 → Git Staging → 변경/신규 파일 Commit and Push.
4. 포트폴리오 → Vue 문의사항 게시판에서 확인합니다.

빌드나 Vue CDN이 필요하지 않습니다. Vue 3.5.13의 MIT 라이선스 배포 파일을 포함해
별도 npm 설치도 필요하지 않습니다. 의존성은 `script/vendor/`에서 확인할 수 있습니다.

GitHub Pages 모드: 등록/조회/수정/삭제, 검색, 유형 필터, 페이지네이션,
localStorage 지속 저장, JSON 내보내기/불러오기. 작성한 글은 현재 브라우저에만
존재하며 운영자에게 전달되지 않습니다. 실제 문의 내용이나 개인정보를 입력하지 마세요.
JSON 내보내기로 보관하거나 불러오기로 새 브라우저에서 가져올 수 있습니다.

## 2. 실제 JSON 파일 저장 데모 (PC 로컬 실행)

Node.js 18 이상이 설치되어 있어야 합니다. 프로젝트 루트에서 cmd 또는 터미널을 열어
아래 명령을 실행합니다.

```bash
node local-board-server.cjs
```

브라우저에서 http://127.0.0.1:8787/portfolio.html 을 열면 **JSON 파일 저장 모드**가 됩니다.
기본 파일 경로는 Windows 기준 `%USERPROFILE%\.moonmoons-board-demo\inquiries.json`입니다.
macOS/Linux는 `~/.moonmoons-board-demo/inquiries.json`입니다.
변경 시 JSON 파일이 원자적으로 갱신되고, 서버를 재시작해도 저장 내용이 유지됩니다.
서버 종료: Ctrl+C. 데이터는 Git 프로젝트 바깥에 저장되므로 Push 대상이 아닙니다.

- `GET /api/inquiries`: 데이터 조회
- `PUT /api/inquiries`: 전체 JSON 문서 저장, 스키마 검증 및 revision 충돌 체크
- 로컬 서버는 127.0.0.1에만 바인딩되고 동일 출처 요청만 허용합니다.
- 실제 공개 문의 접수 운영용 서버가 아닙니다. 인증, 권한, 개인정보 보호,
  스팸 방지, 배포용 HTTPS, 백업 정책 등은 별도 구성이 필요합니다.
- 문자 발송은 포함하지 않았습니다.

## 3. 개발 구성

- `board.html`: Vue 템플릿
- `script/inquiry-board.js`: Vue 상태, computed, watch, 이벤트, 데이터 저장
- `script/board-data.js`: 공통 JSON 검증
- `css/inquiry-board.css`: 반응형 게시판 스타일
- `local-board-server.cjs`: Node.js 표준 라이브러리 기반 로컬 파일 API
- `script/common.js`: 기존 화면 이동 후 앱 mount/unmount
