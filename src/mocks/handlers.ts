import { http, HttpResponse } from "msw";
import type {
  AuthToken,
  LoginRequest,
  MemberResponse,
  SignupRequest,
} from "@/features/auth/types";
import type {
  EventResponse,
  EventScheduleResponse,
} from "@/features/events/types";
import type {
  PaymentConfirmRequest,
  PaymentReadyRequest,
  PaymentReadyResponse,
  PaymentResponse,
  PaymentStatus,
  PaymentSummary,
} from "@/features/payments/types";
import type {
  HoldReservationRequest,
  HoldReservationResponse,
  ReservationResponse,
  ReservationStatus,
  ReservationSummary,
} from "@/features/reservations/types";
import type { SeatResponse } from "@/features/seats/types";
import type { PageResponse } from "@/shared/api/types";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080/api";
const TOSS_CLIENT_KEY =
  process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ??
  "test_gck_docs_Ovk5rk1EwkEbP0W43n07xlzm";

// 개발용 샘플 이벤트 (백엔드 없이도 화면 확인). 실제론 백엔드 GET /events 응답.
const SAMPLE_EVENTS: EventResponse[] = [
  { id: 1, venueId: 5, title: "Spring Concert", nextStartsAt: null },
  { id: 2, venueId: 3, title: "Jazz Night", nextStartsAt: null },
  { id: 3, venueId: 1, title: "Rock Festival", nextStartsAt: null },
  { id: 4, venueId: 7, title: "Musical: Aria", nextStartsAt: null },
  { id: 5, venueId: 2, title: "Classical Gala", nextStartsAt: null },
  { id: 6, venueId: 4, title: "Indie Live", nextStartsAt: null },
  { id: 7, venueId: 6, title: "K-Pop Stage", nextStartsAt: null },
  { id: 8, venueId: 8, title: "Opera: Carmen", nextStartsAt: null },
  { id: 9, venueId: 9, title: "Hip-hop Cypher", nextStartsAt: null },
  { id: 10, venueId: 10, title: "Acoustic Evening", nextStartsAt: null },
];

const SAMPLE_SCHEDULES: EventScheduleResponse[] = SAMPLE_EVENTS.flatMap(
  (event, index) => {
    // 회차는 항상 미래여야 선점·환불 흐름을 mock에서 재현할 수 있다. 오늘 기준 7일 뒤부터 배치한다.
    const baseDate = new Date();
    baseDate.setUTCHours(10, 0, 0, 0);
    baseDate.setDate(baseDate.getDate() + 7 + index);

    const upcoming = [0, 1, 2].map((offset) => {
      const startsAt = new Date(baseDate);
      startsAt.setHours(10 + offset * 4);
      return {
        id: event.id * 100 + offset + 1,
        eventId: event.id,
        startsAt: startsAt.toISOString(),
        endsAt: new Date(startsAt.getTime() + 2 * 3_600_000).toISOString(),
      };
    });
    // 첫 이벤트에는 끝난 회차 하나를 둬 "종료" 표시와 판매 마감 거절을 mock에서도 볼 수 있게 한다.
    if (index === 0) {
      const endedStart = new Date(Date.now() - 3 * 24 * 3_600_000);
      upcoming.unshift({
        id: event.id * 100 + 4,
        eventId: event.id,
        startsAt: endedStart.toISOString(),
        endsAt: new Date(endedStart.getTime() + 2 * 3_600_000).toISOString(),
      });
    }
    return upcoming;
  },
);

function scheduleSaleClosed(scheduleId: number) {
  const schedule = SAMPLE_SCHEDULES.find((item) => item.id === scheduleId);
  return schedule ? new Date(schedule.startsAt).getTime() <= Date.now() : false;
}

function withNextStartsAt(event: EventResponse): EventResponse {
  const upcoming = SAMPLE_SCHEDULES.filter(
    (schedule) => schedule.eventId === event.id && new Date(schedule.startsAt).getTime() > Date.now(),
  ).map((schedule) => schedule.startsAt).sort();
  return { ...event, nextStartsAt: upcoming[0] ?? null };
}

