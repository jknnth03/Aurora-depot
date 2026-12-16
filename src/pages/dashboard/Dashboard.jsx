import { useState, useMemo } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend as ChartJSLegend,
  Filler,
} from "chart.js";
import { Bar, Line, Doughnut } from "react-chartjs-2";
import { useGetMyChecklistsQuery } from "../../features/api/qa-dashboard/qaDashboardApi";
import "./Dashboard.scss";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  ChartJSLegend,
  Filler,
);

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const C_ORANGE = "#f37925";
const C_AMBER = "#FAC775";
const C_RED = "#F09595";
const C_GREEN = "#97C459";
const C_BLUE = "#85B7EB";
const C_GREY = "#C9C2B8";
const C_PURPLE = "#B9A3E3";

const CATEGORIES = [
  { key: "sanitation", label: "Sanitation", color: C_BLUE },
  { key: "structural", label: "Structural", color: C_GREEN },
  { key: "equipment", label: "Equipment", color: C_AMBER },
];

// Week statuses from my-checklists current_month_weeks
const STATUSES = [
  { key: "completed", label: "Completed", color: C_ORANGE },
  { key: "skipped", label: "Skipped", color: C_BLUE },
  { key: "backlogged", label: "Backlogged", color: C_AMBER },
  { key: "in_progress", label: "Draft", color: C_PURPLE },
  { key: "not_started", label: "Not started", color: C_GREY },
];
// A week saved as draft is not done yet
const DONE_STATUSES = ["completed", "skipped", "backlogged"];
const isDone = (week) => DONE_STATUSES.includes(week.status);

const toNumber = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
};

const average = (values) => {
  const nums = values.filter((v) => v !== null && v !== undefined);
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
};

const formatPct = (v) => (v === null ? "—" : `${Number(v.toFixed(2))}%`);

const scoreColor = (score) => {
  if (score === null) return C_RED;
  if (score >= 80) return C_GREEN;
  if (score >= 60) return C_ORANGE;
  return C_AMBER;
};

const signatureOf = (record) => {
  if (!record) return "—";
  if (record.signature_refused) return "Refused";
  if (record.signed_at) return "Signed";
  return "Unsigned";
};

// The API also returns weeks for months before the area checklist existed
// (all "not_started" and late), so those months are left out.
const existsInPeriod = (item, month, year) => {
  const created = item.created_at ? new Date(item.created_at) : null;
  if (!created || Number.isNaN(created.getTime())) return true;
  const period = item.weeks_period ?? { month, year };
  if (!period.month || !period.year) return true;
  return (
    period.year * 12 + period.month >=
    created.getFullYear() * 12 + created.getMonth() + 1
  );
};

// One row per area checklist, with each week merged with its weekly record
const toRows = (items = [], month, year) =>
  items.filter((item) => existsInPeriod(item, month, year)).map((item) => {
    const records = item.weekly_records ?? [];
    const weeks = (item.current_month_weeks ?? []).map((week) => {
      // weekly_records holds every month, so match by id, not by week number
      const record =
        records.find((r) => r.id === week.weekly_record_id) ?? null;
      return {
        week: week.week,
        status: week.status ?? "not_started",
        score: toNumber(week.overall_score),
        isLate: !!week.is_late,
        daysLate: week.days_late ?? 0,
        categories: record?.categories ?? null,
        signature: signatureOf(record),
        skipReason: record?.skip_reason ?? null,
        doneOn: record?.time_out_date ?? record?.time_in_date ?? null,
      };
    });
    const unitName = item.area?.unit?.name;
    const areaName = item.area?.name ?? "—";
    return {
      id: item.id,
      areaName,
      areaLabel: unitName ? `${areaName} (${unitName})` : areaName,
      checklistName: item.checklist?.name ?? "—",
      weeks,
    };
  });

const allWeeks = (rows) =>
  rows.flatMap((r) => r.weeks.map((w) => ({ ...w, row: r })));

// Average of answered weeks only; not-started weeks are not counted as 0
const scoredAverage = (weeks) =>
  average(weeks.filter((w) => w.status === "completed").map((w) => w.score));

