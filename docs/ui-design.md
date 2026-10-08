# Event Ticketing Frontend — 화면 설계 문서

이 문서는 이벤트 티켓팅 **프론트엔드 화면 설계**를 정리한다. 백엔드(Spring Boot)는 별도 저장소이며, REST API로 연동한다. API 계약은 백엔드의 `docs/`(REST Docs) 기준이다.

> 참고: 이 프로젝트의 시각 시안은 Artifact(웹 미리보기)로 작성했고, 그 HTML 목업을 `docs/mockups/`에 함께 보존한다.

## 1. 전제

- 백엔드 기본 URL: `http://localhost:8080/api` (context-path `/api`)
- 인증: JWT. access token은 로그인/재발급 응답 **body**(`data.accessToken`), refresh token은 **HttpOnly 쿠키**(경로 `/api/auth` 한정)
- 공통 응답 형식: `{ code, status, message, data }` / 페이징 `{ content, page, size, totalElements, totalPages, hasNext }`
- 결제: Toss Payments (ready → 결제창 → confirm)

## 2. 기술 스택 (확정)

| 영역 | 선택 | 버전(설치됨) | 역할 |
|---|---|---|---|
| 프레임워크 | Next.js (App Router) | 16.x | 라우팅·SSR·화면 구조 |
| 언어 | TypeScript | 5.x | 타입 안정성 |
| UI | React | 19.x | 컴포넌트 |
| 서버 상태 | TanStack Query | 5.x | 목록/조회 캐싱·로딩·재시도 |
| 클라 상태 | Zustand | 5.x | 선택 좌석·로그인 유저·홀드 타이머 |
| 스타일 | Tailwind CSS | 4.x | 반응형 UI |
| 폼/검증 | React Hook Form + Zod | 7.x / 4.x | 로그인·회원·결제 폼 |
| 결제 | @tosspayments/tosspayments-sdk | 2.x | 결제창 |
| 테스트 | Vitest + Testing Library / Playwright / MSW | — | 단위·E2E·API 모킹 |

> ⚠️ **Next 16 주의**: 루트 `AGENTS.md`에 따르면 이 버전은 기존 Next와 다를 수 있다. 코드 작성 전 `node_modules/next/dist/docs/`의 관련 가이드를 확인한다.

**역할 경계 (중요)**: 서버 데이터는 **TanStack Query**, 클라이언트 상태는 **Zustand**. 서버 데이터를 Zustand에 복사하지 않는다.

## 3. 화면 플로우

| # | 화면 | 주요 API | 인증 |
|---|---|---|---|
| 1 | 로그인 | `POST /auth/login` | 불필요 |
| 2 | 이벤트 목록·상세 | `GET /events`, `GET /events/{id}` | 불필요 |
| 3 | 회차 선택 | `GET /events/{id}/schedules`, `GET /event-schedules/{id}` | 불필요 |
| 4 | 좌석 선택(좌석맵) | `GET /event-schedules/{id}/seats` | 불필요(조회) |
| 5 | 좌석 선점 → 결제 | `POST /reservations/hold`, `POST /payments/toss/ready`, `POST /payments/toss/confirm` | 필요 |
| 6 | 내 예약 / 취소 | `GET /reservations/me`, `PATCH /reservations/{id}/cancel` | 필요 |
| 7 | 내 결제 / 환불 | `GET /payments/me`, `GET /payments/{id}`, `POST /payments/toss/refund` | 필요 |
| 회원 | 회원가입/수정/탈퇴 | `POST /members`, `PATCH /members/me`, `DELETE /members/me` | 가입 외 필요 |

흐름: 로그인 → 이벤트 → 회차 → 좌석맵 → 선점(HOLD+타이머) → 결제 → 내 예약/결제 → (취소/환불).

- **취소 vs 환불 분기**: `HOLD` 예약은 결제 전 취소(`cancel`), `RESERVED`(결제완료) 예약은 환불(`refund`).
- **홀드 타이머**: 선점 응답의 `holdExpiredAt` 기준 카운트다운. 만료 시 좌석 자동 해제(EXPIRED).

## 4. 반응형 전략

- **모바일 우선 + Tailwind 브레이크포인트**(전환점 ≈ 720–768px).
- 2단 레이아웃(상세+회차, 좌석맵+요약, 내 예약+결제)은 모바일에서 **1단으로 접힘**.
- 모바일 전용: 하단 탭바, 상단 앱바, 하단 고정 CTA, 에러 스낵바.
- **가로 스크롤 금지 원칙**: 넓은 요소(좌석맵 등)는 **자체 `overflow-x:auto` 컨테이너**로 감싼다. 카드가 `overflow:hidden`이면 넘친 콘텐츠가 그냥 잘리므로 주의(목업에서 실제로 발생 → 스크롤 박스로 해결).
- 긴 토큰(주문번호 등)은 flex 안에서 `min-width:0` + `overflow-wrap:anywhere`로 줄바꿈 처리.

