# Event Ticketing Frontend TODO

이 문서는 프론트엔드 화면·컴포넌트·API 연결·MSW·테스트의 세부 체크리스트다.
전체 프로젝트 진행 상황과 다음 구현 순서는 백엔드 저장소 `docs/todo.md`를 단일 원본으로 사용한다.
이 문서의 번호와 오래된 미완료 설명은 통합 로드맵의 우선순위를 바꾸지 않는다.
기준일: 2026-08-24

관련 설계 문서:

- `docs/ui-design.md`: 화면 플로우, 좌석맵, 인증/데이터 아키텍처
- `docs/architecture.md`: App Router 구조, API 클라이언트, 인증 재발급 흐름
- `docs/mockups/`: 반응형 플로우와 좌표 기반 좌석맵 시안

## 현재 구현 상태

### 완료

- 프로젝트 기본 구조
  - Next.js App Router, React, TypeScript, Tailwind CSS 4 기반
  - TanStack Query 전역 Provider 구성
  - MSW 개발 목업 조건부 활성화
  - 프론트 기본 포트 `3001`, 백엔드 기본 API `http://localhost:8080/api`

- 공용 API 계층
  - `apiClient`: 공통 `ApiResponse` unwrap, `credentials: include`, Bearer 토큰 선택 주입
  - `authedClient`: 401 발생 시 access token 재발급 후 1회 재시도
  - 401 동시 발생 시 재발급 요청 dedupe 테스트 있음
  - `queryKeys`: events, schedules, seats 키 정의

- 인증 기초
  - 로그인 API, 회원가입 API, 로그아웃 API
  - `GET /members/me` 연동: 로그인·세션 복구 후 사용자 정보(역할 포함)를 store에 채움
  - access token을 Zustand 메모리 store에 저장
  - 앱 부팅 시 refresh cookie 기반 세션 복구 시도
  - 로그인/회원가입 경유 시 `next` 파라미터로 원래 목적지 복귀
  - 로그아웃 시 인증 상태와 사용자별 서버 캐시 정리
  - 로그인/회원가입 화면 구현
  - `AuthGuard` 기본 구조 구현

- 이벤트 조회
  - `/events`: 이벤트 목록, 제목 검색, 페이징
  - `/events/[eventId]`: 이벤트 상세, 회차 목록, 첫 회차 자동 선택
  - 공개 조회 API 훅: 이벤트 목록, 이벤트 상세, 회차 목록
  - MSW 이벤트/회차 목업 데이터

- 좌석 조회/선택
  - 회차별 좌석 조회 API
  - 좌표 기반 SVG 좌석맵
  - 회차 좌석 가격 표시
  - 좌석 상태별 색상 표시: `AVAILABLE`, `HOLD`, `RESERVED`
  - 좌석 타입 표시: `VIP`, `NORMAL`
  - 확대/축소, 드래그 팬, 선택 좌석 표시
  - 선택 좌석 Zustand store 및 단위 테스트

