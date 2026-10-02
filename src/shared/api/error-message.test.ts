import { describe, expect, it } from "vitest";
import { ApiError } from "./api-client";
import {
  DEFAULT_ERROR_MESSAGE,
  getAdminErrorMessage,
  getErrorMessage,
  hasErrorCode,
} from "./error-message";

describe("getErrorMessage", () => {
  it("프론트에 없는 새 코드도 서버 한글 문구 또는 HTTP 기본 문구로 안내한다", () => {
    expect(
      getErrorMessage(new ApiError("새로운 오류 안내입니다.", 409, "NEW_CODE")),
    ).toBe("새로운 오류 안내입니다.");
    expect(
      getErrorMessage(new ApiError("Unknown error", 404, "NEW_CODE")),
    ).toBe("요청한 정보를 찾을 수 없습니다.");
    expect(getErrorMessage(new ApiError("Unknown error", 404))).toBe(
      "요청한 정보를 찾을 수 없습니다.",
    );
  });

  it("도메인 코드의 한글 서버 메시지는 그대로 보여 준다", () => {
    const error = new ApiError(
      "이미 선점되었거나 예약된 좌석입니다.",
      409,
      "SCHEDULE_SEAT_NOT_AVAILABLE",
    );
    expect(getErrorMessage(error)).toBe("이미 선점되었거나 예약된 좌석입니다.");
  });

  it("폴백 코드(CONFLICT)의 영어 진단 문장은 상태 기본 문구로 대체한다", () => {
    const error = new ApiError(
      "Payment confirm result does not match.",
      409,
      "CONFLICT",
    );
    expect(getErrorMessage(error)).toMatch(/처리할 수 없는 요청/);
    expect(getErrorMessage(error)).not.toMatch(/does not match/);
  });

  it("도메인 코드라도 메시지가 영어면(구버전 백엔드) 상태 기본 문구로 대체한다", () => {
    const error = new ApiError(
      "Schedule seat is not available.",
      409,
      "SCHEDULE_SEAT_NOT_AVAILABLE",
    );
    expect(getErrorMessage(error)).toMatch(/처리할 수 없는 요청/);
  });

  it("code가 숫자 문자열인 옛 응답도 상태 기본 문구로 대체한다", () => {
    const error = new ApiError("Reservation not found.", 400, "400");
    expect(getErrorMessage(error)).toBe("요청 값이 올바르지 않습니다.");
  });

  it("byCode 덮어쓰기가 서버 메시지보다 우선한다", () => {
    const error = new ApiError(
      "공연이 시작된 회차는 환불할 수 없습니다.",
      409,
      "REFUND_NOT_ALLOWED_AFTER_START",
    );
    expect(
      getErrorMessage(error, {
        byCode: {
          REFUND_NOT_ALLOWED_AFTER_START: "공연 시작 후에는 환불할 수 없어요.",
        },
      }),
    ).toBe("공연 시작 후에는 환불할 수 없어요.");
  });

  it("byStatus 덮어쓰기는 코드 매핑이 없을 때 적용된다", () => {
    const error = new ApiError(
      "Invalid login id or password.",
      401,
      "UNAUTHORIZED",
    );
    expect(
      getErrorMessage(error, {
        byStatus: { 401: "아이디 또는 비밀번호가 올바르지 않습니다." },
      }),
    ).toBe("아이디 또는 비밀번호가 올바르지 않습니다.");
  });

  it("ApiError가 아닌 오류(네트워크 등)는 원문을 노출하지 않고 fallback을 쓴다", () => {
    expect(getErrorMessage(new TypeError("Failed to fetch"))).toBe(
      DEFAULT_ERROR_MESSAGE,
    );
    expect(
      getErrorMessage(new Error("boom"), {
        fallback: "좌석 선점에 실패했습니다.",
      }),
    ).toBe("좌석 선점에 실패했습니다.");
    expect(getErrorMessage(undefined)).toBe(DEFAULT_ERROR_MESSAGE);
  });

  it("알 수 없는 상태 코드는 fallback으로 떨어진다", () => {
    expect(getErrorMessage(new ApiError("Too many", 429, "CONFLICT"))).toBe(
      DEFAULT_ERROR_MESSAGE,
    );
  });
});

describe("hasErrorCode", () => {
  it("ApiError의 code가 목록에 있을 때만 true", () => {
    const error = new ApiError("x", 409, "RESERVATION_HOLD_EXPIRED");
    expect(
      hasErrorCode(
        error,
        "RESERVATION_HOLD_EXPIRED",
        "SCHEDULE_SEAT_NOT_AVAILABLE",
      ),
    ).toBe(true);
    expect(hasErrorCode(error, "PAYMENT_NOT_FOUND")).toBe(false);
    expect(hasErrorCode(new Error("x"), "RESERVATION_HOLD_EXPIRED")).toBe(
      false,
    );
  });
});

describe("getAdminErrorMessage", () => {
  it("한글 문구 뒤에 영어 진단(detail)을 함께 보여 준다", () => {
    const error = new ApiError(
      "이미 존재하는 공연장 좌석입니다.",
      409,
      "VENUE_SEAT_ALREADY_EXISTS",
      "Venue seat already exists.",
    );
    expect(getAdminErrorMessage(error)).toBe(
      "이미 존재하는 공연장 좌석입니다. (Venue seat already exists.)",
    );
  });

  it("폴백 코드는 상태 기본 문구에 detail을 붙인다", () => {
    const error = new ApiError(
      "현재 상태에서는 처리할 수 없는 요청입니다.",
      409,
      "CONFLICT",
      "Only manual review required payment can be compared.",
    );
    expect(getAdminErrorMessage(error)).toMatch(
      /처리할 수 없는 요청.*\(Only manual review required payment can be compared\.\)$/,
    );
  });

  it("detail이 없는 구버전 영어 응답은 원문을 진단 문장으로 쓴다", () => {
    const error = new ApiError("Venue not found.", 400, "400");
    expect(getAdminErrorMessage(error)).toBe(
      "요청 값이 올바르지 않습니다. (Venue not found.)",
    );
  });

  it("detail이 없으면 사용자 문구만 보여 준다", () => {
    const error = new ApiError(
      "공연장을 찾을 수 없습니다.",
      400,
      "VENUE_NOT_FOUND",
      null,
    );
    expect(getAdminErrorMessage(error)).toBe("공연장을 찾을 수 없습니다.");
    expect(getAdminErrorMessage(new Error("boom"), { fallback: "실패" })).toBe(
      "실패",
    );
  });
});
