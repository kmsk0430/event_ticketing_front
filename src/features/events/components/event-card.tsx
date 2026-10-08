import Link from "next/link";
import { isEventEnded } from "../sale-state";
import type { EventResponse } from "../types";

const GRADIENTS = [
  "from-indigo-500 to-violet-500",
  "from-sky-500 to-emerald-500",
  "from-rose-500 to-amber-500",
  "from-fuchsia-500 to-indigo-500",
];

export function EventCard({
  event,
  index = 0,
}: {
  event: EventResponse;
  index?: number;
}) {
  const gradient = GRADIENTS[index % GRADIENTS.length];
  const ended = isEventEnded(event);

  return (
    <Link
      href={`/events/${event.id}`}
      aria-label={ended ? `${event.title} (판매 마감)` : event.title}
      className={`group overflow-hidden rounded-2xl border border-zinc-200 bg-white transition hover:-translate-y-0.5 hover:shadow-lg ${ended ? "opacity-70" : ""}`}
    >
      <div
        className={`relative h-28 bg-gradient-to-br ${ended ? "from-zinc-400 to-zinc-500" : gradient} flex items-end p-3`}
      >
        <span className="text-base font-extrabold text-white drop-shadow">
          {event.title}
        </span>
        {ended ? (
          <span className="absolute top-3 right-3 rounded-full bg-black/50 px-2 py-0.5 text-xs font-bold text-white">
            판매 마감
          </span>
        ) : null}
      </div>
      <div className="p-3.5">
        <div className="truncate text-sm font-bold text-zinc-900">
          {event.title}
        </div>
        <div className="mt-0.5 text-xs text-zinc-500">
          {ended
            ? "판매 중인 회차가 없습니다"
            : `다음 회차 ${formatNext(event.nextStartsAt)}`}
        </div>
      </div>
    </Link>
  );
}

function formatNext(value: string | null) {
  if (!value) return "";
  return new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
