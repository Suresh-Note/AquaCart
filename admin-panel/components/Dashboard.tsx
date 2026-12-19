"use client";
import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  LayoutGrid,
  LogOut,
  Package,
  Store,
  Wallet,
  Wrench,
} from "lucide-react";
import DealerApplications from "./DealerApplications";
import ServiceDesk from "./ServiceDesk";
import LiveOrders from "./LiveOrders";
import DemoNotice from "./DemoNotice";
import { stages, labels } from "../lib/fulfillment";
import {
  useRecords,
  money,
  sum,
  dayKey,
  displayDate,
  type Order,
} from "./operations";

const tabs = ["Overview", "Orders", "Dealers", "Service desk"] as const;
type Tab = (typeof tabs)[number];
const icons = [LayoutGrid, Package, Store, Wrench];
const colors = ["#f4a63c", "#9073ed", "#4382ec", "#0bb69c"];
function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panelhead">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
function Activity({ rows }: { rows: Order[] }) {
  const [days, setDays] = useState(7);
  const bars = Array.from({ length: days }, (_, i) => {
    const date = new Date(Date.now() - (days - i - 1) * 86400000);
    return { date, retail: 0, wholesale: 0 };
  });
  const byDate = new Map(bars.map((bar) => [dayKey(bar.date), bar]));
  for (const row of rows) {
    const bar = row.createdAt && byDate.get(dayKey(row.createdAt.toDate()));
    if (bar) bar[row.priceTier ?? "retail"]++;
  }
  const max = Math.max(...bars.map((b) => b.retail + b.wholesale));
  const step = Math.max(1, Math.ceil(max / 4));
  return (
    <Panel
      title="Order activity"
      action={
        <select
          aria-label="Chart period"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          <option value="7">Last 7 days</option>
          <option value="14">Last 14 days</option>
        </select>
      }
    >
      <div className="legend">
        <span>
          <i />
          Retail
        </span>
        <span>
          <i />
          Wholesale
        </span>
      </div>
      <div className="chart">
        {[4, 3, 2, 1, 0].map((n) => (
          <div className="rule" key={n} style={{ bottom: n * 25 + "%" }}>
            <span>{step * n}</span>
          </div>
        ))}
        {bars.map(({ date, retail, wholesale }, i) => {
          const text =
            displayDate(date) +
            " · " +
            retail +
            " retail · " +
            wholesale +
            " wholesale";
          return (
            <div className="bar" tabIndex={0} key={i} aria-label={text}>
              <div className="tooltip">{text}</div>
              {retail + wholesale > 0 && <small>{retail + wholesale}</small>}
              <div style={{ height: (wholesale / (step * 4)) * 100 + "%" }} />
              <div style={{ height: (retail / (step * 4)) * 100 + "%" }} />
              <span>
                {days === 7
                  ? displayDate(date)
                  : i % 2 === 1
                    ? date.toLocaleDateString("en-GB", {
                        day: "numeric",
                        timeZone: "Asia/Kolkata",
                      })
                    : ""}
              </span>
            </div>
          );
        })}
        {!max && <b className="noactivity">No orders in this period</b>}
      </div>
    </Panel>
  );
}
function Status({
  rows,
  show,
}: {
  rows: Order[];
  show: (stage: string) => void;
}) {
  const counts = stages.map(
    (stage) => rows.filter((r) => r.orderStatus === stage).length,
  );
  let end = 0;
  const slices = counts.map((n, i) => {
    const start = end;
    end += (100 * n) / (rows.length || 1);
    return colors[i] + " " + start + "% " + end + "%";
  });
  return (
    <Panel title="Order status" action={<span className="sub">All time</span>}>
      <div className="breakdown">
        <div
          className="ring"
          style={{
            background: rows.length
              ? "conic-gradient(" + slices.join(",") + ",#eaf0f4 0)"
              : undefined,
          }}
        >
          <div>
            <strong>{rows.length}</strong>Orders
          </div>
        </div>
        <div className="states">
          {stages.map((stage, i) => (
            <button key={stage} onClick={() => show(stage)}>
              <i style={{ background: colors[i] }} />
              {labels[stage]}
              <b>{counts[i]}</b>
            </button>
          ))}
        </div>
      </div>
    </Panel>
  );
}
export default function Dashboard({
  logout,
  email,
}: {
  logout: () => void;
  email: string;
}) {
  const [tab, setTab] = useState<Tab>("Overview"),
    [initial, setInitial] = useState("");
  const orders = useRecords("orders"),
    dealers = useRecords("users"),
    service = useRecords("serviceBookings");
  const sources = [orders, dealers, service];
  const target = sources[tabs.indexOf(tab) - 1];
  const open = (next: Tab, filter = "") => {
    setTab(next);
    setInitial(filter);
    window.scrollTo(0, 0);
  };
  const overview = tab === "Overview";
  const o = orders.rows,
    d = dealers.rows,
    s = service.rows;
  const cards = [
    {
      label: "Order value",
      icon: Wallet,
      value: o && money(sum(o)),
      note:
        o && money(sum(o.filter((r) => r.paymentStatus === "due"))) + " due",
      tab: tabs[1],
    },
    {
      label: "Total orders",
      icon: Package,
      value: o?.length,
      note:
        o &&
        o.filter((r) => r.orderStatus === "delivered").length + " delivered",
      tab: tabs[1],
    },
    {
      label: "Dealers",
      icon: Store,
      value: d?.length,
      note:
        d &&
        d.filter((r) => r.dealerStatus === "pending").length +
          " pending approval",
      tab: tabs[2],
    },
    {
      label: "Service requests",
      icon: Wrench,
      value: s?.length,
      note: s && s.filter((r) => r.status !== "completed").length + " open",
      tab: tabs[3],
    },
  ];
  const sync = sources.some((r) => r.error)
    ? "Sync issue"
    : sources.some((r) => r.cached)
      ? "Offline"
      : sources.some((r) => !r.rows)
        ? "Syncing"
        : "Live";
  return (
    <>
      <header>
        <div className="wrap top">
          <button className="brand" onClick={() => open("Overview")}>
            <svg width="35" height="38" viewBox="0 0 36 40" aria-hidden="true">
              <path
                fill="#00ae9e"
                d="M18 1C15 6 2 18 2 24a16 16 0 0032 0C34 17 21 6 18 1Z"
              />
              <path fill="#076a78" d="M2 24c11-9 18 7 32-3C36 44 3 47 2 24Z" />
              <path
                fill="none"
                stroke="#fff"
                strokeWidth="2.6"
                strokeLinecap="round"
                d="M9 25q1 6 7 7"
              />
            </svg>
            AquaCart
          </button>
          <nav>
            {tabs.map((name, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={name}
                  aria-current={name === tab ? "page" : undefined}
                  onClick={() => open(name)}
                >
                  <Icon size={18} />
                  {name}
                </button>
              );
            })}
          </nav>
          <div className="user">
            <span className="avatar" title={email}>
              {email.slice(0, 1).toUpperCase()}
            </span>
            Admin
            <button
              className="icon"
              title="Sign out"
              aria-label="Sign out"
              onClick={logout}
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <DemoNotice />
        <div className="heading">
          <div>
            <h1>{overview ? "Dashboard" : tab}</h1>
            <span className={"sync " + sync}>
              {process.env.NEXT_PUBLIC_FIREBASE_EMULATOR_HOST && sync === "Live"
                ? "Local demo"
                : sync}
            </span>
          </div>
          <span className="date">
            <CalendarDays size={17} />
            {new Date().toLocaleDateString("en-GB", {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "Asia/Kolkata",
            })}
          </span>
        </div>
        {sources.map(
          (r, i) =>
            r.error && (
              <p role="alert" key={i}>
                Could not load {tabs[i + 1].toLowerCase()}. Check your
                connection and admin permissions.
              </p>
            ),
        )}
        {overview && (
          <>
            <div className="metrics">
              {cards.map(({ icon: Icon, label, value, note, tab: dest }) => (
                <button
                  className="metric"
                  key={label}
                  onClick={() => open(dest)}
                >
                  <span>
                    <Icon size={19} />
                  </span>
                  {label}
                  <ArrowUpRight className="jump" size={17} />
                  <strong>{value ?? "—"}</strong>
                  <small>{note ?? "Awaiting data"}</small>
                </button>
              ))}
            </div>
            {o && (
              <div className="charts">
                <Activity rows={o} />
                <Status rows={o} show={(stage) => open("Orders", stage)} />
              </div>
            )}
          </>
        )}
        <Panel
          title={
            overview
              ? "Recent orders"
              : tab === "Orders"
                ? "All orders"
                : tab === "Dealers"
                  ? "Dealer applications"
                  : "Service requests"
          }
          action={
            overview ? (
              <button className="link" onClick={() => open("Orders")}>
                View all orders <ArrowRight size={16} />
              </button>
            ) : (
              <span className="sub">{target?.rows?.length ?? "—"} total</span>
            )
          }
        >
          {(overview || tab === "Orders") && o ? (
            <LiveOrders
              key={tab + initial}
              rows={o}
              recent={overview}
              initial={initial}
            />
          ) : tab === "Dealers" && d ? (
            <DealerApplications rows={d} />
          ) : tab === "Service desk" && s ? (
            <ServiceDesk rows={s} />
          ) : (
            <p className="blank">
              {(target ?? orders).error
                ? "Data unavailable"
                : "Waiting for data…"}
            </p>
          )}
        </Panel>
      </main>
    </>
  );
}
