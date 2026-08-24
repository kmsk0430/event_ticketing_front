"use client";

import { useState, type FormEvent } from "react";
import * as api from "@/features/admin-catalog/api";
import {
  useAdminEvents,
  useAdminSchedules,
  useAdminVenues,
  useAdminVenueSeats,
  useCatalogMutation,
} from "@/features/admin-catalog/queries";
import type {
  AdminEvent,
  AdminSchedule,
  AdminVenue,
  AdminVenueSeat,
  VenueSeatType,
} from "@/features/admin-catalog/types";

export function AdminCatalogClient() {
  const venuesQuery = useAdminVenues();
  const eventsQuery = useAdminEvents();
  const venues = venuesQuery.data ?? [];
  const events = eventsQuery.data ?? [];
  const [venueId, setVenueId] = useState<number | null>(null);
  const [eventId, setEventId] = useState<number | null>(null);
  const activeVenueId = venues.some((venue) => venue.id === venueId)
    ? venueId
    : (venues[0]?.id ?? null);
  const activeEventId = events.some((event) => event.id === eventId)
    ? eventId
    : (events[0]?.id ?? null);
  const seatsQuery = useAdminVenueSeats(activeVenueId);
  const schedulesQuery = useAdminSchedules(activeEventId);

  return (
    <main className="space-y-10">
      <header>
        <h1 className="text-xl font-semibold text-zinc-950">상품 관리</h1>
        <p className="mt-2 text-sm text-zinc-500">
          공연장과 좌석, 이벤트와 회차를 수정하거나 비활성화합니다. 비활성
          데이터는 기록 보존을 위해 삭제되지 않습니다.
        </p>
      </header>

      <CatalogSection
        title="공연장"
        loading={venuesQuery.isPending}
        error={venuesQuery.error}
      >
        <div className="grid gap-3 lg:grid-cols-2">
          {venues.map((venue) => (
            <VenueEditor key={venue.id} venue={venue} />
          ))}
        </div>
        <Selector
          label="좌석을 볼 공연장"
          value={activeVenueId}
          items={venues}
          onChange={setVenueId}
        />
        <div className="mt-3 space-y-2">
          {(seatsQuery.data ?? []).map((seat) => (
            <SeatEditor key={seat.id} seat={seat} />
          ))}
          {!seatsQuery.isPending && (seatsQuery.data ?? []).length === 0 && (
            <Empty text="등록된 좌석이 없습니다." />
          )}
        </div>
      </CatalogSection>

      <CatalogSection
        title="이벤트와 회차"
        loading={eventsQuery.isPending}
        error={eventsQuery.error}
      >
        <div className="grid gap-3 lg:grid-cols-2">
          {events.map((event) => (
            <EventEditor key={event.id} event={event} venues={venues} />
          ))}
        </div>
        <Selector
          label="회차를 볼 이벤트"
          value={activeEventId}
          items={events.map(({ id, title, active }) => ({
            id,
            name: title,
            active,
          }))}
          onChange={setEventId}
        />
        <div className="mt-3 space-y-2">
          {(schedulesQuery.data ?? []).map((schedule) => (
            <ScheduleEditor key={schedule.id} schedule={schedule} />
          ))}
          {!schedulesQuery.isPending &&
            (schedulesQuery.data ?? []).length === 0 && (
              <Empty text="등록된 회차가 없습니다." />
            )}
        </div>
      </CatalogSection>
    </main>
  );
}

function VenueEditor({ venue }: { venue: AdminVenue }) {
  const update = useCatalogMutation((body: { name: string; address: string }) =>
    api.updateVenue(venue.id, body),
  );
  const deactivate = useCatalogMutation(() => api.deactivateVenue(venue.id));
  return (
    <EditorForm
      active={venue.active}
      busy={update.isPending || deactivate.isPending}
      error={update.error ?? deactivate.error}
      onDeactivate={() => deactivate.mutate(undefined)}
      onSubmit={(form) =>
        update.mutate({
          name: field(form, "name"),
          address: field(form, "address"),
        })
      }
    >
      <TextInput name="name" label="이름" defaultValue={venue.name} />
      <TextInput
        name="address"
        label="주소"
        defaultValue={venue.address ?? ""}
      />
    </EditorForm>
  );
}

