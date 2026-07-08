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
| 400 | 요청값 오류 / 없거나 본인 소유 아님 | message 표시 |
| 401 | 토큰 누락·만료·무효 | 재발급 1회 시도 → 실패 시 로그인 |
| 409 | 이미 선점된 좌석 / 허용 안 되는 상태 전이 | 좌석맵 등 최신 조회 후 message |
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