const countBy = (weeks, status) =>
  weeks.filter((w) => w.status === status).length;

const summarize = (rows) => {
  const weeks = allWeeks(rows);
  const completed = countBy(weeks, "completed");
  return {
    weeks,
    total: weeks.length,
    completed,
    skipped: countBy(weeks, "skipped"),
    backlogged: countBy(weeks, "backlogged"),
    done: weeks.filter(isDone).length,
    late: weeks.filter((w) => w.isLate).length,
    unsigned: weeks.filter(
      (w) => w.status === "completed" && w.signature === "Unsigned",
    ).length,
    avgScore: scoredAverage(weeks),
  };
};

const categoryAverages = (weeks) =>
  CATEGORIES.map((c) =>
    average(
      weeks
        .filter((w) => w.status === "completed")
        .map((w) => toNumber(w.categories?.[c.key]?.score)),
    ),
  );

const baseTooltip = {
  backgroundColor: "rgba(30,20,10,0.82)",
  titleColor: "#fff",
  bodyColor: "#e0d5c8",
  borderColor: "rgba(243,121,37,0.35)",
  borderWidth: 1,
  padding: 10,
  cornerRadius: 8,
};

const pctTooltip = {
  ...baseTooltip,
  callbacks: {
    label: (ctx) =>
      `${ctx.dataset.label}: ${ctx.parsed.y === null ? "—" : `${ctx.parsed.y}%`}`,
  },
};

const baseScales = (suffix = "") => ({
  x: { grid: { display: false }, ticks: { color: "#888" } },
  y: {
    beginAtZero: true,
    grid: { color: "rgba(150,130,100,0.12)" },
    ticks: {
      color: "#888",
      precision: 0,
      callback: suffix ? (v) => v + suffix : undefined,
    },
  },
});

const pctScales = {
  ...baseScales("%"),
  y: { ...baseScales("%").y, min: 0, max: 100 },
};

const stackedScales = {
  x: { stacked: true, grid: { display: false }, ticks: { color: "#888" } },
  y: { stacked: true, ...baseScales().y },
};

const MetricCard = ({ label, value, sub, subType = "neutral" }) => (
  <div className="qad-metric-card">
    <p className="qad-metric-card__label">{label}</p>
    <p className="qad-metric-card__value">{value}</p>
    {sub && (
      <p className={`qad-metric-card__sub qad-metric-card__sub--${subType}`}>
        {sub}
      </p>
    )}
  </div>
);

const ChartLegend = ({ items }) => (
  <div className="qad-legend">
    {items.map(({ color, label }) => (
      <span key={label} className="qad-legend__item">
        <span className="qad-legend__dot" style={{ background: color }} />
        {label}
      </span>
    ))}
  </div>
);

const ProgressRow = ({ label, pct }) => (
  <div className="qad-progress-row">
    <div className="qad-progress-row__meta">
      <span>{label}</span>
      <span style={{ color: scoreColor(pct), fontWeight: 500 }}>
        {formatPct(pct)}
      </span>
    </div>
    <div className="qad-progress-row__track">
      <div
        className="qad-progress-row__fill"
        style={{ width: `${pct ?? 0}%`, background: scoreColor(pct) }}
      />
    </div>
  </div>
);

const ChartCard = ({ title, sub, children, className = "" }) => (
  <div className={`qad-chart-card ${className}`}>
    <div className="qad-chart-card__title">{title}</div>
    {sub && <p className="qad-chart-card__sub">{sub}</p>}
    {children}
  </div>
);

const LoadingSkeleton = () => (
  <div className="qad-skeleton-wrap">
    {Array.from({ length: 4 }).map((_, i) => (
      <div key={i} className="qad-skeleton-card" />
    ))}
  </div>
);

const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.key, s.label]));
const BADGE_CLASS = {
  Completed: "qad-badge--done",
  Signed: "qad-badge--done",
  Skipped: "",
  Backlogged: "qad-badge--pending",
  Draft: "qad-badge--pending",
  Unsigned: "qad-badge--pending",
  "Not started": "",
  Refused: "qad-badge--late",
  Late: "qad-badge--late",
};
const Badge = ({ val }) =>
  val === "—" ? (
    "—"
  ) : (
    <span className={`qad-badge ${BADGE_CLASS[val] ?? ""}`}>{val}</span>
  );

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";

