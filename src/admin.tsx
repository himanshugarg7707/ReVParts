import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, Navigate } from "react-router-dom";
import {
  Activity,
  Bell,
  Boxes,
  CalendarDays,
  CarFront,
  ChartNoAxesCombined,
  ClipboardCheck,
  LayoutDashboard,
  Menu,
  Plus,
  QrCode,
  Recycle,
  Settings,
  ShoppingBag,
  Users,
  X,
  PackageCheck,
  IndianRupee,
  CircleAlert,
  Store,
  LogOut,
  Database,
  ChevronRight,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Line,
  LineChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Badge,
  Brand,
  Card,
  Empty,
  Info,
  PageHeading,
  Select,
  Table,
} from "./ui";
import {
  can,
  categories,
  money,
  paths,
  purchasable,
  totalCost,
} from "./domain";
import { useStore } from "./store";
const nav = [
  {
    title: "WORKSPACE",
    links: [
      ["dashboard", "Overview", LayoutDashboard],
      ["vehicles", "Vehicles", CarFront],
      ["inventory", "Parts inventory", Boxes],
      ["recovery", "Recovery workflow", Recycle],
    ],
  },
  {
    title: "COMMERCE",
    links: [
      ["qr-labels", "QR labels", QrCode],
      ["orders", "Orders", ShoppingBag],
      ["analytics", "Analytics", ChartNoAxesCombined],
    ],
  },
  {
    title: "ADMINISTRATION",
    links: [
      ["staff", "Staff & roles", Users],
      ["settings", "Settings", Settings],
    ],
  },
] as const;
export function AdminLayout() {
  const { user, demo, logout, data } = useStore();
  const { pathname } = useLocation();
  const section = pathname.split("/")[2] || "dashboard";
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState(false);
  if (!user || user.role === "Customer")
    return (
      <Navigate to="/admin/login" replace state={{ returnTo: pathname }} />
    );
  const current =
    nav.flatMap((g) => [...g.links]).find((l) => l[0] === section)?.[1] ||
    "Overview";
  return (
    <div className="admin-shell">
      {open && (
        <button
          aria-label="Close navigation"
          className="mobile-scrim"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={"sidebar " + (open ? "sidebar-open" : "")}>
        <div className="sidebar-brand">
          <Brand to="/admin/dashboard" />
          <button
            className="icon mobile-only"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <X size={19} />
          </button>
        </div>
        <div className="workspace">
          <div className="workspace-icon">
            <Database size={16} />
          </div>
          <div>
            <strong>Recovery Operations</strong>
            <small>Administration portal</small>
          </div>
        </div>
        <nav>
          {nav.map((g) => {
            const links = g.links.filter((l) => can(user.role, l[0]));
            return (
              links.length > 0 && (
                <div className="nav-group" key={g.title}>
                  <div>{g.title}</div>
                  {links.map(([path, label, Icon]) => (
                    <NavLink
                      key={path}
                      to={"/admin/" + path}
                      onClick={() => setOpen(false)}
                    >
                      <Icon size={18} />
                      {label}
                    </NavLink>
                  ))}
                </div>
              )
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <Link to="/marketplace">
            <Store size={17} /> View marketplace
          </Link>
          <button onClick={() => void logout()}>
            <LogOut size={17} /> Sign out
          </button>
        </div>
      </aside>
      <div className="admin-body">
        <header className="topbar">
          <div className="crumb">
            <button
              className="icon mobile-only"
              aria-label="Open navigation"
              onClick={() => setOpen(true)}
            >
              <Menu size={21} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={14} />
            <strong>{current}</strong>
          </div>
          <div className="top-right">
            {demo && (
              <span className="demo-tag">
                <i /> Demo mode
              </span>
            )}
            <div className="alert-anchor">
              <button
                className="icon"
                aria-label="Recovery alerts"
                aria-expanded={alerts}
                onClick={() => setAlerts((v) => !v)}
              >
                <Bell size={19} />
              </button>
              {alerts && (
                <div className="alert-pop">
                  <strong>Recovery alerts</strong>
                  <p>
                    {data.parts.filter((p) => p.inspection?.hazardous).length}{" "}
                    components flagged for specialist handling.
                  </p>
                  <Link to="/admin/recovery" onClick={() => setAlerts(false)}>
                    Open recovery queue
                  </Link>
                </div>
              )}
            </div>
            <div className="avatar" title={user.email}>
              {data.staff
                .find((s) => s.id === user.id)
                ?.name.split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("") || user.email.slice(0, 2).toUpperCase()}
            </div>
            <div className="top-user">
              <strong>
                {data.staff.find((s) => s.id === user.id)?.name ||
                  user.email.split("@")[0]}
              </strong>
              <small>{user.role}</small>
            </div>
          </div>
        </header>
        <main className="admin-content">
          {can(user.role, section) ? (
            <Outlet />
          ) : (
            <Empty
              title="Access restricted"
              description="Your staff role does not have access to this workspace."
            >
              <Link className="button" to="/admin/dashboard">
                Back to overview
              </Link>
            </Empty>
          )}
        </main>
      </div>
    </div>
  );
}
const palette = [
  "#237953",
  "#649f83",
  "#e4a84c",
  "#7e91ad",
  "#906f9d",
  "#aeb6b5",
];
function dayIn(date: string, days: number) {
  return !days || new Date(date).getTime() >= Date.now() - days * 86400000;
}
const monthKey = (d: Date) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
const shortDate = (d: string) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
export function Dashboard({ analytics = false }: { analytics?: boolean }) {
  const { data, user } = useStore();
  const [range, setRange] = useState("180");
  const [category, setCategory] = useState("");
  const [trend, setTrend] = useState("Parts extracted");
  const [breakdown, setBreakdown] = useState("Recovery pathways");
  const parts = data.parts.filter(
    (p) =>
      dayIn(p.extraction, +range) && (!category || category === p.category),
  );
  const vehicles = data.vehicles.filter(
    (v) =>
      dayIn(v.date, +range) &&
      (!category || parts.some((p) => p.vehicleId === v.id)),
  );
  const orders = data.orders.filter(
    (o) =>
      dayIn(o.date, +range) &&
      o.status !== "Cancelled" &&
      (!category || o.items.some((i) => parts.some((p) => p.id === i.id))),
  );
  const scopedItems = (o: (typeof orders)[number]) =>
    o.items.filter((i) => !category || parts.some((p) => p.id === i.id));
  const revenue = orders.reduce(
    (s, o) => s + scopedItems(o).reduce((n, i) => n + i.price * i.qty, 0),
    0,
  );
  const queue = parts.filter((p) =>
    ["Extracted", "Awaiting inspection", "Under testing"].includes(p.status),
  );
  const assessed = parts.filter((p) => p.assessment);
  const recovered = assessed.filter(
    (p) => p.assessment!.chosen !== "Authorized disposal",
  );
  const estimatedWeightFor = (p: (typeof recovered)[number]) => {
    const a = p.assessment!;
    return a.chosen === "Direct reuse"
      ? p.weight
      : a.chosen === "Material recovery"
        ? (Math.min(p.weight, a.material.weight) * a.material.percent) / 100
        : Math.min(p.weight, a.process.weight);
  };
  const estimatedWeight = recovered.reduce(
    (sum, p) => sum + estimatedWeightFor(p),
    0,
  );
  const efficiency = assessed.length
    ? Math.round((recovered.length / assessed.length) * 100)
    : 0;
  const distribution = paths.map((name, i) => ({
    name,
    value: assessed.filter((p) => p.assessment!.chosen === name).length,
    color: palette[i],
  }));
  const groupParts = (key: (p: (typeof parts)[number]) => string) => {
    const counts = new Map<string, number>();
    for (const part of parts) {
      const label = key(part);
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    return [...counts]
      .sort((a, b) => b[1] - a[1])
      .map(([name, value], i) => ({
        name,
        value,
        color: palette[i % palette.length],
      }));
  };
  const breakdownRows =
    analytics || breakdown === "Recovery pathways"
      ? distribution
      : breakdown === "Parts by category"
        ? groupParts((p) => p.category)
        : breakdown === "Inventory status"
          ? groupParts((p) => p.status)
          : distribution
              .filter((d) => d.name !== "Authorized disposal")
              .map((d) => ({
                ...d,
                value: Number(
                  recovered
                    .filter((p) => p.assessment?.chosen === d.name)
                    .reduce((sum, p) => sum + estimatedWeightFor(p), 0)
                    .toFixed(1),
                ),
              }));
  const breakdownTotal = breakdownRows.reduce((sum, d) => sum + d.value, 0);
  const breakdownUnit =
    breakdown === "Estimated diversion"
      ? "Estimated kg"
      : breakdown === "Recovery pathways"
        ? "Assessed"
        : "Parts";
  const now = new Date();
  const start = new Date(Date.now() - Number(range) * 86400000);
  const monthCount =
    (now.getFullYear() - start.getFullYear()) * 12 +
    now.getMonth() -
    start.getMonth() +
    1;
  const populatedMonths = [
    ...new Set([
      ...parts.map((p) => p.extraction.slice(0, 7)),
      ...orders.map((o) => o.date.slice(0, 7)),
    ]),
  ].sort();
  const months =
    range === "0"
      ? populatedMonths.length
        ? populatedMonths
        : [monthKey(now)]
      : Array.from({ length: monthCount }, (_, i) =>
          monthKey(
            new Date(now.getFullYear(), now.getMonth() - monthCount + 1 + i, 1),
          ),
        );
  const showYear = months[0]?.slice(0, 4) !== months.at(-1)?.slice(0, 4);
  const monthly = months.map((k) => {
    const d = new Date(k + "-01T12:00:00");
    return {
      month: d.toLocaleDateString("en-IN", {
        month: "short",
        year: showYear ? "2-digit" : undefined,
      }),
      parts: parts.filter((p) => p.extraction.startsWith(k)).length,
      revenue: orders
        .filter((o) => o.date.startsWith(k))
        .reduce(
          (s, o) => s + scopedItems(o).reduce((v, p) => v + p.price * p.qty, 0),
          0,
        ),
    };
  });
  const stats = [
    ["Vehicles received", vehicles.length, CarFront, "Intake records"],
    ["Components extracted", parts.length, Boxes, "Across the selected period"],
    ["Direct reuse", distribution[0].value, Recycle, "Components classified"],
    [
      "Pending inspection",
      queue.length,
      ClipboardCheck,
      "In the inspection queue",
    ],
    [
      "Active listings",
      parts.filter(purchasable).length,
      PackageCheck,
      "Available on marketplace",
    ],
    [
      "Parts sold",
      orders.reduce(
        (s, o) => s + scopedItems(o).reduce((v, i) => v + i.qty, 0),
        0,
      ),
      ShoppingBag,
      "Units ordered",
    ],
    [
      "Parts revenue",
      money(revenue, data.currency),
      IndianRupee,
      "Excludes shipping",
    ],
    [
      "Recovery efficiency",
      efficiency + "%",
      Activity,
      "Of assessed components",
    ],
    [
      "Refurbishment candidates",
      distribution[2].value,
      Settings,
      "Classified for refurbishment",
    ],
    [
      "Parts sent for recycling",
      parts.filter((p) => p.status === "Recycled").length,
      Recycle,
      "Completed recycling",
    ],
  ] as const;
  const recent = [...parts]
    .sort((a, b) => b.extraction.localeCompare(a.extraction))
    .slice(0, 6);
  const filters = (
    <>
      <Select
        aria-label="Date range"
        value={range}
        onChange={(e) => setRange(e.target.value)}
        options={[
          { value: "30", label: "Last 30 days" },
          { value: "90", label: "Last 90 days" },
          { value: "180", label: "Last 6 months" },
          { value: "0", label: "All time" },
        ]}
      />
      <Select
        aria-label="Part category"
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        options={[{ value: "", label: "All categories" }, ...categories]}
      />
    </>
  );
  return (
    <>
      <PageHeading
        eyebrow="RECOVERY OPERATIONS"
        title={analytics ? "Recovery analytics" : "Operations overview"}
        description={
          analytics
            ? "Review circular recovery, material estimates and marketplace performance."
            : "Monitor vehicle intake, component recovery and marketplace activity."
        }
        actions={
          can(user?.role, "vehicles") && !analytics ? (
            <Link className="button primary" to="/admin/vehicles/new">
              <Plus size={17} /> Register vehicle
            </Link>
          ) : null
        }
      />
      <div className="section-bar">
        <div>
          <CalendarDays size={16} /> Reporting period
        </div>
        <div className="actions">{filters}</div>
      </div>
      <div className="stats-grid">
        {stats.slice(0, 8).map(([name, value, Icon, description], i) => (
          <section className="stat" key={name}>
            <div>
              <span>{name}</span>
              <span className={"stat-icon stat-" + i}>
                <Icon size={17} />
              </span>
            </div>
            <strong>{value}</strong>
            <small>{description}</small>
          </section>
        ))}
      </div>
      <div className="chart-row">
        <Card
          title={
            trend === "Parts extracted"
              ? "Component recovery trend"
              : "Marketplace revenue"
          }
          description={
            trend === "Parts extracted"
              ? "Extracted parts by month"
              : "Order merchandise totals by month"
          }
          action={
            !analytics && (
              <Select
                aria-label="Trend metric"
                value={trend}
                options={["Parts extracted", "Parts revenue"]}
                onChange={(e) => setTrend(e.target.value)}
              />
            )
          }
        >
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              {trend === "Parts revenue" ? (
                <LineChart data={monthly} margin={{ top: 12, right: 12 }}>
                  <CartesianGrid stroke="#e8ede9" vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} />
                  <YAxis
                    width={62}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 12 }}
                  />
                  <Tooltip formatter={(v) => money(Number(v), data.currency)} />
                  <Line
                    dataKey="revenue"
                    name="Parts revenue"
                    type="monotone"
                    stroke="#237953"
                    strokeWidth={2}
                  />
                </LineChart>
              ) : (
                <BarChart
                  data={monthly}
                  margin={{ left: -21, right: 8, top: 12 }}
                >
                  <CartesianGrid stroke="#e8ede9" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "#61716a", fontSize: 13 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "#61716a", fontSize: 12 }}
                  />
                  <Tooltip cursor={{ fill: "#edf5f0" }} />
                  <Bar
                    dataKey="parts"
                    name="Parts extracted"
                    fill="#318460"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={49}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </Card>
        <Card
          title={breakdown}
          description={
            breakdown === "Estimated diversion"
              ? "Estimated output weight by recovery pathway"
              : breakdown === "Recovery pathways"
                ? "Distribution of assessed components"
                : "Component count for the reporting period"
          }
          action={
            !analytics && (
              <Select
                aria-label="Distribution metric"
                value={breakdown}
                options={[
                  "Recovery pathways",
                  "Parts by category",
                  "Inventory status",
                  "Estimated diversion",
                ]}
                onChange={(e) => setBreakdown(e.target.value)}
              />
            )
          }
        >
          <div className="donut-wrap">
            <div className="donut">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      breakdownTotal
                        ? breakdownRows
                        : [
                            {
                              name: "No assessments",
                              value: 1,
                              color: "#e8ede9",
                            },
                          ]
                    }
                    dataKey="value"
                    innerRadius={55}
                    outerRadius={76}
                    strokeWidth={2}
                    paddingAngle={2}
                  >
                    {(breakdownTotal
                      ? breakdownRows
                      : [{ color: "#e8ede9" }]
                    ).map((d, i) => (
                      <Cell key={i} fill={d.color} />
                    ))}
                  </Pie>
                  {breakdownTotal > 0 && <Tooltip />}
                </PieChart>
              </ResponsiveContainer>
              <div>
                <b>
                  {breakdownTotal.toLocaleString("en-IN", {
                    maximumFractionDigits: 1,
                  })}
                </b>
                <small>{breakdownUnit}</small>
              </div>
            </div>
            <ul className="legend">
              {breakdownRows.map((d) => (
                <li key={d.name}>
                  <i style={{ background: d.color }} />
                  <span>{d.name}</span>
                  <b>{d.value}</b>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>
      {analytics ? (
        <>
          <div className="chart-row equal">
            <Card
              title="Monthly marketplace revenue"
              description="Order merchandise totals, excluding cancelled orders and shipping"
            >
              <div className="chart">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthly}>
                    <CartesianGrid vertical={false} stroke="#e6eee9" />
                    <XAxis dataKey="month" />
                    <YAxis width={66} />
                    <Tooltip
                      formatter={(v) => money(Number(v), data.currency)}
                    />
                    <Area dataKey="revenue" stroke="#237953" fill="#dcefe4" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card
              title="Inventory distribution"
              description="Component counts in the selected period"
            >
              <div className="chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={Object.entries(
                      parts.reduce<Record<string, number>>(
                        (s, p) => ({
                          ...s,
                          [p.status]: (s[p.status] || 0) + 1,
                        }),
                        {},
                      ),
                    ).map(([name, value]) => ({ name, value }))}
                    layout="vertical"
                  >
                    <CartesianGrid horizontal={false} stroke="#e6eee9" />
                    <XAxis type="number" allowDecimals={false} />
                    <YAxis
                      width={120}
                      type="category"
                      dataKey="name"
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip />
                    <Bar dataKey="value" fill="#318460" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
          <div className="chart-row equal">
            <Card title="Parts and estimated pricing margin by category">
              <Table headers={["Category", "Parts", "Estimated listed margin"]}>
                {categories.map((name) => {
                  const rows = parts.filter((p) => p.category === name);
                  return (
                    <tr key={name}>
                      <td>{name}</td>
                      <td>{rows.length}</td>
                      <td>
                        {money(
                          rows
                            .filter((p) => p.approved)
                            .reduce((s, p) => s + p.price - totalCost(p), 0),
                          data.currency,
                        )}
                      </td>
                    </tr>
                  );
                })}
              </Table>
            </Card>
            <Card title="Recovery and diversion estimates">
              <div className="card-pad">
                <p>
                  <strong>
                    {estimatedWeight.toLocaleString("en-IN", {
                      maximumFractionDigits: 1,
                    })}{" "}
                    kg
                  </strong>{" "}
                  estimated waste avoided
                </p>
                <p>
                  <strong>
                    {vehicles.filter((v) => v.status === "Completed").length}
                  </strong>{" "}
                  vehicles processed
                </p>
                <Info>
                  Pathway share uses assessed component count. Recovery
                  efficiency is non-disposal assessments divided by all
                  assessments. Estimated diversion uses the recorded reuse
                  weight, recoverable material fraction or proposed process
                  output weight.
                </Info>
              </div>
              <Table headers={["Pathway", "Share", "Parts revenue"]}>
                {distribution.map((d) => (
                  <tr key={d.name}>
                    <td>{d.name}</td>
                    <td>
                      {assessed.length
                        ? ((d.value / assessed.length) * 100).toFixed(1)
                        : "0"}
                      %
                    </td>
                    <td>
                      {money(
                        orders
                          .flatMap(scopedItems)
                          .filter(
                            (i) =>
                              parts.find((p) => p.id === i.id)?.assessment
                                ?.chosen === d.name,
                          )
                          .reduce((s, i) => s + i.price * i.qty, 0),
                        data.currency,
                      )}
                    </td>
                  </tr>
                ))}
              </Table>
              <Table headers={["Material", "Estimated recoverable weight"]}>
                {Object.entries(
                  assessed
                    .filter((p) => p.assessment?.chosen === "Material recovery")
                    .reduce<Record<string, number>>((all, p) => {
                      const m = p.assessment!.material;
                      all[m.type] =
                        (all[m.type] || 0) +
                        (Math.min(p.weight, m.weight) * m.percent) / 100;
                      return all;
                    }, {}),
                ).map(([type, weight]) => (
                  <tr key={type}>
                    <td>{type}</td>
                    <td>{weight.toFixed(1)} kg</td>
                  </tr>
                ))}
              </Table>
            </Card>
          </div>
        </>
      ) : (
        <>
          <div className="chart-row">
            <Card
              title="Recent components"
              description="Latest parts added to inventory"
              action={
                can(user?.role, "inventory") && (
                  <Link className="button small" to="/admin/inventory">
                    All inventory
                  </Link>
                )
              }
            >
              <Table headers={["Part", "Condition", "Status", "Price"]}>
                {recent.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {can(user?.role, "inventory") ? (
                        <Link
                          className="record"
                          to={"/admin/inventory/" + p.id}
                        >
                          {p.name}
                          <small>
                            {p.id} · {p.brand}
                          </small>
                        </Link>
                      ) : (
                        p.name
                      )}
                    </td>
                    <td>
                      <Badge>Grade {p.grade}</Badge>
                    </td>
                    <td>
                      <Badge>{p.status}</Badge>
                    </td>
                    <td>{money(p.price, data.currency)}</td>
                  </tr>
                ))}
              </Table>
              {!recent.length && <Empty />}
            </Card>
            <Card title="Needs attention" description="Open queues by priority">
              <div className="attention">
                {[
                  [
                    queue.length,
                    "Inspection queue",
                    "inventory?status=Awaiting+inspection",
                  ],
                  [
                    parts.filter((p) => p.status === "Pending approval").length,
                    "Listings awaiting approval",
                    "inventory?status=Pending+approval",
                  ],
                  [
                    parts.filter(
                      (p) =>
                        p.status === "Reserved" ||
                        (purchasable(p) && p.stock === 1),
                    ).length,
                    "Low stock or reserved",
                    "inventory?stock=low",
                  ],
                  [
                    parts.filter((p) => p.inspection?.hazardous).length,
                    "Specialist handling flags",
                    "recovery?hazard=1",
                  ],
                ].map(([n, title, to]) => (
                  <div key={title}>
                    <span className="attention-icon">
                      <CircleAlert size={16} />
                    </span>
                    {can(user?.role, String(to).split("?")[0]) ? (
                      <Link to={"/admin/" + to}>{title}</Link>
                    ) : (
                      <span>{title}</span>
                    )}
                    <b>{n}</b>
                  </div>
                ))}
              </div>
            </Card>
          </div>
          <div className="chart-row equal">
            <Card title="Recent vehicle registrations">
              <Table headers={["Vehicle", "Intake date", "Status"]}>
                {vehicles.slice(0, 4).map((v) => (
                  <tr key={v.id}>
                    <td>
                      {can(user?.role, "vehicles") ? (
                        <Link to={"/admin/vehicles/" + v.id}>
                          {v.make} {v.model}
                        </Link>
                      ) : (
                        v.make + " " + v.model
                      )}
                    </td>
                    <td>{shortDate(v.date)}</td>
                    <td>
                      <Badge>{v.status}</Badge>
                    </td>
                  </tr>
                ))}
              </Table>
            </Card>
            <Card title="Recent orders">
              <Table headers={["Order", "Date", "Status"]}>
                {orders.slice(0, 4).map((o) => (
                  <tr key={o.id}>
                    <td>
                      {can(user?.role, "orders") ? (
                        <Link to={"/admin/orders?order=" + o.id}>{o.id}</Link>
                      ) : (
                        o.id
                      )}
                    </td>
                    <td>{shortDate(o.date)}</td>
                    <td>
                      <Badge>{o.status}</Badge>
                    </td>
                  </tr>
                ))}
              </Table>
            </Card>
          </div>
          <div className="chart-row equal">
            <Card title="Recent activity">
              <Table headers={["Activity", "Date"]}>
                {parts
                  .flatMap((p) => p.history.map((h) => ({ ...h, id: p.id })))
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 5)
                  .map((h, i) => (
                    <tr key={i}>
                      <td>
                        {h.id} · {h.label}
                      </td>
                      <td>{shortDate(h.date)}</td>
                    </tr>
                  ))}
              </Table>
            </Card>
            <div className="stats-grid compact">
              {stats.slice(8).map(([name, value, Icon, description]) => (
                <section className="stat" key={name}>
                  <div>
                    <span>{name}</span>
                    <span className="stat-icon">
                      <Icon size={17} />
                    </span>
                  </div>
                  <strong>{value}</strong>
                  <small>{description}</small>
                </section>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  );
}
