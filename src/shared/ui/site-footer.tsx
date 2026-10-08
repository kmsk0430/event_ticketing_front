import { PageContainer } from "@/shared/ui/page-container";

export function SiteFooter() {
  return (
    <footer className="mt-auto shrink-0 border-t border-zinc-200 bg-white/70">
      <PageContainer className="space-y-3 py-10 text-xs leading-relaxed text-zinc-500 sm:py-12">
        <p className="text-sm font-extrabold tracking-tight text-zinc-700">
          EVENT<span className="text-indigo-600">TICKETING</span>
        </p>
        <p>좋아하는 공연과 이벤트를 찾고, 원하는 좌석을 예약하세요.</p>
        <p>
          © {new Date().getFullYear()} Event Ticketing. All rights reserved.
        </p>
      </PageContainer>
    </footer>
  );
}