type MockReservation = {
  id: number;
  memberId: number;
  scheduleId: number;
  scheduleSeatId: number;
  scheduleSeatIds?: number[];
  status: ReservationStatus;
  holdExpiredAt: string;
};

function getSeatPrice(seatType: SeatResponse["seatType"]) {
  return seatType === "VIP" ? 150_000 : 90_000;
}

type MockPayment = {
  paymentId: number;
  reservationId: number;
  orderId: string;
  paymentKey: string;
  amount: number;
  status: PaymentStatus;
};

const heldSeats = new Map<
  number,
  { reservationId: number; holdExpiredAt: string }
>();
const reservedSeats = new Set<number>();
const seatPriceOverrides = new Map<number, number>();
const readyPayments = new Map<number, PaymentReadyResponse>();
// 내 예약/내 결제 목록용 레지스트리. 삽입 순서를 유지하므로 최신순은 역순으로 낸다.
const reservations = new Map<number, MockReservation>();
const payments = new Map<number, MockPayment>();
let reservationSequence = 1;
let paymentSequence = 2000;
// 마지막 로그인 계정. "admin"으로 시작하면 관리자 화면을 열 수 있게 ADMIN 역할을 준다.
let mockLoginId: string | null = null;

let mockSessionActive = false;

function deleteExpiredHolds() {
  const now = Date.now();
  for (const [scheduleSeatId, hold] of heldSeats) {
    if (new Date(hold.holdExpiredAt).getTime() <= now) {
      heldSeats.delete(scheduleSeatId);
      const reservation = reservations.get(hold.reservationId);
      if (reservation && reservation.status === "HOLD") {
        reservation.status = "EXPIRED";
      }
    }
  }
}

function buildSeats(scheduleId: number): SeatResponse[] {
  deleteExpiredHolds();

  const rows = ["A", "B", "C", "D", "E", "F"];
  const sections = ["L", "C", "R"];

  return rows.flatMap((rowName, rowIndex) =>
    sections.flatMap((section, sectionIndex) =>
      Array.from({ length: 8 }).map((_, seatIndex) => {
        const id =
          scheduleId * 1000 +
          rowIndex * 100 +
          sectionIndex * 10 +
          seatIndex +
          1;
        const statusSeed = rowIndex * 13 + sectionIndex * 7 + seatIndex;
        const status = reservedSeats.has(id)
          ? "RESERVED"
          : heldSeats.has(id)
            ? "HOLD"
            : statusSeed % 17 === 0
              ? "RESERVED"
              : statusSeed % 11 === 0
                ? "HOLD"
                : "AVAILABLE";

        const seatType = rowIndex <= 1 && section === "C" ? "VIP" : "NORMAL";

        return {
          id,
          scheduleId,
          x: 54 + sectionIndex * 270 + seatIndex * 30,
          y: 74 + rowIndex * 36,
          section,
          rowName,
          seatNumber: String(seatIndex + 1),
          seatType,
          price: seatPriceOverrides.get(id) ?? getSeatPrice(seatType),
          status,
        };
      }),
    ),
  );
}

function ok<T>(data: T) {
  return HttpResponse.json({ code: "200", status: "OK", message: "OK", data });
}

// 실제 백엔드 오류 봉투와 같다. message는 한글 사용자 문구, detail은 영어 진단 문장(관리자 화면용).
function fail(status: number, code: string, message: string, detail?: string) {
  return HttpResponse.json(
    {
      code,
      status,
      message,
      detail: detail ?? null,
      data: null,
    },
    { status },
  );
}

// 예약이 가리키는 회차/이벤트/좌석을 조합해 표시 정보를 만든다(백엔드 요약 응답 형태).
function seatDisplay(scheduleId: number, scheduleSeatId: number) {
  const schedule = SAMPLE_SCHEDULES.find((item) => item.id === scheduleId);
  const event = schedule
    ? SAMPLE_EVENTS.find((item) => item.id === schedule.eventId)
    : undefined;
  const seat = buildSeats(scheduleId).find(
    (item) => item.id === scheduleSeatId,
  );

  return {
    scheduleStartsAt: schedule?.startsAt ?? null,
    eventTitle: event?.title ?? null,
    section: seat?.section ?? null,
    rowName: seat?.rowName ?? null,
    seatNumber: seat?.seatNumber ?? null,
    seatType: seat?.seatType ?? null,
  };
}

