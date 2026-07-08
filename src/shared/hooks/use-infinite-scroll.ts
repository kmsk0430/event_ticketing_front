import { useEffect, useRef } from "react";

type Options = {
  // 다음 페이지가 있고, 지금 로딩 중이 아닐 때만 관찰한다.
  hasMore: boolean;
  isLoading: boolean;
  onLoadMore: () => void;
};

// 바닥 근처의 sentinel 요소가 뷰포트에 들어오면 다음 페이지를 불러온다.
// 반환한 ref를 리스트 끝의 빈 요소에 붙여 사용한다.
export function useInfiniteScroll<T extends HTMLElement = HTMLDivElement>({
  hasMore,
  isLoading,
  onLoadMore,
}: Options) {
  const sentinelRef = useRef<T | null>(null);
  // onLoadMore가 매 렌더 새로 만들어져도 옵저버를 재생성하지 않도록 최신값만 참조한다.
  const onLoadMoreRef = useRef(onLoadMore);
  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);

  useEffect(() => {
    const element = sentinelRef.current;
    if (!element || !hasMore || isLoading) return;

    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) {
        onLoadMoreRef.current();
      }
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [hasMore, isLoading]);

  return sentinelRef;
}
