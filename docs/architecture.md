# Frontend Architecture — App Router 구조 & 공용 API 클라이언트

이 문서는 폴더 구조와 공용 API 클라이언트(특히 인증/401 재발급) 설계를 정리한다. 화면/스택 결정은 `docs/ui-design.md` 참고.

> ⚠️ **Next 16 주의**: 루트 `AGENTS.md`에 "이 Next는 기존과 다를 수 있다 — 코드 작성 전 `node_modules/next/dist/docs/` 확인" 경고가 있다. 아래 코드는 **설계 스케치**이며, 라우팅/`params`/route handler/middleware 등 버전 민감 부분은 번들 문서로 확정한 뒤 구현한다.

## 1. 설계 원칙

- **얇은 라우트, 두꺼운 기능 모듈**: `app/`은 라우팅·레이아웃만. 실제 로직은 `features/`.
- **기존 컨벤션 계승**: `shared/`(공용), `stores/`(Zustand), `providers/`(Context)를 그대로 쓰고 `features/`를 추가.
- **서버/클라 경계**: 공개 데이터(이벤트/회차/좌석 조회)는 `apiClient` + TanStack Query로 조회한다. 인증 데이터(예약/결제/내정보)는 클라이언트 + `authedClient`로 처리한다. (이유: access token이 응답 body라 서버 컴포넌트가 토큰을 못 봄 → `ui-design.md` 8장)
- **상태 분리**: 서버 상태=TanStack Query, 클라 상태=Zustand. 서버 데이터를 Zustand에 복제하지 않는다.

## 2. 폴더 구조

```
src/
  app/                              # App Router — 라우팅/레이아웃만 (얇게)
    layout.tsx                      # 루트 레이아웃 + <Providers>
    providers.tsx                   # QueryClient + 전역 Provider 조합 (기존)
    globals.css
    page.tsx                        # 홈(랜딩 또는 /events 리다이렉트)
    login/page.tsx
    signup/page.tsx
    (public)/                       # 라우트 그룹 — 비인증 공개(서버 컴포넌트 가능)
      events/
        page.tsx                    # 이벤트 목록
        [eventId]/
          page.tsx                  # Next params 처리 후 클라이언트 상세 진입
          event-detail-client.tsx   # 이벤트 상세 + 회차 선택 + 좌석맵
    (protected)/                    # 라우트 그룹 — 인증 필요(클라이언트 가드)
      checkout/[reservationId]/page.tsx
      me/
        reservations/page.tsx
        payments/page.tsx
    payments/toss/
      success/page.tsx              # Toss 콜백 → confirm 호출
      fail/page.tsx

  features/                         # 도메인 슬라이스 (api + 훅 + 컴포넌트 + 타입)
    auth/      { api.ts, use-auth.ts, auth-guard.tsx, types.ts }
    events/    { api.ts, queries.ts, components/, types.ts }
    reservations/ { api.ts, queries.ts, components/, types.ts }
    payments/  { api.ts, queries.ts, components/, types.ts }
    seats/     { api.ts, queries.ts, components/seat-map.tsx, types.ts }

  shared/
    api/
      api-client.ts                 # 저수준 fetch (기존)
      authed-client.ts              # 인증 + 401 재발급 래퍼 (신규)
      query-keys.ts                 # 쿼리키 팩토리 (신규)
      types.ts                      # ApiResponse, PageResponse (기존)
    ui/                             # Button/Badge/Field 등 공용 UI 프리미티브
    lib/                            # 포맷터/유틸(금액, 날짜, 남은시간)

  stores/                           # 전역 Zustand
    seat-selection-store.ts         # (기존) 선택 좌석
    auth-store.ts                   # (신규) accessToken(메모리) + user
  providers/                        # Context Provider (기존)
    seat-selection-provider.tsx
```

도메인 타입은 `features/*/types.ts`에 두고, API 응답 래퍼(`ApiResponse`/`PageResponse`)는 `shared/api/types.ts` 공용. (백엔드 REST Docs 기준으로 수동 작성)