function toReservationSummary(
  reservation: MockReservation,
): ReservationSummary {
  return {
    id: reservation.id,
    status: reservation.status,
    holdExpiredAt: reservation.holdExpiredAt,
    scheduleId: reservation.scheduleId,
    scheduleSeatId: reservation.scheduleSeatId,
    scheduleSeatIds: reservation.scheduleSeatIds,
    seatLabels: (reservation.scheduleSeatIds ?? [reservation.scheduleSeatId]).map((id) => {
      const seat = seatDisplay(reservation.scheduleId, id);
      return `${seat.section} ${seat.rowName}열 ${seat.seatNumber}번`;
    }),
    ...seatDisplay(reservation.scheduleId, reservation.scheduleSeatId),
  };
}

// 목 결제 수단 스냅샷. 새 카드 정보 UI가 mock 모드에서도 보이도록 카드 결제 한 건을 가정한다.
const MOCK_CARD = {
  method: "카드",
  cardIssuerCode: "61",
  cardIssuerName: "현대카드",
  cardAcquirerCode: "31",
  cardAcquirerName: "BC카드",
  cardNumber: "123456******7890",
  cardType: "신용",
  installmentPlanMonths: 0,
  receiptUrl: "https://dashboard.tosspayments.com/receipt/mock",
  approvedAt: "2026-07-11T10:00:00+09:00",
  easyPayProvider: null,
};

function toPaymentSummary(payment: MockPayment): PaymentSummary {
  const reservation = reservations.get(payment.reservationId);
  const display = reservation
    ? seatDisplay(reservation.scheduleId, reservation.scheduleSeatId)
    : {
        scheduleStartsAt: null,
        eventTitle: null,
        section: null,
        rowName: null,
        seatNumber: null,
        seatType: null,
      };
  const seatLabels = reservation
    ? (reservation.scheduleSeatIds ?? [reservation.scheduleSeatId]).map((id) => {
        const seat = seatDisplay(reservation.scheduleId, id);
        return `${seat.section} ${seat.rowName}열 ${seat.seatNumber}번`;
      })
    : undefined;

  return {
    paymentId: payment.paymentId,
    reservationId: payment.reservationId,
    orderId: payment.orderId,
    amount: payment.amount,
    status: payment.status,
    provider: "TOSS",
    ...display,
    seatLabels,
    method: MOCK_CARD.method,
    cardIssuerCode: MOCK_CARD.cardIssuerCode,
    cardIssuerName: MOCK_CARD.cardIssuerName,
    cardType: MOCK_CARD.cardType,
    easyPayProvider: MOCK_CARD.easyPayProvider,
  };
}

function paginate<T>(items: T[], page: number, size: number): PageResponse<T> {
  const start = page * size;
  return {
    content: items.slice(start, start + size),
    page,
    size,
    totalElements: items.length,
    totalPages: Math.max(1, Math.ceil(items.length / size)),
    hasNext: start + size < items.length,
  };
}