## 5. 좌석맵 설계 (핵심)

**원칙: DB의 `x`, `y` 좌표를 SVG `viewBox`에 그대로 렌더한다.** → 웹·모바일이 **동일한 좌석 배치**, 전체 크기만 스케일.

- 좌석 응답 필드: `x, y, section, rowName, seatNumber, seatType(VIP/NORMAL), price, status(AVAILABLE/HOLD/RESERVED)`.
- `<svg viewBox="0 0 W H" class="w-full h-auto">` + 좌석을 `<rect>`로 x/y에 배치 → 컨테이너 폭에 맞춰 통째로 비율 유지 스케일.
- **웹/모바일 동일 보장**: 같은 좌표 데이터·같은 viewBox이므로 배치·간격·이웃관계가 픽셀 비율까지 동일. 임의 배치(곡선/구역)도 가능.
- **모바일 확대**: 좌석이 작아 터치가 어려우면 핀치줌/팬(예: `react-zoom-pan-pinch`) 또는 CSS transform. **배치는 유지**, 크기만 확대.
- **대형 공연장**: 좌석 수가 많아지면 구역 개요 → 구역 선택 → 좌석 2단 드릴다운 고려.
- React 구현: `seats.map(s => <rect ... onClick=.../>)`. 클릭/선택은 `"use client"` 컴포넌트, 선택 상태는 Zustand/useState.
- 현재 구현: `src/features/seats/components/seat-map.tsx`가 좌표 기반 SVG, 좌석 선택, 확대/축소, 드래그 팬을 제공한다. 맵 경계(width/height)는 응답에 없으므로 좌석 좌표의 최대값으로 `viewBox`를 계산한다.

> 관리자 좌석 커스터마이징/템플릿과 호환: 좌표만 정확하면 화면 형식은 항상 일치한다. 향후 템플릿에 **맵 경계(width/height)**를 포함하면 viewBox 계산이 쉬워진다(현재 백엔드 모델엔 맵 전체 크기 필드 없음 → 보강 후보).

## 6. 디자인 토큰

- Primary: 인디고(`#4f46e5`), 보조 잉크/뮤트 그레이.
- **상태 색상 코딩**(백엔드 enum과 1:1):
  - 예약: HOLD=호박, RESERVED=초록, EXPIRED/CANCELED=회색, REFUNDED=장미
  - 결제: READY/CONFIRMING=인디고, APPROVED=초록, CANCELED=장미, *_FAILED/CANCELING=호박
  - 좌석: AVAILABLE=초록, HOLD=호박, RESERVED=회색 / 등급 VIP=골드, NORMAL=회색
- 카드형 레이아웃, 시스템 폰트, 둥근 모서리.

## 7. 에러 UX

모든 에러는 공통 형식(`code/status/message/data=null`). **status로 분기, message 노출.**

| 상태 | 상황 | 화면 처리 |
|---|---|---|
| 400 | 요청값 형식·조건 오류 | message 표시 |
| 404 | 대상 없음 / 본인 소유 아님 / 비공개 상품 | 대상별 안내 |
| 401 | 토큰 누락·만료·무효 | 재발급 1회 시도 → 실패 시 로그인 |
| 409 | 이미 선점된 좌석 / 허용 안 되는 상태 전이 | code에 따라 최신 조회·재선택 안내 |
| 500 | 서버 오류 | 일반 안내 + 재시도 |

## 8. 인증·데이터 아키텍처 주의점

1. **인증/SSR 경계 (최우선)**: access token이 body라 Next 서버 컴포넌트가 토큰을 못 본다 → 인증 페이지는 사실상 **CSR**. 현재 공개 이벤트 목록/상세도 TanStack Query 기반 클라이언트 조회로 구현되어 있고, 인증 페이지는 `authedClient`와 클라이언트 가드를 기준으로 둔다.
2. **CORS + credentials**: reissue 호출은 `credentials:'include'`, 백엔드 `allowCredentials=true` + origin 명시(`*` 불가). 운영 도메인이 다르면 refresh 쿠키 `SameSite=None; Secure`.
3. **401 재시도는 공용 fetch 래퍼 한 곳에**: 401 → 재발급 1회 → 재시도 → 실패 시 로그인. TanStack Query가 이 래퍼를 쓰게 한다.
4. **좌석 상태 최신성**: WebSocket 없이 TanStack Query `refetchOnWindowFocus` + 짧은 폴링 + 409(선점 실패) 처리. 필요 시 추후 SSE.
5. **Toss**: 클라이언트 전용. 로컬 FE 기본 포트 기준 `successUrl=http://localhost:3001/payments/toss/success` → FE에 해당 라우트를 만들어 `paymentKey/orderId/amount`로 confirm 호출.
6. **API 타입**: REST Docs는 OpenAPI가 아니라 TS 타입은 수동 작성. 추후 `springdoc-openapi` 도입 시 자동 생성 가능.