## 3. 인증 모델

- **access token**: 로그인/재발급 응답 body. **메모리(zustand `auth-store`)에만** 보관. localStorage 금지(XSS). 새로고침 시 사라지면 reissue로 복구.
- **refresh token**: HttpOnly 쿠키(`/api/auth` 경로). JS가 못 읽음. `fetch(credentials:'include')`로 자동 전송 → 이미 `api-client`에 적용됨.
- **앱 부팅 시**: access token이 없으면 `POST /auth/reissue`(쿠키 기반) 1회 시도 → 성공하면 로그인 유지, 실패하면 비로그인.
- **라우트 가드**: 미들웨어로 HttpOnly 쿠키(다른 경로)를 못 읽으므로 **클라이언트 가드**(`<AuthGuard>`)로 처리. `(protected)` 그룹 레이아웃에서 토큰 없음+reissue 실패면 `/login`으로.

### auth-store (스케치)

> seat-selection은 vanilla+provider(스케줄별 UI 상태)지만, auth는 **앱 전역·클라 전용**이라 모듈 싱글톤 store로 둔다. 그래야 React 밖(api 래퍼)에서도 `getState()`로 토큰을 읽고 갱신할 수 있다. 서버에서는 항상 null이라 SSR 누수 없음.

```ts
// src/stores/auth-store.ts
import { create } from "zustand";

type User = { memberId: number; loginId: string };
type AuthState = {
  accessToken: string | null;
  user: User | null;
  setAuth: (accessToken: string, user?: User) => void;
  setAccessToken: (accessToken: string) => void;
  clear: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  setAuth: (accessToken, user) => set({ accessToken, user: user ?? null }),
  setAccessToken: (accessToken) => set({ accessToken }),
  clear: () => set({ accessToken: null, user: null }),
}));
```

(`useAuthStore`는 React에서 훅으로, api 래퍼에서는 `useAuthStore.getState()`로 사용)

## 4. 공용 API 클라이언트

2계층으로 둔다.

1. **`api-client.ts`(기존, 저수준)** — 순수 fetch. 토큰은 선택 인자. `credentials:'include'`. 실패 시 `ApiError(status, code, message)`. **서버·클라 공용**, 토큰 불필요한 공개 조회에 사용.
2. **`authed-client.ts`(신규)** — 클라 전용. auth-store에서 토큰 주입 + **401 → reissue → 1회 재시도**. 인증이 필요한 모든 호출에 사용.

### 401 재발급 흐름 (단일 비행 dedupe)

```ts
// src/shared/api/authed-client.ts
import { apiClient, ApiError } from "./api-client";
import { useAuthStore } from "@/stores/auth-store";
import { reissue } from "@/features/auth/api";

let refreshing: Promise<string> | null = null;

// 동시에 여러 요청이 401이 나도 reissue는 한 번만 (스탬피드 방지)
function refreshAccessToken(): Promise<string> {
  refreshing ??= reissue()
    .then((token) => {
      useAuthStore.getState().setAccessToken(token);
      return token;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function authedClient<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = useAuthStore.getState().accessToken ?? undefined;
  try {
    return await apiClient<T>(path, { ...options, accessToken: token });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      try {
        const fresh = await refreshAccessToken(); // 쿠키로 재발급
        return await apiClient<T>(path, { ...options, accessToken: fresh }); // 1회만 재시도
      } catch {
        useAuthStore.getState().clear();
        if (typeof window !== "undefined") window.location.href = "/login";
        throw error;
      }
    }
    throw error;
  }
}
```

```ts
// src/features/auth/api.ts
import { apiClient } from "@/shared/api/api-client";

type AuthToken = {
  grantType: string;
  accessToken: string;
  accessTokenExpiresIn: number;
};

export const login = (body: { loginId: string; password: string }) =>
  apiClient<AuthToken>("/auth/login", {
    method: "POST",
    body: JSON.stringify(body),
  });

// reissue는 HttpOnly 쿠키만 사용 → 저수준 client(토큰 없이) 호출
export const reissue = () =>
  apiClient<AuthToken>("/auth/reissue", { method: "POST" }).then(
    (t) => t.accessToken,
  );

export const logout = (accessToken: string) =>
  apiClient<void>("/auth/logout", { method: "POST", accessToken });
```