const WeekSummaryTable = ({ rows, weekNum }) => {
  const weekRows = rows
    .map((r) => ({ row: r, week: r.weeks.find((w) => w.week === weekNum) }))
    .filter((x) => x.week);

  return (
    <div className="qad-week-summary">
      <p className="qad-week-summary__title">Week {weekNum} summary</p>
      <div className="qad-week-summary__table-wrap">
        <table className="qad-week-summary__table">
          <thead>
            <tr>
              <th>Area</th>
              <th>Checklist</th>
              <th>Score</th>
              <th>Done on</th>
              <th>Status</th>
              <th>Signature</th>
            </tr>
          </thead>
          <tbody>
            {weekRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="qad-week-summary__empty">
                  No records
                </td>
              </tr>
            ) : (
              weekRows.map(({ row, week }) => (
                <tr key={`${row.id}-w${weekNum}`}>
                  <td>{row.areaLabel}</td>
                  <td>{row.checklistName}</td>
                  <td>
                    {week.status === "completed" ? formatPct(week.score) : "—"}
                  </td>
                  <td>{formatDate(week.doneOn)}</td>
                  <td>
                    <Badge val={STATUS_LABEL[week.status] ?? week.status} />{" "}
                    {week.isLate && (
                      <span title={`${week.daysLate} day(s) late`}>
                        <Badge val="Late" />
                      </span>
                    )}
                  </td>
                  <td>
                    <Badge
                      val={week.status === "completed" ? week.signature : "—"}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const WeeklyView = ({ rows, month, year }) => {
  const [selectedId, setSelectedId] = useState(null);
  const stats = useMemo(() => summarize(rows), [rows]);
  const activeRow = rows.find((r) => r.id === selectedId) ?? rows[0] ?? null;

  const weekNums = useMemo(
    () => [...new Set(rows.flatMap((r) => r.weeks.map((w) => w.week)))].sort(
      (a, b) => a - b,
    ),
    [rows],
  );

  const lineData = useMemo(() => {
    const weeks = activeRow?.weeks ?? [];
    const scoreOf = (w, getter) =>
      w.status === "completed" ? getter(w) : null;
    const point = (data, color) => ({
      pointRadius: data.map((v) => (v !== null ? 5 : 0)),
      pointBackgroundColor: color,
      borderColor: color,
      tension: 0.35,
      spanGaps: false,
    });
    const overall = weeks.map((w) => scoreOf(w, (x) => x.score));
    return {
      labels: weeks.map((w) => `Week ${w.week}`),
      datasets: [
        {
          label: "Overall",
          data: overall,
          backgroundColor: "rgba(243,121,37,0.09)",
          fill: true,
          borderWidth: 2.5,
          ...point(overall, C_ORANGE),
        },
        ...CATEGORIES.map((c) => {
          const data = weeks.map((w) =>
            scoreOf(w, (x) => toNumber(x.categories?.[c.key]?.score)),
          );
          return {
            label: c.label,
            data,
            borderDash: [5, 4],
            borderWidth: 1.5,
            ...point(data, c.color),
          };
        }),
      ],
    };
  }, [activeRow]);

  const lateWeeks = stats.weeks.filter((w) => w.isLate);

  return (
    <div className="qad-view">
      <div className="qad-metric-row">
        <MetricCard
          label="Weeks this month"
          value={stats.total}
          sub={`${rows.length} area checklist(s) · ${MONTHS[month - 1]} ${year}`}
        />
        <MetricCard
          label="Completed weeks"
          value={`${stats.completed} / ${stats.total}`}
          sub={`${stats.skipped} skipped · ${stats.backlogged} backlogged`}
          subType="up"
        />
        <MetricCard
          label="Average score"
          value={formatPct(stats.avgScore)}
          sub={
            stats.avgScore === null
              ? "No answered weeks yet"
              : "answered weeks only"
          }
          subType={stats.avgScore !== null && stats.avgScore >= 70 ? "up" : "down"}
        />
        <MetricCard
          label="Late weeks"
          value={lateWeeks.length}
          sub={
            lateWeeks.length
              ? `${stats.unsigned} answered week(s) still unsigned`
              : "All on time"
          }
          subType={lateWeeks.length ? "warn" : "up"}
        />
      </div>

      <ChartCard
        title={
          rows.length > 1 ? (
            <select
              className="qad-store-select__select qad-store-select__select--inline"
              value={activeRow?.id ?? ""}
              onChange={(e) => setSelectedId(Number(e.target.value))}>
              {rows.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.areaLabel} — {r.checklistName}
                </option>
              ))}
            </select>
          ) : activeRow ? (
            `${activeRow.areaLabel} — ${activeRow.checklistName}`
          ) : (
            "Weekly score trend"
          )
        }
        sub="Weekly score trend · overall and per category"
        className="qad-chart-card--full">
        <ChartLegend
          items={[
            { color: C_ORANGE, label: "Overall" },
            ...CATEGORIES.map(({ color, label }) => ({ color, label })),
          ]}
        />
        <div className="qad-chart-wrap">
          <Line
            data={lineData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false }, tooltip: pctTooltip },
              scales: pctScales,
            }}
          />
        </div>
      </ChartCard>

      <div className="qad-weekly-summaries">
        {weekNums.map((wk) => (
          <WeekSummaryTable key={wk} rows={rows} weekNum={wk} />
        ))}
      </div>
    </div>
  );
};

