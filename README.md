# Event Ticketing Frontend

이벤트 조회, 좌석 선점, 예약 및 Toss 결제 흐름을 제공하는 Next.js 프런트엔드입니다.

## 기술 스택

- Next.js App Router, React, TypeScript
- Tailwind CSS
- TanStack Query
- Zustand
- React Hook Form, Zod
- Toss Payments SDK v2
- Vitest, React Testing Library, MSW
- Playwright

## 개발 환경

Node.js 24 LTS를 기준으로 사용합니다.

```bash
nvm use
npm install
cp .env.example .env.local
npm run dev
```

브라우저에서 `http://localhost:3001`을 엽니다. 백엔드 기본 주소는
`http://localhost:8080/api`입니다.

현재 구현된 주요 화면:

- `/events` — 이벤트 목록, 제목 검색, 페이징
- `/events/1` — 이벤트 상세, 회차 선택, 좌표 기반 SVG 좌석맵
- `/login`, `/signup` — 인증 진입 화면

백엔드 없이 화면을 확인하려면 `.env.local`에서 목업을 켭니다.

```env
NEXT_PUBLIC_API_MOCKING=enabled
```

실제 백엔드를 사용할 때는 아래처럼 둡니다.

```env
NEXT_PUBLIC_API_MOCKING=disabled
```

## 명령어

```bash
npm run dev
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
```

## VS Code

VS Code에서 프로젝트 루트 폴더를 엽니다.

권장 확장:

- ESLint
- Prettier - Code formatter
- Tailwind CSS IntelliSense
- Playwright Test for VSCode
