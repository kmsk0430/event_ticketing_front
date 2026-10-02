"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import * as api from "@/features/admin-catalog/api";
import { getAdminErrorMessage } from "@/shared/api/error-message";
import {
  useAdminEvents,
  useAdminSchedules,
  useAdminVenues,
  useAdminVenueSeats,
  useCatalogMutation,
} from "@/features/admin-catalog/queries";
import {
  type AdminEvent,
  type AdminSchedule,
  type AdminVenue,
  type AdminVenueSeat,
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
  const activeEvent = events.find((event) => event.id === activeEventId);
  // 회차 생성 안내용. 현재 보고 있는 공연장의 좌석만 알고 있으므로 다른 공연장은 안내를 생략한다.
  const seatsByVenue: Record<number, number> =
    activeVenueId != null && seatsQuery.data
      ? {
          [activeVenueId]: seatsQuery.data.filter((seat) => seat.active).length,
        }
      : {};

  return (
    <main className="space-y-10">
      <header>
        <h1 className="text-xl font-semibold text-zinc-950">상품 관리</h1>
        <p className="mt-2 text-sm text-zinc-500">
          공연장과 좌석, 이벤트와 회차를 만들고 수정하거나 비활성화합니다.
          비활성 데이터는 기록 보존을 위해 삭제되지 않습니다.
        </p>
      </header>

      <CatalogSection
        title="공연장"
        loading={venuesQuery.isPending}
        error={venuesQuery.error}
      >
        <VenueCreateForm />
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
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
        {activeVenueId != null ? (
          <VenueSeatSummary
            venueId={activeVenueId}
            seats={seatsQuery.data ?? []}
            loading={seatsQuery.isPending}
          />
        ) : null}
      </CatalogSection>

      <CatalogSection
        title="이벤트와 회차"
        loading={eventsQuery.isPending}
        error={eventsQuery.error}
      >
        <EventCreateForm venues={venues} />
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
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
        {activeEventId != null ? (
          <ScheduleCreateForm
            eventId={activeEventId}
            activeSeatCount={
              activeEvent ? (seatsByVenue[activeEvent.venueId] ?? null) : null
            }
          />
        ) : null}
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

// 좌석은 개별 폼으로 고치지 않는다. 구역별 집계만 보여 주고 배치 편집기로 보낸다.
function VenueSeatSummary({
  venueId,
  seats,
  loading,
}: {
  venueId: number;
  seats: AdminVenueSeat[];
  loading: boolean;
}) {
  const bySection = new Map<string, { total: number; active: number }>();
  for (const seat of seats) {
    const entry = bySection.get(seat.section) ?? { total: 0, active: 0 };
    entry.total += 1;
    if (seat.active) entry.active += 1;
    bySection.set(seat.section, entry);
  }
  const rows = [...bySection.entries()].sort(([a], [b]) => a.localeCompare(b));
  return (
    <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-zinc-900">
            좌석 {seats.filter((seat) => seat.active).length}석
            {seats.length !== seats.filter((seat) => seat.active).length
              ? ` (비활성 ${seats.length - seats.filter((seat) => seat.active).length}석)`
              : ""}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            좌석 추가·이동·등급 변경은 배치 편집기에서 캔버스로 합니다.
          </p>
        </div>
        <Link
          href={`/admin/venues/${venueId}/layout`}
          className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-bold text-white hover:bg-indigo-700"
        >
          배치 편집기 열기
        </Link>
      </div>
      {loading ? (
        <p className="mt-3 text-xs text-zinc-400">불러오는 중…</p>
      ) : rows.length === 0 ? (
        <p className="mt-3 text-xs text-zinc-500">
          등록된 좌석이 없습니다. 배치 편집기에서 템플릿으로 구역을 만들어 보세요.
        </p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2 text-xs">
          {rows.map(([section, counts]) => (
            <li key={section} className="rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-700">
              <span className="font-bold">{section}</span> {counts.active}
              {counts.total !== counts.active ? `/${counts.total}` : ""}석
            </li>
          ))}
        </ul>
      )}
    </div>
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

function VenueCreateForm() {
  const create = useCatalogMutation((body: { name: string; address: string }) =>
    api.createVenue(body),
  );
  return (
    <CreateForm
      title="새 공연장"
      submitLabel="공연장 만들기"
      busy={create.isPending}
      error={create.error}
      success={
        create.data ? `"${create.data.name}" 공연장을 만들었습니다.` : null
      }
      onSubmit={(form) =>
        create.mutate(
          { name: field(form, "name"), address: field(form, "address") },
          { onSuccess: () => form.reset() },
        )
      }
    >
      <TextInput name="name" label="이름" />
      <TextInput name="address" label="주소" />
    </CreateForm>
  );
}

function EventCreateForm({ venues }: { venues: AdminVenue[] }) {
  const create = useCatalogMutation(
    (body: { venueId: number; title: string }) => api.createEvent(body),
  );
  const activeVenues = venues.filter((venue) => venue.active);
  return (
    <CreateForm
      title="새 이벤트"
      submitLabel="이벤트 만들기"
      busy={create.isPending || activeVenues.length === 0}
      error={create.error}
      success={
        create.data ? `"${create.data.title}" 이벤트를 만들었습니다.` : null
      }
      onSubmit={(form) =>
        create.mutate(
          {
            title: field(form, "title"),
            venueId: numberField(form, "venueId"),
          },
          { onSuccess: () => form.reset() },
        )
      }
    >
      <TextInput name="title" label="제목" />
      <label className="text-xs font-semibold text-zinc-600">
        공연장
        <select name="venueId" className={inputClass} required>
          {activeVenues.map((venue) => (
            <option key={venue.id} value={venue.id}>
              {venue.name}
            </option>
          ))}
        </select>
        {activeVenues.length === 0 ? (
          <span className="mt-1 block text-rose-600">
            활성 공연장이 없습니다. 공연장을 먼저 만들어 주세요.
          </span>
        ) : null}
      </label>
    </CreateForm>
  );
}

function ScheduleCreateForm({
  eventId,
  activeSeatCount,
}: {
  eventId: number;
  activeSeatCount: number | null;
}) {
  const create = useCatalogMutation(
    (body: { startsAt: string; endsAt: string; defaultPrice: number }) =>
      api.createSchedule({ eventId, ...body }),
  );
  return (
    <CreateForm
      title="새 회차"
      description={
        activeSeatCount == null
          ? "회차를 만들면 공연장의 현재 활성 좌석이 이 회차의 좌석으로 복사됩니다."
          : `회차를 만들면 공연장의 현재 활성 좌석 ${activeSeatCount}석이 이 회차의 좌석으로 복사됩니다.`
      }
      submitLabel="회차 만들기"
      busy={create.isPending}
      error={create.error}
      success={create.data ? `회차 #${create.data.id}를 만들었습니다.` : null}
      compact
      onSubmit={(form) =>
        create.mutate(
          {
            startsAt: localDateTime(field(form, "startsAt")),
            endsAt: localDateTime(field(form, "endsAt")),
            defaultPrice: numberField(form, "defaultPrice"),
          },
          { onSuccess: () => form.reset() },
        )
      }
    >
      <TextInput name="startsAt" label="시작" type="datetime-local" />
      <TextInput name="endsAt" label="종료" type="datetime-local" />
      <TextInput
        name="defaultPrice"
        label="기본 가격(원)"
        type="number"
        min={1}
        defaultValue="10000"
      />
    </CreateForm>
  );
}

function CreateForm({
  title,
  description,
  submitLabel,
  children,
  busy,
  error,
  success,
  onSubmit,
  compact = false,
}: {
  title: string;
  description?: string;
  submitLabel: string;
  children: React.ReactNode;
  busy: boolean;
  error: unknown;
  success: string | null;
  onSubmit: (form: HTMLFormElement) => void;
  compact?: boolean;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(event.currentTarget);
  };
  return (
    <form
      onSubmit={submit}
      className="mt-4 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/40 p-4"
    >
      <h3 className="text-sm font-bold text-zinc-900">{title}</h3>
      {description ? (
        <p className="mt-1 text-xs text-zinc-500">{description}</p>
      ) : null}
      <div
        className={`mt-3 grid gap-3 ${compact ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-2"}`}
      >
        {children}
      </div>
      {error ? (
        <p className="mt-2 text-xs text-rose-600">{message(error)}</p>
      ) : success ? (
        <p className="mt-2 text-xs text-emerald-700">{success}</p>
      ) : null}
      <div className="mt-3 flex justify-end">
        <button type="submit" disabled={busy} className={buttonClass}>
          {submitLabel}
        </button>
      </div>
    </form>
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
  return getAdminErrorMessage(error, {
    fallback: "요청을 처리하지 못했습니다.",
  });
}
const inputClass =
  "mt-1 block w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500";
const buttonClass =
  "rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40";
const dangerClass =
  "rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600 disabled:opacity-40";