const MonthlyView = ({ rows, month, year }) => {
  const stats = useMemo(() => summarize(rows), [rows]);

  const areaStats = useMemo(
    () =>
      rows.map((r) => ({
        label: `${r.areaLabel} — ${r.checklistName}`,
        short: r.areaName,
        avg: scoredAverage(r.weeks),
        counts: STATUSES.map((s) => countBy(r.weeks, s.key)),
      })),
    [rows],
  );

  const statusBar = {
    labels: areaStats.map((a) => a.short),
    datasets: STATUSES.map((s, i) => ({
      label: s.label,
      data: areaStats.map((a) => a.counts[i]),
      backgroundColor: s.color,
      borderRadius: 3,
      stack: "s",
    })),
  };

  const catAvg = categoryAverages(stats.weeks);
  const categoryBar = {
    labels: CATEGORIES.map((c) => c.label),
    datasets: [
      {
        label: "Average",
        data: catAvg.map((v) => (v === null ? null : Number(v.toFixed(2)))),
        backgroundColor: CATEGORIES.map((c) => c.color),
        borderRadius: 4,
      },
    ],
  };

  const fullyDone = rows.filter(
    (r) => r.weeks.length && r.weeks.every(isDone),
  ).length;

  return (
    <div className="qad-view">
      <div className="qad-metric-row">
        <MetricCard
          label="Area checklists"
          value={rows.length}
          sub={`${fullyDone} with every week done`}
          subType={fullyDone === rows.length ? "up" : "warn"}
        />
        <MetricCard
          label="Completion"
          value={`${stats.total ? Math.round((stats.done / stats.total) * 100) : 0}%`}
          sub={`${stats.done} of ${stats.total} weeks done`}
          subType="up"
        />
        <MetricCard
          label="Average score"
          value={formatPct(stats.avgScore)}
          sub={`${MONTHS[month - 1]} ${year} · answered weeks only`}
          subType={stats.avgScore !== null && stats.avgScore >= 70 ? "up" : "down"}
        />
        <MetricCard
          label="Unsigned weeks"
          value={stats.unsigned}
          sub={stats.unsigned ? "answered but not yet signed" : "All signed"}
          subType={stats.unsigned ? "warn" : "up"}
        />
      </div>

      <div className="qad-chart-row qad-chart-row--wide">
        <ChartCard
          title={`Week status by area — ${MONTHS[month - 1]} ${year}`}>
          <ChartLegend items={STATUSES} />
          <div className="qad-chart-wrap">
            <Bar
              data={statusBar}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: { ...baseTooltip, mode: "index" },
                },
                scales: stackedScales,
              }}
            />
          </div>
        </ChartCard>

        <ChartCard title="Average score per category">
          <div className="qad-chart-wrap">
            <Bar
              data={categoryBar}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: pctTooltip },
                scales: pctScales,
              }}
            />
          </div>
        </ChartCard>
      </div>

      <ChartCard
        title="Area performance this month"
        className="qad-chart-card--full">
        <div className="qad-progress-list">
          {areaStats.length === 0 && (
            <p className="qad-empty">No area checklists this month.</p>
          )}
          {[...areaStats]
            .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1))
            .map((a) => (
              <ProgressRow key={a.label} label={a.label} pct={a.avg} />
            ))}
        </div>
      </ChartCard>
    </div>
  );
};

