import { useState } from "react";

const SERIES_OPTIONS = [
  { key: "messagesSent", label: "Messages", color: "#2196F3" },
  { key: "roomsCreated", label: "Rooms", color: "#FFEB3B" },
  { key: "arcadeMatchesPlayed", label: "Arcade Matches", color: "#4CAF50" },
  { key: "usersSignedUp", label: "Signups", color: "#FF9800" },
  { key: "securityBlocks", label: "Security Blocks", color: "#FF5252" },
];

export const TrendAreaChart = ({ data = [] }) => {
  const [activeKeys, setActiveKeys] = useState([
    "messagesSent",
    "roomsCreated",
    "arcadeMatchesPlayed",
    "usersSignedUp",
  ]);
  const [hoverIdx, setHoverIdx] = useState(null);

  const toggleKey = (key) => {
    setActiveKeys((prev) =>
      prev.includes(key)
        ? prev.length > 1
          ? prev.filter((k) => k !== key)
          : prev
        : [...prev, key]
    );
  };

  const width = 760;
  const height = 250;
  const padL = 42;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const activeSeries = SERIES_OPTIONS.filter((s) => activeKeys.includes(s.key));
  const maxVal = Math.max(
    4,
    ...data.flatMap((d) => activeSeries.map((s) => Number(d[s.key] || 0)))
  );

  const getX = (i) =>
    data.length <= 1 ? padL + plotW / 2 : padL + (i / (data.length - 1)) * plotW;
  const getY = (v) => padT + plotH - (Math.max(0, v) / maxVal) * plotH;

  const hovered = hoverIdx !== null ? data[hoverIdx] : null;
  const labelStep = Math.max(1, Math.ceil(data.length / 7));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap gap-1.5">
          {SERIES_OPTIONS.map((s) => {
            const on = activeKeys.includes(s.key);
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => toggleKey(s.key)}
                className={`px-2.5 py-1 text-xs font-bold border-2 border-black cursor-pointer flex items-center gap-1.5 transition-all ${
                  on ? "bg-white shadow-[2px_2px_0px_#000]" : "bg-black/5 opacity-55"
                }`}
              >
                <span
                  className="w-2.5 h-2.5 border border-black inline-block"
                  style={{ backgroundColor: s.color }}
                />
                {s.label}
              </button>
            );
          })}
        </div>

        {hovered && (
          <div className="text-xs font-mono font-bold bg-[#FFFBEB] border-2 border-black px-2.5 py-1">
            {hovered.date}:{" "}
            {activeSeries.map((s) => `${s.label.split(" ")[0]}=${hovered[s.key] || 0}`).join(" · ")}
          </div>
        )}
      </div>

      {data.length === 0 ? (
        <div className="h-52 flex items-center justify-center border-2 border-dashed border-black/30 text-sm font-bold opacity-60">
          No daily metrics recorded yet.
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full min-w-[460px] h-auto select-none"
            role="img"
            aria-label="Daily activity trend chart"
          >
            {/* Horizontal grid */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padT + plotH * (1 - t);
              const val = Math.round(maxVal * t);
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    x2={width - padR}
                    y1={y}
                    y2={y}
                    stroke="#000"
                    strokeOpacity={t === 0 ? 0.85 : 0.14}
                    strokeDasharray={t === 0 ? undefined : "4 4"}
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fontWeight="700"
                    fill="#000"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Series paths */}
            {activeSeries.map((s) => {
              const pts = data.map((d, i) => [getX(i), getY(Number(d[s.key] || 0))]);
              const linePath = pts
                .map(([x, y], idx) => `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
                .join(" ");
              const areaPath = `${linePath} L${pts[pts.length - 1][0].toFixed(1)},${(padT + plotH).toFixed(1)} L${pts[0][0].toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

              return (
                <g key={s.key}>
                  <path d={areaPath} fill={s.color} fillOpacity="0.12" />
                  <path
                    d={linePath}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="3"
                    strokeLinejoin="round"
                  />
                  {pts.map(([x, y], i) => (
                    <circle
                      key={i}
                      cx={x}
                      cy={y}
                      r={hoverIdx === i ? 5 : 3}
                      fill={s.color}
                      stroke="#000"
                      strokeWidth="1.5"
                    />
                  ))}
                </g>
              );
            })}

            {/* X-axis labels */}
            {data.map((d, i) =>
              i % labelStep === 0 || i === data.length - 1 ? (
                <text
                  key={d.date}
                  x={getX(i)}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="#000"
                >
                  {d.label}
                </text>
              ) : null
            )}

            {/* Hover vertical guide & invisible hit zones */}
            {hoverIdx !== null && (
              <line
                x1={getX(hoverIdx)}
                x2={getX(hoverIdx)}
                y1={padT}
                y2={padT + plotH}
                stroke="#000"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
            )}
            {data.map((d, i) => {
              const sliceW = plotW / Math.max(1, data.length);
              return (
                <rect
                  key={d.date}
                  x={getX(i) - sliceW / 2}
                  y={padT}
                  width={sliceW}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                />
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};

const GAME_LABELS = {
  tictactoe: "Tic-Tac-Toe",
  connect4: "Connect 4",
  rps: "RPS Arena",
  wordduel: "Word Duel",
};

export const GroupedBarChart = ({ gameDistribution = [] }) => {
  const maxVal = Math.max(
    4,
    ...gameDistribution.flatMap((g) => [g.total || 0, g.multiplayer || 0, g.bot || 0])
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3 text-xs font-bold">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 bg-[#FFEB3B] border-2 border-black inline-block" />
          Multiplayer
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 bg-[#2196F3] border-2 border-black inline-block" />
          vs Bot
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 bg-[#4CAF50] border-2 border-black inline-block" />
          Draws
        </span>
      </div>

      <div className="grid grid-cols-4 gap-3 items-end h-52 pt-4 pb-2 border-b-[3px] border-black">
        {gameDistribution.map((g) => {
          const mpH = Math.round(((g.multiplayer || 0) / maxVal) * 140);
          const botH = Math.round(((g.bot || 0) / maxVal) * 140);
          const drawH = Math.round(((g.draws || 0) / maxVal) * 140);
          return (
            <div key={g.gameType} className="flex flex-col items-center justify-end h-full gap-1.5">
              <span className="text-xs font-mono font-bold">{g.total || 0}</span>
              <div className="flex items-end gap-1 h-[144px]">
                <div
                  title={`Multiplayer: ${g.multiplayer || 0}`}
                  className="w-4 sm:w-5 bg-[#FFEB3B] border-2 border-black transition-all"
                  style={{ height: `${Math.max(g.multiplayer ? 8 : 2, mpH)}px` }}
                />
                <div
                  title={`vs Bot: ${g.bot || 0}`}
                  className="w-4 sm:w-5 bg-[#2196F3] border-2 border-black transition-all"
                  style={{ height: `${Math.max(g.bot ? 8 : 2, botH)}px` }}
                />
                <div
                  title={`Draws: ${g.draws || 0}`}
                  className="w-3 sm:w-4 bg-[#4CAF50] border-2 border-black transition-all"
                  style={{ height: `${Math.max(g.draws ? 8 : 2, drawH)}px` }}
                />
              </div>
              <span className="text-[11px] font-bold text-center leading-tight">
                {GAME_LABELS[g.gameType] || g.gameType}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const DonutBreakdownChart = ({ segments = [], centerLabel = "Total" }) => {
  const total = segments.reduce((acc, s) => acc + (s.value || 0), 0);
  const size = 148;
  const stroke = 24;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  const arcs = segments.reduce((acc, seg) => {
    const val = seg.value || 0;
    const prevPct = acc.length > 0 ? acc[acc.length - 1].endPct : 0;
    const pct = total > 0 ? val / total : 0;
    acc.push({
      ...seg,
      val,
      pct,
      startPct: prevPct,
      endPct: prevPct + pct,
    });
    return acc;
  }, []);

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#eee"
            strokeWidth={stroke}
          />
          {total > 0 &&
            arcs.map((seg) => {
              const dash = seg.pct * circumference;
              const offset = -seg.startPct * circumference;
              return (
                <circle
                  key={seg.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={stroke}
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={offset}
                />
              );
            })}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius - stroke / 2}
            fill="none"
            stroke="#000"
            strokeWidth="2"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius + stroke / 2}
            fill="none"
            stroke="#000"
            strokeWidth="2"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-2xl font-bold leading-none">{total}</span>
          <span className="text-[10px] font-bold uppercase opacity-70 mt-1">{centerLabel}</span>
        </div>
      </div>

      <div className="flex-1 w-full flex flex-col gap-1.5">
        {segments.map((s) => {
          const pct = total > 0 ? Math.round(((s.value || 0) / total) * 100) : 0;
          return (
            <div
              key={s.label}
              className="flex items-center justify-between gap-2 text-xs font-bold border-b border-black/15 pb-1"
            >
              <span className="flex items-center gap-2">
                <span
                  className="w-3 h-3 border-2 border-black inline-block shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                {s.label}
              </span>
              <span className="font-mono">
                {s.value || 0} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const HourlyBarChart = ({ hourlyActivity = [] }) => {
  const maxVal = Math.max(
    2,
    ...hourlyActivity.map((h) => (h.messages || 0) + (h.matches || 0))
  );

  return (
    <div>
      <div className="flex items-center gap-4 text-xs font-bold mb-3">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 bg-[#2196F3] border border-black inline-block" />
          Messages (7d)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 bg-[#FFEB3B] border border-black inline-block" />
          Arcade Matches (7d)
        </span>
      </div>
      <div
        className="grid gap-1 items-end h-36 pt-2 border-b-[3px] border-black"
        style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }}
      >
        {hourlyActivity.map((h) => {
          const msgH = Math.round(((h.messages || 0) / maxVal) * 108);
          const matchH = Math.round(((h.matches || 0) / maxVal) * 108);
          return (
            <div
              key={h.hour}
              title={`${h.label} UTC — Messages: ${h.messages || 0}, Matches: ${h.matches || 0}`}
              className="flex flex-col items-center justify-end h-full"
            >
              <div className="w-full flex flex-col justify-end">
                {h.matches > 0 && (
                  <div
                    className="w-full bg-[#FFEB3B] border-x border-t border-black"
                    style={{ height: `${Math.max(4, matchH)}px` }}
                  />
                )}
                <div
                  className="w-full bg-[#2196F3] border border-black"
                  style={{ height: `${Math.max(h.messages ? 4 : 2, msgH)}px` }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex justify-between text-[10px] font-mono font-bold mt-1.5 opacity-75">
        <span>00:00</span>
        <span>06:00</span>
        <span>12:00</span>
        <span>18:00</span>
        <span>23:00 UTC</span>
      </div>
    </div>
  );
};

export const HorizontalMeterList = ({ items = [] }) => {
  const maxVal = Math.max(1, ...items.map((i) => i.value || 0));
  return (
    <div className="flex flex-col gap-2.5">
      {items.map((item) => {
        const pct = Math.round(((item.value || 0) / maxVal) * 100);
        return (
          <div key={item.label}>
            <div className="flex items-center justify-between text-xs font-bold mb-1">
              <span>{item.label}</span>
              <span className="font-mono">{item.value || 0}</span>
            </div>
            <div className="h-3.5 w-full bg-[#FFFBEB] border-2 border-black overflow-hidden">
              <div
                className="h-full border-r-2 border-black transition-all"
                style={{
                  width: `${item.value > 0 ? Math.max(4, pct) : 0}%`,
                  backgroundColor: item.color || "#FFEB3B",
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
