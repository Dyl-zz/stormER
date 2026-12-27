import { useState, useRef, useEffect } from "react";
import sample from "../public/sample.json";
import "./canvas.css";

const recipes = {
  EBITDA: ["Operating income", "Depreciation", "Amortization"],
  EBITDAR: ["Operating income", "Depreciation", "Amortization", "Rent expense"],
  "Current ratio": ["Current assets", "Current liabilities"],
} as const;
type Recipe = keyof typeof recipes;
type Metric = keyof typeof sample.values;
type Point = { x: number; y: number };
const names = Object.keys(recipes) as Recipe[];
const metrics = Object.keys(sample.values) as Metric[];
function calculate(key: Recipe, data: typeof sample) {
  const values = recipes[key].map((k) => data.values[k]);
  if (!values.every(Number.isFinite)) throw Error("Missing input");
  if (key === "Current ratio") {
    if (!values[1]) throw Error("Zero denominator");
    return (values[0] / values[1]).toFixed(2) + "×";
  }
  return "$" + values.reduce((a, b) => a + b, 0) + "M";
}
function layout(key: Recipe, portrait = false): Record<string, Point> {
  const xy = portrait
    ? key === "Current ratio"
      ? [
          [450, 25],
          [450, 575],
        ]
      : [
          [325, 40],
          [575, 40],
          [key === "EBITDA" ? 450 : 325, 560],
          [575, 560],
        ]
    : key === "Current ratio"
      ? [
          [145, 300],
          [755, 300],
        ]
      : [
          [170, 150],
          [170, 450],
          [730, key === "EBITDA" ? 300 : 150],
          [730, 450],
        ];
  const nodes: Record<string, Point> = { result: { x: 450, y: 300 } };
  recipes[key].forEach((k, i) => (nodes[k] = { x: xy[i][0], y: xy[i][1] }));
  return nodes;
}
const icons = {
  source:
    "M4 5C4 1 20 1 20 5S4 9 4 5V19C4 23 20 23 20 19V5 M4 12C4 16 20 16 20 12",
  refresh: "M20 11a8 8 0 1 0-2 6M20 4v7h-7",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  fit: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  history: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v6l4 2",
  logo: "M5 5L12 12 19 5M12 12L5 19M12 12L19 19 M3 3h4v4H3z M17 3h4v4h-4z M3 17h4v4H3z M17 17h4v4h-4z",
};
function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={icons[name]} />
    </svg>
  );
}
export default function App() {
  const [recipe, setRecipe] = useState<Recipe>("EBITDA");
  const [points, setPoints] = useState(() => layout("EBITDA"));
  const [data, setData] = useState(sample);
  const [notes, setNotes] = useState<Partial<Record<Recipe, string>>>({});
  const [filter, setFilter] = useState("");
  const [detail, show] = useState<Metric | "result" | "history" | "">("");
  const [busy, setBusy] = useState(false);
  const [message, status] = useState("Local preview");
  const [history, record] = useState<string[]>([]);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [portrait, setPortrait] = useState(false);
  const [scale, resize] = useState(1);
  const area = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    key: string;
    start: Point;
    origin: Point;
    moved: boolean;
  } | null>(null);
  const inputs: readonly Metric[] = recipes[recipe];
  const lastPortrait = useRef(false);
  const ratio = recipe === "Current ratio",
    factor = zoom * scale;
  const result = calculate(recipe, data);
  const matches = (s: string) =>
    s.toLowerCase().includes(filter.toLowerCase().trim());
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const tall = width < 600 && height > width;
      if (lastPortrait.current !== tall) {
        lastPortrait.current = tall;
        setPortrait(tall);
        setPoints(layout(recipe, tall));
        setPan({ x: 0, y: 0 });
        setZoom(1);
      }
      resize(
        tall
          ? Math.min(width / 460, height / 750)
          : Math.min(width / 900, height / 600, 1.35),
      );
    });
    observer.observe(area.current!);
    return () => observer.disconnect();
  }, [recipe]);
  function reset(key: Recipe) {
    setRecipe(key);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setPoints(layout(key, portrait));
    show("");
  }
  async function refresh() {
    setBusy(true);
    status("Loading sample inputs…");
    try {
      const res = await fetch("/sample.json", { cache: "no-store" });
      if (!res.ok) throw Error();
      const fresh: typeof sample = await res.json();
      if (fresh.unit !== sample.unit || !fresh.period) throw Error();
      names.forEach((k) => calculate(k, fresh));
      await new Promise((resolve) => setTimeout(resolve, 600));
      const time = new Date().toLocaleTimeString();
      setData(fresh);
      show((current) => (current === "result" ? "" : current));
      status("Refreshed " + time);
      record((old) => [
        time +
          " · " +
          recipe +
          " " +
          calculate(recipe, fresh) +
          " · " +
          fresh.period,
        ...old,
      ]);
    } catch {
      status("Refresh failed · previous values shown");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="workspace">
      <header>
        <strong>
          <i>
            <Icon name="logo" />
          </i>
          Research Canvas
        </strong>
        <span className="crumb">
          Workspace　 /　 <b>Battery Co.</b>
        </span>
        <span className="demo">Sample data</span>
        <button className="run" disabled={busy} onClick={refresh}>
          <Icon name="refresh" />
          {busy ? "Refreshing…" : "Refresh all"}
        </button>
      </header>
      <aside>
        <h2>Module library</h2>
        <label>
          <Icon name="search" />
          <input
            aria-label="Search modules"
            placeholder="Search modules"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
        <h3>Calculations</h3>
        {names.filter(matches).map((k) => (
          <button
            key={k}
            className={"item " + (k === recipe ? "chosen" : "")}
            disabled={busy}
            onClick={() => reset(k)}
          >
            <i>ƒ</i>
            {k}
            {k === recipe && <span>✓</span>}
          </button>
        ))}
        <h3>Data retrieval</h3>
        {metrics.filter(matches).map((k) => (
          <button className="item" key={k} onClick={() => show(k)}>
            <i className="orange">
              <Icon name="source" />
            </i>
            {k}
            {inputs.includes(k) && <span className="dot" />}
          </button>
        ))}
        {![...metrics, ...names].some(matches) && <p>No matching modules</p>}
        <footer>
          <button className="item" onClick={() => show("history")}>
            <Icon name="history" />
            Run history <span>{history.length}</span>
          </button>
        </footer>
      </aside>
      <main className={busy ? "working" : ""}>
        <div className="heading">
          <h1>{ratio ? "Liquidity" : "Earnings"} analysis</h1>
          <p>
            {data.period}　·　{inputs.length} inputs　·　1 calculation
          </p>
        </div>
        <div
          className="area"
          ref={area}
          onPointerDown={(e) => {
            const target = (e.target as Element).closest<HTMLButtonElement>(
              "[data-node]",
            );
            const key = target?.dataset.node ?? "";
            drag.current = {
              key,
              start: { x: e.clientX, y: e.clientY },
              origin: key ? points[key] : pan,
              moved: false,
            };
            (target ?? e.currentTarget).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            const dx = e.clientX - d.start.x,
              dy = e.clientY - d.start.y;
            if (!d.moved && Math.hypot(dx, dy) < 4) return;
            d.moved = true;
            if (d.key)
              setPoints((old) => ({
                ...old,
                [d.key]: {
                  x: d.origin.x + dx / factor,
                  y: d.origin.y + dy / factor,
                },
              }));
            else setPan({ x: d.origin.x + dx, y: d.origin.y + dy });
          }}
          onPointerUp={() => {
            const d = drag.current;
            setTimeout(() => {
              if (drag.current === d) drag.current = null;
            }, 0);
          }}
          onPointerCancel={() => (drag.current = null)}
          onClick={(e) => {
            if (drag.current?.moved && e.detail) {
              drag.current = null;
              return;
            }
            const key = (e.target as Element).closest<HTMLButtonElement>(
              "[data-node]",
            )?.dataset.node;
            show(
              key === "result"
                ? "result"
                : (metrics.find((k) => k === key) ?? ""),
            );
          }}
        >
          <div
            className="plane"
            style={{
              transform:
                "translate(" +
                pan.x +
                "px," +
                pan.y +
                "px) scale(" +
                factor +
                ")",
            }}
          >
            <svg className="edges" width="900" height="600">
              {inputs.map((k) => {
                const a = points[k],
                  b = points.result,
                  t = Math.atan2(b.y - a.y, b.x - a.x);
                return (
                  <g key={k}>
                    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
                    <path
                      d="M-5 -6L2 0 -5 6"
                      transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${(t * 180) / Math.PI})`}
                    />
                    <circle
                      cx={b.x - 109 * Math.cos(t)}
                      cy={b.y - 109 * Math.sin(t)}
                      r="5"
                    />
                  </g>
                );
              })}
            </svg>
            {([...inputs, "result"] as const).map((k) => {
              const calc = k === "result";
              return (
                <button
                  key={k}
                  data-node={k}
                  className={"node " + (calc ? "calc" : "")}
                  style={{ left: points[k].x, top: points[k].y }}
                >
                  {calc ? <em>ƒx</em> : <Icon name="source" />}
                  <span>{calc ? recipe : k}</span>
                  <strong>{calc ? result : "$" + data.values[k] + "M"}</strong>
                  {calc ? (
                    <small>
                      {ratio
                        ? "A ÷ B"
                        : inputs.map((_, i) => "ABCD"[i]).join(" + ")}
                    </small>
                  ) : (
                    <small>{"ABCD"[inputs.indexOf(k)]}</small>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <div className="controls">
          <button
            aria-label="Zoom out"
            onClick={() => setZoom(Math.max(0.5, zoom - 0.15))}
          >
            −
          </button>
          {Math.round(zoom * 100)}%
          <button
            aria-label="Zoom in"
            onClick={() => setZoom(Math.min(3, zoom + 0.15))}
          >
            +
          </button>
          <button
            aria-label="Fit and reset layout"
            onClick={() => reset(recipe)}
          >
            <Icon name="fit" />
          </button>
        </div>
        <div className="hint">Drag to move · Click to inspect</div>
        <button
          className="history"
          onClick={() => show("history")}
          aria-label="View runs"
        >
          <Icon name="history" />
        </button>
        {detail && (
          <section key={detail} className={detail === "result" ? "editor" : ""}>
            <button
              className="close"
              aria-label="Close"
              onClick={() => show("")}
            >
              ×
            </button>
            <h3>
              {detail === "history"
                ? "Session"
                : detail === "result"
                  ? "Calculation"
                  : "Data retrieval"}
            </h3>
            <h2>
              {detail === "history"
                ? "Run history"
                : detail === "result"
                  ? recipe
                  : detail}
            </h2>
            {detail === "history" ? (
              history.length ? (
                history.map((entry, i) => <p key={i}>{entry}</p>)
              ) : (
                <p>Refresh to record a run. History lasts until you reload.</p>
              )
            ) : detail === "result" ? (
              <>
                <div className="equation">
                  <code>
                    {inputs
                      .map((_, i) => "ABCD"[i])
                      .join(ratio ? " ÷ " : " + ")}
                  </code>
                  <strong>{result}</strong>
                </div>
                <h3>Input assumptions · USD millions</h3>
                <form
                  key={recipe}
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    const values = { ...data.values };
                    for (const key of inputs)
                      values[key] = Number(form.get(key));
                    setData({ ...data, values });
                    status("Edited sample inputs");
                    show("");
                  }}
                >
                  {inputs.map((k, i) => (
                    <label key={k}>
                      <b>{"ABCD"[i]}</b>
                      {k}
                      <input
                        type="number"
                        name={k}
                        required
                        step="any"
                        defaultValue={data.values[k]}
                        onInput={(e) =>
                          e.currentTarget.setCustomValidity(
                            k === "Current liabilities" &&
                              e.currentTarget.valueAsNumber === 0
                              ? "Liabilities cannot be zero."
                              : "",
                          )
                        }
                      />
                    </label>
                  ))}
                  <p>
                    Apply to update the canvas. Refresh all restores the sample
                    values.
                  </p>
                  <button className="run" disabled={busy}>
                    Apply inputs
                  </button>
                </form>
                <h3>Research notes</h3>
                <textarea
                  aria-label="Research notes"
                  placeholder="Why use these assumptions?"
                  value={notes[recipe] ?? ""}
                  onChange={(e) =>
                    setNotes({ ...notes, [recipe]: e.target.value })
                  }
                />
                <p>
                  Notes stay with this calculation until you reload the page.
                </p>
                {!ratio && (
                  <button
                    className="toggle"
                    disabled={busy}
                    onClick={() =>
                      reset(recipe === "EBITDA" ? "EBITDAR" : "EBITDA")
                    }
                  >
                    {recipe === "EBITDA"
                      ? "+ Connect rent expense"
                      : "Disconnect rent expense"}
                  </button>
                )}
              </>
            ) : (
              <>
                <strong>
                  ${data.values[detail]}M · {data.period}
                </strong>
                <p>Battery Co. · Fictional figures in USD millions.</p>
                <a href="/sample.json" target="_blank" rel="noreferrer">
                  Inspect source JSON ↗
                </a>
                <p>
                  {inputs.includes(detail)
                    ? "Feeds " + recipe
                    : "Available in the library"}
                </p>
                {names
                  .filter(
                    (k) =>
                      (recipes[k] as readonly Metric[]).includes(detail) &&
                      k !== recipe,
                  )
                  .map((k) => (
                    <button
                      key={k}
                      className="run"
                      disabled={busy}
                      onClick={() => reset(k)}
                    >
                      Open {k}
                    </button>
                  ))}
              </>
            )}
          </section>
        )}
      </main>
      <div className="status">
        <span className="dot" />
        Data retrieval <span className="dot green" />
        Calculation <span role="status">{message}</span>
      </div>
    </div>
  );
}