## 9. 시안 / 목업

Artifact(웹 미리보기) 링크:
- 반응형 통합 플로우: https://claude.ai/code/artifact/0fa48b89-06ad-4e9b-852f-d0cc5a86f293
- 좌석맵(x/y · SVG · 웹/모바일 동일) 데모: https://claude.ai/code/artifact/fb28248d-8cfb-47c6-8b28-75dece1caea9

로컬 보존 목업(`docs/mockups/`):
- `ticketing-flow-responsive.html` — 전체 플로우 반응형 단일 페이지(데스크톱↔모바일)
- `seatmap-svg-responsive.html` — 좌표 기반 SVG 좌석맵, 웹/모바일 동일 배치 증명(클릭 동기화·확대)

> 목업은 순수 HTML/CSS(+데모용 JS) 시안이며 동작 앱이 아니다. 실제 구현은 위 스택으로 진행한다.

## 10. 다음 단계

- [x] App Router 폴더 구조 + 공용 API 클라이언트(401 재발급 포함) 설계
- [x] 인증 흐름(메모리 토큰·부팅 재발급·클라이언트 가드) 기반 구현
- [x] 좌석맵 컴포넌트(API 응답 → SVG) 구현 + 확대/팬
- [ ] 좌석 선점(`POST /reservations/hold`) + 홀드 타이머
- [ ] Toss 결제 successUrl/failUrl 라우트
- [ ] (백엔드 협의) 좌석 템플릿에 맵 경계(width/height) 포함 여부

## 11. 레이아웃 컨테이너 규칙 (2026-10-02)

- 헤더와 모든 페이지 `main`은 `PageContainer`(`src/shared/ui/page-container.tsx`)의 `mx-auto w-full max-w-5xl px-5`를 쓴다. 좌우 가장자리가 헤더 로고·메뉴와 항상 일치한다.
- 읽기 폭이 좁아야 하는 화면(로그인·회원가입 `max-w-md`, 결제 결과 `max-w-xl`, 결제 준비 `max-w-3xl`)은 컨테이너 **안쪽**에서 `mx-auto w-full max-w-*`로 한 번 더 제한한다. 바깥 폭을 줄이지 않는다.
- 내 예약·내 결제 카드는 좌측 정보 / 우측 상태 배지·금액의 2열 그리드(`sm:grid-cols-[minmax(0,1fr)_auto]`)다. 모바일(640px 미만)은 1열로 접힌다.
- 관리자 영역은 사이드바가 있는 별도 셸(`admin/layout.tsx`, `max-w-6xl`)이라 이 규칙에서 제외한다.
- 배경: 이전에는 헤더 1024px, 목록 672px, 상세 1152px 등 페이지마다 폭이 달라 가운데 정렬인데도 왼쪽으로 치우쳐 보였다.
- Next.js 개발 모드의 좌하단 인디케이터는 `next.config.ts`의 `devIndicators: false`로 끈다.
- 관리자 표는 `min-w-*`로 최소 폭을 두지 않는다. 본문 폭(약 776px)에 맞게 열을 병합하고, 식별자·수단·사유처럼 보조 정보는 같은 셀의 둘째 줄(작은 회색 글씨)로 내린다. 금액 열은 오른쪽 정렬·`tabular-nums`·줄바꿈 금지. `overflow-x-auto`는 안전장치로만 남긴다. (결제 원장 7열→4열, 매출 표 5열→4열, 2026-10-02)

### 좌석맵 맞춤 표시 (2026-10-02 보강)

사용자 좌석맵 SVG는 컨테이너(높이 520px) 크기를 `ResizeObserver`로 재서 viewBox 전체가 들어가는 크기로 그린다. 이전에는 폭 기준(`w-full max-w-[760px]`)으로만 키워서 열이 10개를 넘는 공연장은 위·아래가 잘려 무대와 뒷열이 보이지 않았다. 확대·이동은 그 위에 transform으로 얹는다. 측정 전이나 `ResizeObserver`가 없는 환경(테스트)에서는 이전 폭 기준으로 그린다.

## 12. 관리자 좌석 배치 편집기 (2026-10-02)

