"use client";

import Link from "next/link";
import { Fragment, useId, useState, type FormEvent } from "react";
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
  const [venueSearch, setVenueSearch] = useState("");
  const [eventSearch, setEventSearch] = useState("");
  const [activeVenuesOnly, setActiveVenuesOnly] = useState(true);
  const [activeEventsOnly, setActiveEventsOnly] = useState(true);
  const [venueId, setVenueId] = useState<number | null>(null);
  const [eventId, setEventId] = useState<number | null>(null);
  const [editing, setEditing] = useState<{
    kind: "venue" | "event" | "schedule";
    id: number;
  } | null>(null);
  const visibleVenues = venues
    .filter(
      (venue) =>
        (!activeVenuesOnly || venue.active) && matches(venue.name, venueSearch),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "ko") || a.id - b.id);
  const visibleEvents = events
    .filter(
      (event) =>
        (!activeEventsOnly || event.active) &&
        matches(event.title, eventSearch),
    )
    .sort((a, b) => a.title.localeCompare(b.title, "ko") || a.id - b.id);
  const selectedVenueId = visibleVenues.some((venue) => venue.id === venueId)
    ? venueId
    : null;
  const selectedEvent = visibleEvents.find((event) => event.id === eventId);
  const seatsQuery = useAdminVenueSeats(selectedVenueId);
  // 회차 생성 안내는 선택한 이벤트의 공연장을 조회한다. 공연장 목록의 선택과 무관하다.
  const eventSeatsQuery = useAdminVenueSeats(selectedEvent?.venueId ?? null);
  const schedulesQuery = useAdminSchedules(selectedEvent?.id ?? null);
  const toggleEdit = (kind: "venue" | "event" | "schedule", id: number) =>
    setEditing((current) =>
      current?.kind === kind && current.id === id ? null : { kind, id },
    );

  return (
    <main className="space-y-8">
      <header>
        <h1 className="text-xl font-semibold text-zinc-950">상품 관리</h1>
        <p className="mt-2 text-sm text-zinc-500">
          공연장과 이벤트를 찾고, 필요한 항목만 펼쳐 수정하세요. 비활성 항목은
          기록으로 보존됩니다.
        </p>
      </header>
      <CatalogSection
        title="공연장"
        loading={venuesQuery.isPending}
        error={venuesQuery.error}
      >
        <Registration label="공연장 등록">
          <VenueCreateForm />
        </Registration>
        <CatalogFilters
          label="공연장"
          search={venueSearch}
          onSearch={setVenueSearch}
          activeOnly={activeVenuesOnly}
          onActiveOnly={setActiveVenuesOnly}
          inactiveCount={venues.filter((venue) => !venue.active).length}
        />
        {visibleVenues.length === 0 ? (
          <Empty
            text={
              venues.length === 0
                ? "등록된 공연장이 없습니다. 공연장을 등록해 주세요."
                : "조건에 맞는 공연장이 없습니다. 검색어나 활성 필터를 바꿔 주세요."
            }
          />
        ) : (
          <CatalogTable
            label="공연장 목록"
            columns={["공연장", "상태", "관리"]}
          >
            {visibleVenues.map((venue) => {
              const isEditing =
                editing?.kind === "venue" && editing.id === venue.id;
              const expanded = selectedVenueId === venue.id;
              return (
                <Fragment key={venue.id}>
                  <tr className="border-t border-zinc-100">
                    <td className="px-3 py-3">
                      <p className="font-semibold text-zinc-900">
                        {venue.name}
                      </p>
                      <p className="mt-1 text-xs text-zinc-500">
                        {venue.address || "주소 미등록"}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge active={venue.active} />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={actionClass}
                          aria-expanded={isEditing}
                          onClick={() => toggleEdit("venue", venue.id)}
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          className={actionClass}
                          aria-expanded={expanded}
                          onClick={() => setVenueId(expanded ? null : venue.id)}
                        >
                          좌석 보기
                        </button>
                        <Link
                          href={`/admin/venues/${venue.id}/layout`}
                          className={actionClass}
                        >
                          좌석 배치 →
                        </Link>
                      </div>
                    </td>
                  </tr>
                  {(isEditing || expanded) && (
                    <tr>
                      <td colSpan={3} className="bg-zinc-50 px-3 pb-3">
                        {isEditing && (
                          <Dismissible
                            label="공연장 수정 닫기"
                            onClose={() => setEditing(null)}
                          >
                            <VenueEditor key={venue.id} venue={venue} />
                          </Dismissible>
                        )}
                        {expanded && (
                          <Dismissible
                            label="좌석 요약 닫기"
                            onClose={() => setVenueId(null)}
                          >
                            {seatsQuery.error ? (
                              <ErrorNotice error={seatsQuery.error} />
                            ) : (
                              <VenueSeatSummary
                                venueId={venue.id}
                                seats={seatsQuery.data ?? []}
                                loading={seatsQuery.isPending}
                              />
                            )}
                          </Dismissible>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </CatalogTable>
        )}
      </CatalogSection>
      <CatalogSection
        title="이벤트와 회차"
        loading={eventsQuery.isPending}
        error={eventsQuery.error}
      >
        <Registration label="이벤트 등록">
          <EventCreateForm venues={venues} />
        </Registration>
        <CatalogFilters
          label="이벤트"
          search={eventSearch}
          onSearch={setEventSearch}
          activeOnly={activeEventsOnly}
          onActiveOnly={setActiveEventsOnly}
          inactiveCount={events.filter((event) => !event.active).length}
        />
        {visibleEvents.length === 0 ? (
          <Empty
            text={
              events.length === 0
                ? "등록된 이벤트가 없습니다. 이벤트를 등록해 주세요."
                : "조건에 맞는 이벤트가 없습니다. 검색어나 활성 필터를 바꿔 주세요."
            }
          />
        ) : (
          <CatalogTable
            label="이벤트 목록"
            columns={["이벤트", "공연장", "상태", "관리"]}
          >
            {visibleEvents.map((event) => {
              const isEditing =
                editing?.kind === "event" && editing.id === event.id;
              const expanded = selectedEvent?.id === event.id;
              return (
                <Fragment key={event.id}>
                  <tr className="border-t border-zinc-100">
                    <td className="px-3 py-3 font-semibold text-zinc-900">
                      {event.title}
                    </td>
                    <td className="px-3 py-3 text-zinc-600">
                      {venues.find((venue) => venue.id === event.venueId)
                        ?.name ??
                        (venuesQuery.isPending
                          ? "불러오는 중…"
                          : "공연장 정보 없음")}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge active={event.active} />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={actionClass}
                          aria-expanded={isEditing}
                          onClick={() => toggleEdit("event", event.id)}
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          className={actionClass}
                          aria-expanded={expanded}
                          onClick={() => {
                            setEventId(expanded ? null : event.id);
                            setEditing(null);
                          }}
                        >
                          회차 관리
                        </button>
                      </div>
                    </td>
                  </tr>
                  {(isEditing || expanded) && (
                    <tr>
                      <td colSpan={4} className="bg-zinc-50 px-3 pb-3">
                        {isEditing && (
                          <Dismissible
                            label="이벤트 수정 닫기"
                            onClose={() => setEditing(null)}
                          >
                            <EventEditor
                              key={event.id}
                              event={event}
                              venues={venues}
                            />
                          </Dismissible>
                        )}
                        {expanded && (
                          <div
                            className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4"
                            aria-label={`${event.title} 회차 관리`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <h3 className="font-semibold text-zinc-900">
                                {event.title} · 회차
                              </h3>
                              <CloseButton
                                label="회차 관리 닫기"
                                onClose={() => {
                                  setEventId(null);
                                  if (editing?.kind === "schedule")
                                    setEditing(null);
                                }}
                              />
                            </div>
                            {event.active && (
                              <Registration key={event.id} label="회차 등록">
                                <ScheduleCreateForm
                                  eventId={event.id}
                                  activeSeatCount={
                                    eventSeatsQuery.data
                                      ? eventSeatsQuery.data.filter(
                                          (seat) => seat.active,
                                        ).length
                                      : null
                                  }
                                />
                              </Registration>
                            )}
                            {schedulesQuery.isPending ? (
                              <p className="text-sm text-zinc-500">
                                회차를 불러오는 중…
                              </p>
                            ) : schedulesQuery.error ? (
                              <ErrorNotice error={schedulesQuery.error} />
                            ) : (schedulesQuery.data ?? []).length === 0 ? (
                              <Empty text="등록된 회차가 없습니다." />
                            ) : (
                              <ul className="divide-y divide-zinc-100">
                                {(schedulesQuery.data ?? []).map((schedule) => {
                                  const editSchedule =
                                    editing?.kind === "schedule" &&
                                    editing.id === schedule.id;
                                  return (
                                    <li key={schedule.id} className="py-3">
                                      <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                          <p className="text-sm font-semibold text-zinc-900">
                                            {formatScheduleDate(
                                              schedule.startsAt,
                                            )}{" "}
                                            ~{" "}
                                            {formatScheduleDate(
                                              schedule.endsAt,
                                            )}
                                          </p>
                                          <div className="mt-1">
                                            <StatusBadge
                                              active={schedule.active}
                                            />
                                          </div>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                          <button
                                            type="button"
                                            className={actionClass}
                                            aria-expanded={editSchedule}
                                            onClick={() =>
                                              toggleEdit(
                                                "schedule",
                                                schedule.id,
                                              )
                                            }
                                          >
                                            수정
                                          </button>
                                          <Link
                                            className={actionClass}
                                            href={`/admin/schedules/${schedule.id}/seats`}
                                          >
                                            가격 관리 →
                                          </Link>
                                        </div>
                                      </div>
                                      {editSchedule && (
                                        <div className="mt-3">
                                          <Dismissible
                                            label="회차 수정 닫기"
                                            onClose={() => setEditing(null)}
                                          >
                                            <ScheduleEditor
                                              schedule={schedule}
                                            />
                                          </Dismissible>
                                        </div>
                                      )}
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </CatalogTable>
        )}
      </CatalogSection>
    </main>
  );
}

function matches(value: string, search: string) {
  return value.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
}
function formatScheduleDate(value: string) {
  return value.replace("T", " ").slice(0, 16);
}
function Registration({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div>
      <button
        type="button"
        className={buttonClass}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((current) => !current)}
      >
        {`+ ${label}`}
      </button>
      <div id={id}>
        {open && (
          <Dismissible
            label={`${label} 폼 닫기`}
            onClose={() => setOpen(false)}
          >
            {children}
          </Dismissible>
        )}
      </div>
    </div>
  );
}
function CloseButton({
  label,
  onClose,
}: {
  label: string;
  onClose: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title="닫기"
      onClick={onClose}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xl text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-indigo-500"
    >
      <span aria-hidden="true">×</span>
    </button>
  );
}
function Dismissible({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <div className="absolute top-3 right-3 z-10">
        <CloseButton label={label} onClose={onClose} />
      </div>
      <div className="[&>div]:pt-12 [&>form]:pt-12 [&>p]:pt-12">{children}</div>
    </div>
  );
}
function CatalogFilters({
  label,
  search,
  onSearch,
  activeOnly,
  onActiveOnly,
  inactiveCount,
}: {
  label: string;
  search: string;
  onSearch: (value: string) => void;
  activeOnly: boolean;
  onActiveOnly: (value: boolean) => void;
  inactiveCount: number;
}) {
  return (
    <div className="my-4 flex flex-wrap items-end gap-3">
      <label className="flex-1 text-xs font-semibold text-zinc-600">
        {label} 검색
        <input
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="이름으로 검색"
          className={inputClass}
        />
      </label>
      <label className="flex items-center gap-2 py-2 text-sm text-zinc-600">
        <input
          type="checkbox"
          checked={activeOnly}
          onChange={(event) => onActiveOnly(event.target.checked)}
        />
        {label} 활성만 보기{" "}
        <span className="text-xs text-zinc-500">
          (비활성 {inactiveCount}건)
        </span>
      </label>
    </div>
  );
}
function StatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${active ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-500"}`}
    >
      {active ? "활성" : "비활성"}
    </span>
  );
}
function CatalogTable({
  label,
  columns,
  children,
}: {
  label: string;
  columns: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
      <table aria-label={label} className="w-full text-left text-sm">
        <thead className="bg-zinc-50 text-xs text-zinc-500">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className="px-3 py-3 font-semibold">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
function ErrorNotice({ error }: { error: unknown }) {
  return (
    <p role="alert" className="text-sm text-rose-600">
      {message(error)}
    </p>
  );
}
const actionClass =
  "rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50";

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
          등록된 좌석이 없습니다. 배치 편집기에서 템플릿으로 구역을 만들어
          보세요.
        </p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2 text-xs">
          {rows.map(([section, counts]) => (
            <li
              key={section}
              className="rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-700"
            >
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
    <section aria-label={title}>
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