- 관리자 기반
  - `/admin` 레이아웃(사이드 네비)과 대시보드 placeholder
  - `AdminGuard`: 역할(ADMIN/SUPER_ADMIN) 검사, 비로그인은 로그인으로, 비관리자는 홈으로
    (가드는 UX용이고 접근 통제의 최종선은 서버 권한 검사)
  - MSW: `GET /members/me` 목업 — `admin`으로 시작하는 계정으로 로그인하면 ADMIN 역할
  - `/admin/schedules`: 이벤트·회차 선택
  - `/admin/schedules/[scheduleId]/seats`: 판매 가능한 좌석의 개별 가격과 구역별 가격 일괄 변경
  - 판매 중인 좌석의 편집 차단, 구역 변경 시 변경/제외 좌석 수 안내
  - 관리자 가격 변경 MSW 목업과 좌석 쿼리 갱신 mutation 테스트
  - `/admin/catalog`: 공연장·좌석·이벤트·회차 목록과 수정·비활성화
  - `/admin/catalog`: 공연장·이벤트·회차 생성 폼과 좌석 그리드 생성(구역·열 수·열당 좌석 수·등급, 좌표는 화면이 계산)
  - 비활성 상태 표시와 예약 이력 등으로 변경이 거절된 409 메시지 표시
  - 관리자 상품 관리 API 단위 테스트와 실제 MariaDB 연동 검증
  - `/admin/payment-ledger`: 승인·환불 원장 유형 필터, 페이징, 금액 증감 표시
  - `PAYMENT_LEDGER_VIEW` 권한 기반 조회 API 연결과 실제 MariaDB 응답 검증
  - `/admin/sales`: 기간 합계와 이벤트·회차·결제 수단별 매출 대시보드
  - `SALES_VIEW` 권한 기반 집계 API 연결, 단위·빌드 테스트와 실제 MariaDB 응답 검증
  - 결제 원장 행에서 일반 결제 단건 Toss 대사 실행
  - 로컬·PG 상태와 주문번호·금액 일치 여부 및 조회 실패 결과 표시
  - 실제 Chromium에서 Toss `NOT_FOUND` 결과 표시와 조회 전용 DB 불변 검증

- 테스트
  - API client 단위 테스트
  - AdminGuard 상태별(로딩/비로그인/정보 미로딩/비관리자/관리자) 단위 테스트
  - authed client 401 재발급/동시성 단위 테스트
  - auth store 단위 테스트
  - seat selection store 단위 테스트
  - 홈 화면 Playwright smoke 테스트

### 구현 메모

- 좌석 선택
  - 화면에서 좌석 하나를 선택할 수는 있다.
  - 서버 선점 요청(`POST /reservations/hold`)과 연결되었다.
  - 선점 성공 후 예약 ID와 남은 시간을 표시한다.
  - 선점 만료 시 선택 상태를 비우고 좌석 목록을 다시 조회한다.
  - 선점 성공 후 checkout 화면으로 이동한다.

- MSW
  - 인증, 이벤트, 회차, 좌석 조회, 예약 선점, 결제, 마이페이지, 취소/환불 목업이 있다.
  - 결제 준비 금액은 선점된 좌석의 `price`를 기준으로 만든다.

## 구현 이력과 남은 세부 항목

### 1. 좌석 선점 흐름

위험도: H

해야 할 일:

- [x] `features/reservations` 추가
  - [x] `types.ts`: 예약 상태, 선점 요청/응답 타입
  - [x] `api.ts`: `POST /reservations/hold`
  - [x] `queries.ts`: 선점 mutation
  - 요청 body는 백엔드 REST Docs 기준 `{ scheduleId, scheduleSeatId }`를 사용한다.
- [x] 좌석맵 사이드 패널에 선점 CTA 추가
  - [x] 선택 좌석이 없으면 비활성화
  - [x] 인증이 없으면 로그인으로 유도
  - [x] 선점 성공 시 예약 ID와 `holdExpiredAt` 저장
- [x] 홀드 타이머 구현
  - [x] 서버 응답의 `holdExpiredAt` 기준으로 남은 시간 표시
  - [x] 만료 시 선택/선점 상태 초기화
  - [x] 좌석 쿼리 invalidate
- [x] 409 처리
  - [x] 이미 선점/예약된 좌석이면 메시지를 보여주고 좌석을 다시 조회
  - 실패율과 실패 사유를 나중에 설명할 수 있게 사용자 메시지와 개발 로그를 구분
- [x] MSW 목업 추가
  - [x] 정상 선점
  - [x] 이미 선점된 좌석 409
  - [x] 인증 누락 401
- [x] 결제 준비 화면과 연결
  - 선점 성공 후 `/checkout/[reservationId]`로 이동한다.
  - checkout에서 `POST /payments/toss/ready`를 호출해 결제 정보를 만든다.

학습/포트폴리오 포인트:

- 프론트의 좌석 선택은 임시 UI 상태이고, 실제 소유권은 선점 API 성공 이후에만 생긴다.
- 트래픽이 몰릴 때 같은 좌석을 여러 사용자가 누를 수 있으므로 409를 정상적인 비즈니스 실패로 다뤄야 한다.
- Redis/DB 락/조건부 업데이트 비교는 백엔드에서 일어나지만, 프론트는 실패 응답을 최신 좌석 상태로 복구하는 역할을 맡는다.

### 2. 결제 준비 및 Toss 결제 콜백

위험도: H

해야 할 일:

- [x] `features/payments` 추가
  - [x] `POST /payments/toss/ready`
  - [x] `POST /payments/toss/confirm`
  - [x] `POST /payments/toss/refund`
  - [x] 결제 상태 타입 정의
- [x] checkout 라우트 추가
  - [x] `/checkout/[reservationId]`
  - [x] 선점된 예약의 결제 금액/주문 요약 표시
  - [x] 결제 금액은 백엔드 ready 응답의 좌석 가격 기준 금액을 사용한다.
  - [x] Toss SDK 결제창 호출
- [x] Toss 콜백 라우트 추가
  - [x] `/payments/toss/success`
  - [x] `/payments/toss/fail`
  - [x] success query의 `paymentKey`, `orderId`, `amount` 검증 후 confirm 호출
- [x] success 콜백 confirm Promise 오류 처리 보강
  - `useMutation` + `useEffect` 대신 `useQuery`로 전환해 `mutateAsync()` 호출 자체를 없앴다.
    실패는 `isError`로 흡수되므로 unhandled promise rejection이 생기지 않는다.
  - 마운트 이펙트에서 mutation을 시작하던 구조는 StrictMode에서 결과가 화면에 반영되지 않았다.
    (개발 모드에서 승인 성공에도 "확인하고 있습니다"에 멈춤)
  - 화면 상태 회귀 테스트를 추가했다. StrictMode로 감싸 승인 요청이 한 번만 나가는지도 확인한다.
- [x] 결제 성공 후 이동
  - 현재는 완료 결과를 보여주고 `/me/reservations` 또는 `/events`로 이동할 수 있다.
- [x] confirm 응답 200/202 분기
  - 202는 승인 불명확(CONFIRMING) 또는 승인 후 예약 확정 대기(APPROVED)다. 결제 상세 상태로 구분하고 재결제를 유도하지 않는다.
  - `GET /reservations/{id}`를 3초 간격으로 폴링해 `RESERVED` 전환을 확인하고, 60초를 넘기면 안내로 전환한다.
  - 상태가 필요한 호출을 위해 `apiRequest`/`authedRequest`를 추가했다. 기존 호출부는 그대로다.
- [x] 결제 실패/취소 처리
  - failUrl에서 `code`, `message`, `orderId`를 표시한다.
  - Toss 결제창 열기 실패 메시지를 checkout에 표시한다.
- [x] 판매 마감·종료 표시 (2026-10-02). 회차 버튼의 종료/공연 중 비활성, 판매 중 회차만 선택, 이벤트 카드 "판매 마감" 배지와 다음 회차 시각. MSW에 종료 회차·판매 마감 거절 추가.
- [x] 결제 준비 화면 선점 타이머와 연장 반영 (2026-10-02). 결제 준비 응답의 `holdExpiredAt`으로 타이머 재충전, 만료 시 재선택 안내.
- [x] 내 예약 선점 카드에 남은 시간 카운트다운과 취소 확인 단계 (2026-10-02). 만료되면 "선점 시간이 지났습니다"로 바꾸고 목록을 다시 받는다. 타이머 훅은 `features/reservations/hold-timer.ts`로 공유.
- [x] 선점 취소 (2026-10-02). 결제 준비 화면과 이벤트 화면 "내 선점" 패널에서 확인 단계를 거쳐 HOLD 예약을 바로 취소. 내 선점 좌석은 좌석맵에서 보라색으로 구분. E2E `e2e/hold-cancel.spec.ts`.
- [x] 좌석맵 잘림 수정 (2026-10-02). 100석(10열) 회차에서 SVG가 컨테이너보다 커져 무대·뒷열이 잘리던 문제. 컨테이너 크기에 맞춰 전체가 보이게 그린다.
- [x] 배치 편집기 좌석 삭제 (2026-10-02). 비활성화 대신 삭제. 저장 시 삭제→수정→생성 순서로 지운 이름 재사용 가능.
  - 남은 리스크: 저장 뒤 삭제는 되돌릴 수 없다. 저장 버튼에 "삭제 n석 포함" 확인을 둘지 결정 필요(백엔드 `docs/todo.md` 「별도 검증·품질 보강」).
