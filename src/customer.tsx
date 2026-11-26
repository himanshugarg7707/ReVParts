import { useEffect, useState, type FormEvent } from "react";
import {
  Link,
  NavLink,
  Outlet,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  BadgeCheck,
  CarFront,
  ChevronLeft,
  CircleDollarSign,
  Heart,
  LogOut,
  Menu,
  Package,
  PackageCheck,
  Recycle,
  Search,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Truck,
  UserRound,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  categories,
  linkable,
  money,
  paths,
  purchasable,
  type Part,
} from "./domain";
import { useStore } from "./store";
import {
  Badge,
  Brand,
  Card,
  Empty,
  ErrorState,
  Field,
  Info,
  Input,
  Loading,
  Modal,
  PageHeading,
  SearchBar,
  Select,
  Table,
  TextArea,
} from "./ui";
import { Photo, PartImage } from "./media";
import { OrderView, subtotal } from "./operations";
const slug = (s: string) =>
  s
    .toLowerCase()
    .replaceAll("&", "and")
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replace(/-$/, "");
const fit = (p: Part) =>
  [p.makes, p.models, p.variants, p.years].filter(Boolean).join(" ");
const search = (p: Part, q: string) =>
  q
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((t) =>
      [p.name, p.oem, p.category, p.brand, fit(p)]
        .join(" ")
        .toLowerCase()
        .includes(t),
    );
const verification = (p: Part) =>
  p.inspection?.result === "Pass" && p.inspection.performed;