- 경로 `/admin/venues/{id}/layout`. 사용자 좌석맵과 같은 좌석 크기·viewBox(`features/seats/seat-map-geometry.ts`)로 그려서 관리자가 보는 배치가 곧 손님이 보는 배치다.
- 조작: 클릭 선택, Shift/⌘+클릭 추가, 빈 곳 드래그 범위 선택, 선택 블록 드래그 이동(가로 36·세로 32 스냅, y는 60 미만 금지), Esc로 선택·배치 모드 해제. 구역 전체 선택 칩.
- 색: 일반 초록, VIP 노랑, 휠체어 파랑, 초안(미저장) 하늘색 점선, 선택 보라 테두리, 중복·겹침 빨간 테두리, 비활성 35% 투명.
- 구역 추가는 템플릿 폼(그리드·좌·중·우·부채꼴) → "위치 골라 놓기"(캔버스 클릭, 고스트 미리보기) 또는 "맨 아래에 추가". 좌표 입력칸은 어디에도 없다.
- 선택 좌석은 "선택 좌석 삭제"로 배치에서 뺀다. 초안은 바로 사라지고 서버 좌석은 저장 시 삭제 API로 지워진다(편집기는 비활성화를 쓰지 않는다). 회차 좌석은 복사본이라 기존 회차·사용자 화면에 영향이 없고, 지운 이름은 같은 저장에서 다시 만들 수 있다(삭제 → 수정 → 생성 순서).
- 저장 한 번에 생성·수정 요청이 각각 원자적으로 나간다. 구역·열·번호 중복은 저장을 막고, 좌표 겹침은 경고만 한다. 미저장 상태에서 페이지 이탈 시 브라우저 경고.
- 회차는 공연장 좌석을 복사하므로 편집 결과는 다음에 만드는 회차부터 반영된다. 저장 영역에 상시 표시한다.

## 13. 상품 관리 목록 (2026-10-02)

- 공연장·이벤트 두 섹션을 유지하되 기본 화면은 이름순 표로 표시한다. 등록 폼은 `+ 등록`, 수정 폼은 해당 행에서 펼치며 수정 대상은 한 번에 하나다.
- 기본으로 활성 항목만 표시하고 비활성 건수를 안내한다. 이름 검색과 활성 필터는 이미 받은 관리자 목록을 대상으로 적용한다.
- 공연장 행에서 좌석 요약을 펼치거나 좌석 배치 편집기로 이동한다. 이벤트 행에서 회차를 펼치고 각 회차의 가격 관리 화면으로 이동한다. 최초 항목을 자동 선택하지 않는다.
- 회차 생성의 좌석 수 안내는 선택한 이벤트의 공연장을 기준으로 한다. 회차·좌석 조회 실패는 오류 안내로 표시한다. 기존 가격 관리 메뉴는 유지한다.

### 공통 푸터 (2026-10-02)

- 루트 레이아웃에 서비스 이름·소개·저작권을 표시하는 푸터를 둔다. 사용자·관리자 화면에 공통 적용한다.
- 본문 아래 32px 여백과 푸터 상하 40px(640px 이상 48px) 여백으로 마지막 항목 아래에 스크롤 공간을 확보한다. 짧은 페이지에서는 본문이 남은 높이를 채워 푸터를 화면 아래에 둔다.

- 상품 관리의 등록·수정·좌석 요약·회차 관리 펼침 영역 오른쪽 위에 `×` 닫기 버튼 제공. 회차 수정 닫기는 수정만, 회차 관리 닫기는 회차와 내부 편집을 함께 닫는다. 기존 버튼은 문구를 고정하고 재클릭하면 닫히는 토글을 제공한다. 영역 내부 `×`로도 닫을 수 있다.

- [x] 회차 좌석 가격 배치도 개선: 전체 폭·전체 배치 자동 맞춤, 확대/축소·전체 보기·드래그 이동, 구역·열 표시 및 선택 구역 강조, VIP 포함 범례. 가격 폼은 하단 2열(모바일 1열). 공연장 템플릿 대신 회차 좌석 좌표 유지.

- [x] 관리자 가격 배치도 다중 선택: 클릭 단일 선택, Shift/⌘/Ctrl 추가·해제, 빈 곳 드래그 범위 선택, 구역 선택·선택 해제. 선택/이동 모드 분리. AVAILABLE만 선택·변경하며 기존 좌석별 API를 최대 5개 동시 요청으로 처리하고 성공/실패 건수 표시, 실패 선택 유지 및 좌석 캐시 재조회. 여러 요청은 전체 원자적 변경이 아님.

- 2026-10-08 가격 배치도 후속 검증: 실제 관리자 로그인·다중 클릭·범위 선택·이동 모드·활성 색상 확인. 모바일 관리자 메뉴를 본문 위로 배치해 배치도 폭 확보, 가격 폼 최소 폭으로 인한 가로 넘침 방지.
