import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createClient, type Session } from "@supabase/supabase-js";
import { toast } from "sonner";
import {
  event,
  purchasable,
  changePart,
  uid,
  today,
  type Data,
  type Role,
  type Part,
  type Order,
} from "./domain";
import { seed } from "./seed";
import { ErrorState, Loading } from "./ui";
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase = url && key ? createClient(url, key) : null;
const storage = "revparts-v1";
const authStorage = "revparts-auth-v1";
const guestStorage = "revparts-guest-v1";
const readGuest = () =>
  JSON.parse(
    localStorage.getItem(guestStorage) || '{"cart":{},"wishlist":[]}',
  ) as { cart: Record<string, number>; wishlist: string[] };
type Identity = { id: string; email: string; role: Role };
const empty: Data = {
  vehicles: [],
  parts: [],
  orders: [],
  staff: [],
  currency: "INR",
  carts: {},
  wishlist: {},
  profiles: {},
};
function readDemo(): Data {
  const stored = localStorage.getItem(storage);
  if (stored) return JSON.parse(stored);
  const initial = seed();
  localStorage.setItem(storage, JSON.stringify(initial));
  return initial;
}
function readIdentity(): Identity | null {
  try {
    return JSON.parse(sessionStorage.getItem(authStorage) || "null");
  } catch {
    return null;
  }
}
function transferDemoGuest(d: Data, customer: string): Data {
  const cart = { ...d.carts[customer] };
  for (const [id, qty] of Object.entries(d.carts.guest || {})) {
    const part = d.parts.find((p) => p.id === id);
    if (part && purchasable(part))
      cart[id] = Math.min(part.stock, Math.max(qty, cart[id] || 0));
  }
  return {
    ...d,
    carts: { ...d.carts, [customer]: cart, guest: {} },
    wishlist: {
      ...d.wishlist,
      [customer]: [
        ...new Set([
          ...(d.wishlist[customer] || []),
          ...(d.wishlist.guest || []),
        ]),
      ],
      guest: [],
    },
  };
}
type Store = {
  data: Data;
  user: Identity | null;
  owner: string;
  demo: boolean;
  update: (fn: (d: Data) => Data, message?: string) => Promise<boolean>;
  login: (email: string, password: string, admin: boolean) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<boolean>;
  logout: () => Promise<void>;
  checkout: (details: {
    name: string;
    email: string;
    address: string;
  }) => Promise<string | undefined>;
  resolve: (token: string) => Promise<Part | null>;
};
const Context = createContext<Store | null>(null);
export const useStore = () => useContext(Context)!;
export async function call<T>(
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const { data, error } = await supabase!.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}
export function Provider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>(() => (supabase ? empty : readDemo()));
  const [user, setUser] = useState<Identity | null>(() =>
    supabase ? null : readIdentity(),
  );
  const [ready, setReady] = useState(!supabase);
  const [error, setError] = useState("");
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const refreshSequence = useRef(0);
  async function refresh(s: Session | null) {
    const sequence = ++refreshSequence.current;
    const result = await call<{ data: Partial<Data>; role: Role }>(
      "revparts_workspace",
    );
    if (sequence !== refreshSequence.current) return;
    const guest = readGuest();
    if (
      s &&
      result.role === "Customer" &&
      (Object.keys(guest.cart).length || guest.wishlist.length)
    ) {
      const mine = result.data.carts?.[s.user.id] || {};
      const merged = { ...mine };
      for (const [id, qty] of Object.entries(guest.cart)) {
        const p = result.data.parts?.find((p) => p.id === id);
        if (p && purchasable(p))
          merged[id] = Math.min(p.stock, Math.max(qty, mine[id] || 0));
      }
      const saved = [
        ...new Set([
          ...(result.data.wishlist?.[s.user.id] || []),
          ...guest.wishlist,
        ]),
      ];
      await call("revparts_change", {
        changes: [
          { type: "carts", id: s.user.id, value: merged },
          { type: "wishlist", id: s.user.id, value: saved },
        ],
      });
      if (sequence !== refreshSequence.current) return;
      result.data.carts = { ...result.data.carts, [s.user.id]: merged };
      result.data.wishlist = { ...result.data.wishlist, [s.user.id]: saved };
      localStorage.removeItem(guestStorage);
    }
    setError("");
    setData({
      ...empty,
      ...result.data,
      carts: { ...result.data.carts, guest: readGuest().cart },
      wishlist: { ...result.data.wishlist, guest: readGuest().wishlist },
    });
    setUser(
      s
        ? { id: s.user.id, email: s.user.email || "", role: result.role }
        : null,
    );
  }
  useEffect(() => {
    if (!supabase) {
      const listener = (e: StorageEvent) => {
        if (e.key === storage) setData(readDemo());
      };
      addEventListener("storage", listener);
      return () => removeEventListener("storage", listener);
    }
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (session !== undefined)
      void refresh(session)
        .then(() => setReady(true))
        .catch((e) => {
          setError(e.message);
          setReady(true);
        });
  }, [session]);
  const owner = user?.role === "Customer" ? user.id : "guest";
  const actualUser =
    !supabase && user && user.role !== "Customer"
      ? (() => {
          const staff = data.staff.find((s) => s.id === user.id);
          return staff ? { ...user, role: staff.role } : null;
        })()
      : user;
  async function update(fn: (d: Data) => Data, message?: string) {
    try {
      if (supabase) {
        const next = fn(data);
        const changes: Record<string, unknown>[] = [];
        for (const type of ["vehicles", "parts", "orders", "staff"] as const) {
          const old = new Map<string, unknown>(
            data[type].map((v) => [v.id, v]),
          );
          for (const value of next[type]) {
            if (old.get(value.id) !== value)
              changes.push({
                type,
                id: value.id,
                value,
                previous: old.get(value.id) ?? null,
              });
            old.delete(value.id);
          }
          for (const [id, previous] of old)
            changes.push({ type, id, value: null, previous });
        }
        if (
          owner === "guest" &&
          (next.carts.guest !== data.carts.guest ||
            next.wishlist.guest !== data.wishlist.guest)
        ) {
          localStorage.setItem(
            guestStorage,
            JSON.stringify({
              cart: next.carts.guest || {},
              wishlist: next.wishlist.guest || [],
            }),
          );
        }
        if (owner !== "guest")
          for (const type of ["wishlist", "carts", "profiles"] as const)
            if (next[type][owner] !== data[type][owner])
              changes.push({
                type,
                id: owner,
                value: next[type][owner] ?? null,
                previous: data[type][owner] ?? null,
              });
        if (next.currency !== data.currency)
          changes.push({
            type: "settings",
            id: "global",
            value: next.currency,
          });
        if (changes.length) await call("revparts_change", { changes });
        await refresh(session ?? null);
      } else {
        const persist = () => {
          const next = fn(readDemo());
          localStorage.setItem(storage, JSON.stringify(next));
          setData(next);
        };
        if (navigator.locks) await navigator.locks.request(storage, persist);
        else persist();
      }
      if (message) toast.success(message);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Unable to save changes");
      return false;
    }
  }
  async function login(email: string, password: string, admin: boolean) {
    email = email.trim().toLowerCase();
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      await refresh(data.session);
      const role = await call<Role>("revparts_role");
      if (admin && role === "Customer") {
        await supabase.auth.signOut();
        throw new Error("This account does not have staff access.");
      }
    } else {
      const staff = data.staff.find((s) => s.email.toLowerCase() === email);
      const profile = Object.entries(data.profiles).find(
        ([, p]) => p.email.toLowerCase() === email,
      );
      if (
        password !== "demo1234" ||
        (admin ? !staff || staff.role === "Customer" : !profile)
      )
        throw new Error("Check the demo email and password.");
      const identity: Identity = admin
        ? { id: staff!.id, email, role: staff!.role }
        : { id: profile![0], email, role: "Customer" };
      if (!admin && !(await update((d) => transferDemoGuest(d, identity.id))))
        throw new Error("Could not load your demo cart.");
      setUser(identity);
      sessionStorage.setItem(authStorage, JSON.stringify(identity));
    }
  }
  async function register(email: string, password: string, name: string) {
    email = email.trim().toLowerCase();
    name = name.trim();
    if (name.length < 2) throw new Error("Enter your full name.");
    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name } },
      });
      if (error) throw error;
      return !!data.session;
    }
    const identity: Identity = { id: uid("CU"), email, role: "Customer" };
    const saved = await update((d) => {
      if (Object.values(d.profiles).some((p) => p.email === email))
        throw new Error("A demo account already uses this email.");
      return transferDemoGuest(
        {
          ...d,
          profiles: {
            ...d.profiles,
            [identity.id]: { name, email, address: "" },
          },
        },
        identity.id,
      );
    });
    if (!saved) throw new Error("Could not create the account.");
    setUser(identity);
    sessionStorage.setItem(authStorage, JSON.stringify(identity));
    return true;
  }
  async function logout() {
    if (supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) {
        toast.error(error.message);
        return;
      }
      ++refreshSequence.current;
      setData(empty);
      setUser(null);
      await refresh(null).catch((e) => setError(e.message));
    } else {
      sessionStorage.removeItem(authStorage);
      setUser(null);
    }
  }
  async function checkout(details: {
    name: string;
    email: string;
    address: string;
  }) {
    if (!actualUser || actualUser.role !== "Customer") {
      toast.error("Sign in as a customer to place an order.");
      return;
    }
    if (supabase) {
      try {
        const id = await call<string>("revparts_checkout", { details });
        await refresh(session ?? null);
        toast.success("Order placed");
        return id;
      } catch (e) {
        toast.error((e as Error).message);
        return;
      }
    }
    const id = uid("OR");
    const ok = await update((d) => {
      const items = Object.entries(d.carts[owner] || {}).map(([id, qty]) => {
        const p = d.parts.find((p) => p.id === id);
        if (!p || !purchasable(p) || qty > p.stock || qty < 1)
          throw new Error("Stock changed. Review the quantities in your cart.");
        return { id, qty, name: p.name, price: p.price };
      });
      if (!items.length) throw new Error("Your cart is empty.");
      const order: Order = {
        id,
        owner,
        date: today(),
        ...details,
        items,
        shipping: 149,
        status: "Placed",
        history: [event("Placed")],
      };
      return {
        ...d,
        orders: [order, ...d.orders],
        carts: { ...d.carts, [owner]: {} },
        parts: d.parts.map((p) => {
          const item = items.find((i) => i.id === p.id);
          if (!item) return p;
          const stock = p.stock - item.qty;
          return changePart(
            { ...p, stock },
            stock ? "Listed" : "Sold",
            "Order " + id + " placed",
          );
        }),
      };
    }, "Order placed");
    return ok ? id : undefined;
  }
  async function resolve(value: string) {
    return supabase
      ? call<Part | null>("revparts_scan", { scan_token: value })
      : data.parts.find(
          (p) =>
            p.active &&
            p.qr === value &&
            p.approved &&
            ["Listed", "Sold", "Reserved"].includes(p.status),
        ) || null;
  }
  if (!ready) return <Loading />;
  if (error)
    return <ErrorState message={error} retry={() => location.reload()} />;
  return (
    <Context.Provider
      value={{
        data,
        user: actualUser,
        owner,
        demo: !supabase,
        update,
        login,
        register,
        logout,
        checkout,
        resolve,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export async function uploadImages(
  files: FileList | null,
  scope: "parts" | "vehicles",
  demo: boolean,
) {
  const chosen = Array.from(files || []);
  if (chosen.length > 4)
    throw new Error("Select up to four images per upload.");
  for (const f of chosen) {
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
      f.size > 2 * 1024 * 1024
    )
      throw new Error("Use JPG, PNG or WebP images up to 2 MB each.");
    const bytes = new Uint8Array(await f.slice(0, 12).arrayBuffer());
    const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    const png =
      bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
    const webp =
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
    if (!(
      (f.type === "image/jpeg" && jpeg) ||
      (f.type === "image/png" && png) ||
      (f.type === "image/webp" && webp)
    ))
      throw new Error("The file contents do not match the image type.");
  }
  return Promise.all(
    chosen.map(async (f) => {
      if (!demo) {
        const suffix = f.type === "image/jpeg" ? "jpg" : f.type.split("/")[1];
        const path = crypto.randomUUID() + "." + suffix;
        const bucket = scope === "parts" ? "part-media" : "vehicle-media";
        const { error } = await supabase!.storage.from(bucket).upload(path, f);
        if (error) throw error;
        return bucket + "/" + path;
      }
      const bitmap = await createImageBitmap(f);
      const scale = Math.min(1, 720 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      canvas
        .getContext("2d")!
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      return canvas.toDataURL("image/webp", 0.62);
    }),
  );
}
export async function photoSource(value: string) {
  const slash = value.indexOf("/");
  const bucket = value.slice(0, slash);
  if (!supabase || !["vehicle-media", "part-media"].includes(bucket))
    return value;
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(value.slice(slash + 1), 900);
  if (error) throw error;
  return data.signedUrl;
}
