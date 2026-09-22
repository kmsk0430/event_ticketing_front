export type ApiResponse<T> = {
  code: string;
  status: string;
  // 오류일 때 사용자에게 그대로 보여 줄 한글 문구.
  message: string;
  // 오류일 때 영어 진단 문장. 관리자 화면에서만 함께 보여 준다. 성공 응답과 코드 문구와 같은 경우는 null.
  detail?: string | null;
  data: T;
};

export type PageResponse<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
};