export const handlers = [
  http.post(`${API_BASE_URL}/members`, async ({ request }) => {
    const body = (await request.json()) as SignupRequest;
    return ok<MemberResponse>({
      id: 1,
      loginId: body.loginId,
      name: body.name,
      phoneNumber: body.phoneNumber,
      status: "ACTIVE",
      role: "USER",
    });
  }),

  http.post(`${API_BASE_URL}/auth/login`, async ({ request }) => {
    const body = (await request.json()) as LoginRequest;
    if (!body.loginId || !body.password) {
      return HttpResponse.json(
        {
          code: "LOGIN_FAILED",
          status: "UNAUTHORIZED",
          message: "아이디 또는 비밀번호가 올바르지 않습니다.",
          detail: "Invalid login id or password.",
          data: null,
        },
        { status: 401 },
      );
    }

    mockSessionActive = true;
    mockLoginId = body.loginId;

    return ok<AuthToken>({
      grantType: "Bearer",
      accessToken: "mock-access-token",
      accessTokenExpiresIn: 1800,
    });
  }),

  http.get(`${API_BASE_URL}/members/me`, () =>
    ok<MemberResponse>({
      id: 1,
      loginId: mockLoginId ?? "test1",
      name: mockLoginId?.startsWith("admin") ? "관리자" : "테스터",
      phoneNumber: "01011111111",
      status: "ACTIVE",
      role: mockLoginId?.startsWith("admin") ? "ADMIN" : "USER",
    }),
  ),

  http.post(`${API_BASE_URL}/auth/reissue`, () => {
    if (!mockSessionActive) {
      return HttpResponse.json(
        {
          code: "INVALID_REFRESH_TOKEN",
          status: "UNAUTHORIZED",
          message: "로그인 정보가 만료되었습니다. 다시 로그인해 주세요.",
          detail: "Refresh token is required.",
          data: null,
        },
        { status: 401 },
      );
    }

    return ok<AuthToken>({
      grantType: "Bearer",
      accessToken: "mock-access-token",
      accessTokenExpiresIn: 1800,
    });
  }),

  http.post(`${API_BASE_URL}/auth/logout`, () => {
    mockSessionActive = false;
    return ok(null);
  }),

  http.post(`${API_BASE_URL}/reservations/hold`, async ({ request }) => {
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return fail(401, "UNAUTHORIZED", "로그인이 필요합니다. 다시 로그인한 뒤 시도해 주세요.");
    }

    const body = (await request.json()) as HoldReservationRequest;
    const ids = body.scheduleSeatIds ?? (body.scheduleSeatId ? [body.scheduleSeatId] : []);
    if (ids.length < 1 || ids.length > 10 || new Set(ids).size !== ids.length) {
      return fail(400, "INVALID_SEAT_SELECTION", "좌석은 1석 이상 10석까지 중복 없이 선택해 주세요.");
    }
    if (!SAMPLE_SCHEDULES.some((schedule) => schedule.id === body.scheduleId)) {
      return fail(404, "EVENT_SCHEDULE_NOT_FOUND", "예매할 수 없는 회차입니다.");
    }
    if (scheduleSaleClosed(body.scheduleId)) {
      return fail(409, "EVENT_SCHEDULE_CLOSED", "판매가 마감된 회차입니다. 공연 시작 후에는 예매할 수 없습니다.");
    }
    const seats = ids.map((id) => {
      const scheduleId = Math.floor(id / 1000);
      return SAMPLE_SCHEDULES.some((schedule) => schedule.id === scheduleId)
        ? buildSeats(scheduleId).find((item) => item.id === id)
        : undefined;
    });
    if (seats.some((seat) => !seat)) return fail(404, "SCHEDULE_SEAT_NOT_FOUND", "좌석 정보를 찾을 수 없습니다.");
    if (seats.some((seat) => seat?.scheduleId !== body.scheduleId)) {
      return fail(400, "SCHEDULE_SEAT_MISMATCH", "선택한 회차의 좌석이 아닙니다. 좌석을 다시 선택해 주세요.");
    }
    if (seats.some((seat) => seat?.status !== "AVAILABLE")) {
      return fail(409, "SCHEDULE_SEAT_NOT_AVAILABLE", "이미 선점되었거나 예약된 좌석입니다. 좌석 상태를 다시 확인해 주세요.");
    }

    const holdExpiredAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    const reservation: HoldReservationResponse = {
      id: reservationSequence,
      memberId: 1,
      scheduleId: body.scheduleId,
      scheduleSeatId: ids[0],
      scheduleSeatIds: ids,
      status: "HOLD",
      holdExpiredAt,
    };

    reservationSequence += 1;
    for (const id of ids) {
      heldSeats.set(id, { reservationId: reservation.id, holdExpiredAt });
    }
    reservations.set(reservation.id, { ...reservation });

    return ok(reservation);
  }),

  http.post(`${API_BASE_URL}/payments/toss/ready`, async ({ request }) => {
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return fail(401, "UNAUTHORIZED", "로그인이 필요합니다. 다시 로그인한 뒤 시도해 주세요.");
    }

    const body = (await request.json()) as PaymentReadyRequest;
    const existing = readyPayments.get(body.reservationId);
    if (existing) return ok(existing);
    const reservation = reservations.get(body.reservationId);
    if (!reservation) return fail(404, "RESERVATION_NOT_FOUND", "예약을 찾을 수 없습니다.");
    if (reservation.status === "EXPIRED" || (reservation.status === "HOLD" && new Date(reservation.holdExpiredAt).getTime() <= Date.now())) {
      return fail(409, "RESERVATION_HOLD_EXPIRED", "좌석 선점 시간이 지났습니다. 좌석을 다시 선택해 주세요.");
    }
    if (reservation.status !== "HOLD") {
      return fail(409, "RESERVATION_NOT_PAYABLE", "결제할 수 없는 예약 상태입니다. 내 예약에서 상태를 확인해 주세요.");
    }
    const ids = reservation.scheduleSeatIds ?? [reservation.scheduleSeatId];
    const amount = buildSeats(reservation.scheduleId).filter((seat) => ids.includes(seat.id))
      .reduce((sum, seat) => sum + seat.price, 0);
    // 첫 결제 준비에서만 현재 만료에 5분을 더한다(백엔드와 같은 정책). READY가 이미 있으면 위에서 재사용되어 여기 오지 않는다.
    reservation.holdExpiredAt = new Date(new Date(reservation.holdExpiredAt).getTime() + 5 * 60_000).toISOString();

    const payment: PaymentReadyResponse = {
      paymentId: paymentSequence,
      reservationId: body.reservationId,
      orderId: `reservation-${body.reservationId}-order`,
      amount,
      status: "READY",
      holdExpiredAt: reservation.holdExpiredAt,
      clientKey: TOSS_CLIENT_KEY,
      orderName: `Reservation ${body.reservationId}`,
      successUrl: "http://localhost:3001/payments/toss/success",
      failUrl: "http://localhost:3001/payments/toss/fail",
    };

    paymentSequence += 1;
    readyPayments.set(body.reservationId, payment);
    payments.set(payment.paymentId, {
      paymentId: payment.paymentId,
      reservationId: payment.reservationId,
      orderId: payment.orderId,
      paymentKey: "",
      amount: payment.amount,
      status: "READY",
    });

    return ok(payment);
  }),

  http.post(`${API_BASE_URL}/payments/toss/confirm`, async ({ request }) => {
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return fail(401, "UNAUTHORIZED", "로그인이 필요합니다. 다시 로그인한 뒤 시도해 주세요.");
    }

    const body = (await request.json()) as PaymentConfirmRequest;
    const payment = Array.from(readyPayments.values()).find(
      (item) => item.orderId === body.orderId,
    );

    if (!payment) {
      return fail(404, "PAYMENT_NOT_FOUND", "결제 정보를 찾을 수 없습니다.");
    }

    if (payment.amount !== body.amount) {
      return fail(400, "PAYMENT_AMOUNT_MISMATCH", "결제 금액이 주문 금액과 달라 승인하지 않았습니다.");
    }

    const response: PaymentResponse = {
      paymentId: payment.paymentId,
      reservationId: payment.reservationId,
      orderId: payment.orderId,
      paymentKey: body.paymentKey,
      amount: payment.amount,
      status: "APPROVED",
      provider: "TOSS",
      ...MOCK_CARD,
    };

    const registeredPayment = payments.get(payment.paymentId);
    if (registeredPayment) {
      registeredPayment.status = "APPROVED";
      registeredPayment.paymentKey = body.paymentKey;
    }

    const reservation = reservations.get(payment.reservationId);
    if (reservation) {
      reservation.status = "RESERVED";
      for (const id of reservation.scheduleSeatIds ?? [reservation.scheduleSeatId]) {
        heldSeats.delete(id);
        reservedSeats.add(id);
      }
    }

    return ok(response);
  }),

  http.get(`${API_BASE_URL}/reservations/me`, ({ request }) => {
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return fail(401, "UNAUTHORIZED", "로그인이 필요합니다. 다시 로그인한 뒤 시도해 주세요.");
    }

    deleteExpiredHolds();
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") ?? 0);
    const size = Number(url.searchParams.get("size") ?? 20);

    const items = [...reservations.values()]
      .reverse()
      .map(toReservationSummary);
    return ok(paginate(items, page, size));
  }),

  // 회차별 내 선점(HOLD). 만료된 선점은 제외한다.
  http.get(`${API_BASE_URL}/reservations/me/holds`, ({ request }) => {
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return fail(401, "UNAUTHORIZED", "로그인이 필요합니다. 다시 로그인한 뒤 시도해 주세요.");
    }
    deleteExpiredHolds();
    const scheduleId = Number(new URL(request.url).searchParams.get("scheduleId"));
    const items = [...reservations.values()]
      .filter((reservation) => reservation.status === "HOLD" && reservation.scheduleId === scheduleId)
      .reverse()
      .map(toReservationSummary);
    return ok(items);
  }),

  // 예약 단건 조회. 결제 승인이 202로 온 뒤 RESERVED 전환을 확인하는 폴링이 사용한다.
  http.get(`${API_BASE_URL}/reservations/:id`, ({ request, params }) => {
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return fail(401, "UNAUTHORIZED", "로그인이 필요합니다. 다시 로그인한 뒤 시도해 주세요.");
    }

    deleteExpiredHolds();
    const reservation = reservations.get(Number(params.id));
    if (!reservation) {
      return fail(404, "RESERVATION_NOT_FOUND", "예약을 찾을 수 없습니다.");
    }

    const response: ReservationResponse = { ...reservation };
    return ok(response);
  }),

  http.patch(
    `${API_BASE_URL}/reservations/:id/cancel`,
    ({ request, params }) => {
      const authorization = request.headers.get("Authorization");
      if (!authorization?.startsWith("Bearer ")) {
        return fail(401, "UNAUTHORIZED", "로그인이 필요합니다. 다시 로그인한 뒤 시도해 주세요.");
      }

      const reservation = reservations.get(Number(params.id));
      if (!reservation) {
        return fail(404, "RESERVATION_NOT_FOUND", "예약을 찾을 수 없습니다.");
      }
      if (reservation.status !== "HOLD") {
        return fail(409, "RESERVATION_NOT_CANCELABLE", "이미 만료되었거나 취소할 수 없는 예약입니다.");
      }

      reservation.status = "CANCELED";
      for (const id of reservation.scheduleSeatIds ?? [reservation.scheduleSeatId]) heldSeats.delete(id);

      const response: ReservationResponse = { ...reservation };
      return ok(response);
    },
  ),

  http.get(`${API_BASE_URL}/payments/me`, ({ request }) => {
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return fail(401, "UNAUTHORIZED", "로그인이 필요합니다. 다시 로그인한 뒤 시도해 주세요.");
    }

    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") ?? 0);
    const size = Number(url.searchParams.get("size") ?? 20);

    const items = [...payments.values()].reverse().map(toPaymentSummary);
    return ok(paginate(items, page, size));
  }),

  http.post(`${API_BASE_URL}/payments/toss/refund`, async ({ request }) => {
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return fail(401, "UNAUTHORIZED", "로그인이 필요합니다. 다시 로그인한 뒤 시도해 주세요.");
    }

    const body = (await request.json()) as { reservationId: number };
    const reservation = reservations.get(body.reservationId);
    if (!reservation) {
      return fail(404, "RESERVATION_NOT_FOUND", "예약을 찾을 수 없습니다.");
    }
    if (reservation.status !== "RESERVED") {
      return fail(409, "RESERVATION_NOT_REFUNDABLE", "환불할 수 없는 예약 상태입니다.");
    }

    const payment = [...payments.values()].find(
      (item) =>
        item.reservationId === body.reservationId && item.status === "APPROVED",
    );
    if (!payment) {
      return fail(409, "REFUNDABLE_PAYMENT_NOT_FOUND", "환불할 결제를 찾을 수 없습니다. 내 결제 목록을 새로고침해 주세요.");
    }
    const schedule = SAMPLE_SCHEDULES.find(
      (item) => item.id === reservation.scheduleId,
    );
    if (schedule && new Date(schedule.startsAt).getTime() <= Date.now()) {
      return fail(409, "REFUND_NOT_ALLOWED_AFTER_START", "공연이 시작된 회차는 환불할 수 없습니다.");
    }

    payment.status = "CANCELED";
    reservation.status = "REFUNDED";
    for (const id of reservation.scheduleSeatIds ?? [reservation.scheduleSeatId]) reservedSeats.delete(id);

    const response: PaymentResponse = {
      paymentId: payment.paymentId,
      reservationId: payment.reservationId,
      orderId: payment.orderId,
      paymentKey: payment.paymentKey,
      amount: payment.amount,
      status: "CANCELED",
      provider: "TOSS",
      ...MOCK_CARD,
    };
    return ok(response);
  }),

  http.get(`${API_BASE_URL}/events`, ({ request }) => {
    const url = new URL(request.url);
    const title = (url.searchParams.get("title") ?? "").toLowerCase();
    const page = Number(url.searchParams.get("page") ?? 0);
    const size = Number(url.searchParams.get("size") ?? 20);

    const filtered = SAMPLE_EVENTS.filter((e) =>
      e.title.toLowerCase().includes(title),
    );
    const start = page * size;
    const content = filtered.slice(start, start + size).map(withNextStartsAt);

    return ok({
      content,
      page,
      size,
      totalElements: filtered.length,
      totalPages: Math.max(1, Math.ceil(filtered.length / size)),
      hasNext: start + size < filtered.length,
    });
  }),

  http.get(`${API_BASE_URL}/events/:id`, ({ params }) => {
    const found = SAMPLE_EVENTS.find((e) => e.id === Number(params.id));
    if (!found) {
      return HttpResponse.json(
        {
          code: "EVENT_NOT_FOUND",
          status: "NOT_FOUND",
          message: "이벤트를 찾을 수 없습니다.",
          data: null,
        },
        { status: 404 },
      );
    }
    return ok(withNextStartsAt(found));
  }),

  http.get(`${API_BASE_URL}/events/:id/schedules`, ({ params, request }) => {
    const includeEnded = new URL(request.url).searchParams.get("includeEnded") === "true";
    const schedules = SAMPLE_SCHEDULES.filter(
      (schedule) =>
        schedule.eventId === Number(params.id) &&
        (includeEnded || new Date(schedule.endsAt).getTime() > Date.now()),
    );
    return ok(schedules);
  }),

  http.get(`${API_BASE_URL}/event-schedules/:id`, ({ params }) => {
    const found = SAMPLE_SCHEDULES.find(
      (schedule) => schedule.id === Number(params.id),
    );
    if (!found) {
      return HttpResponse.json(
        {
          code: "EVENT_SCHEDULE_NOT_FOUND",
          status: "NOT_FOUND",
          message: "예매할 수 없는 회차입니다.",
          data: null,
        },
        { status: 404 },
      );
    }
    return ok(found);
  }),

  http.get(`${API_BASE_URL}/admin/event-schedules/:id/seats`, ({ params, request }) => {
    if (!request.headers.get("Authorization")?.startsWith("Bearer ")) {
      return fail(401, "UNAUTHORIZED", "로그인이 필요합니다.");
    }
    const scheduleId = Number(params.id);
    if (!SAMPLE_SCHEDULES.some((schedule) => schedule.id === scheduleId)) {
      return fail(404, "EVENT_SCHEDULE_NOT_FOUND", "관리할 회차를 찾을 수 없습니다.");
    }
    return ok(buildSeats(scheduleId));
  }),

  http.get(`${API_BASE_URL}/event-schedules/:id/seats`, ({ params }) => {
    const scheduleId = Number(params.id);
    if (!SAMPLE_SCHEDULES.some((schedule) => schedule.id === scheduleId)) {
      return fail(404, "EVENT_SCHEDULE_NOT_FOUND", "예매할 수 없는 회차입니다.");
    }
    if (scheduleSaleClosed(scheduleId)) {
      return fail(409, "EVENT_SCHEDULE_CLOSED", "판매가 마감된 회차입니다. 공연 시작 후에는 예매할 수 없습니다.");
    }
    return ok(buildSeats(scheduleId));
  }),

  http.patch(
    `${API_BASE_URL}/admin/event-schedules/:id/sections/:section/price`,
    async ({ request, params }) => {
      if (!request.headers.get("Authorization")?.startsWith("Bearer ")) {
        return fail(401, "UNAUTHORIZED", "로그인이 필요합니다. 다시 로그인한 뒤 시도해 주세요.");
      }

      const scheduleId = Number(params.id);
      const section = String(params.section);
      const { price } = (await request.json()) as { price: number };
      if (!Number.isSafeInteger(price) || price <= 0) {
        return fail(400, "INVALID_REQUEST", "요청 값이 올바르지 않습니다.", "price must be positive");
      }

      const sectionSeats = buildSeats(scheduleId).filter(
        (seat) => seat.section === section,
      );
      if (sectionSeats.length === 0) {
        return fail(404, "SCHEDULE_SEAT_SECTION_NOT_FOUND", "좌석 구역을 찾을 수 없습니다.", "Section not found.");
      }
      const availableSeats = sectionSeats.filter(
        (seat) => seat.status === "AVAILABLE",
      );
      availableSeats.forEach((seat) => seatPriceOverrides.set(seat.id, price));

      return ok({
        scheduleId,
        section,
        price,
        updatedCount: availableSeats.length,
        skippedCount: sectionSeats.length - availableSeats.length,
      });
    },
  ),

  http.patch(
    `${API_BASE_URL}/admin/schedule-seats/:id/price`,
    async ({ request, params }) => {
      if (!request.headers.get("Authorization")?.startsWith("Bearer ")) {
        return fail(401, "UNAUTHORIZED", "로그인이 필요합니다. 다시 로그인한 뒤 시도해 주세요.");
      }

      const scheduleSeatId = Number(params.id);
      const { price } = (await request.json()) as { price: number };
      if (!Number.isSafeInteger(price) || price <= 0) {
        return fail(400, "INVALID_REQUEST", "요청 값이 올바르지 않습니다.", "price must be positive");
      }

      const scheduleId = Math.floor(scheduleSeatId / 1000);
      const seat = buildSeats(scheduleId).find(
        (item) => item.id === scheduleSeatId,
      );
      if (!seat) return fail(404, "SCHEDULE_SEAT_NOT_FOUND", "좌석 정보를 찾을 수 없습니다.");
      if (seat.status !== "AVAILABLE") {
        return fail(
          409,
          "SCHEDULE_SEAT_PRICE_LOCKED",
          "선택 가능 상태의 좌석만 가격을 바꿀 수 있습니다.",
          "Only available schedule seat price can be changed.",
        );
      }

      seatPriceOverrides.set(scheduleSeatId, price);
      return ok({ ...seat, price });
    },
  ),
  // 관리자 대시보드: 결제 복구 조회. 목 환경에는 복구 대상이 없다.
  http.get(`${API_BASE_URL}/admin/payments/recovery/manual-reviews`, () =>
    HttpResponse.json({ code: "200", status: "OK", message: "OK", data: { content: [], page: 0, size: 5, totalElements: 0, totalPages: 0, hasNext: false } }),
  ),
  http.get(`${API_BASE_URL}/admin/payments/recovery/failures`, () =>
    HttpResponse.json({ code: "200", status: "OK", message: "OK", data: { content: [], page: 0, size: 5, totalElements: 0, totalPages: 0, hasNext: false } }),
  ),
];