function SeatEditor({ seat }: { seat: AdminVenueSeat }) {
  const update = useCatalogMutation(
    (body: Parameters<typeof api.updateVenueSeat>[2]) =>
      api.updateVenueSeat(seat.venueId, seat.id, body),
  );
  const deactivate = useCatalogMutation(() =>
    api.deactivateVenueSeat(seat.venueId, seat.id),
  );
  return (
    <EditorForm
      compact
      active={seat.active}
      busy={update.isPending || deactivate.isPending}
      error={update.error ?? deactivate.error}
      onDeactivate={() => deactivate.mutate(undefined)}
      onSubmit={(form) =>
        update.mutate({
          section: field(form, "section"),
          rowName: field(form, "rowName"),
          seatNumber: field(form, "seatNumber"),
          x: numberField(form, "x"),
          y: numberField(form, "y"),
          seatType: field(form, "seatType") as VenueSeatType,
        })
      }
    >
      <TextInput name="section" label="구역" defaultValue={seat.section} />
      <TextInput name="rowName" label="열" defaultValue={seat.rowName} />
      <TextInput
        name="seatNumber"
        label="번호"
        defaultValue={seat.seatNumber}
      />
      <TextInput
        name="x"
        label="X"
        type="number"
        defaultValue={String(seat.x)}
      />
      <TextInput
        name="y"
        label="Y"
        type="number"
        defaultValue={String(seat.y)}
      />
      <label className="text-xs font-semibold text-zinc-600">
        등급
        <select
          name="seatType"
          defaultValue={seat.seatType}
          className={inputClass}
        >
          {["VIP", "R", "S", "A", "NORMAL"].map((type) => (
            <option key={type}>{type}</option>
          ))}
        </select>
      </label>
    </EditorForm>
  );
}

function EventEditor({
  event,
  venues,
}: {
  event: AdminEvent;
  venues: AdminVenue[];
}) {
  const update = useCatalogMutation(
    (body: { venueId: number; title: string }) =>
      api.updateEvent(event.id, body),
  );
  const deactivate = useCatalogMutation(() => api.deactivateEvent(event.id));
  return (
    <EditorForm
      active={event.active}
      busy={update.isPending || deactivate.isPending}
      error={update.error ?? deactivate.error}
      onDeactivate={() => deactivate.mutate(undefined)}
      onSubmit={(form) =>
        update.mutate({
          title: field(form, "title"),
          venueId: numberField(form, "venueId"),
        })
      }
    >
      <TextInput name="title" label="제목" defaultValue={event.title} />
      <label className="text-xs font-semibold text-zinc-600">
        공연장
        <select
          name="venueId"
          defaultValue={event.venueId}
          className={inputClass}
        >
          {venues.map((venue) => (
            <option key={venue.id} value={venue.id} disabled={!venue.active}>
              {venue.name}
              {venue.active ? "" : " (비활성)"}
            </option>
          ))}
        </select>
      </label>
    </EditorForm>
  );
}

function ScheduleEditor({ schedule }: { schedule: AdminSchedule }) {
  const update = useCatalogMutation(
    (body: { startsAt: string; endsAt: string }) =>
      api.updateSchedule(schedule.id, body),
  );
  const deactivate = useCatalogMutation(() =>
    api.deactivateSchedule(schedule.id),
  );
  return (
    <EditorForm
      compact
      active={schedule.active}
      busy={update.isPending || deactivate.isPending}
      error={update.error ?? deactivate.error}
      onDeactivate={() => deactivate.mutate(undefined)}
      onSubmit={(form) =>
        update.mutate({
          startsAt: localDateTime(field(form, "startsAt")),
          endsAt: localDateTime(field(form, "endsAt")),
        })
      }
    >
      <TextInput
        name="startsAt"
        label="시작"
        type="datetime-local"
        defaultValue={toInputDate(schedule.startsAt)}
      />
      <TextInput
        name="endsAt"
        label="종료"
        type="datetime-local"
        defaultValue={toInputDate(schedule.endsAt)}
      />
    </EditorForm>
  );
}