**주의**: `reissue`/`login`은 저수준 `apiClient`로 호출(인증 래퍼 X) → 401 무한 루프 방지. 재시도는 정확히 1회.

### 쿼리/뮤테이션 패턴

```ts
// src/shared/api/query-keys.ts
export const queryKeys = {
  events: (params?: object) => ["events", params ?? {}] as const,
  event: (id: number) => ["events", id] as const,
  schedules: (eventId: number) => ["events", eventId, "schedules"] as const,
  schedule: (scheduleId: number) => ["schedules", scheduleId] as const,
  seats: (scheduleId: number) => ["schedules", scheduleId, "seats"] as const,
  myReservations: () => ["reservations", "me"] as const,
  myPayments: () => ["payments", "me"] as const,
};

// src/features/seats/queries.ts
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/query-keys";
import { getSeats } from "./api";

export const useSeats = (scheduleId: number | null) =>
  useQuery({
    queryKey: scheduleId == null ? ["seats", "idle"] : queryKeys.seats(scheduleId),
    queryFn: () => getSeats(scheduleId as number),
    enabled: scheduleId != null,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true, // 좌석 상태 최신성
  });
```

- **공개 조회**(이벤트/회차/좌석)는 `apiClient`(토큰 불필요), **인증 호출**(예약/결제/내정보)은 `authedClient`.
- 좌석/선점 같은 동시성 화면은 `refetchOnWindowFocus:true` + 짧은 폴링 + 409(선점 실패) 처리.
- 선점/환불처럼 사용자 조작으로 시작하는 요청은 `useMutation` + 성공 시 관련 쿼리 `invalidateQueries`.
- 단, Toss 결제 승인(`confirm`)은 예외로 `useQuery`를 쓴다. 마운트 시 한 번 실행되는 성격이라
  생명주기가 query에 가깝고, mutation은 결과 상태를 옵저버가 들고 있어 StrictMode가 구독을
  해제했다 다시 붙이는 사이에 성공 알림을 놓친다. query는 구독 시 캐시에서 상태를 다시 읽어
  같은 상황에서 스스로 복구되고, queryKey 캐시 덕분에 중복 승인 요청도 나가지 않는다.
  POST이므로 `retry`와 자동 `refetch`는 모두 끈다.

## 5. Toss 결제 흐름 (라우트 연계)

```
좌석 선점(POST /reservations/hold)
  → 결제 준비(POST /payments/toss/ready) → clientKey/orderId/amount
  → Toss SDK 결제창
  → 성공 시 successUrl(/payments/toss/success?paymentKey&orderId&amount)
  → success 페이지(클라)에서 POST /payments/toss/confirm
  → 200(예약 확정 완료) → 완료 표시 → /me/reservations
  → 202(예약 확정 진행 중) → GET /reservations/{id} 폴링 → RESERVED 되면 완료 표시
```

- 로컬 FE 기본 포트 기준 `successUrl=http://localhost:3001/payments/toss/success`, `failUrl=.../fail` → 두 라우트 필요.
- success 페이지는 `searchParams`(Next 16에서 비동기일 수 있음 — 번들 문서 확인) 읽어 confirm 호출.

### confirm 응답이 200과 202로 갈린다

백엔드는 PG 승인 후 예약 확정이 일시적 DB 오류(락 경합 등)로 미뤄지면, 결제를 `APPROVED`로 두고
복구 스케줄러에 넘긴 뒤 `202`를 반환한다. 결제 상태는 두 경우 모두 `APPROVED`라 **응답 본문만으로는
구분되지 않는다.** HTTP 상태로 판별해야 한다.

