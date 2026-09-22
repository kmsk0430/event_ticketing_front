import { ApiError } from "./api-client";

// 백엔드 GlobalExceptionHandler가 도메인 코드 없이 내려보내는 폴백 코드.
// 이 코드들의 message는 영어 진단 문장이라 사용자에게 그대로 보이면 안 된다.
const GENERIC_CODES = new Set([
  "INVALID_REQUEST",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "INTERNAL_ERROR",
]);

const STATUS_MESSAGES: Record<number, string> = {
  400: "요청 값이 올바르지 않습니다.",
  401: "로그인이 필요합니다. 다시 로그인한 뒤 시도해 주세요.",
  403: "이 작업을 수행할 권한이 없습니다.",
  404: "요청한 정보를 찾을 수 없습니다.",
  409: "현재 상태에서는 처리할 수 없는 요청입니다. 화면을 새로고침한 뒤 다시 확인해 주세요.",
  500: "서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
};

export const DEFAULT_ERROR_MESSAGE =
  "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.";

export type ErrorMessageOptions = {
  // 화면 맥락에 맞게 특정 코드의 문구를 덮어쓴다. 예: 좌석맵에서 SCHEDULE_SEAT_NOT_AVAILABLE.
  byCode?: Record<string, string>;
  // 코드 매핑이 없을 때 HTTP 상태별 문구를 덮어쓴다. 예: 로그인 폼의 401.
  byStatus?: Record<number, string>;
  // ApiError가 아니거나(네트워크 오류 등) 상태 문구도 없을 때 쓰는 문구.
  fallback?: string;
};

/**
 * 오류 객체를 사용자에게 보여 줄 한글 문구로 바꾼다.
 *
 * 우선순위: byCode → byStatus → 서버가 내려준 도메인 코드의 한글 message → HTTP 상태 기본 문구 → fallback.
 * 서버 message는 도메인 코드(ErrorCode)가 있고 한글일 때만 그대로 쓴다. 폴백 코드(CONFLICT 등)의 영어 진단
 * 문장이나 네트워크 오류 원문은 노출하지 않는다.
 */
export function getErrorMessage(
  error: unknown,
  options: ErrorMessageOptions = {},
): string {
  const fallback = options.fallback ?? DEFAULT_ERROR_MESSAGE;
  if (!(error instanceof ApiError)) return fallback;

  const code = error.code;
  if (code && options.byCode?.[code]) return options.byCode[code];
  if (options.byStatus?.[error.status]) return options.byStatus[error.status];
  if (code && !GENERIC_CODES.has(code) && hasKorean(error.message)) {
    return error.message;
  }
  return STATUS_MESSAGES[error.status] ?? fallback;
}

export function hasErrorCode(error: unknown, ...codes: string[]) {
  return (
    error instanceof ApiError &&
    error.code !== undefined &&
    codes.includes(error.code)
  );
}

function hasKorean(text: string) {
  return /[가-힣]/.test(text);
}

/**
 * 관리자 화면용. 사용자 문구 뒤에 서버의 영어 진단 문장(detail)을 함께 붙여 운영자가 원인을 바로 볼 수 있게 한다.
 * detail이 없고 서버 message가 영어(구버전 백엔드)면 그 원문을 진단 문장으로 쓴다.
 */
export function getAdminErrorMessage(
  error: unknown,
  options: ErrorMessageOptions = {},
): string {
  const base = getErrorMessage(error, options);
  if (!(error instanceof ApiError)) return base;

  const diagnostic =
    error.detail ?? (hasKorean(error.message) ? null : error.message);
  if (!diagnostic || diagnostic === base) return base;
  return `${base} (${diagnostic})`;
}
