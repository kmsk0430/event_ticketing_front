import { apiClient } from "@/shared/api/api-client";
import { authedClient } from "@/shared/api/authed-client";
import type {
  AuthToken,
  LoginRequest,
  MemberResponse,
  SignupRequest,
} from "@/features/auth/types";

export function login(body: LoginRequest) {
  return apiClient<AuthToken>("/auth/login", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function signup(body: SignupRequest) {
  return apiClient<MemberResponse>("/members", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function getMyInfo() {
  return authedClient<MemberResponse>("/members/me");
}

export function logout() {
  return authedClient<void>("/auth/logout", { method: "POST" });
}