export function CustomerLayout() {
  const { data, owner, user, demo } = useStore();
  const [mobile, setMobile] = useState(false);
  const [policy, setPolicy] = useState("");
  const count = Object.values(data.carts[owner] || {}).reduce(
    (a, b) => a + b,
    0,
  );
  return (
    <div className="customer-shell">
      <header className="shop-header">
        <div className="shop-top">
          <Brand />
          <button
            className="icon mobile-only"
            aria-label="Toggle menu"
            onClick={() => setMobile(!mobile)}
          >
            <Menu size={21} />
          </button>
          <nav className={mobile ? "shop-nav open" : "shop-nav"}>
            <NavLink to="/marketplace" onClick={() => setMobile(false)}>
              Marketplace
            </NavLink>
            <NavLink to="/orders" onClick={() => setMobile(false)}>
              My orders
            </NavLink>
            <NavLink to="/admin/dashboard" onClick={() => setMobile(false)}>
              Staff portal
            </NavLink>
          </nav>
          <div className="shop-actions">
            <Link
              className="icon"
              aria-label="My account"
              to={user?.role === "Customer" ? "/profile" : "/login"}
            >
              <UserRound size={20} />
            </Link>
            <Link
              className="icon cart-icon"
              aria-label={"Cart, " + count + " items"}
              to="/cart"
            >
              <ShoppingCart size={20} />
              {count > 0 && <span>{count}</span>}
            </Link>
          </div>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="shop-footer">
        <div className="footer-content">
          <div>
            <Brand />
            <p>
              Verified reusable automotive parts and responsible vehicle
              recovery.
            </p>
          </div>
          <div>
            <strong>Explore</strong>
            <Link to="/marketplace">Shop all parts</Link>
            <Link to="/orders">Track an order</Link>
            <Link to="/admin/dashboard">Staff portal</Link>
          </div>
          <div>
            <strong>Customer care</strong>
            <button onClick={() => setPolicy("Shipping and returns")}>
              Shipping and returns
            </button>
            <button onClick={() => setPolicy("Privacy")}>Privacy</button>
            {demo && <span>Demo marketplace · simulated purchases</span>}
          </div>
        </div>
      </footer>
      <Modal
        open={!!policy}
        onClose={() => setPolicy("")}
        title={policy}
        description="ReVParts customer information"
      >
        <p>
          {policy === "Privacy"
            ? "Public product pages show part specifications and verification status. Sign-in and delivery information are used for account access and order fulfillment."
            : "View the warranty and return window on each product page. Shipping is estimated in your cart, and order details show fulfillment progress."}
        </p>
      </Modal>
    </div>
  );
}
function useCart() {
  const { data, owner, update } = useStore();
  const cart = data.carts[owner] || {};
  async function set(id: string, qty: number) {
    return update(
      (d) => {
        const current = d.carts[owner] || {};
        const p = d.parts.find((p) => p.id === id);
        if (qty > 0 && (!p || !purchasable(p) || qty > p.stock))
          throw new Error("This quantity is no longer available.");
        const next = { ...current };
        if (qty <= 0) delete next[id];
        else next[id] = qty;
        return { ...d, carts: { ...d.carts, [owner]: next } };
      },
      qty > 0 ? "Cart updated" : "Item removed",
    );
  }
  async function add(id: string) {
    return update((d) => {
      const current = d.carts[owner] || {};
      const p = d.parts.find((p) => p.id === id);
      const qty = (current[id] || 0) + 1;
      if (!p || !purchasable(p) || qty > p.stock)
        throw new Error("No more units are available for this part.");
      return {
        ...d,
        carts: { ...d.carts, [owner]: { ...current, [id]: qty } },
      };
    }, "Added to cart");
  }
  return { cart, set, add };
}
function Wishlist({ part }: { part: Part }) {
  const { data, owner, update } = useStore();
  const active = (data.wishlist[owner] || []).includes(part.id);
  return (
    <button
      className={"icon wishlist " + (active ? "saved" : "")}
      aria-label={(active ? "Remove from" : "Add to") + " wishlist"}
      aria-pressed={active}
      onClick={() =>
        void update(
          (d) => {
            const list = d.wishlist[owner] || [];
            return {
              ...d,
              wishlist: {
                ...d.wishlist,
                [owner]: list.includes(part.id)
                  ? list.filter((id) => id !== part.id)
                  : [...list, part.id],
              },
            };
          },
          active ? "Removed from wishlist" : "Saved to wishlist",
        )
      }
    >
      <Heart size={18} fill={active ? "currentColor" : "none"} />
    </button>
  );
}
function ProductCard({ part: p }: { part: Part }) {
  const { data } = useStore();
  const { add } = useCart();
  return (
    <article className="product-card">
      <div className="product-media">
        <Link to={"/parts/" + p.id}>
          <PartImage part={p} />
        </Link>
        <Wishlist part={p} />
      </div>
      <div className="product-body">
        <div className="actions">
          <Badge>Grade {p.grade}</Badge>
          {verification(p) && (
            <span className="verified">
              <BadgeCheck size={15} /> Verified
            </span>
          )}
        </div>
        <Link className="product-title" to={"/parts/" + p.id}>
          {p.name}
        </Link>
        <p>{fit(p)}</p>
        <div className="product-buy">
          <div>
            <strong>{money(p.price, data.currency)}</strong>
            <small>{purchasable(p) ? "In stock" : p.status}</small>
          </div>
          <button
            aria-label={"Add " + p.name + " to cart"}
            disabled={!purchasable(p)}
            onClick={() => void add(p.id)}
          >
            <ShoppingCart size={17} />
          </button>
        </div>
      </div>
    </article>
  );
}
export function Home() {
  const { data, demo } = useStore();
  const [q, setQ] = useState("");
  const go = useNavigate();
  const publicParts = data.parts.filter(linkable);
  const featured = publicParts
    .filter((p) => purchasable(p) && p.images.length)
    .slice(0, 4);
  const recent = [...publicParts]
    .filter((p) => purchasable(p) && !featured.some((item) => item.id === p.id))
    .sort((a, b) => b.listingDate.localeCompare(a.listingDate))
    .slice(0, 4);
  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <div className="eyebrow">
            <Recycle size={16} /> THE CIRCULAR PARTS MARKETPLACE
          </div>
          <h1>
            Good parts.
            <br />
            More miles.
          </h1>
          <p>
            Find inspected, reusable automotive parts with clear fitment
            information and a traceable recovery history.
          </p>
          <form
            className="hero-search"
            onSubmit={(e) => {
              e.preventDefault();
              go("/marketplace?q=" + encodeURIComponent(q));
            }}
          >
            <SearchBar
              value={q}
              set={setQ}
              placeholder="Part name, OEM number or vehicle"
            />
            <button className="primary">
              <Search size={18} /> Search parts
            </button>
          </form>
          <Link className="hero-link" to="/marketplace">
            Browse all parts
          </Link>
        </div>
      </section>
      <div className="shop-wrap">
        <div className="trust-strip">
          {[
            [
              ShieldCheck,
              "Inspection verified",
              "See the test status before you buy",
            ],
            [
              CarFront,
              "Fitment details",
              "Check year, model and OEM reference",
            ],
            [
              Recycle,
              "Recovered components",
              "Keep usable parts in circulation",
            ],
          ].map(([Icon, title, body]) => {
            const I = Icon as typeof ShieldCheck;
            return (
              <div key={String(title)}>
                <I size={24} />
                <div>
                  <strong>{String(title)}</strong>
                  <small>{String(body)}</small>
                </div>
              </div>
            );
          })}
        </div>
        <div className="shop-section">
          <header>
            <div>
              <div className="eyebrow">SHOP BY SYSTEM</div>
              <h2>Find the right component</h2>
            </div>
            <Link className="button" to="/marketplace">
              All categories
            </Link>
          </header>
          <div className="category-grid">
            {categories.map((c, i) => {
              const Icon = [
                Wrench,
                PackageCheck,
                ShieldCheck,
                CarFront,
                Package,
                SlidersHorizontal,
                CircleDollarSign,
                Recycle,
                Truck,
                ShoppingCart,
              ][i];
              return (
                <Link key={c} to={"/marketplace/category/" + slug(c)}>
                  <span>
                    <Icon size={21} />
                  </span>
                  {c}
                </Link>
              );
            })}
          </div>
        </div>
        {(featured.length ? featured : recent).length > 0 && (
          <div className="shop-section">
            <header>
              <div>
                <div className="eyebrow">READY TO SHIP</div>
                <h2>Featured parts</h2>
              </div>
              <Link className="button" to="/marketplace">
                Shop marketplace
              </Link>
            </header>
            <div className="product-grid">
              {(featured.length ? featured : recent).map((p) => (
                <ProductCard key={p.id} part={p} />
              ))}
            </div>
          </div>
        )}
        <div className="shop-section process-strip">
          <div>
            <div className="eyebrow">THE RECOVERY PROCESS</div>
            <h2>From donor vehicle to your garage</h2>
            <p>
              Components are extracted, inspected and reviewed for recovery
              before approved parts become available.
            </p>
          </div>
          <div>
            <strong>
              {
                publicParts.filter(
                  (p) => p.assessment?.chosen === "Direct reuse",
                ).length
              }
            </strong>
            <small>
              {demo
                ? "Demo direct reuse listings"
                : "Public direct reuse listings"}
            </small>
          </div>
          <div>
            <strong>{publicParts.filter(verification).length}</strong>
            <small>Published with a passing test</small>
            <Link className="text-button" to="/marketplace?verified=1">
              Browse verified parts
            </Link>
          </div>
        </div>
        {recent.length > 0 && (
          <div className="shop-section">
            <header>
              <h2>Recently added</h2>
            </header>
            <div className="product-grid">
              {recent.map((p) => (
                <ProductCard key={p.id} part={p} />
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
export function Marketplace() {
  const { category } = useParams();
  const [params, setParams] = useSearchParams();
  const { data, owner } = useStore();
  const [expanded, setExpanded] = useState(false);
  const q = params.get("q") || "";
  const [price, setPrice] = useState("");
  const [minimum, setMinimum] = useState("");
  const [brand, setBrand] = useState("");
  const [grade, setGrade] = useState("");
  const [recovery, setRecovery] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [availability, setAvailability] = useState("");
  const verified = params.get("verified") === "1";
  const setVerified = (enabled: boolean) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (enabled) next.set("verified", "1");
        else next.delete("verified");
        return next;
      },
      { replace: true },
    );
  const [warranty, setWarranty] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sort, setSort] = useState("Recently listed");
  const go = useNavigate();
  const current = categories.find((c) => slug(c) === category);
  const candidates = data.parts.filter(linkable);
  const brands = [...new Set(candidates.map((p) => p.brand))].sort();
  const rows = candidates
    .filter(
      (p) =>
        (!category || p.category === current) &&
        search(p, q) &&
        (!minimum || p.price >= +minimum) &&
        (!price || p.price <= +price) &&
        (!brand || p.brand === brand) &&
        (!grade || p.grade === grade) &&
        (!recovery || p.assessment?.chosen === recovery) &&
        (!vehicle ||
          fit(p).toLowerCase().includes(vehicle.trim().toLowerCase())) &&
        (!availability ||
          (availability === "Available"
            ? purchasable(p)
            : p.status === availability)) &&
        (!verified || verification(p)) &&
        (!warranty || !!p.warranty) &&
        (!saved || (data.wishlist[owner] || []).includes(p.id)),
    )
    .sort((a, b) =>
      sort === "Price: low to high"
        ? a.price - b.price
        : sort === "Price: high to low"
          ? b.price - a.price
          : b.listingDate.localeCompare(a.listingDate),
    );
  function clear() {
    setParams({});
    setPrice("");
    setMinimum("");
    setBrand("");
    setGrade("");
    setRecovery("");
    setVehicle("");
    setAvailability("");
    setWarranty(false);
    setSaved(false);
  }
  return (
    <div className="shop-wrap marketplace">
      <PageHeading
        eyebrow="REUSABLE AUTOMOTIVE PARTS"
        title={current || "Parts marketplace"}
        description="Discover inspected components with clear condition grades, fitment and recovery details."
      />
      <div className="market-search">
        <SearchBar
          placeholder="Search part name, OEM, make, model or year"
          value={q}
          set={(v) =>
            setParams(
              (current) => {
                const next = new URLSearchParams(current);
                if (v) next.set("q", v);
                else next.delete("q");
                return next;
              },
              { replace: true },
            )
          }
        />
        <button className="mobile-only" onClick={() => setExpanded(!expanded)}>
          <SlidersHorizontal size={17} /> Filters
        </button>
        <Select
          aria-label="Sort marketplace"
          options={[
            "Recently listed",
            "Price: low to high",
            "Price: high to low",
          ]}
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        />
      </div>
      <div className="market-layout">
        <aside className={"shop-filters " + (expanded ? "expanded" : "")}>
          <div className="actions split">
            <strong>Filters</strong>
            <button className="text-button" onClick={clear}>
              Clear
            </button>
          </div>
          <Field label="Category">
            <Select
              options={[
                { value: "", label: "All categories" },
                ...categories.map((c) => ({ value: slug(c), label: c })),
              ]}
              value={category || ""}
              onChange={(e) => goCategory(e.target.value)}
            />
          </Field>
          <div className="price-fields">
            <Input
              label="Min price"
              type="number"
              min={0}
              value={minimum}
              onChange={(e) => setMinimum(e.target.value)}
            />
            <Input
              label="Max price"
              type="number"
              min={0}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>
          <Field label="Condition">
            <Select
              options={[{ value: "", label: "All grades" }, "A", "B", "C", "D"]}
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
            />
          </Field>
          <Field label="Brand">
            <Select
              options={[{ value: "", label: "All brands" }, ...brands]}
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            />
          </Field>
          <Input
            label="Vehicle compatibility"
            placeholder="e.g. Swift"
            value={vehicle}
            onChange={(e) => setVehicle(e.target.value)}
          />
          <Field label="Recovery pathway">
            <Select
              options={[{ value: "", label: "All pathways" }, ...paths]}
              value={recovery}
              onChange={(e) => setRecovery(e.target.value)}
            />
          </Field>
          <Field label="Availability">
            <Select
              options={[
                { value: "", label: "Any status" },
                "Available",
                "Reserved",
                "Sold",
              ]}
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
            />
          </Field>
          <div className="checks">
            {[
              [verified, setVerified, "Verified test"],
              [warranty, setWarranty, "With warranty"],
              [saved, setSaved, "Wishlist only"],
            ].map(([v, set, label]) => (
              <label className="check-field" key={String(label)}>
                <input
                  type="checkbox"
                  checked={Boolean(v)}
                  onChange={(e) =>
                    (set as (v: boolean) => void)(e.target.checked)
                  }
                />
                {String(label)}
              </label>
            ))}
          </div>
        </aside>
        <section>
          <p className="results-count">
            {rows.length} {rows.length === 1 ? "part" : "parts"}{" "}
            {q.trim() ? "matching “" + q.trim() + "”" : ""}
          </p>
          {rows.length ? (
            <div className="product-grid">
              {rows.map((p) => (
                <ProductCard key={p.id} part={p} />
              ))}
            </div>
          ) : (
            <Empty
              title="No matching parts"
              description="Try a different OEM number, vehicle model or filter."
            >
              <button onClick={clear}>Clear filters</button>
            </Empty>
          )}
        </section>
      </div>
    </div>
  );
  function goCategory(next: string) {
    go(
      "/marketplace" +
        (next ? "/category/" + next : "") +
        (params.size ? "?" + params.toString() : ""),
    );
  }
}
export function ProductPage({ scan = false }: { scan?: boolean }) {
  const { partId, qrToken } = useParams();
  const { data, resolve, demo } = useStore();
  const [state, setState] = useState<{
    token: string;
    result: Part | null;
    error?: string;
  } | null>(null);
  const [image, setImage] = useState(0);
  useEffect(() => {
    if (!scan || !qrToken) return;
    let live = true;
    void resolve(qrToken)
      .then((result) => {
        if (live) setState({ token: qrToken, result });
      })
      .catch((e) => {
        if (live) setState({ token: qrToken, result: null, error: e.message });
      });
    return () => {
      live = false;
    };
  }, [scan, qrToken, data.parts]);
  const p = scan
    ? demo
      ? data.parts.find((x) => x.active && x.qr === qrToken && linkable(x))
      : state?.result
    : data.parts.find((p) => p.id === partId && linkable(p));
  const { add } = useCart();
  const go = useNavigate();
  if (scan && !demo && state?.token !== qrToken) return <Loading />;
  if (scan && state?.error)
    return (
      <ErrorState
        message="The scan service could not be reached."
        retry={() => location.reload()}
      />
    );
  if (!p)
    return (
      <div className="shop-wrap">
        <Empty
          title={scan ? "Scan link unavailable" : "Part unavailable"}
          description={
            scan
              ? "This code may have expired, been revoked or belong to a different demo inventory."
              : "This part may have been removed or its listing suspended."
          }
        >
          <Link className="button primary" to="/marketplace">
            Browse marketplace
          </Link>
        </Empty>
      </div>
    );
  const similar = data.parts
    .filter((x) => x.id !== p.id && x.category === p.category && purchasable(x))
    .slice(0, 4);
  const img = p.images[image] || p.images[0];
  return (
    <div className="shop-wrap product-detail">
      <Link className="back" to="/marketplace">
        <ChevronLeft size={17} /> Marketplace
      </Link>
      {scan && (
        <Info>
          <ShieldCheck size={17} /> Scan verified · Current listing record for{" "}
          {p.id}
        </Info>
      )}
      <div className="product-detail-grid">
        <div>
          <div className="detail-image">
            {img ? <Photo value={img} alt={p.name} /> : <PartImage part={p} />}
            <Wishlist part={p} />
          </div>
          {p.images.length > 1 && (
            <div className="thumbnails">
              {p.images.map((url, i) => (
                <button
                  className={i === image ? "active" : ""}
                  key={url}
                  aria-label={"View image " + (i + 1)}
                  onClick={() => setImage(i)}
                >
                  <Photo value={url} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="detail-copy">
          <div className="eyebrow">{p.category}</div>
          <h1>{p.name}</h1>
          <p>{fit(p)}</p>
          <div className="actions">
            <Badge>Grade {p.grade}</Badge>
            <Badge>{purchasable(p) ? "Available" : p.status}</Badge>
            {verification(p) && <Badge>Verified</Badge>}
          </div>
          <div className="detail-price">
            {money(p.price, data.currency)}{" "}
            {p.original > p.price && (
              <del>{money(p.original, data.currency)}</del>
            )}
          </div>
          <p>{p.description}</p>
          <div className="actions">
            <button
              disabled={!purchasable(p)}
              className="primary"
              onClick={() => void add(p.id)}
            >
              <ShoppingCart size={18} /> Add to cart
            </button>
            <button
              disabled={!purchasable(p)}
              onClick={async () => {
                if (await add(p.id)) go("/checkout");
              }}
            >
              Buy now
            </button>
          </div>
          <div className="mini-trust">
            <Truck size={18} /> Shipping calculated at checkout
          </div>
          <div className="mini-trust">
            <ShieldCheck size={18} />{" "}
            {p.warranty || "Check listing warranty terms"}
          </div>
        </div>
      </div>
      <div className="chart-row equal">
        <Card title="Fitment and traceability">
          <dl className="details">
            {Object.entries({
              "Part ID": p.id,
              "OEM number": p.oem,
              Brand: p.brand,
              "Compatible vehicles": fit(p),
              "Manufacturing date": p.manufacture || "Unknown",
              "Extraction date": p.extraction,
              "Listing date": p.listingDate,
              "Recovery pathway": p.assessment?.chosen,
              Availability: p.status,
              "QR traceability": p.active
                ? "Active scan label"
                : "Inactive scan label",
            }).map(([l, v]) => (
              <div key={l}>
                <dt>{l}</dt>
                <dd>{v || "—"}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card title="Inspection and protection">
          <dl className="details">
            {Object.entries({
              "Inspection status": p.inspection?.result || "Pending",
              "Inspection summary": verification(p)
                ? "Functional test passed. Safety clearance recorded."
                : "Test result unavailable.",
              "Wear level": p.inspection?.wear,
              "Condition details": p.damage,
              Warranty: p.warranty,
              "Return policy": p.returns,
              Shipping: "Estimated at checkout",
            }).map(([l, v]) => (
              <div key={l}>
                <dt>{l}</dt>
                <dd>{v || "—"}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
      {similar.length > 0 && (
        <div className="shop-section">
          <header>
            <h2>Similar parts</h2>
          </header>
          <div className="product-grid">
            {similar.map((p) => (
              <ProductCard key={p.id} part={p} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
export function Cart() {
  const { data } = useStore();
  const { cart, set } = useCart();
  const rows = Object.entries(cart).map(([id, qty]) => ({
    id,
    qty,
    p: data.parts.find((p) => p.id === id && linkable(p)),
  }));
  const unsupported = rows.some(
    ({ p, qty }) => !p || !purchasable(p) || qty > p.stock,
  );
  const sum = rows.reduce((s, { p, qty }) => s + (p?.price || 0) * qty, 0);
  return (
    <div className="shop-wrap checkout-wrap">
      <PageHeading
        title="Your cart"
        description="Check quantities and compatibility before checkout."
      />
      {!rows.length ? (
        <Empty
          title="Your cart is empty"
          description="Add an available component from the marketplace."
        >
          <Link className="button primary" to="/marketplace">
            Browse parts
          </Link>
        </Empty>
      ) : (
        <div className="checkout-grid">
          <Card title="Selected parts">
            <div className="cart-list">
              {rows.map(({ id, p, qty }) => (
                <div key={id}>
                  {p && <PartImage part={p} className="thumb" />}
                  <div>
                    {p ? (
                      <Link to={"/parts/" + id}>
                        <strong>{p.name}</strong>
                      </Link>
                    ) : (
                      <strong>Unavailable part</strong>
                    )}
                    <small>{p ? money(p.price, data.currency) : id}</small>
                    {(!p || !purchasable(p) || qty > p.stock) && (
                      <small className="form-error">Review availability</small>
                    )}
                  </div>
                  <Field label="Quantity">
                    <Select
                      disabled={!p || !purchasable(p)}
                      aria-label={"Quantity for " + (p?.name || id)}
                      value={String(qty)}
                      options={Array.from(
                        { length: Math.max(qty, Math.min(p?.stock || 0, 100)) },
                        (_, i) => String(i + 1),
                      )}
                      onChange={(e) => void set(id, +e.target.value)}
                    />
                  </Field>
                  <button
                    className="icon"
                    aria-label={"Remove " + (p?.name || id)}
                    onClick={() => void set(id, 0)}
                  >
                    <X size={18} />
                  </button>
                </div>
              ))}
            </div>
          </Card>
          <Totals sum={sum}>
            <Link
              aria-disabled={unsupported}
              className={
                "button primary full " + (unsupported ? "disabled" : "")
              }
              to={unsupported ? "/cart" : "/checkout"}
            >
              Continue to checkout
            </Link>
          </Totals>
        </div>
      )}
    </div>
  );
}
function Totals({
  sum,
  children,
}: {
  sum: number;
  children?: React.ReactNode;
}) {
  const { data } = useStore();
  return (
    <Card title="Order summary">
      <dl className="details">
        <div>
          <dt>Subtotal</dt>
          <dd>{money(sum, data.currency)}</dd>
        </div>
        <div>
          <dt>Estimated shipping</dt>
          <dd>{money(149, data.currency)}</dd>
        </div>
        <div className="total">
          <dt>Total</dt>
          <dd>{money(sum + 149, data.currency)}</dd>
        </div>
      </dl>
      <div className="card-pad">{children}</div>
    </Card>
  );
}
const checkoutSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name"),
  email: z.email("Enter a valid email"),
  address: z.string().trim().min(12, "Enter a complete delivery address"),
});
export function Checkout() {
  const { checkout, data, owner, user, demo } = useStore();
  const { cart } = useCart();
  const go = useNavigate();
  const profile = data.profiles[owner];
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      name: profile?.name || "",
      email: user?.email || "",
      address: profile?.address || "",
    },
  });
  const entries = Object.entries(cart);
  const sum = entries.reduce(
    (s, [id, qty]) =>
      s + (data.parts.find((p) => p.id === id)?.price || 0) * qty,
    0,
  );
  if (!user || user.role !== "Customer")
    return <Navigate replace to="/login" state={{ returnTo: "/checkout" }} />;
  if (!entries.length)
    return (
      <div className="shop-wrap">
        <Empty
          title="Your cart is empty"
          description="Add a part before checking out."
        >
          <Link className="button primary" to="/marketplace">
            Browse parts
          </Link>
        </Empty>
      </div>
    );
  return (
    <div className="shop-wrap checkout-wrap">
      <Link className="back" to="/cart">
        <ChevronLeft size={17} /> Cart
      </Link>
      <PageHeading
        title="Checkout"
        description={
          demo
            ? "Place a simulated order. No payment will be collected."
            : "Confirm delivery details for your order. Online payment is disabled."
        }
      />
      <form
        className="checkout-grid"
        onSubmit={handleSubmit(async (values) => {
          const id = await checkout(values);
          if (id) go("/orders/" + id, { state: { placed: true } });
        })}
      >
        <Card title="Delivery information">
          <div className="card-pad">
            <Input
              label="Full name"
              autoComplete="name"
              required
              {...register("name")}
            />
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              required
              {...register("email")}
            />
            <TextArea
              label="Delivery address, city, state and PIN code"
              autoComplete="street-address"
              required
              {...register("address")}
            />
            {Object.values(errors).map((e) => (
              <p className="form-error" key={e.message}>
                {e.message}
              </p>
            ))}
          </div>
        </Card>
        <Totals sum={sum}>
          <button className="primary full" disabled={isSubmitting}>
            {isSubmitting
              ? "Placing order…"
              : demo
                ? "Place demo order"
                : "Place order"}
          </button>
        </Totals>
      </form>
    </div>
  );
}
export function CustomerOrders() {
  const { data, owner, user } = useStore();
  const { orderId } = useParams();
  const { state } = useLocation();
  if (!user || user.role !== "Customer")
    return (
      <Navigate
        replace
        to="/login"
        state={{ returnTo: orderId ? "/orders/" + orderId : "/orders" }}
      />
    );
  const rows = data.orders.filter((o) => o.owner === owner);
  const order = rows.find((o) => o.id === orderId);
  return (
    <div className="shop-wrap checkout-wrap">
      {orderId ? (
        order ? (
          <>
            <Link className="back" to="/orders">
              <ChevronLeft size={16} /> All orders
            </Link>
            <PageHeading
              title={state?.placed ? "Order confirmed" : order.id}
              description={
                state?.placed
                  ? "Your order was placed successfully · " + order.id
                  : order.date
              }
            />
            <OrderView key={order.id + order.status} order={order} />
          </>
        ) : (
          <Empty
            title="Order unavailable"
            description="This order could not be found for your account."
          />
        )
      ) : (
        <>
          <PageHeading
            title="My orders"
            description="Track orders and review your recovered components."
          />
          <Card>
            {rows.length ? (
              <Table headers={["Order", "Placed", "Status", "Total"]}>
                {rows.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link to={"/orders/" + o.id}>{o.id}</Link>
                    </td>
                    <td>{o.date}</td>
                    <td>
                      <Badge>{o.status}</Badge>
                    </td>
                    <td>{money(subtotal(o) + o.shipping, data.currency)}</td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Empty
                title="No orders yet"
                description="Your purchases appear here after checkout."
              >
                <Link className="button" to="/marketplace">
                  Browse parts
                </Link>
              </Empty>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
export function Profile() {
  const { data, owner, user, logout, update } = useStore();
  const profile = data.profiles[owner];
  const [name, setName] = useState(profile?.name || "");
  const [address, setAddress] = useState(profile?.address || "");
  const saved = data.parts.filter(
    (p) => linkable(p) && (data.wishlist[owner] || []).includes(p.id),
  );
  if (!user || user.role !== "Customer")
    return <Navigate replace to="/login" state={{ returnTo: "/profile" }} />;
  return (
    <div className="shop-wrap checkout-wrap">
      <PageHeading
        title="Your profile"
        description="Manage your default delivery information and saved parts."
        actions={
          <button onClick={() => void logout()}>
            <LogOut size={17} /> Sign out
          </button>
        }
      />
      <Card title="Account details">
        <form
          className="card-pad"
          onSubmit={(e) => {
            e.preventDefault();
            void update(
              (d) => ({
                ...d,
                profiles: {
                  ...d.profiles,
                  [owner]: {
                    name: name.trim(),
                    address: address.trim(),
                    email: user.email,
                  },
                },
              }),
              "Profile saved",
            );
          }}
        >
          <Input
            label="Full name"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input label="Account email" readOnly value={user.email} />
          <TextArea
            label="Default delivery address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <button className="primary">Save profile</button>
        </form>
      </Card>
      <div className="shop-section">
        <header>
          <h2>Saved parts</h2>
        </header>
        {saved.length ? (
          <div className="product-grid">
            {saved.map((p) => (
              <ProductCard key={p.id} part={p} />
            ))}
          </div>
        ) : (
          <Empty
            title="No saved parts"
            description="Use the heart on a marketplace card to save a component."
          />
        )}
      </div>
    </div>
  );
}
export function AuthPage({
  admin = false,
  signUp = false,
}: {
  admin?: boolean;
  signUp?: boolean;
}) {
  const { user, demo, data, login, register } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const { state } = useLocation();
  const go = useNavigate();
  const intended =
    typeof state?.returnTo === "string" &&
    state.returnTo.startsWith("/") &&
    !state.returnTo.startsWith("//")
      ? state.returnTo
      : "";
  const returnTo = intended || (admin ? "/admin/dashboard" : "/marketplace");
  if (user && (admin ? user.role !== "Customer" : user.role === "Customer"))
    return <Navigate to={returnTo} replace />;
  async function authenticate(e?: FormEvent, quick?: string) {
    e?.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (
        signUp &&
        !(await register(email, demo ? "demo1234" : password, name))
      ) {
        setSent(true);
        return;
      }
      if (!signUp)
        await login(quick || email, quick ? "demo1234" : password, admin);
      toast.success(signUp ? "Account created" : "Signed in");
      go(returnTo, { replace: true });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={"auth-layout " + (admin ? "admin-auth" : "")}>
      <section className="auth-art">
        <Brand />
        <div>
          <div className="eyebrow">VEHICLE CIRCULAR RECOVERY</div>
          <h1>
            {admin
              ? "Recovery operations"
              : "Find the right part for the road ahead"}
          </h1>
          <p>
            {admin
              ? "Vehicle intake, component inspection and reusable parts in one workspace."
              : "Find inspected reusable parts, save fitment matches and follow every order."}
          </p>
        </div>
        <Link to={admin ? "/marketplace" : "/"}>
          {admin ? "Visit marketplace" : "ReVParts home"}
        </Link>
      </section>
      <section className="auth-panel">
        <div>
          <div className="eyebrow">
            {admin ? "STAFF ACCESS" : "CUSTOMER ACCOUNT"}
          </div>
          <h2>
            {signUp
              ? "Create your account"
              : admin
                ? "Sign in to the workspace"
                : "Welcome back"}
          </h2>
          <p>
            {signUp
              ? "Enter your details to start shopping."
              : admin
                ? "Use your authorized staff account."
                : "Sign in to manage saved parts and orders."}
          </p>
          {sent ? (
            <Info>
              Check your inbox to confirm the account, then{" "}
              <Link to="/login">sign in</Link>.
            </Info>
          ) : (
            <form onSubmit={authenticate}>
              {signUp && (
                <Input
                  label="Full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                />
              )}
              <Input
                type="email"
                label="Email address"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                type="password"
                label="Password"
                autoComplete={signUp ? "new-password" : "current-password"}
                minLength={8}
                value={signUp && demo ? "demo1234" : password}
                onChange={(e) => setPassword(e.target.value)}
                required
                readOnly={signUp && demo}
              />
              {error && (
                <p role="alert" className="form-error">
                  {error}
                </p>
              )}
              <button className="primary full" disabled={busy}>
                {busy ? "Signing in…" : signUp ? "Create account" : "Sign in"}
              </button>
            </form>
          )}
          {demo && !signUp && (
            <div className="demo-options">
              <strong>Explore in demo mode</strong>
              <small>Demo password · demo1234</small>
              {admin ? (
                <>
                  <button
                    className="full demo-button"
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void authenticate(undefined, "admin@revparts.demo")
                    }
                  >
                    Continue as Super Admin
                  </button>
                  <Select
                    aria-label="Try a staff role"
                    value=""
                    options={[
                      { value: "", label: "Try another staff role" },
                      ...data.staff
                        .filter(
                          (s) =>
                            s.role !== "Super Admin" && s.role !== "Customer",
                        )
                        .map((s) => ({ value: s.email, label: s.role })),
                    ]}
                    onChange={(e) =>
                      e.target.value &&
                      void authenticate(undefined, e.target.value)
                    }
                    disabled={busy}
                  />
                </>
              ) : (
                <button
                  className="full demo-button"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void authenticate(undefined, "customer@revparts.demo")
                  }
                >
                  Continue as demo customer
                </button>
              )}
            </div>
          )}
          {!admin && (
            <p>
              {signUp ? "Already have an account? " : "New to ReVParts? "}
              <Link to={signUp ? "/login" : "/register"} state={{ returnTo }}>
                {signUp ? "Sign in" : "Create an account"}
              </Link>
            </p>
          )}
          {admin && <Link to="/login">Customer sign-in</Link>}
        </div>
      </section>
    </div>
  );
}