const YearlyView = ({ rowsByMonth, year }) => {
  const monthStats = rowsByMonth.map(summarize);
  const yearWeeks = monthStats.flatMap((m) => m.weeks);
  const yearStats = summarize(rowsByMonth.flat());

  const statusBar = {
    labels: MONTHS,
    datasets: STATUSES.map((s) => ({
      label: s.label,
      data: monthStats.map((m) => countBy(m.weeks, s.key)),
      backgroundColor: s.color,
      borderRadius: 3,
      stack: "s",
    })),
  };

  const donut = {
    labels: STATUSES.map((s) => s.label),
    datasets: [
      {
        data: STATUSES.map((s) => countBy(yearWeeks, s.key)),
        backgroundColor: STATUSES.map((s) => s.color),
        borderWidth: 2,
        hoverOffset: 6,
      },
    ],
  };

  const avgPerMonth = monthStats.map((m) =>
    m.avgScore === null ? null : Number(m.avgScore.toFixed(2)),
  );
  const scoreLine = {
    labels: MONTHS,
    datasets: [
      {
        label: "Average score",
        data: avgPerMonth,
        borderColor: C_ORANGE,
        backgroundColor: "rgba(243,121,37,0.08)",
        tension: 0.4,
        fill: true,
        pointRadius: avgPerMonth.map((v) => (v !== null ? 5 : 0)),
        pointBackgroundColor: C_ORANGE,
        spanGaps: false,
      },
    ],
  };

  const total = yearStats.total;
  const pctOf = (n) => (total ? Math.round((n / total) * 100) : 0);
  const areaNames = [...new Set(rowsByMonth.flat().map((r) => r.areaName))];

  return (
    <div className="qad-view">
      <div className="qad-metric-row">
        <MetricCard
          label="Total weeks"
          value={total}
          sub={`${year} · ${areaNames.length} area(s)`}
        />
        <MetricCard
          label="Completion rate"
          value={`${pctOf(yearStats.done)}%`}
          sub={`${yearStats.done} of ${total} weeks done`}
          subType={pctOf(yearStats.done) >= 70 ? "up" : "down"}
        />
        <MetricCard
          label="Average score"
          value={formatPct(yearStats.avgScore)}
          sub="answered weeks only"
          subType={
            yearStats.avgScore !== null && yearStats.avgScore >= 70
              ? "up"
              : "down"
          }
        />
        <MetricCard
          label="Late weeks"
          value={yearStats.late}
          sub={`${yearStats.unsigned} answered week(s) still unsigned`}
          subType={yearStats.late ? "warn" : "up"}
        />
      </div>

      <div className="qad-chart-row qad-chart-row--wide">
        <ChartCard title={`Week status per month — ${year}`}>
          <ChartLegend items={STATUSES} />
          <div className="qad-chart-wrap">
            <Bar
              data={statusBar}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: { ...baseTooltip, mode: "index" },
                },
                scales: stackedScales,
              }}
            />
          </div>
        </ChartCard>

        <ChartCard title="Overall status breakdown">
          <div className="qad-chart-wrap qad-chart-wrap--donut">
            <Doughnut
              data={donut}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: "68%",
                plugins: { legend: { display: false }, tooltip: baseTooltip },
              }}
            />
          </div>
          <ChartLegend
            items={STATUSES.map((s) => ({
              color: s.color,
              label: `${s.label} ${pctOf(countBy(yearWeeks, s.key))}%`,
            }))}
          />
        </ChartCard>
      </div>

      <ChartCard
        title={`Average score per month — ${year}`}
        className="qad-chart-card--full">
        <div className="qad-chart-wrap qad-chart-wrap--short">
          <Line
            data={scoreLine}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false }, tooltip: pctTooltip },
              scales: pctScales,
            }}
          />
        </div>
      </ChartCard>
    </div>
  );
};

