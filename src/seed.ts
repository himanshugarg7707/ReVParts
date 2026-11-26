import {
  categories,
  token,
  type Data,
  type Part,
  type Vehicle,
  type Inspection,
  emptyMaterial,
  emptyProcess,
  paths,
  roles,
} from "./domain";
const models = [
  ["Maruti Suzuki", "Swift", "ZXi", 2018],
  ["Hyundai", "i20", "Asta", 2019],
  ["Tata", "Nexon", "XZ+", 2020],
  ["Honda", "City", "VX", 2017],
  ["Mahindra", "XUV500", "W8", 2018],
  ["Toyota", "Innova Crysta", "GX", 2019],
  ["Ford", "EcoSport", "Titanium", 2018],
  ["Renault", "Duster", "RXZ", 2017],
] as const;
const date = (days: number) =>
  new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
const entries = [
  ["Alternator assembly", 2, 6200, 5],
  ["LED headlamp", 3, 8400, 4],
  ["Alloy wheel", 7, 5700, 9],
  ["Starter motor", 2, 4900, 4],
  ["Radiator assembly", 8, 4200, 6],
  ["Engine assembly", 0, 48500, 115],
  ["Manual gearbox", 1, 29000, 42],
  ["Side mirror", 3, 3600, 2],
  ["ECU module", 2, 9200, 1],
  ["Driver seat assembly", 4, 7400, 16],
  ["Control arm", 5, 2800, 4],
  ["Brake caliper", 6, 4200, 5],
  ["Wiring harness", 2, 5600, 4],
  ["Door panel", 3, 7800, 23],
  ["Crankshaft", 0, 11900, 15],
  ["Cooling fan", 8, 2400, 3],
  ["Steering rack", 5, 12500, 8],
  ["Parcel shelf", 4, 1800, 2],
  ["Roof rack", 9, 3500, 7],
  ["Drive shaft", 1, 5400, 7],
] as const;
export function seed(): Data {
  const vehicles: Vehicle[] = models.map(([make, model, variant, year], i) => ({
    id: "VH-" + (2408 - i),
    registration: "DEMO-" + (200 + i),
    vin: "DEMO-VIN-" + (200 + i),
    make,
    model,
    variant,
    year,
    type: [2, 4, 6, 7].includes(i) ? "SUV" : "Passenger car",
    fuel: i % 3 ? "Petrol" : "Diesel",
    transmission: i % 4 ? "Manual" : "Automatic",
    condition: i % 2 ? "Accident damaged" : "End of life",
    source: "Demo fleet auction",
    date: date(12 + i * 23),
    cost: 27000 + i * 4500,
    photos: [],
    notes: "Demonstration intake record",
    status: ["Dismantling", "Received", "Completed"][i % 3],
    weight: 1100 + i * 89,
    history: [{ date: date(12 + i * 23), label: "Vehicle received" }],
  }));
  const inspection: Inspection = {
    performed: true,
    result: "Pass",
    safety: true,
    legal: true,
    hazardous: false,
    wear: "Light",
    cleaning: "Surface clean",
    service: "None recorded",
    defects: "Minor cosmetic marks",
    inspector: "Aditi Rao",
    date: date(3),
    notes:
      "Bench inspection completed. Visual and functional checks passed for this demonstration record.",
  };
  const parts: Part[] = Array.from({ length: 40 }, (_, i) => {
    const [name, category, price, weight] = entries[i % entries.length];
    const v = vehicles[i % 8];
    const status = (
      i < 12
        ? "Listed"
        : i < 15
          ? "Sold"
          : i < 18
            ? "Pending approval"
            : i < 23
              ? "Awaiting inspection"
              : i < 25
                ? "Under testing"
                : i < 30
                  ? "Awaiting recovery decision"
                  : i < 35
                    ? "Processing"
                    : i < 37
                      ? "Recycled"
                      : i === 37
                        ? "Disposed"
                        : i === 38
                          ? "Reserved"
                          : "Extracted"
    ) as Part["status"];
    const approved = ["Listed", "Sold", "Reserved"].includes(status);
    const assessed =
      approved ||
      ["Pending approval", "Processing", "Recycled", "Disposed"].includes(
        status,
      );
    const chosen =
      i === 37
        ? paths[5]
        : i === 36
          ? paths[4]
          : i === 35 || i === 33
            ? paths[1]
            : i === 34
              ? paths[3]
              : i === 32 || i === 8
                ? paths[2]
                : paths[0];
    const extraction = date(5 + i * 4);
    return {
      id: "PT-" + (4101 + i),
      job:
        status === "Processing"
          ? {
              assignedTo: "staff-3",
              notes: "Inspect and record workshop outcome.",
              outcome: "",
              updatedAt: extraction,
            }
          : undefined,
      name,
      category: categories[category],
      subcategory: "OEM components",
      oem: "DEMO-" + (5510 + i),
      brand: v.make,
      makes: v.make,
      models: v.model,
      variants: v.variant,
      years: String(v.year),
      vehicleId: v.id,
      manufacture: "",
      extraction,
      weight,
      material: category === 4 ? "Fabric / steel" : "Aluminium / steel",
      grade: i < 18 ? (i % 3 ? "A" : "B") : ["B", "C", "D", "A"][i % 4],
      functional: i < 18 ? "Operational" : "Evaluation required",
      damage: i % 3 ? "Light surface wear" : "Inspect mounting points",
      images:
        i % entries.length < 13
          ? ["/part-" + ((i % entries.length) + 1) + ".jpg"]
          : [],
      video: "",
      location: "R" + ((i % 5) + 1) + " · B" + ((i % 8) + 1),
      stock: status === "Sold" ? 0 : status === "Listed" && i % 4 === 0 ? 2 : 1,
      price: price + (i >= 20 ? 350 : 0),
      original: Math.round(price * 1.9),
      costs: [Math.round(price * 0.18), 350, 250, 100, 0, 250, 150, 0, 0],
      status,
      warranty: "30-day fit and function warranty",
      returns: "Returns within 7 days of delivery, subject to inspection.",
      notes: "Demo warehouse record",
      description: `${name} recovered from a ${v.year} ${v.make} ${v.model} ${v.variant}. Verify the OEM reference and vehicle fitment before installation.`,
      inspection:
        assessed || status === "Awaiting recovery decision"
          ? {
              ...inspection,
              result:
                chosen === paths[1] || chosen === paths[5] ? "Fail" : "Pass",
              date: extraction,
              retest: approved && chosen === paths[2],
            }
          : undefined,
      assessment: assessed
        ? {
            chosen,
            override: "",
            material: {
              ...emptyMaterial,
              type: "Aluminium",
              weight,
              percent: 75,
              unitPrice: 120,
              processing: 160,
              transport: 100,
              feasible: true,
              process: "Manual separation",
            },
            process: {
              ...emptyProcess,
              path:
                chosen === paths[3] || chosen === paths[4] ? chosen : paths[2],
              weight: weight * 0.85,
              value: price,
              labour: 600,
              process: "Workshop evaluation and bench testing",
              safety: "Workshop safety review",
              feasible: true,
            },
          }
        : undefined,
      approved,
      listingDate: approved ? date(2 + i * 3) : "",
      qr: approved ? token() : "",
      active: approved,
      history: [
        { date: extraction, label: "Component extracted" },
        { date: date(i), label: status },
      ],
    };
  });
  const owner = "demo-customer";
  return {
    vehicles,
    parts,
    staff: roles
      .filter((r) => r !== "Customer")
      .map((role, i) => ({
        id: "staff-" + i,
        role,
        name: [
          "Neha Sharma",
          "Ravi Singh",
          "Aditi Rao",
          "Kabir Patel",
          "Ishita Mehta",
        ][i],
        email:
          ["admin", "inventory", "inspector", "processing", "sales"][i] +
          "@revparts.demo",
      })),
    orders: [12, 13, 14].map((i, j) => ({
      id: "OR-" + (8204 + j),
      owner,
      date: date(9 + j * 32),
      name: "Arjun Mehta",
      email: "customer@revparts.demo",
      address: "Sector 22, Chandigarh, 160022",
      items: [
        { id: parts[i].id, name: parts[i].name, price: parts[i].price, qty: 1 },
      ],
      shipping: 149,
      status: j === 0 ? "Shipped" : "Delivered",
      history: [
        { date: date(9 + j * 32), label: "Placed" },
        { date: date(7 + j * 32), label: j === 0 ? "Shipped" : "Delivered" },
      ],
    })),
    currency: "INR",
    wishlist: {},
    carts: {},
    profiles: {
      [owner]: {
        name: "Arjun Mehta",
        email: "customer@revparts.demo",
        address: "",
      },
    },
  };
}