- [x] 관리자 좌석 배치 편집기 (2026-10-02). `/admin/venues/{id}/layout` 캔버스에서 템플릿(그리드·좌·중·우·부채꼴)으로 구역을 만들어 놓고, 클릭·범위 드래그 선택, 블록 드래그 이동(그리드 스냅), 등급·구역·열 일괄 변경, 초안 제거/비활성화 뒤 저장 한 번에 원자 생성·수정 API 호출. 중복 위치는 저장을 막고 강조, 좌표 겹침은 경고. 상품 관리의 좌석 개별 폼(X·Y 입력)은 제거하고 구역별 집계·편집기 링크로 대체. 파일 가져오기는 미구현. 설계 대비 메모는 백엔드 `docs/admin-seat-layout-design.md`.
- [x] 관리자 표 가로 스크롤 제거 (2026-10-02). 결제 원장 7열→4열(유형+금액, 결제·예약 + 수단·사유 두 줄 셀), 매출 표 5열→4열, 최소 폭 제거. 규칙은 `docs/ui-design.md` 11절.
- [x] 관리자 대시보드 첫 화면 (2026-10-02). 이번 달 순매출·수동 검토 대기·미해결 결제 실패·판매 중 상품 요약 타일, 확인이 필요한 결제와 최근 미해결 실패 목록, 최근 결제 원장, 관리 메뉴 카드. 복구 조회 API 클라이언트(`features/payment-recovery`) 추가. 관리자 레이아웃을 공통 컨테이너 폭에 맞추고 사이드바 현재 메뉴 강조.
- [x] 관리자 진입 동선 (2026-10-02). 관리자 계정은 로그인 뒤 명시된 `next`가 없으면 `/admin`으로 이동(`resolveAuthRedirect`), 헤더에 관리자 계정일 때만 "관리자" 링크 표시. 로그인 요청이 내 정보 조회까지 기다려 역할을 확정한 뒤 이동한다.
- [x] 레이아웃 컨테이너 통일 (2026-10-02). `PageContainer`(max-w-5xl)로 헤더·전 페이지 폭을 맞추고 좁은 화면은 안쪽에서 제한. 내 예약·내 결제 카드 2열 그리드, 종료 상태 카드의 빈 행동 영역 제거, 모바일 헤더 메뉴 줄바꿈 수정, dev 인디케이터 끔. 규칙은 `docs/ui-design.md` 11절.
- [x] 환불 버튼 확인 단계 추가 (2026-10-02). 실 PG 취소까지 이어지는 되돌릴 수 없는 작업이라 "환불 → 금액·좌석 확인 → 환불 확정" 두 단계로 바꿨다. E2E도 환불 확정 클릭으로 갱신.
- [x] 실 Toss 결제위젯 수동 검증 (2026-10-02)
  - 테스트 clientKey(`test_gck_...`)로 결제위젯 렌더링, 카카오페이(간편결제) 테스트 결제 완료.
  - 백엔드 successUrl/failUrl이 로컬 포트 `3001`과 일치. 결제창 redirect 후 `/payments/toss/success`로 복귀.
  - 복귀 직후 `POST /api/auth/reissue` 200 → `/api/members/me` 200 → `/api/payments/toss/confirm` 200(동기 확정). 화면에 "결제가 완료되었습니다 · 간편결제 · 카카오페이 · 영수증 보기" 표시.
  - DB: 결제 APPROVED(paymentKey `tgen_…`, method/easyPayProvider/receiptUrl 저장), 예약 RESERVED, 좌석 RESERVED, 원장 APPROVAL 1건, 실패 기록 0건, Redis 선점 키 삭제. 백엔드 ERROR 0건.
  - 실 Toss 환불(취소 API)은 이 검증에 포함하지 않았다.

