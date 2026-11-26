export const categories = [
  "Engines & engine components",
  "Transmission & drivetrain",
  "Electrical & electronics",
  "Body & exterior",
  "Interior",
  "Suspension & steering",
  "Brakes",
  "Wheels & tyres",
  "Cooling",
  "Accessories",
];
export const statuses = [
  "Extracted",
  "Awaiting inspection",
  "Under testing",
  "Awaiting recovery decision",
  "Processing",
  "Pending approval",
  "Listed",
  "Reserved",
  "Sold",
  "Rejected",
  "Recycled",
  "Disposed",
] as const;
export type Status = (typeof statuses)[number];
export const paths = [
  "Direct reuse",
  "Material recovery",
  "Refurbishment / remanufacturing",
  "Transformation",
  "Specialized recycling",
  "Authorized disposal",
] as const;
export type Path = (typeof paths)[number];
export const roles = [
  "Super Admin",
  "Inventory Manager",
  "Inspector",
  "Processing Staff",
  "Sales Manager",
  "Customer",
] as const;
export type Role = (typeof roles)[number];
export const orderStatuses = [
  "Placed",
  "Confirmed",
  "Processing",
  "Packed",
  "Shipped",
  "Delivered",
  "Cancelled",
  "Return requested",
] as const;
export type OrderStatus = (typeof orderStatuses)[number];
export const costNames = [
  "Acquisition allocation",
  "Extraction",
  "Inspection / testing",
  "Cleaning",
  "Repair / refurbishment",
  "Labour",
  "Transport",
  "Material recovery",
  "Marketplace fees",
] as const;
export type History = { date: string; label: string };
export type Vehicle = {
  id: string;
  registration: string;
  vin: string;
  make: string;
  model: string;
  variant: string;
  year: number;
  type: string;
  fuel: string;
  transmission: string;
  condition: string;
  source: string;
  date: string;
  cost: number;
  photos: string[];
  notes: string;
  status: string;
  weight: number;
  history: History[];
};
export type Inspection = {
  retest?: boolean;
  performed: boolean;
  result: string;
  safety: boolean;
  legal: boolean;
  hazardous: boolean;
  wear: string;
  cleaning: string;
  service: string;
  defects: string;
  inspector: string;
  date: string;
  notes: string;
};
export type Material = {
  type: string;
  composition: string;
  weight: number;
  percent: number;
  unitPrice: number;
  process: string;
  requirements: string;
  processing: number;
  transport: number;
  partner: string;
  impact: string;
  notes: string;
  feasible: boolean;
};
export type Process = {
  path: Path;
  process: string;
  machinery: string;
  hours: number;
  labour: number;
  materials: number;
  energy: number;
  transport: number;
  testing: number;
  output: string;
  value: number;
  weight: number;
  risk: string;
  safety: string;
  impact: string;
  notes: string;
  feasible: boolean;
  specialist: boolean;
};
export type Assessment = {
  directEstimate?: number;
  material: Material;
  process: Process;
  chosen: Path;
  override: string;
};
export type ProcessingJob = {
  assignedTo: string;
  notes: string;
  outcome: string;
  updatedAt: string;
};
export type Part = {
  job?: ProcessingJob;
  id: string;
  name: string;
  category: string;
  subcategory: string;
  oem: string;
  brand: string;
  makes: string;
  models: string;
  variants: string;
  years: string;
  vehicleId: string;
  manufacture: string;
  extraction: string;
  weight: number;
  material: string;
  grade: string;
  functional: string;
  damage: string;
  images: string[];
  video: string;
  location: string;
  stock: number;
  price: number;
  original: number;
  costs: number[];
  status: Status;
  warranty: string;
  returns: string;
  notes: string;
  description: string;
  inspection?: Inspection;
  assessment?: Assessment;
  approved: boolean;
  listingDate: string;
  qr: string;
  active: boolean;
  history: History[];
};
export type Order = {
  id: string;
  owner: string;
  date: string;
  name: string;
  email: string;
  address: string;
  items: { id: string; name: string; price: number; qty: number }[];
  shipping: number;
  status: OrderStatus;
  history: History[];
};
export type Staff = { id: string; name: string; email: string; role: Role };
export type Data = {
  vehicles: Vehicle[];
  parts: Part[];
  orders: Order[];
  staff: Staff[];
  currency: string;
  wishlist: Record<string, string[]>;
  carts: Record<string, Record<string, number>>;
  profiles: Record<string, { name: string; email: string; address: string }>;
};
export const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
export const uid = (prefix: string) =>
  prefix +
  "-" +
  crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
export const token = () =>
  "RP-" + crypto.randomUUID().replaceAll("-", "").toUpperCase();
export const event = (label: string): History => ({
  date: new Date().toISOString(),
  label,
});
export const money = (value: number, currency = "INR") =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
export const linkable = (p: Part) =>
  p.approved && ["Listed", "Reserved", "Sold"].includes(p.status);
