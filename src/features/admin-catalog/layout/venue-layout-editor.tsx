"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  createVenueSeatsBatch,
  deleteVenueSeatsBatch,
  updateVenueSeatsBatch,
} from "../api";
import { adminCatalogKeys } from "../queries";
import {
  VENUE_SEAT_TYPES,
  type AdminVenueSeat,
  type VenueSeatType,
} from "../types";
import {
  SEAT_HEIGHT,
  SEAT_WIDTH,
  getViewBox,
} from "@/features/seats/seat-map-geometry";
import { getAdminErrorMessage } from "@/shared/api/error-message";
import {
  buildSaveRequests,
  findDuplicatePositions,
  findOverlaps,
  fromServerSeats,
  isDirty,
  moveSeats,
  patchSeats,
  removeSeats,
  seatsInRect,
  snapDelta,
  snapPoint,
  summarize,
  toDraftSeats,
  type LayoutSeat,
  type Rect,
} from "./draft";
import {
  GRID,
  generateArc,
  generateBlocks,
  generateGrid,
  type GeneratedSeat,
  type RowNaming,
} from "./generators";

type Drag =
  | {
      kind: "marquee";
      start: { x: number; y: number };
      current: { x: number; y: number };
      additive: boolean;
    }
  | {
      kind: "move";
      start: { x: number; y: number };
      delta: { x: number; y: number };
    };

type Notice = { tone: "success" | "error" | "info"; message: string } | null;

/**
 * 공연장 좌석 배치 편집기. 캔버스의 좌석을 클릭·드래그 박스로 고르고, 끌어서 옮기고, 등급·구역·열을 한 번에 바꾼다.
 * 모든 변경은 브라우저 초안에 쌓였다가 "저장" 한 번에 원자 생성·수정 API로 나간다(docs/admin-seat-layout-design.md 결정 3).
 */
