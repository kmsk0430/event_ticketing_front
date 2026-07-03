import Link from "next/link";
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

  return (
    <Link
      href={`/events/${event.id}`}
      className="group overflow-hidden rounded-2xl border border-zinc-200 bg-white transition hover:-translate-y-0.5 hover:shadow-lg"
    >
      <div
        className={`relative h-28 bg-gradient-to-br ${gradient} flex items-end p-3`}
      >
        <span className="text-base font-extrabold text-white drop-shadow">
          {event.title}
        </span>
      </div>
      <div className="p-3.5">
        <div className="truncate text-sm font-bold text-zinc-900">
          {event.title}
        </div>
        <div className="mt-0.5 text-xs text-zinc-500">
          Venue #{event.venueId}
        </div>
      </div>
    </Link>
  );
}