학습/포트폴리오 포인트:

- 선점과 결제는 하나의 긴 트랜잭션처럼 보이지만 실제로는 여러 HTTP 요청과 외부 결제창으로 나뉜다.
- 프론트는 중복 confirm, 금액 불일치, 사용자의 결제 이탈을 고려해야 한다.
- 실서비스라면 결제 최종 정합성은 프론트가 아니라 백엔드 confirm과 Toss 검증 결과를 기준으로 해야 한다.

### 3. 내 예약/내 결제 화면

위험도: M

해야 할 일:

- [x] 보호 라우트 그룹 추가
  - [x] `(protected)/layout.tsx`에서 `AuthGuard` 적용
- [x] `/me/reservations`
  - [x] 내 예약 목록 조회
  - [x] 예약 상태별 표시: `HOLD`, `RESERVED`, `EXPIRED`, `CANCELED`, `REFUNDED`
  - [x] HOLD 예약 취소 버튼
  - [x] RESERVED 예약은 결제 내역 환불 플로우로 안내
- [x] `/me/payments`
  - [x] 내 결제 목록 조회
  - [x] 환불 버튼과 환불 결과 처리
- [x] 쿼리키 추가
  - [x] `myReservations`
  - [x] `myPayments`

남은 일:

- 결제 상세 조회 또는 상세 영역
- 취소/환불 성공 후 관련 목록 invalidate 범위 점검
- [x] 내 예약/내 결제 화면 E2E 테스트
  - 실제 Spring Boot·MariaDB·Redis와 `e2e` PG 대역을 연결한다.
  - HOLD 취소, 결제 승인, RESERVED 확인, 환불 후 REFUNDED를 검증한다.

학습/포트폴리오 포인트:

- 취소와 환불은 같은 "예약 취소"처럼 보이지만 상태 전이와 API가 다르다.
- HOLD는 결제 전 선점 해제이고, RESERVED는 결제 승인 후 환불이다.

### 4. 회원/인증 UX 보강

위험도: M

해야 할 일:

- [x] 로그인 성공 후 이전 페이지 또는 이벤트 목록으로 이동
- [x] 회원가입 경유 시 `next` 파라미터 유지
- [x] 로그아웃 후 인증 상태와 캐시 정리
- [x] 부팅 복구·로그인 후 `GET /members/me`로 사용자 정보(역할 포함) 채우기
- 로그인/회원가입 폼의 에러 메시지와 검증 메시지 정리
- [x] 보호 페이지 접근 시 세션 복구 중 loading 상태 표시

학습/포트폴리오 포인트:

- access token을 localStorage에 저장하지 않고 메모리에만 두는 이유를 설명할 수 있어야 한다.
- 새로고침 후 access token이 사라지는 문제는 refresh cookie 기반 reissue로 복구한다.

### 5. 좌석맵 품질 보강

위험도: M

해야 할 일:

- 좌석맵 viewBox 경계값을 백엔드 응답 또는 템플릿 메타데이터로 받는 방안 협의
- 좌석 수가 많을 때 성능 확인
  - SVG 노드 수 증가
  - hover/title 비용
  - 모바일 드래그/확대 UX
- 좌석 선택 가능 영역 접근성 보강
  - 키보드 선택
  - 선택 좌석 aria 상태
- 좌석 상태 polling 정책 조정
  - 현재 QueryClient 전역 `refetchOnWindowFocus: false`
  - 좌석 조회는 별도 `refetchOnWindowFocus: true`와 짧은 interval 고려

학습/포트폴리오 포인트:

- 좌석 좌표를 그대로 SVG에 매핑하면 웹/모바일 배치가 동일하게 유지된다.
- 큰 공연장에서는 전체 좌석을 한 번에 그리는 방식보다 구역 선택 후 좌석 선택으로 나누는 편이 낫다.