export const purchasable = (p: Part) =>
  linkable(p) && p.status === "Listed" && p.stock > 0;
export const emptyInspection: Inspection = {
  performed: false,
  result: "Pending",
  safety: false,
  legal: false,
  hazardous: false,
  wear: "Light",
  cleaning: "",
  service: "",
  defects: "",
  inspector: "",
  date: "",
  notes: "",
};
export const emptyMaterial: Material = {
  type: "",
  composition: "",
  weight: 0,
  percent: 0,
  unitPrice: 0,
  process: "",
  requirements: "",
  processing: 0,
  transport: 0,
  partner: "",
  impact: "",
  notes: "",
  feasible: false,
};
export const emptyProcess: Process = {
  path: "Refurbishment / remanufacturing",
  process: "",
  machinery: "",
  hours: 0,
  labour: 0,
  materials: 0,
  energy: 0,
  transport: 0,
  testing: 0,
  output: "",
  value: 0,
  weight: 0,
  risk: "",
  safety: "",
  impact: "",
  notes: "",
  feasible: false,
  specialist: false,
};
export const totalCost = (p: Part) => p.costs.reduce((a, b) => a + b, 0);
export function compare(p: Part, m: Material, process: Process) {
  const i = p.inspection;
  const legal = !!i?.legal;
  const directSafe = !!(
    legal &&
    i?.safety &&
    i.performed &&
    i.result === "Pass" &&
    !i.hazardous
  );
  const materialWeight = (Math.min(p.weight, m.weight) * m.percent) / 100;
  const materialValue = materialWeight * m.unitPrice;
  const processCost =
    process.labour +
    process.materials +
    process.energy +
    process.transport +
    process.testing;
  const base = p.costs.slice(0, 3).reduce((a, b) => a + b, 0);
  const options: {
    path: Path;
    value: number;
    cost: number;
    weight: number;
    eligible: boolean;
    viable: boolean;
  }[] = [
    {
      path: "Direct reuse",
      value: p.price,
      cost: totalCost(p),
      weight: p.weight,
      eligible: directSafe,
      viable: false,
    },
    {
      path: "Material recovery",
      value: materialValue,
      cost: base + m.processing + m.transport,
      weight: materialWeight,
      eligible: !!(
        legal &&
        i?.safety &&
        !i.hazardous &&
        m.feasible &&
        m.type &&
        m.process &&
        materialWeight > 0
      ),
      viable: false,
    },
    {
      path: process.path,
      value: process.value,
      cost: base + processCost,
      weight: Math.min(p.weight, process.weight),
      eligible: !!(
        legal &&
        process.feasible &&
        process.process &&
        process.safety &&
        (i?.hazardous
          ? process.path === "Specialized recycling" && process.specialist
          : i?.safety || process.specialist)
      ),
      viable: false,
    },
    {
      path: "Authorized disposal",
      value: 0,
      cost: 0,
      weight: 0,
      eligible: true,
      viable: true,
    },
  ];
  for (const o of options)
    o.viable =
      o.eligible &&
      (o.path === "Authorized disposal" || (o.value > 0 && o.value >= o.cost));
  return { options, recommended: options.find((o) => o.viable)!.path };
}
export function listingEligible(p: Part) {
  const i = p.inspection;
  const a = p.assessment;
  return !!(
    i?.performed &&
    i.result === "Pass" &&
    i.safety &&
    i.legal &&
    !i.hazardous &&
    a &&
    [
      "Direct reuse",
      "Refurbishment / remanufacturing",
      "Transformation",
    ].includes(a.chosen) &&
    (a.chosen === "Direct reuse" || i.retest) &&
    p.price > 0 &&
    p.stock > 0
  );
}
export const permission: Record<string, Role[]> = {
  dashboard: roles.filter((r) => r !== "Customer"),
  vehicles: ["Inventory Manager"],
  inventory: [
    "Inventory Manager",
    "Inspector",
    "Processing Staff",
    "Sales Manager",
  ],
  recovery: ["Inspector", "Inventory Manager", "Processing Staff"],
  "qr-labels": ["Sales Manager"],
  orders: ["Sales Manager"],
  analytics: ["Sales Manager"],
  staff: [],
  settings: [],
};
export function can(role: Role | undefined, area: string) {
  return !!role && (role === "Super Admin" || permission[area]?.includes(role));
}
export const canEditPart = (r: Role | undefined) =>
  r === "Super Admin" || r === "Inventory Manager";
export const canInspect = (r: Role | undefined) =>
  r === "Super Admin" || r === "Inspector";
export const canProcess = (r: Role | undefined) =>
  r === "Super Admin" || r === "Processing Staff";
export const canSell = (r: Role | undefined) =>
  r === "Super Admin" || r === "Sales Manager";
export const changePart = (
  p: Part,
  status: Status,
  label = status as string,
): Part => ({
  ...p,
  status,
  approved: p.approved && ["Listed", "Reserved", "Sold"].includes(status),
  history: [...p.history, event(label)],
});
