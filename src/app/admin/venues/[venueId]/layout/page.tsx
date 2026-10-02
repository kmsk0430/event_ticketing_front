import { VenueLayoutClient } from "./venue-layout-client";

export default async function VenueLayoutPage({
  params,
}: {
  params: Promise<{ venueId: string }>;
}) {
  const { venueId } = await params;
  return <VenueLayoutClient venueId={Number(venueId)} />;
}