### 6. 테스트와 검증 보강

위험도: M

해야 할 일:

- reservation hold mutation 테스트
  - 성공 시 예약 정보 저장
  - `SCHEDULE_SEAT_NOT_AVAILABLE` 코드 시 좌석 refetch
  - 401 시 로그인 유도
- 결제 콜백 테스트
  - success query 누락
  - confirm 성공
  - confirm 실패
  - confirm 실패 시 unhandled promise rejection이 발생하지 않음
- [x] 이벤트/좌석 E2E 테스트
  - [x] 이벤트 목록 진입
  - [x] 이벤트 상세 진입
  - [x] 회차 선택
  - [x] 좌석 선택과 실제 Redis 선점
  - [x] 같은 좌석 동시 선점의 409 처리
- [x] 보호 라우트 E2E 테스트
  - [x] 비로그인 접근 시 로그인 이동
  - [x] 로그인 후 접근 허용
- MSW handler를 실제 화면 플로우 기준으로 확장

학습/포트폴리오 포인트:

- 테스트는 "성공한다"보다 "실패했을 때 좌석 상태를 복구한다"를 검증해야 가치가 크다.
- 동시성 문제 자체는 백엔드 테스트/k6가 중심이지만, 프론트는 409와 만료 UX를 회귀 없이 처리해야 한다.

## 초기 구현 순서 기록

1. `features/reservations`와 선점 버튼을 만든다.
2. 선점 성공 후 홀드 타이머와 checkout 이동을 붙인다.
3. Toss ready/success/fail 최소 플로우를 구현한다.
4. 내 예약 목록을 만든다.
5. 예약 취소와 환불을 붙인다.
6. E2E를 홈 smoke에서 실제 예매 플로우 중심으로 늘린다.

이 순서는 화면에서 사용자가 실제로 "이벤트 선택 → 좌석 선택 → 선점 → 결제"를 한 번 통과할 수 있게 만드는 데 초점을 둔다.

## 큰 프로젝트/실서비스라면 추가로 볼 것

- 예약/결제 상태 전이가 idempotent한지
- Toss confirm 중복 호출 방지
- 선점 만료와 결제 성공이 경합할 때 백엔드 정책이 명확한지
- refresh token 쿠키의 `SameSite`, `Secure`, path, domain 설정
- 좌석 상태 polling이 트래픽을 키우지 않는지
- 대량 좌석 렌더링 시 SVG/Canvas 전환 필요 여부
- 장애 상황에서 사용자에게 재시도 가능한 상태와 불가능한 상태를 명확히 보여주는지

## 하면 좋은 것

- 환불 응답에 `scheduleId` 또는 `scheduleSeatId`를 포함하는 방안 검토
  - 현재 프론트는 환불 후 내 결제/내 예약 목록과 함께 캐시에 올라온 좌석맵 쿼리를 넓게 무효화한다.
  - 환불 응답에서 어떤 회차의 좌석이 환불됐는지 알 수 있으면 `queryKeys.seats(scheduleId)`만 정확히 무효화할 수 있다.
  - 지금 규모에서는 우선순위가 낮고, 관리자/결제 응답 DTO를 다시 볼 때 함께 검토한다.

## 문서 관리 메모

- `docs/architecture.md`와 `docs/ui-design.md`의 완료 체크는 대체로 현재 코드와 맞다.
- 전체 우선순위와 완료 여부가 충돌하면 백엔드 통합 로드맵을 먼저 갱신하고 이 문서를 맞춘다.
- README의 현재 구현 화면 목록은 실제 라우트와 일치한다.
- `docs/portfolio.md`는 개인 정리용 문서라 커밋 대상에서 제외해야 한다.


## 2026-09-07 결제 안내 수정

