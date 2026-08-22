export type AuthToken = {
  grantType: string;
  accessToken: string;
  accessTokenExpiresIn: number;
};

export type LoginRequest = {
  loginId: string;
  password: string;
  rememberMe: boolean;
};

export type SignupRequest = {
  loginId: string;
  password: string;
  name: string;
  phoneNumber: string;
};

export type MemberRole = "USER" | "ADMIN" | "SUPER_ADMIN";

export type AuthUser = {
  memberId: number;
  loginId: string;
  name: string;
  role: MemberRole;
};

export type MemberStatus = "ACTIVE" | "DELETED";

export type MemberResponse = {
  id: number;
  loginId: string;
  name: string;
  phoneNumber: string;
  status: MemberStatus;
  // 관리자 화면 노출 분기용. 접근 통제의 최종선은 서버 권한 검사다.
  role: MemberRole;
};