export function VenueLayoutEditor({
  venueId,
  seats: serverSeats,
}: {
  venueId: number;
  seats: AdminVenueSeat[];
}) {
  const queryClient = useQueryClient();
  const svgRef = useRef<SVGSVGElement>(null);
  const [layout, setLayout] = useState<LayoutSeat[]>(() =>
    fromServerSeats(serverSeats),
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [drag, setDrag] = useState<Drag | null>(null);
  const [placing, setPlacing] = useState<{
    seats: GeneratedSeat[];
    label: string;
  } | null>(null);
  const [ghostAt, setGhostAt] = useState<{ x: number; y: number } | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<"grid" | "blocks" | "arc">("grid");

  const { creates, updates, deletes } = useMemo(
    () => buildSaveRequests(serverSeats, layout),
    [serverSeats, layout],
  );
  const dirty = creates.length > 0 || updates.length > 0 || deletes.length > 0;
  const duplicates = useMemo(() => findDuplicatePositions(layout), [layout]);
  const overlaps = useMemo(() => findOverlaps(layout), [layout]);
  const summary = useMemo(() => summarize(layout), [layout]);
  const sections = summary.map((row) => row.section);
  const viewBox = useMemo(() => {
    const extra =
      placing && ghostAt
        ? placing.seats.map((s) => ({
            x: s.x + ghostAt.x - GRID.originX,
            y: s.y + ghostAt.y - GRID.originY,
          }))
        : [];
    const box = getViewBox([...layout, ...extra]);
    return {
      width: Math.max(box.width, 720),
      height: Math.max(box.height, 420),
    };
  }, [layout, placing, ghostAt]);

  // 서버 좌석이 갱신됐고 초안이 비어 있으면 그대로 따라간다. 초안이 있으면 사용자가 되돌리기/저장을 결정한다.
  // (prop 변화에 따른 상태 조정은 effect 대신 렌더 중에 한다)
  const [syncedSeats, setSyncedSeats] = useState(serverSeats);
  if (serverSeats !== syncedSeats) {
    setSyncedSeats(serverSeats);
    if (!isDirty(syncedSeats, layout)) setLayout(fromServerSeats(serverSeats));
  }

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const toSvgPoint = (event: { clientX: number; clientY: number }) => {
    const svg = svgRef.current;
    // jsdom에는 getScreenCTM·DOMPoint가 없다. 좌표 변환이 불가능하면 원점으로 둔다.
    if (
      !svg ||
      typeof svg.getScreenCTM !== "function" ||
      typeof DOMPoint === "undefined"
    ) {
      return { x: 0, y: 0 };
    }
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      ctm.inverse(),
    );
    return { x: point.x, y: point.y };
  };

  const onSeatPointerDown = (
    event: ReactPointerEvent<SVGRectElement>,
    seat: LayoutSeat,
  ) => {
    if (placing) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const additive = event.shiftKey || event.metaKey || event.ctrlKey;
    let next = new Set(selected);
    if (additive) {
      if (next.has(seat.key)) next.delete(seat.key);
      else next.add(seat.key);
    } else if (!next.has(seat.key)) {
      next = new Set([seat.key]);
    }
    setSelected(next);
    if (next.has(seat.key))
      setDrag({
        kind: "move",
        start: toSvgPoint(event),
        delta: { x: 0, y: 0 },
      });
  };

  const onCanvasPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (placing) {
      const origin = snapPoint(toSvgPoint(event));
      const shifted = placing.seats.map((s) => ({
        ...s,
        x: s.x - GRID.originX + origin.x,
        y: s.y - GRID.originY + origin.y,
      }));
      const draft = toDraftSeats(shifted);
      setLayout((current) => [...current, ...draft]);
      setSelected(new Set(draft.map((s) => s.key)));
      setPlacing(null);
      setGhostAt(null);
      setNotice({
        tone: "info",
        message: `${placing.label} ${draft.length}석을 초안에 추가했습니다. 저장을 눌러야 반영됩니다.`,
      });
      return;
    }
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const start = toSvgPoint(event);
    setDrag({
      kind: "marquee",
      start,
      current: start,
      additive: event.shiftKey || event.metaKey || event.ctrlKey,
    });
  };

  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const point = toSvgPoint(event);
    if (placing) {
      setGhostAt(snapPoint(point));
      return;
    }
    if (!drag) return;
    if (drag.kind === "marquee") setDrag({ ...drag, current: point });
    else
      setDrag({
        ...drag,
        delta: { x: point.x - drag.start.x, y: point.y - drag.start.y },
      });
  };

  const onPointerUp = () => {
    if (!drag) return;
    if (drag.kind === "marquee") {
      const rect: Rect = {
        x1: drag.start.x,
        y1: drag.start.y,
        x2: drag.current.x,
        y2: drag.current.y,
      };
      const small =
        Math.abs(rect.x2 - rect.x1) < 4 && Math.abs(rect.y2 - rect.y1) < 4;
      const hit = small ? [] : seatsInRect(layout, rect).map((s) => s.key);
      setSelected((current) => {
        if (small) return drag.additive ? current : new Set();
        return drag.additive ? new Set([...current, ...hit]) : new Set(hit);
      });
    } else {
      const delta = snapDelta(drag.delta);
      if (delta.x !== 0 || delta.y !== 0)
        setLayout((current) => moveSeats(current, selected, delta));
    }
    setDrag(null);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPlacing(null);
        setGhostAt(null);
        setSelected(new Set());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const applyToSelected = (
    patch: Partial<Pick<LayoutSeat, "section" | "rowName" | "seatType">>,
  ) => {
    if (selected.size === 0) return;
    setLayout((current) => patchSeats(current, selected, patch));
  };

  // 선택한 좌석을 배치에서 뺀다. 서버 좌석은 저장 시 삭제되고, 저장 전까지는 되돌리기로 취소할 수 있다.
  const removeSelected = () => {
    if (selected.size === 0) return;
    setLayout((current) => removeSeats(current, selected));
    setSelected(new Set());
  };

  const startPlacing = (seats: GeneratedSeat[], label: string) => {
    setPlacing({ seats, label });
    setNotice({
      tone: "info",
      message: `캔버스에서 ${label}을 놓을 위치를 클릭하세요. Esc로 취소합니다.`,
    });
  };

  const placeBelow = (seats: GeneratedSeat[], label: string) => {
    const maxY =
      layout.length === 0
        ? GRID.originY - GRID.gapY * 2
        : Math.max(...layout.map((s) => s.y));
    const shifted = seats.map((s) => ({
      ...s,
      y: s.y - GRID.originY + maxY + GRID.gapY * 2,
    }));
    const draft = toDraftSeats(shifted);
    setLayout((current) => [...current, ...draft]);
    setSelected(new Set(draft.map((s) => s.key)));
    setNotice({
      tone: "info",
      message: `${label} ${draft.length}석을 아래쪽에 추가했습니다. 저장을 눌러야 반영됩니다.`,
    });
  };

  const save = async () => {
    if (duplicates.size > 0) {
      setNotice({
        tone: "error",
        message:
          "구역·열·번호가 겹치는 좌석이 있습니다. 강조된 좌석을 고친 뒤 저장하세요.",
      });
      return;
    }
    setSaving(true);
    try {
      // 삭제 → 수정 → 생성. 지운 이름을 같은 저장에서 다시 만들 수 있게 삭제를 먼저 보낸다.
      if (deletes.length > 0) await deleteVenueSeatsBatch(venueId, deletes);
      if (updates.length > 0) await updateVenueSeatsBatch(venueId, updates);
      if (creates.length > 0) await createVenueSeatsBatch(venueId, creates);
      await queryClient.invalidateQueries({
        queryKey: adminCatalogKeys.seats(venueId),
      });
      setSelected(new Set());
      setNotice({
        tone: "success",
        message: `저장했습니다. 생성 ${creates.length}석 · 수정 ${updates.length}석 · 삭제 ${deletes.length}석. 이미 만들어진 회차에는 반영되지 않습니다.`,
      });
    } catch (error) {
      setNotice({
        tone: "error",
        message: getAdminErrorMessage(error, {
          fallback: "저장에 실패했습니다.",
        }),
      });
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    setLayout(fromServerSeats(serverSeats));
    setSelected(new Set());
    setPlacing(null);
    setNotice(null);
  };

  const selectedSeats = layout.filter((seat) => selected.has(seat.key));
  const moveDelta =
    drag?.kind === "move" ? snapDelta(drag.delta) : { x: 0, y: 0 };

  return (
    <section className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 rounded-t-xl border border-b-0 border-zinc-200 bg-white px-4 py-3 text-xs text-zinc-600">
          <span className="font-bold text-zinc-900">배치 캔버스</span>
          <span>
            클릭 선택 · Shift+클릭 추가 · 빈 곳 드래그로 범위 선택 · 선택한
            좌석을 끌어 이동
          </span>
          <span className="ml-auto">
            전체 {layout.filter((s) => s.active).length}석
            {selected.size > 0 ? ` · 선택 ${selected.size}석` : ""}
          </span>
        </div>
        <div className="max-h-[680px] overflow-auto rounded-b-xl border border-zinc-200 bg-zinc-50 p-4">
          <svg
            ref={svgRef}
            role="application"
            aria-label="공연장 좌석 배치 캔버스"
            viewBox={`0 0 ${viewBox.width} ${viewBox.height}`}
            className={`block h-auto w-full min-w-[560px] ${placing ? "cursor-copy" : drag?.kind === "move" ? "cursor-grabbing" : "cursor-crosshair"} touch-none select-none`}
            onPointerDown={onCanvasPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={() => setGhostAt(null)}
          >
            <rect
              x={viewBox.width * 0.22}
              y="10"
              width={viewBox.width * 0.56}
              height="22"
              rx="8"
              fill="#27272a"
            />
            <text
              x={viewBox.width / 2}
              y="26"
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill="#fff"
            >
              STAGE
            </text>
            {layout.map((seat) => {
              const isSelected = selected.has(seat.key);
              const x = seat.x + (isSelected ? moveDelta.x : 0);
              const y = seat.y + (isSelected ? moveDelta.y : 0);
              const problem =
                duplicates.has(seat.key) || overlaps.has(seat.key);
              return (
                <g key={seat.key} opacity={seat.active ? 1 : 0.35}>
                  <rect
                    role="button"
                    aria-label={seatAria(seat)}
                    aria-pressed={isSelected}
                    x={x}
                    y={y}
                    width={SEAT_WIDTH}
                    height={SEAT_HEIGHT}
                    rx="6"
                    fill={fillFor(seat, isSelected)}
                    stroke={
                      problem
                        ? "#e11d48"
                        : isSelected
                          ? "#4f46e5"
                          : seat.id === null
                            ? "#0891b2"
                            : "#15803d"
                    }
                    strokeWidth={problem || isSelected ? 3 : 1.5}
                    strokeDasharray={seat.id === null ? "4 2" : undefined}
                    className="cursor-grab"
                    onPointerDown={(event) => onSeatPointerDown(event, seat)}
                  >
                    <title>{seatAria(seat)}</title>
                  </rect>
                  <text
                    x={x + SEAT_WIDTH / 2}
                    y={y + 16}
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="700"
                    fill="#18181b"
                    pointerEvents="none"
                  >
                    {seat.seatNumber}
                  </text>
                </g>
              );
            })}
            {placing && ghostAt
              ? placing.seats.map((seat, index) => (
                  <rect
                    key={index}
                    x={seat.x - GRID.originX + ghostAt.x}
                    y={seat.y - GRID.originY + ghostAt.y}
                    width={SEAT_WIDTH}
                    height={SEAT_HEIGHT}
                    rx="6"
                    fill="#a5f3fc"
                    stroke="#0891b2"
                    strokeDasharray="4 2"
                    opacity={0.8}
                    pointerEvents="none"
                  />
                ))
              : null}
            {drag?.kind === "marquee" ? (
              <rect
                x={Math.min(drag.start.x, drag.current.x)}
                y={Math.min(drag.start.y, drag.current.y)}
                width={Math.abs(drag.current.x - drag.start.x)}
                height={Math.abs(drag.current.y - drag.start.y)}
                fill="rgba(79,70,229,0.12)"
                stroke="#4f46e5"
                strokeDasharray="4 2"
                pointerEvents="none"
              />
            ) : null}
          </svg>
        </div>
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-zinc-600">
          <Legend color="#22c55e" label="일반" />
          <Legend color="#facc15" label="VIP" />
          <Legend color="#93c5fd" label="휠체어" />
          <Legend color="#a5f3fc" label="초안(미저장)" dashed />
          <Legend
            color="#ffffff"
            label="문제 있음(중복·겹침)"
            stroke="#e11d48"
          />
        </div>
      </div>

      <aside className="space-y-4">
        {notice ? (
          <div
            role="status"
            className={`rounded-lg border p-3 text-sm ${
              notice.tone === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : notice.tone === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-sky-200 bg-sky-50 text-sky-800"
            }`}
          >
            {notice.message}
          </div>
        ) : null}

        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-900">저장</h2>
            <span className="text-xs text-zinc-500">
              {dirty
                ? `생성 ${creates.length} · 수정 ${updates.length} · 삭제 ${deletes.length}`
                : "변경 없음"}
            </span>
          </div>
          {duplicates.size > 0 ? (
            <p className="mt-2 text-xs text-rose-600">
              구역·열·번호가 겹치는 좌석 {duplicates.size}석
            </p>
          ) : null}
          {overlaps.size > 0 ? (
            <p className="mt-2 text-xs text-amber-600">
              좌표가 겹치는 좌석 {overlaps.size}석 (저장은 되지만 화면에서 겹쳐
              보입니다)
            </p>
          ) : null}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={save}
              disabled={!dirty || saving || duplicates.size > 0}
              className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-bold text-white disabled:bg-zinc-300"
            >
              {saving ? "저장 중…" : "저장"}
            </button>
            <button
              type="button"
              onClick={discard}
              disabled={!dirty || saving}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700 disabled:opacity-40"
            >
              되돌리기
            </button>
          </div>
          <p className="mt-3 text-xs text-zinc-500">
            배치 변경은 다음에 만드는 회차부터 반영됩니다. 이미 만들어진 회차의
            좌석은 바뀌지 않습니다.
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <h2 className="text-sm font-bold text-zinc-900">
            {`선택한 좌석 ${selected.size}석`}
          </h2>
          {selected.size === 0 ? (
            <p className="mt-2 text-xs text-zinc-500">
              캔버스에서 좌석을 고르면 등급·구역·열을 한 번에 바꿀 수 있습니다.
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              <label className="block text-xs font-semibold text-zinc-600">
                등급
                <select
                  aria-label="선택 좌석 등급"
                  value={uniform(selectedSeats.map((s) => s.seatType)) ?? ""}
                  onChange={(event) =>
                    applyToSelected({
                      seatType: event.target.value as VenueSeatType,
                    })
                  }
                  className={inputClass}
                >
                  <option value="" disabled>
                    (여러 등급)
                  </option>
                  {VENUE_SEAT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>
              <RenameField
                key={`section:${uniform(selectedSeats.map((s) => s.section)) ?? "*"}`}
                label="구역 이름"
                value={uniform(selectedSeats.map((s) => s.section))}
                onApply={(section) => applyToSelected({ section })}
              />
              <RenameField
                key={`row:${uniform(selectedSeats.map((s) => s.rowName)) ?? "*"}`}
                label="열 이름"
                value={uniform(selectedSeats.map((s) => s.rowName))}
                onApply={(rowName) => applyToSelected({ rowName })}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={removeSelected}
                  className="flex-1 rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                >
                  선택 좌석 삭제
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(new Set())}
                  className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700"
                >
                  선택 해제
                </button>
              </div>
            </div>
          )}
          {sections.length > 0 ? (
            <div className="mt-4">
              <p className="text-xs font-semibold text-zinc-600">
                구역 전체 선택
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {sections.map((section) => (
                  <button
                    key={section}
                    type="button"
                    onClick={() =>
                      setSelected(
                        new Set(
                          layout
                            .filter((s) => s.section === section)
                            .map((s) => s.key),
                        ),
                      )
                    }
                    className="rounded-full border border-zinc-200 px-2.5 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                  >
                    {section}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <h2 className="text-sm font-bold text-zinc-900">구역 추가</h2>
          <div
            role="tablist"
            className="mt-3 flex gap-1 rounded-lg bg-zinc-100 p-1 text-xs font-semibold"
          >
            {(
              [
                ["grid", "그리드"],
                ["blocks", "좌·중·우"],
                ["arc", "부채꼴"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={tab === key}
                type="button"
                onClick={() => setTab(key)}
                className={`flex-1 rounded-md px-2 py-1.5 ${tab === key ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === "grid" ? (
            <GridForm
              onPlace={startPlacing}
              onPlaceBelow={placeBelow}
              onError={(m) => setNotice({ tone: "error", message: m })}
            />
          ) : null}
          {tab === "blocks" ? (
            <BlocksForm
              onPlace={startPlacing}
              onPlaceBelow={placeBelow}
              onError={(m) => setNotice({ tone: "error", message: m })}
            />
          ) : null}
          {tab === "arc" ? (
            <ArcForm
              onPlace={startPlacing}
              onPlaceBelow={placeBelow}
              onError={(m) => setNotice({ tone: "error", message: m })}
            />
          ) : null}
        </div>

        {summary.length > 0 ? (
          <div className="rounded-xl border border-zinc-200 bg-white p-4 text-xs">
            <h2 className="text-sm font-bold text-zinc-900">구역별 집계</h2>
            <ul className="mt-2 divide-y divide-zinc-100">
              {summary.map((row) => (
                <li key={row.section} className="flex justify-between py-1.5">
                  <span className="font-semibold text-zinc-800">
                    {row.section}
                  </span>
                  <span className="text-zinc-500">
                    활성 {row.active} / 전체 {row.total}
                    {row.vip > 0 ? ` · VIP ${row.vip}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </aside>
    </section>
  );
}

type FormProps = {
  onPlace: (seats: GeneratedSeat[], label: string) => void;
  onPlaceBelow: (seats: GeneratedSeat[], label: string) => void;
  onError: (message: string) => void;
};

function GridForm({ onPlace, onPlaceBelow, onError }: FormProps) {
  const build = (form: HTMLFormElement) =>
    generateGrid({
      section: field(form, "section"),
      rows: numberField(form, "rows"),
      seatsPerRow: numberField(form, "seatsPerRow"),
      rowNaming: field(form, "rowNaming") as RowNaming,
      startNumber: numberField(form, "startNumber"),
      aisleEvery: numberField(form, "aisleEvery"),
      vipRows: numberField(form, "vipRows"),
      seatType: field(form, "seatType") as VenueSeatType,
    });
  return (
    <TemplateForm
      label="그리드 구역"
      build={build}
      onPlace={onPlace}
      onPlaceBelow={onPlaceBelow}
      onError={onError}
    >
      <Text name="section" label="구역" placeholder="A" />
      <div className="grid grid-cols-2 gap-2">
        <Text
          name="rows"
          label="열 수"
          type="number"
          min={1}
          defaultValue="5"
        />
        <Text
          name="seatsPerRow"
          label="열당 좌석"
          type="number"
          min={1}
          defaultValue="10"
        />
        <Text
          name="startNumber"
          label="시작 번호"
          type="number"
          min={1}
          defaultValue="1"
        />
        <Text
          name="aisleEvery"
          label="통로(매 N석, 0=없음)"
          type="number"
          min={0}
          defaultValue="0"
        />
        <Text
          name="vipRows"
          label="앞쪽 VIP 열 수"
          type="number"
          min={0}
          defaultValue="0"
        />
        <Select
          name="rowNaming"
          label="열 이름"
          options={[
            ["number", "1, 2, 3"],
            ["alpha", "A, B, C"],
          ]}
        />
      </div>
      <Select
        name="seatType"
        label="기본 등급"
        options={VENUE_SEAT_TYPES.map((t) => [t, t])}
      />
    </TemplateForm>
  );
}

function BlocksForm({ onPlace, onPlaceBelow, onError }: FormProps) {
  const build = (form: HTMLFormElement) => {
    const names = field(form, "sections")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return generateBlocks({
      blocks: names.map((section) => ({
        section,
        rows: numberField(form, "rows"),
        seatsPerRow: numberField(form, "seatsPerRow"),
      })),
      gapBetween: numberField(form, "gapBetween"),
      rowNaming: field(form, "rowNaming") as RowNaming,
    });
  };
  return (
    <TemplateForm
      label="좌·중·우 구역"
      build={build}
      onPlace={onPlace}
      onPlaceBelow={onPlaceBelow}
      onError={onError}
    >
      <Text
        name="sections"
        label="구역 이름(쉼표 구분)"
        placeholder="L, C, R"
        defaultValue="L, C, R"
      />
      <div className="grid grid-cols-2 gap-2">
        <Text
          name="rows"
          label="열 수"
          type="number"
          min={1}
          defaultValue="6"
        />
        <Text
          name="seatsPerRow"
          label="구역당 열 좌석"
          type="number"
          min={1}
          defaultValue="8"
        />
        <Text
          name="gapBetween"
          label="구역 사이 빈 칸"
          type="number"
          min={0}
          defaultValue="1"
        />
        <Select
          name="rowNaming"
          label="열 이름"
          options={[
            ["number", "1, 2, 3"],
            ["alpha", "A, B, C"],
          ]}
        />
      </div>
    </TemplateForm>
  );
}

function ArcForm({ onPlace, onPlaceBelow, onError }: FormProps) {
  const build = (form: HTMLFormElement) =>
    generateArc({
      section: field(form, "section"),
      rows: numberField(form, "rows"),
      firstRowSeats: numberField(form, "firstRowSeats"),
      seatsIncrement: numberField(form, "seatsIncrement"),
      firstRadius: numberField(form, "firstRadius"),
      angleDeg: numberField(form, "angleDeg"),
      seatType: field(form, "seatType") as VenueSeatType,
    });
  return (
    <TemplateForm
      label="부채꼴 구역"
      build={build}
      onPlace={onPlace}
      onPlaceBelow={onPlaceBelow}
      onError={onError}
    >
      <Text name="section" label="구역" placeholder="S" defaultValue="S" />
      <div className="grid grid-cols-2 gap-2">
        <Text
          name="rows"
          label="열 수"
          type="number"
          min={1}
          defaultValue="4"
        />
        <Text
          name="firstRowSeats"
          label="첫 열 좌석"
          type="number"
          min={1}
          defaultValue="8"
        />
        <Text
          name="seatsIncrement"
          label="열마다 증가"
          type="number"
          min={0}
          defaultValue="2"
        />
        <Text
          name="firstRadius"
          label="첫 열 반지름"
          type="number"
          min={60}
          defaultValue="220"
        />
        <Text
          name="angleDeg"
          label="중심각(도)"
          type="number"
          min={10}
          max={180}
          defaultValue="120"
        />
        <Select
          name="seatType"
          label="등급"
          options={VENUE_SEAT_TYPES.map((t) => [t, t])}
        />
      </div>
    </TemplateForm>
  );
}

function TemplateForm({
  label,
  build,
  onPlace,
  onPlaceBelow,
  onError,
  children,
}: FormProps & {
  label: string;
  build: (form: HTMLFormElement) => GeneratedSeat[];
  children: React.ReactNode;
}) {
  const run = (form: HTMLFormElement, mode: "place" | "below") => {
    try {
      const seats = build(form);
      if (mode === "place") onPlace(seats, label);
      else onPlaceBelow(seats, label);
    } catch (error) {
      onError(error instanceof Error ? error.message : "입력을 확인해 주세요.");
    }
  };
  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        run(event.currentTarget, "place");
      }}
    >
      {children}
      <div className="flex gap-2 pt-1">
        <button
          type="submit"
          className="flex-1 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-bold text-white"
        >
          위치 골라 놓기
        </button>
        <button
          type="button"
          onClick={(event) =>
            run(event.currentTarget.form as HTMLFormElement, "below")
          }
          className="flex-1 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700"
        >
          맨 아래에 추가
        </button>
      </div>
    </form>
  );
}

function RenameField({
  label,
  value,
  onApply,
}: {
  label: string;
  value: string | undefined;
  onApply: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value ?? "");
  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (draft.trim()) onApply(draft.trim());
      }}
    >
      <label className="block flex-1 text-xs font-semibold text-zinc-600">
        {label}
        <input
          aria-label={label}
          value={draft}
          placeholder={value === undefined ? "(여러 값)" : undefined}
          onChange={(event) => setDraft(event.target.value)}
          className={inputClass}
        />
      </label>
      <button
        type="submit"
        className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700"
      >
        적용
      </button>
    </form>
  );
}

function Text({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block text-xs font-semibold text-zinc-600">
      {label}
      <input {...props} className={inputClass} />
    </label>
  );
}

function Select({
  name,
  label,
  options,
}: {
  name: string;
  label: string;
  options: readonly (readonly [string, string])[];
}) {
  return (
    <label className="block text-xs font-semibold text-zinc-600">
      {label}
      <select name={name} className={inputClass} defaultValue={options[0]?.[0]}>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function Legend({
  color,
  label,
  dashed,
  stroke,
}: {
  color: string;
  label: string;
  dashed?: boolean;
  stroke?: string;
}) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className="inline-block h-3 w-3 rounded-sm"
        style={{
          backgroundColor: color,
          border: `2px ${dashed ? "dashed" : "solid"} ${stroke ?? "#a1a1aa"}`,
        }}
      />
      {label}
    </span>
  );
}

function fillFor(seat: LayoutSeat, selected: boolean) {
  if (selected) return "#c7d2fe";
  if (seat.id === null) return "#a5f3fc";
  if (seat.seatType === "VIP") return "#facc15";
  if (seat.seatType === "WHEELCHAIR") return "#93c5fd";
  return "#22c55e";
}
function seatAria(seat: LayoutSeat) {
  return `${seat.section} ${seat.rowName}열 ${seat.seatNumber}번 · ${seat.seatType}${seat.active ? "" : " · 비활성"}${seat.id === null ? " · 초안" : ""}`;
}
function uniform<T>(values: T[]): T | undefined {
  return values.length > 0 && values.every((v) => v === values[0])
    ? values[0]
    : undefined;
}
function field(form: HTMLFormElement, name: string) {
  return String(new FormData(form).get(name) ?? "").trim();
}
function numberField(form: HTMLFormElement, name: string) {
  return Number(field(form, name) || 0);
}
const inputClass =
  "mt-1 block w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500";