- 202 승인 불명확을 결제 성공으로 표시하던 문제 수정.
- 기존 결제 상세 API를 예약 폴링과 함께 조회하여 최신 승인·실패·취소 상태 반영.
- HOLD/EXPIRED 및 승인 실패 안내, 조회 오류·60초 폴링 제한 시 결과 미확정 안내.
- 화면 회귀 테스트로 불명확·승인·확정 완료·실패·만료·조회 오류·제한 시간을 검증.

## 다중 좌석 예약 (2026-09-22)

- [x] 좌석 다중 선택/개별 해제, 최대 10석, 선택 합계 표시
- [x] 좌석 ID 목록을 한 예약 요청으로 전송하고 결제 화면으로 이동
- [x] 내 예약·내 결제에 전체 좌석 표시, MSW 다중 선점·합계·전체 해제 지원
- [x] 오류 응답 `code` 기반 공통 문구 매퍼(`getErrorMessage`) 도입, 사용자 화면 9곳 적용, 영어 메시지 문자열 매칭 제거, MSW 오류 코드 통일
- [x] 관리자 화면은 `getAdminErrorMessage`로 한글 문구 + 영어 진단(`detail`) 병기, 로그인·토큰 오류 한글화
- [x] 실제 인프라 브라우저 검증(2026-09-22, `e2e/multi-seat.spec.ts` + MariaDB·Redis 상태 확인, local+e2e 프로필)

- [x] HTTP 상태 기준(400 입력·404 대상 없음·409 상태 충돌) 반영, 좌석 최신화는 충돌 코드로 판단, checkout 선점 만료 시 재선택 링크 제공

- [x] 선점 성공 시 내 예약 목록 캐시도 무효화해 30초 staleTime 안에 재진입해도 새 HOLD 예약 조회. 캐시 재사용 회귀 테스트 추가.

- [x] 상품 관리: 이름순 목록 표, 접힌 등록 폼, 단일 행 수정, 검색·활성 필터와 비활성 건수, 행별 좌석 배치·회차·가격 관리 연결. UI 회귀 테스트 추가.

- [x] 공통 푸터 추가 (2026-10-02): 서비스 소개·저작권과 본문 하단 여백, 짧은 화면에서도 푸터를 하단에 배치.

- 상품 관리의 등록·수정·좌석 요약·회차 관리 펼침 영역 오른쪽 위에 `×` 닫기 버튼 제공. 회차 수정 닫기는 수정만, 회차 관리 닫기는 회차와 내부 편집을 함께 닫는다. 기존 버튼은 문구를 고정하고 재클릭하면 닫히는 토글을 제공한다. 영역 내부 `×`로도 닫을 수 있다.

- [x] 회차 좌석 가격 배치도 개선: 전체 폭·전체 배치 자동 맞춤, 확대/축소·전체 보기·드래그 이동, 구역·열 표시 및 선택 구역 강조, VIP 포함 범례. 가격 폼은 하단 2열(모바일 1열). 공연장 템플릿 대신 회차 좌석 좌표 유지.

- [x] 관리자 회차 좌석 조회 `GET /admin/event-schedules/{scheduleId}/seats` 분리: 마감·비활성 회차도 관리자 조회 가능, 사용자 예매 제한 유지. 가격 변경 뒤 관리자·사용자 좌석 캐시 모두 무효화. 관리자 오류 안내 문구 보완.

- [x] 관리자 가격 배치도 다중 선택: 클릭 단일 선택, Shift/⌘/Ctrl 추가·해제, 빈 곳 드래그 범위 선택, 구역 선택·선택 해제. 선택/이동 모드 분리. AVAILABLE만 선택·변경하며 기존 좌석별 API를 최대 5개 동시 요청으로 처리하고 성공/실패 건수 표시, 실패 선택 유지 및 좌석 캐시 재조회. 여러 요청은 전체 원자적 변경이 아님.

- 2026-10-08 가격 배치도 후속 검증: 실제 관리자 로그인·다중 클릭·범위 선택·이동 모드·활성 색상 확인. 모바일 관리자 메뉴를 본문 위로 배치해 배치도 폭 확보, 가격 폼 최소 폭으로 인한 가로 넘침 방지.
