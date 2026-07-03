import { EventDetailClient } from "./event-detail-client";

// Next 16: params는 Promise라 await 한다.
export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const numericEventId = Number(eventId);

  return <EventDetailClient eventId={numericEventId} />;
}