- `apiClient`/`authedClient`는 본문 `data`만 반환하므로 상태가 필요한 호출은 `apiRequest`/`authedRequest`를 쓴다.
- `confirmTossPayment`는 `{ payment, reservationFinalized }`를 반환한다.
- `202`는 성공 응답이라 `fetch`가 예외를 던지지 않는다. 분기하지 않으면 **확정되지 않은 예약에
  "결제 완료" 화면이 나온다.**
- `202`는 실패가 아니다. 결제는 이미 승인(과금)된 상태이므로 **어떤 경로에서도 재결제를 유도하지 않는다.**

폴링 정책은 `features/reservations/queries.ts`의 `nextReservationPollInterval`에 모여 있다.

```text
PAYMENT_PENDING          → 3초 간격으로 계속 조회
RESERVED                 → 중단, 완료 표시
CANCELED / REFUNDED      → 중단, 보상 취소 안내 (영구 오류로 결제가 취소된 경우)
60초 초과                → 중단, "결제는 완료됨 · 확정 지연" 안내
```

백엔드 복구는 최대 15분까지 백오프 재시도하고 상한을 넘기면 사람 개입 대상이 된다. 화면에서 그만큼
기다릴 수 없어 60초에서 멈추는데, 이는 **대기를 중단하는 것이지 실패로 판정하는 것이 아니다.**

## 6. 전역 에러 처리

- `ApiError`를 단일 타입으로 surface. TanStack Query `QueryCache`/`MutationCache`의 `onError`에서:
  - 401(재발급까지 실패) → 로그인 이동(위 래퍼가 1차 처리)
  - `SCHEDULE_SEAT_NOT_AVAILABLE` → 안내 + 좌석 쿼리 invalidate(최신화)
  - 그 외 → `message` 토스트
- 화면 표시는 `ui-design.md` 7장(상태별 처리)과 일치.

## 7. 구현 순서 (다음 단계)

```
1. (완료) node_modules/next/dist/docs 에서 App Router/params 규칙 확인
2. (완료) shared: authed-client.ts, query-keys.ts + auth-store.ts
3. (완료) features/auth: api.ts, use-auth.ts(login/logout/부팅 reissue), auth-guard.tsx
4. (완료) app: 공개 이벤트 라우트 + login/signup
5. (완료) features/events·seats: 이벤트/회차/좌석 조회 + 좌석맵(SVG) 컴포넌트
6. features/reservations·payments: 선점/결제/환불 + Toss success/fail 라우트
7. MSW로 API 모킹 + Vitest/Playwright 테스트
```

### 브라우저 통합 E2E 실행 경계

`npm run test:e2e`는 Playwright가 전용 포트에 Next.js와 Spring Boot를 함께 실행한다.
프론트 API mocking은 끄고 로컬 MariaDB·Redis를 실제로 사용하며, 외부 Toss 호출만 백엔드의
`e2e` 프로필 `PaymentGateway` 대역으로 교체한다. 따라서 로그인, 좌석 선점, 예약·결제 상태 전이,
원장 기록과 환불은 실제 애플리케이션 경로를 통과한다. 실제 Toss 결제창 redirect와 쿠키 복구는
외부 PG가 필요한 별도 수동 검증 범위다.

## 8. 결정/주의 요약

- access token 메모리 보관 + 부팅 reissue, refresh는 HttpOnly 쿠키 신뢰.
- 401 재발급은 단일 비행 + 1회 재시도, reissue/login은 저수준 client로(루프 방지).
- 라우트 가드는 클라이언트(`<AuthGuard>` in `(protected)` layout).
- 공개 조회=`apiClient`, 인증 호출=클라이언트+`authedClient`.
- Next 16 버전 민감 API는 번들 문서 확인 후 확정.

### 다중 좌석 예약

