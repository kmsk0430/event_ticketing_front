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

export type AuthUser = {
  memberId: number;
  loginId: string;
};

export type MemberStatus = "ACTIVE" | "DELETED";

export type MemberResponse = {
  id: number;
  loginId: string;
  name: string;
  phoneNumber: string;
  status: MemberStatus;
};
