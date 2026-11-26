import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Copy,
  Download,
  Printer,
  QrCode,
  RotateCw,
  Users,
  Plus,
} from "lucide-react";
import QRCode from "react-qr-code";
import { toast } from "sonner";
import {
  canSell,
  event,
  linkable,
  money,
  orderStatuses,
  roles,
  token,
  uid,
  type Order,
  type OrderStatus,
  type Role,
  type Staff,
} from "./domain";
import { call, useStore } from "./store";
import {
  Badge,
  Brand,
  Card,
  Confirm,
  Empty,
  Field,
  Info,
  Input,
  Modal,
  PageHeading,
  SearchBar,
  Select,
  Table,
  Timeline,
} from "./ui";
const publicUrl = (qr: string) =>
  new URL(
    "/scan/" + qr,
    import.meta.env.VITE_PUBLIC_BASE_URL || location.origin,
  ).href;
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export function QRLabels() {
  const { data, user, update, demo } = useStore();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [preview, setPreview] = useState("");
  const [confirm, setConfirm] = useState<{
    id: string;
    action: "Revoke" | "Regenerate";
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const part = data.parts.find((p) => p.id === preview && linkable(p));
  const rows = data.parts.filter(
    (p) =>
      linkable(p) &&
      [p.name, p.id, p.qr]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (!filter ||
        (filter === "Active"
          ? p.active
          : filter === "Revoked"
            ? p.qr && !p.active
            : !p.qr)),
  );
  async function change(
    ids: string[],
    action: "Generate" | "Revoke" | "Regenerate",
  ) {
    setBusy(true);
    const ok = await update(
      (d) => ({
        ...d,
        parts: d.parts.map((p) =>
          ids.includes(p.id) && linkable(p) && (action !== "Generate" || !p.qr)
            ? {
                ...p,
                qr: action === "Revoke" ? p.qr : token(),
                active: action !== "Revoke",
                history: [
                  ...p.history,
                  event(
                    "QR " +
                      (action === "Revoke"
                        ? "revoked"
                        : action === "Generate"
                          ? "generated"
                          : "regenerated"),
                  ),
                ],
              }
            : p,
        ),
      }),
      "QR labels updated",
    );
    if (ok) {
      setSelected([]);
      setConfirm(null);
    }
    setBusy(false);
  }
  async function save(format: "svg" | "png") {
    const svg = ref.current?.querySelector("svg");
    if (!svg || !part) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    const box = clone.getAttribute("viewBox")?.split(/\s+/).map(Number);
    if (box?.length === 4) {
      const [x, y, w, h] = box;
      clone.setAttribute("viewBox", `${x - 4} ${y - 4} ${w + 8} ${h + 8}`);
      const background = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "rect",
      );
      for (const [key, value] of Object.entries({
        x: x - 4,
        y: y - 4,
        width: w + 8,
        height: h + 8,
        fill: "#fff",
      }))
        background.setAttribute(key, String(value));
      clone.prepend(background);
    }
    clone.setAttribute("width", "512");
    clone.setAttribute("height", "512");
    const raw = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([raw], { type: "image/svg+xml;charset=utf-8" });
    if (format === "svg") {
      download(blob, part.id + "-qr.svg");
      return;
    }
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 544;
      canvas.height = 544;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, 544, 544);
      ctx.drawImage(img, 16, 16);
      canvas.toBlob((b) => b && download(b, part.id + "-qr.png"), "image/png");
    } catch {
      toast.error("Unable to render the PNG.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function copy(qr: string) {
    try {
      await navigator.clipboard.writeText(publicUrl(qr));
      toast.success("Public scan link copied");
    } catch {
      toast.error("Clipboard unavailable. Open the label to select the URL.");
    }
  }
  return (
    <>
      <PageHeading
        eyebrow="PART TRACEABILITY"
        title="QR labels"
        description="Manage scan links and print traceability labels for approved components."
        actions={
          canSell(user?.role) && (
            <button
              className="primary"
              disabled={!selected.length || busy}
              onClick={() => void change(selected, "Generate")}
            >
              <QrCode size={16} /> Generate selected
            </button>
          )
        }
      />
      {demo && (
        <Info>
          Demo links use this browser’s local inventory. Configure shared
          Supabase storage and a reachable public URL for labels scanned on
          other devices.
        </Info>
      )}
      <Card>
        <div className="filter-bar">
          <SearchBar
            value={query}
            set={setQuery}
            placeholder="Search part or scan token"
          />
          <Select
            aria-label="QR status"
            options={[
              { value: "", label: "All QR statuses" },
              "Active",
              "Revoked",
              "Missing",
            ]}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
        <Table
          headers={[
            <input
              type="checkbox"
              aria-label="Select all parts without QR"
              checked={
                rows.some((p) => !p.qr) &&
                rows.filter((p) => !p.qr).every((p) => selected.includes(p.id))
              }
              onChange={(e) =>
                setSelected(
                  e.target.checked
                    ? rows.filter((p) => !p.qr).map((p) => p.id)
                    : [],
                )
              }
            />,
            "Component",
            "Listing status",
            "QR status",
            "Actions",
          ]}
        >
          {rows.map((p) => (
            <tr key={p.id}>
              <td>
                <input
                  type="checkbox"
                  aria-label={"Select " + p.id}
                  disabled={!!p.qr}
                  checked={selected.includes(p.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, p.id]
                        : selected.filter((i) => i !== p.id),
                    )
                  }
                />
              </td>
              <td>
                <Link className="record" to={"/admin/inventory/" + p.id}>
                  {p.name}
                  <small>{p.id}</small>
                </Link>
              </td>
              <td>
                <Badge>{p.status}</Badge>
              </td>
              <td>
                <Badge>
                  {p.active ? "Active" : p.qr ? "Revoked" : "Missing"}
                </Badge>
              </td>
              <td>
                <div className="actions">
                  {p.qr ? (
                    <>
                      <button
                        className="small"
                        onClick={() => setPreview(p.id)}
                      >
                        Preview label
                      </button>
                      {p.active && (
                        <button
                          className="icon"
                          aria-label={"Copy URL for " + p.name}
                          onClick={() => void copy(p.qr)}
                        >
                          <Copy size={16} />
                        </button>
                      )}
                      <button
                        className="icon"
                        aria-label={"Regenerate token for " + p.name}
                        onClick={() =>
                          setConfirm({ id: p.id, action: "Regenerate" })
                        }
                      >
                        <RotateCw size={16} />
                      </button>
                      {p.active && (
                        <button
                          className="small"
                          onClick={() =>
                            setConfirm({ id: p.id, action: "Revoke" })
                          }
                        >
                          Revoke
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      className="small"
                      disabled={busy}
                      onClick={() => void change([p.id], "Generate")}
                    >
                      Generate
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </Table>
        {!rows.length && (
          <Empty
            title="No matching QR labels"
            description="Approve components to generate printable labels."
          />
        )}
      </Card>
      <Modal
        open={!!part}
        onClose={() => setPreview("")}
        title="QR label preview"
        description={
          part?.active
            ? "Scan the QR code for current part information."
            : "This scan link is inactive."
        }
      >
        {part && (
          <>
            <div className="print-label">
              <Brand />
              <div className="qr-card">
                <div>
                  <h3>{part.name}</h3>
                  <p>
                    {part.id} · Grade {part.grade}
                  </p>
                  <p>{part.assessment?.chosen}</p>
                  <strong>{money(part.price, data.currency)}</strong>
                  <small>Scan for fitment and current availability</small>
                </div>
                <div ref={ref} className="qr-art">
                  <QRCode
                    aria-label={"QR code for " + part.name}
                    value={publicUrl(part.qr)}
                    size={116}
                    level="M"
                  />
                </div>
              </div>
            </div>
            <Input
              label="Public scan URL"
              readOnly
              value={publicUrl(part.qr)}
              onFocus={(e) => e.target.select()}
            />
            <div className="actions">
              <button disabled={!part.active} onClick={() => void save("png")}>
                <Download size={16} /> PNG
              </button>
              <button disabled={!part.active} onClick={() => void save("svg")}>
                <Download size={16} /> SVG
              </button>
              <button
                disabled={!part.active}
                className="primary"
                onClick={() => window.print()}
              >
                <Printer size={16} /> Print label
              </button>
            </div>
          </>
        )}
      </Modal>
      <Confirm
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={(confirm?.action || "Update") + " scan link?"}
        description="Existing printed copies of this QR code will stop resolving."
        onConfirm={() =>
          confirm && !busy && void change([confirm.id], confirm.action)
        }
      />
    </>
  );
}
export const subtotal = (o: Order) =>
  o.items.reduce((s, i) => s + i.price * i.qty, 0);
export function OrderView({
  order: o,
  admin = false,
}: {
  order: Order;
  admin?: boolean;
}) {
  const { data, update, demo } = useStore();
  const [status, setStatus] = useState(o.status);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const step = orderStatuses.indexOf(o.status);
  async function change(target: OrderStatus) {
    setBusy(true);
    if (
      await update((d) => {
        const current = d.orders.find((row) => row.id === o.id);
        if (!current || current.status !== o.status)
          throw new Error(
            "This order changed. Refresh the page before updating it.",
          );
        if (target === o.status) return d;
        if (
          o.status === "Cancelled" ||
          (target === "Cancelled" &&
            ["Shipped", "Delivered", "Return requested"].includes(o.status)) ||
          (target === "Return requested" && o.status !== "Delivered")
        )
          throw new Error("This order status change is unavailable.");
        const history = [...current.history, event(target)];
        const parts =
          target === "Cancelled" && demo
            ? d.parts.map((p) => {
                const item = current.items.find((i) => i.id === p.id);
                return item
                  ? {
                      ...p,
                      stock: p.stock + item.qty,
                      status:
                        p.approved && p.status === "Sold"
                          ? ("Listed" as const)
                          : p.status,
                      history: [
                        ...p.history,
                        event("Stock returned · " + o.id),
                      ],
                    }
                  : p;
              })
            : d.parts;
        return {
          ...d,
          parts,
          orders: d.orders.map((row) =>
            row.id === o.id ? { ...row, status: target, history } : row,
          ),
        };
      }, "Order status updated")
    )
      setConfirm(false);
    setBusy(false);
  }
  return (
    <>
      <div className="order-steps">
        {orderStatuses.slice(0, 6).map((s, i) => (
          <div key={s} className={step >= i && step < 6 ? "done" : ""}>
            <span>{i + 1}</span>
            {s}
          </div>
        ))}
      </div>
      <div className="chart-row equal">
        <Card title="Order items">
          <Table headers={["Component", "Quantity", "Total"]}>
            {o.items.map((i) => (
              <tr key={i.id}>
                <td>
                  {i.name}
                  <small>{i.id}</small>
                </td>
                <td>{i.qty}</td>
                <td>{money(i.price * i.qty, data.currency)}</td>
              </tr>
            ))}
          </Table>
          <dl className="details">
            <div>
              <dt>Subtotal</dt>
              <dd>{money(subtotal(o), data.currency)}</dd>
            </div>
            <div>
              <dt>Shipping</dt>
              <dd>{money(o.shipping, data.currency)}</dd>
            </div>
            <div>
              <dt>Total</dt>
              <dd>{money(subtotal(o) + o.shipping, data.currency)}</dd>
            </div>
          </dl>
        </Card>
        <Card title="Delivery details">
          <div className="card-pad">
            <strong>{o.name}</strong>
            <p>{o.email}</p>
            <p className="preserve">{o.address}</p>
            <Badge>{o.status}</Badge>
          </div>
          <Timeline items={o.history} />
        </Card>
      </div>
      {admin && o.status !== "Cancelled" && (
        <Card title="Update fulfillment status">
          <form
            className="filter-bar"
            onSubmit={(e) => {
              e.preventDefault();
              status === "Cancelled" ? setConfirm(true) : void change(status);
            }}
          >
            <Select
              aria-label="Order status"
              value={status}
              onChange={(e) => setStatus(e.target.value as OrderStatus)}
              options={orderStatuses.filter(
                (s) =>
                  s === o.status ||
                  (s === "Cancelled"
                    ? step < 4
                    : s === "Return requested"
                      ? step === 5
                      : orderStatuses.indexOf(s) > step &&
                        orderStatuses.indexOf(s) < 6),
              )}
            />
            <button className="primary" disabled={busy || o.status === status}>
              Save status
            </button>
          </form>
        </Card>
      )}
      {!admin && o.status === "Delivered" && (
        <button disabled={busy} onClick={() => void change("Return requested")}>
          Request return
        </button>
      )}
      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Cancel this order?"
        description="The order will be marked cancelled and eligible stock will be returned to inventory."
        onConfirm={() => !busy && void change("Cancelled")}
      />
    </>
  );
}
export function AdminOrders() {
  const { data } = useStore();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const order = data.orders.find((o) => o.id === params.get("order"));
  const rows = data.orders.filter(
    (o) =>
      (!status || o.status === status) &&
      [o.id, o.name, o.email]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  if (order)
    return (
      <>
        <button className="back" onClick={() => setParams({})}>
          All orders
        </button>
        <PageHeading
          eyebrow="ORDER FULFILLMENT"
          title={order.id}
          description={order.name + " · " + order.date}
        />
        <OrderView key={order.id + order.status} order={order} admin />
      </>
    );
  return (
    <>
      <PageHeading
        eyebrow="ORDER FULFILLMENT"
        title="Orders"
        description="Review purchases and update fulfillment status."
      />
      <Card>
        <div className="filter-bar">
          <SearchBar
            value={query}
            set={setQuery}
            placeholder="Search order or customer"
          />
          <Select
            aria-label="Filter order status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={[{ value: "", label: "All statuses" }, ...orderStatuses]}
          />
        </div>
        <Table headers={["Order", "Customer", "Placed", "Status", "Total"]}>
          {rows.map((o) => (
            <tr key={o.id}>
              <td>
                <Link to={"?order=" + o.id}>{o.id}</Link>
              </td>
              <td>
                {o.name}
                <small>{o.email}</small>
              </td>
              <td>{o.date}</td>
              <td>
                <Badge>{o.status}</Badge>
              </td>
              <td>{money(subtotal(o) + o.shipping, data.currency)}</td>
            </tr>
          ))}
        </Table>
        {!rows.length && <Empty />}
      </Card>
    </>
  );
}
export function StaffPage() {
  const { data, user, update, demo } = useStore();
  const [editing, setEditing] = useState<Staff | null>(null);
  const [remove, setRemove] = useState<Staff | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <PageHeading
        eyebrow="ADMINISTRATION"
        title="Staff & roles"
        description="Assign staff responsibilities and workspace access."
        actions={
          <button
            className="primary"
            onClick={() =>
              setEditing({
                id: uid("ST"),
                name: "",
                email: "",
                role: "Inventory Manager",
              })
            }
          >
            <Plus size={16} /> Add staff
          </button>
        }
      />
      <Info>
        {demo
          ? "Staff may sign in using their demo email and the shared demo password."
          : "Create the user in Supabase Auth first, then assign staff access using the same email."}
      </Info>
      <Card>
        <Table headers={["Staff member", "Email", "Role", "Actions"]}>
          {data.staff.map((s) => (
            <tr key={s.id}>
              <td>
                <span className="record record-with-icon">
                  <span className="thumb">
                    <Users size={18} />
                  </span>
                  {s.name}
                </span>
              </td>
              <td>{s.email}</td>
              <td>
                <Badge>{s.role}</Badge>
              </td>
              <td>
                <div className="actions">
                  <button
                    className="small"
                    disabled={s.email === user?.email}
                    onClick={() => setEditing(s)}
                  >
                    Edit role
                  </button>
                  <button
                    className="small"
                    disabled={s.email === user?.email}
                    onClick={() => setRemove(s)}
                  >
                    Remove
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title="Staff access"
        description="Select the responsibilities for this staff member."
      >
        {editing && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              if (
                await update((d) => {
                  if (
                    d.staff.some(
                      (s) =>
                        s.email.toLowerCase() ===
                          editing.email.trim().toLowerCase() &&
                        s.id !== editing.id,
                    )
                  )
                    throw new Error("This staff email is already registered.");
                  const row = {
                    ...editing,
                    email: editing.email.trim().toLowerCase(),
                    name: editing.name.trim(),
                  };
                  if (!row.name) throw new Error("Enter a staff name.");
                  return {
                    ...d,
                    staff: d.staff.some((s) => s.id === row.id)
                      ? d.staff.map((s) => (s.id === row.id ? row : s))
                      : [...d.staff, row],
                  };
                }, "Staff access saved")
              )
                setEditing(null);
              setBusy(false);
            }}
          >
            <Input
              label="Staff name"
              required
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
            <Input
              label="Email address"
              required
              type="email"
              value={editing.email}
              onChange={(e) =>
                setEditing({ ...editing, email: e.target.value })
              }
            />
            <Field label="Staff role">
              <Select
                options={roles.filter((r) => r !== "Customer")}
                value={editing.role}
                onChange={(e) =>
                  setEditing({ ...editing, role: e.target.value as Role })
                }
              />
            </Field>
            <div className="actions right">
              <button className="primary" disabled={busy}>
                Save staff access
              </button>
            </div>
          </form>
        )}
      </Modal>
      <Confirm
        open={!!remove}
        onClose={() => setRemove(null)}
        title="Remove staff access?"
        description={
          remove?.email + " will lose access to the administrator portal."
        }
        onConfirm={async () => {
          if (
            remove &&
            (await update(
              (d) => ({
                ...d,
                staff: d.staff.filter((s) => s.id !== remove.id),
              }),
              "Staff access removed",
            ))
          )
            setRemove(null);
        }}
      />
    </>
  );
}
type AuditRow = {
  id: number | string;
  at: string;
  action: string;
  entity: string;
  entity_id: string;
};
function AuditLog() {
  const { data, demo } = useStore();
  const [entries, setEntries] = useState<AuditRow[]>([]);
  const [status, setStatus] = useState(demo ? "ready" : "loading");
  const [request, setRequest] = useState(0);
  useEffect(() => {
    if (demo) return;
    let live = true;
    void call<AuditRow[]>("revparts_audit_recent")
      .then((rows) => {
        if (live) {
          setEntries(rows);
          setStatus("ready");
        }
      })
      .catch(() => {
        if (live) setStatus("error");
      });
    return () => {
      live = false;
    };
  }, [
    demo,
    request,
    data.parts,
    data.vehicles,
    data.orders,
    data.staff,
    data.currency,
  ]);
  const rows = demo
    ? [
        ...data.parts.map((p) => ({
          type: "Part",
          id: p.id,
          history: p.history,
        })),
        ...data.vehicles.map((v) => ({
          type: "Vehicle",
          id: v.id,
          history: v.history,
        })),
        ...data.orders.map((o) => ({
          type: "Order",
          id: o.id,
          history: o.history,
        })),
      ]
        .flatMap((r) =>
          r.history.map((h, i) => ({
            id: r.id + "-" + i,
            at: h.date,
            action: h.label,
            entity: r.type,
            entity_id: r.id,
          })),
        )
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 25)
    : entries;
  return (
    <Card
      title={demo ? "Demo record history" : "Audit log"}
      description={
        demo
          ? "Recent recorded changes to demo vehicles, components and orders."
          : "Latest privileged changes from the server audit log."
      }
    >
      {status === "loading" ? (
        <div className="card-pad" role="status">
          Loading audit history…
        </div>
      ) : status === "error" ? (
        <div className="card-pad">
          <p>Couldn’t load the audit log.</p>
          <button
            onClick={() => {
              setStatus("loading");
              setRequest((v) => v + 1);
            }}
          >
            Retry
          </button>
        </div>
      ) : rows.length ? (
        <Table headers={["When", "Record", "Action"]}>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>
                {new Date(row.at).toLocaleString("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </td>
              <td>
                {row.entity} · {row.entity_id}
              </td>
              <td>{row.action}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty
          title="No audit entries"
          description="Privileged changes appear here."
        />
      )}
    </Card>
  );
}
export function AdminSettings() {
  const { data, update, demo } = useStore();
  const [currency, setCurrency] = useState(data.currency);
  return (
    <>
      <PageHeading
        eyebrow="ADMINISTRATION"
        title="Settings"
        description="Manage workspace display and scan settings."
      />
      <Card title="Workspace preferences">
        <form
          className="card-pad"
          onSubmit={(e) => {
            e.preventDefault();
            void update((d) => ({ ...d, currency }), "Settings saved");
          }}
        >
          <Field label="Display currency">
            <Select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              options={[
                { value: "INR", label: "Indian Rupee (INR)" },
                { value: "USD", label: "US Dollar (USD)" },
                { value: "EUR", label: "Euro (EUR)" },
                { value: "GBP", label: "British Pound (GBP)" },
              ]}
            />
          </Field>
          <p className="muted">
            Changing the currency changes the display denomination. Existing
            numerical values stay the same.
          </p>
          <Input
            label="Scan URL origin"
            readOnly
            value={import.meta.env.VITE_PUBLIC_BASE_URL || location.origin}
          />
          <p className="muted">
            Current data source · {demo ? "Browser demo storage" : "Supabase"}
          </p>
          <button className="primary">Save settings</button>
        </form>
      </Card>
      <AuditLog />
    </>
  );
}