좌석 선택 상태는 `scheduleSeatIds` 배열이다. 같은 좌석을 다시 누르면 개별 해제하고 회차가 바뀌면 선택을 초기화한다. 최대 10석을 한 번에 선택하며 `POST /reservations/hold`에 `{ scheduleId, scheduleSeatIds }`를 보낸다. 서버가 전부 선점한 경우에만 예약 ID 하나를 반환한다. 선택한 좌석 합계를 결제하고 예약 단위로 취소·환불한다. 목록은 `seatLabels`로 전체 좌석을 표시하며 이전 응답은 기존 단일 좌석 표시로 대체한다. 새로고침으로 선택 좌석이 사용 불가로 바뀌면 새로 선택은 막지만 해제는 허용해 선점 버튼을 다시 살릴 수 있게 한다. 좌석 `rect`는 `role="button"`과 `aria-label`을 가져 화면 읽기 도구와 테스트가 좌석 이름으로 찾는다.

### 오류 메시지

백엔드 오류 응답은 `{ code, status, message }`이고 `code`는 백엔드 `ErrorCode` 이름이다(`event_ticketing/docs/error-codes.md`). 도메인 코드의 `message`는 서버가 내려주는 사용자용 한글 문구라 그대로 보여 준다. 폴백 코드(`CONFLICT`, `INVALID_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `INTERNAL_ERROR`)는 HTTP 상태별 기본 문구로 안내한다. 영어 진단 문장은 `detail`에 있으며 사용자 화면에는 노출하지 않는다.

사용자 화면은 `getErrorMessage(error, { byCode, byStatus, fallback })`(`src/shared/api/error-message.ts`) 하나로 문구를 정한다. 우선순위는 byCode → byStatus → 서버 한글 message → 상태 기본 문구 → fallback이다. 화면 맥락에 맞게 바꿀 코드만 `byCode`로 덮어쓴다(좌석맵의 `SCHEDULE_SEAT_NOT_AVAILABLE`, 로그인 폼의 401). 네트워크 오류 같은 비 `ApiError`는 원문을 노출하지 않고 fallback을 쓴다. 이전처럼 `error.message` 문자열을 매칭해 분기하지 않는다. 

오류 응답에는 `detail`(영어 진단 문장)이 함께 온다. 관리자 화면은 `getAdminErrorMessage`로 "한글 문구 (영어 진단)" 형태를 보여 주어 운영자가 원인을 바로 볼 수 있게 하고, 사용자 화면은 `detail`을 쓰지 않는다. 로그인 실패는 서버가 `LOGIN_FAILED`와 한글 문구를 내려준다.

MSW 목은 실제 백엔드와 같은 코드 이름·한글 문구·`detail`을 내려준다.

HTTP 오류 기준은 입력 오류 400·대상 없음 404·상태 충돌 409다. 구체적인 화면 행동은 `code`로 판단한다. 좌석 최신화는 `SCHEDULE_SEAT_NOT_AVAILABLE`에만 적용하고, checkout의 `RESERVATION_HOLD_EXPIRED`(스케줄러 전후 HOLD 시각 만료·EXPIRED 모두)는 결제 준비 재시도를 막고 이벤트 목록으로 가는 재선택 링크를 제공한다. 401 토큰 재발급과 알 수 없는 오류의 기본 안내는 HTTP 상태를 사용한다.

좌석 선점 성공 시 좌석 목록뿐 아니라 `queryKeys.myReservations()`도 무효화한다. 내 예약을 먼저 조회한 뒤 30초 기본 staleTime 안에 재진입해도 새 선점 내역을 서버에서 다시 조회한다.

### 선점 취소 (2026-10-02)

선점 뒤 마음이 바뀐 사용자가 5분 만료를 기다리지 않고 좌석을 바로 풀 수 있게 한다. 인기 좌석의 락을 빨리 되돌려 주는 경로다.

- 결제 준비 화면: 예약이 `HOLD`이고 만료 오류가 없으면 "선점 취소" 버튼을 보여 준다. 승인이 시작된 뒤(`PAYMENT_PENDING` 이후)에는 서버가 거절하므로 버튼을 숨긴다. 취소 후에는 결제 준비를 막고 이벤트 목록 링크를 보여 준다.
- 이벤트 화면 "내 선점" 패널: `GET /reservations/me/holds?scheduleId=`로 이 회차의 내 HOLD 예약을 가져와 좌석·남은 시간·결제 계속·선점 취소를 보여 준다. 결제 화면에서 뒤로 돌아온 사용자가 바로 결정할 수 있다. 내 선점 좌석은 좌석맵에서 남의 선점(주황)과 다른 보라색으로 표시한다.
- 취소는 되돌릴 수 없고 그 사이 남이 가져갈 수 있어 두 화면 모두 확인 단계를 둔다. 서버 API는 기존 `PATCH /reservations/{id}/cancel`이고 다중 좌석은 전체가 한 번에 풀린다.
- 만료 시각이 지난 내 선점은 "선점 시간이 지났습니다 · 잠시 후 자동으로 정리됩니다"로 보여 주고, 서버가 HOLD인 동안은 세 화면(결제 준비·좌석맵·내 예약) 모두 취소를 허용한다(좌석을 빨리 푸는 쪽으로 정책 통일). 만료 직후 한 번, 스케줄러 주기(30초) 뒤 한 번 더 서버 상태를 맞춘다(`useRecheckOnExpiry`). 좌석맵은 판정과 재조회를 SeatMap의 틱 하나로 묶는다. 취소 성공 시 예약 단건 캐시도 무효화해 결제 준비 화면에 취소 버튼이 다시 보이지 않는다.
- 쿼리 키 `myHolds(scheduleId)`는 `myReservations()`의 접두어(`["reservations","me"]`)를 공유하므로 선점·취소 뒤 목록 무효화에 함께 갱신된다. 만료 시각이 지나면 패널이 좌석·내 선점 쿼리를 다시 맞춘다.
- 이전의 "선점이 완료되었습니다" 로컬 상태 패널은 페이지 이동 시 사라져 쓸모가 없어 제거했다.
- 결제 준비 화면도 같은 타이머로 "선점 남은 시간"을 보여 준다. 첫 결제 준비에서 서버가 현재 만료 시각에 5분을 한 번 더하고(생성 기준 총 10분 상한) 응답 `holdExpiredAt`으로 타이머를 갱신한다. 백엔드 `docs/payment.md` 「선점 연장」.
- 내 예약의 선점 중 카드도 같은 타이머 훅(`features/reservations/hold-timer.ts`)으로 남은 시간을 보여 주고, 취소는 같은 확인 단계를 거친다. 세 화면(결제 준비·이벤트·내 예약)의 취소 문구와 흐름이 같다.

### 판매 마감과 종료 표시 (2026-10-02)

- 판매는 회차 시작 시각에 마감된다(백엔드 `EVENT_SCHEDULE_CLOSED` 409, 환불 마감과 같은 기준). 화면은 `features/events/sale-state.ts`로 회차를 판매 중·공연 중·종료로 나눈다.
- 이벤트 상세는 끝난 회차도 받아(`includeEnded=true`) "종료"·"공연 중 · 판매 마감"으로 회색 비활성 표시한다. 선택과 기본 선택은 판매 중 회차만 대상이고, 판매 중 회차가 없으면 "판매가 마감된 이벤트입니다"를 보여 준다.
- 종료된 회차는 "종료된 회차 n개 보기"로 접어 두고 판매 중·공연 중 회차를 앞에 둔다. 결제 준비 화면은 `EVENT_SCHEDULE_CLOSED`를 선점 만료와 같이 재시도 차단·재선택으로 처리하고, 좌석 쿼리는 마감 응답을 받으면 15초 폴링을 멈춘다. 승인(confirm)은 시작 후에도 허용된다(백엔드 `docs/payment.md` 「판매 마감과 승인」).
- 이벤트 목록 응답의 `nextStartsAt`(판매 중인 가장 이른 회차)이 null이면 카드에 "판매 마감" 배지와 회색 처리, 있으면 "다음 회차 …"를 보여 준다. 진행 중인 회차만 남은 이벤트도 판매 마감으로 본다.