function EditorForm({
  children,
  active,
  busy,
  error,
  onSubmit,
  onDeactivate,
  compact = false,
}: {
  children: React.ReactNode;
  active: boolean;
  busy: boolean;
  error: unknown;
  onSubmit: (form: HTMLFormElement) => void;
  onDeactivate: () => void;
  compact?: boolean;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(event.currentTarget);
  };
  return (
    <form
      onSubmit={submit}
      className={`rounded-xl border p-4 ${active ? "border-zinc-200 bg-white" : "border-zinc-200 bg-zinc-100 opacity-70"}`}
    >
      <div
        className={`grid gap-3 ${compact ? "sm:grid-cols-3 xl:grid-cols-6" : "sm:grid-cols-2"}`}
      >
        {children}
      </div>
      {error ? (
        <p className="mt-2 text-xs text-rose-600">{message(error)}</p>
      ) : null}
      <div className="mt-3 flex items-center justify-between">
        <span
          className={`text-xs font-bold ${active ? "text-emerald-600" : "text-zinc-500"}`}
        >
          {active ? "활성" : "비활성"}
        </span>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={busy || !active}
            className={buttonClass}
          >
            저장
          </button>
          <button
            type="button"
            disabled={busy || !active}
            onClick={onDeactivate}
            className={dangerClass}
          >
            비활성화
          </button>
        </div>
      </div>
    </form>
  );
}

function TextInput({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="text-xs font-semibold text-zinc-600">
      {label}
      <input
        {...props}
        required={props.name !== "address"}
        className={inputClass}
      />
    </label>
  );
}
function Selector({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: number | null;
  items: { id: number; name: string; active: boolean }[];
  onChange: (id: number) => void;
}) {
  if (items.length === 0) return <Empty text="등록된 항목이 없습니다." />;
  return (
    <label className="mt-6 block text-sm font-bold text-zinc-900">
      {label}
      <select
        value={value ?? ""}
        onChange={(event) => onChange(Number(event.target.value))}
        className={inputClass}
      >
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
            {item.active ? "" : " (비활성)"}
          </option>
        ))}
      </select>
    </label>
  );
}
function CatalogSection({
  title,
  loading,
  error,
  children,
}: {
  title: string;
  loading: boolean;
  error: unknown;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="text-base font-bold text-zinc-950">{title}</h2>
      {loading ? (
        <p className="mt-3 text-sm text-zinc-500">불러오는 중…</p>
      ) : error ? (
        <p className="mt-3 text-sm text-rose-600">{message(error)}</p>
      ) : (
        <div className="mt-4">{children}</div>
      )}
    </section>
  );
}
function Empty({ text }: { text: string }) {
  return (
    <p className="rounded-lg border border-dashed border-zinc-300 p-4 text-sm text-zinc-500">
      {text}
    </p>
  );
}
function field(form: HTMLFormElement, name: string) {
  return String(new FormData(form).get(name) ?? "").trim();
}
function numberField(form: HTMLFormElement, name: string) {
  return Number(field(form, name));
}
function localDateTime(value: string) {
  return value.length === 16 ? `${value}:00` : value;
}
function toInputDate(value: string) {
  return value.slice(0, 16);
}
function message(error: unknown) {
  return error instanceof Error ? error.message : "요청을 처리하지 못했습니다.";
}
const inputClass =
  "mt-1 block w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500";
const buttonClass =
  "rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40";
const dangerClass =
  "rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600 disabled:opacity-40";
