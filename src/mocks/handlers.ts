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
import type { SeatResponse } from "@/features/seats/types";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080/api";

// 개발용 샘플 이벤트 (백엔드 없이도 화면 확인). 실제론 백엔드 GET /events 응답.
const SAMPLE_EVENTS: EventResponse[] = [
  { id: 1, venueId: 5, title: "Spring Concert" },
  { id: 2, venueId: 3, title: "Jazz Night" },
  { id: 3, venueId: 1, title: "Rock Festival" },
  { id: 4, venueId: 7, title: "Musical: Aria" },
  { id: 5, venueId: 2, title: "Classical Gala" },
  { id: 6, venueId: 4, title: "Indie Live" },
  { id: 7, venueId: 6, title: "K-Pop Stage" },
  { id: 8, venueId: 8, title: "Opera: Carmen" },
  { id: 9, venueId: 9, title: "Hip-hop Cypher" },
  { id: 10, venueId: 10, title: "Acoustic Evening" },
];

const SAMPLE_SCHEDULES: EventScheduleResponse[] = SAMPLE_EVENTS.flatMap(
  (event, index) => {
    const baseDate = new Date("2026-08-01T10:00:00.000Z");
    baseDate.setDate(baseDate.getDate() + index);

    return [0, 1, 2].map((offset) => {
      const startsAt = new Date(baseDate);
      startsAt.setHours(10 + offset * 4);
      return {
        id: event.id * 100 + offset + 1,
        eventId: event.id,
        startsAt: startsAt.toISOString(),
      };
    });
  },
);

function buildSeats(scheduleId: number): SeatResponse[] {
  const rows = ["A", "B", "C", "D", "E", "F"];
  const sections = ["L", "C", "R"];

  return rows.flatMap((rowName, rowIndex) =>
    sections.flatMap((section, sectionIndex) =>
      Array.from({ length: 8 }).map((_, seatIndex) => {
        const id =
          scheduleId * 1000 + rowIndex * 100 + sectionIndex * 10 + seatIndex + 1;
        const statusSeed = rowIndex * 13 + sectionIndex * 7 + seatIndex;
        const status =
          statusSeed % 17 === 0
            ? "RESERVED"
            : statusSeed % 11 === 0
              ? "HOLD"
              : "AVAILABLE";

        return {
          id,
          scheduleId,
          x: 54 + sectionIndex * 270 + seatIndex * 30,
          y: 74 + rowIndex * 36,
          section,
          rowName,
          seatNumber: seatIndex + 1,
          seatType: rowIndex <= 1 && section === "C" ? "VIP" : "NORMAL",
          status,
        };
      }),
    ),
  );
}

function ok<T>(data: T) {
  return HttpResponse.json({ code: "200", status: "OK", message: "OK", data });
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
    });
  }),

  http.post(`${API_BASE_URL}/auth/login`, async ({ request }) => {
    const body = (await request.json()) as LoginRequest;
    if (!body.loginId || !body.password) {
      return HttpResponse.json(
        {
          code: "401",
          status: "UNAUTHORIZED",
          message: "Invalid login id or password.",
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

  http.post(`${API_BASE_URL}/auth/reissue`, () =>
    HttpResponse.json(
      {
        code: "401",
        status: "UNAUTHORIZED",
        message: "Refresh token is required.",
        data: null,
      },
      { status: 401 },
    ),
  ),

  http.post(`${API_BASE_URL}/auth/logout`, () => ok(null)),

  http.get(`${API_BASE_URL}/events`, ({ request }) => {
    const url = new URL(request.url);
    const title = (url.searchParams.get("title") ?? "").toLowerCase();
    const page = Number(url.searchParams.get("page") ?? 0);
    const size = Number(url.searchParams.get("size") ?? 20);

    const filtered = SAMPLE_EVENTS.filter((e) =>
      e.title.toLowerCase().includes(title),
    );
    const start = page * size;
    const content = filtered.slice(start, start + size);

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
          code: "400",
          status: "BAD_REQUEST",
          message: "Event not found.",
          data: null,
        },
        { status: 400 },
      );
    }
    return ok(found);
  }),

  http.get(`${API_BASE_URL}/events/:id/schedules`, ({ params }) => {
    const schedules = SAMPLE_SCHEDULES.filter(
      (schedule) => schedule.eventId === Number(params.id),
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
          code: "400",
          status: "BAD_REQUEST",
          message: "Schedule not found.",
          data: null,
        },
        { status: 400 },
      );
    }
    return ok(found);
  }),

  http.get(`${API_BASE_URL}/event-schedules/:id/seats`, ({ params }) =>
    ok(buildSeats(Number(params.id))),
  ),
];