// A 404 only means there is no data for that month
const isFailed = (query) => query.isError && query.error?.status !== 404;

const LoadError = () => (
  <p className="qad-empty">
    Could not load the dashboard. Please check your connection and try again.
  </p>
);

// Months that have not started yet are not counted in the year
const isFutureMonth = (month, year) => {
  const now = new Date();
  return year * 12 + month > now.getFullYear() * 12 + now.getMonth() + 1;
};

const listOf = (data) => data?.data?.data ?? data?.data ?? [];

// No yearly summary endpoint yet, so this calls my-checklists once per month
const YearlyWrapper = ({ year }) => {
  const queries = [
    useGetMyChecklistsQuery({ month: 1, year }),
    useGetMyChecklistsQuery({ month: 2, year }),
    useGetMyChecklistsQuery({ month: 3, year }),
    useGetMyChecklistsQuery({ month: 4, year }),
    useGetMyChecklistsQuery({ month: 5, year }),
    useGetMyChecklistsQuery({ month: 6, year }),
    useGetMyChecklistsQuery({ month: 7, year }),
    useGetMyChecklistsQuery({ month: 8, year }),
    useGetMyChecklistsQuery({ month: 9, year }),
    useGetMyChecklistsQuery({ month: 10, year }),
    useGetMyChecklistsQuery({ month: 11, year }),
    useGetMyChecklistsQuery({ month: 12, year }),
  ];

  if (queries.some((q) => q.isLoading)) return <LoadingSkeleton />;
  if (queries.some(isFailed)) return <LoadError />;
  const rowsByMonth = queries.map((q, i) =>
    isFutureMonth(i + 1, year) ? [] : toRows(listOf(q.data), i + 1, year),
  );
  return <YearlyView rowsByMonth={rowsByMonth} year={year} />;
};

const TABS = [
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "yearly", label: "Yearly" },
];

const Dashboard = () => {
  const now = new Date();
  const [activeTab, setActiveTab] = useState("weekly");
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const { data, isLoading, isError, error } = useGetMyChecklistsQuery(
    { month, year },
    { skip: activeTab === "yearly" },
  );
  const rows = useMemo(
    () => toRows(listOf(data), month, year),
    [data, month, year],
  );

  const renderView = () => {
    if (activeTab === "yearly") return <YearlyWrapper year={year} />;
    if (isLoading) return <LoadingSkeleton />;
    if (isFailed({ isError, error })) return <LoadError />;
    if (activeTab === "weekly")
      return <WeeklyView rows={rows} month={month} year={year} />;
    return <MonthlyView rows={rows} month={month} year={year} />;
  };

  return (
    <div className="qad">
      <div className="qad__header">
        <div className="qad__header-left">
          <div>
            <h1 className="qad__title">Aurora Depot — QA Dashboard</h1>
            <p className="qad__subtitle">
              QA Checklist monitoring ·{" "}
              {activeTab === "yearly" ? year : `${MONTHS[month - 1]} ${year}`}
            </p>
          </div>
        </div>

        <div className="qad__filters">
          {activeTab !== "yearly" && (
            <select
              className="qad__filter-select"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          )}
          <select
            className="qad__filter-select"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}>
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map(
              (y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ),
            )}
          </select>
        </div>
      </div>

      <div className="qad__tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={`qad__tab${activeTab === t.key ? " qad__tab--active" : ""}`}
            onClick={() => setActiveTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="qad__body">{renderView()}</div>
    </div>
  );
};

export default Dashboard;
