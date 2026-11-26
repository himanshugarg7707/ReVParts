import { useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  Plus,
  CarFront,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Pencil,
  Trash2,
  CircleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  categories,
  statuses,
  event,
  uid,
  today,
  money,
  canEditPart,
  canInspect,
  canProcess,
  canSell,
  changePart,
  paths,
  type Part,
  type Vehicle,
  type Status,
} from "./domain";
import { useStore, uploadImages } from "./store";
import {
  Badge,
  Card,
  Confirm,
  Empty,
  Field,
  Info,
  Input,
  PageHeading,
  SearchBar,
  Select,
  Table,
  TextArea,
  Timeline,
} from "./ui";
import { Photo, PartImage } from "./media";
import { InspectionForm, RecoveryWizard, Pricing, Approval } from "./workflow";
const vehicleStates = ["Received", "Dismantling", "Completed", "On hold"];
const grades = ["A", "B", "C", "D"];
const num = z.number().finite().min(0);
const required = z.string().trim().min(1);
const vehicleSchema = z.object({
  registration: required,
  vin: required,
  make: required,
  model: required,
  variant: z.string(),
  year: num
    .int()
    .min(1900)
    .max(new Date().getFullYear() + 1),
  type: required,
  fuel: required,
  transmission: required,
  condition: required,
  source: required,
  date: required,
  cost: num,
  notes: z.string(),
  status: z.enum(vehicleStates),
  weight: num.positive(),
});
const partSchema = z
  .object({
    name: required,
    category: z.enum(categories),
    subcategory: z.string(),
    oem: z.string(),
    brand: required,
    makes: required,
    models: required,
    variants: z.string(),
    years: required,
    vehicleId: required,
    manufacture: z.string(),
    extraction: required,
    weight: num.positive(),
    material: required,
    grade: z.enum(grades),
    functional: required,
    damage: z.string(),
    video: z
      .string()
      .refine((v) => !v || /^https?:\/\//i.test(v), "Enter a valid video URL"),
    location: required,
    stock: num.int(),
    original: num,
    warranty: z.string(),
    returns: z.string(),
    notes: z.string(),
    description: required,
  })
  .refine((v) => !v.manufacture || v.manufacture <= v.extraction, {
    message: "Manufacture must be on or before extraction",
    path: ["manufacture"],
  });
function ImageUpload({
  values,
  set,
  scope,
  busy,
  setBusy,
}: {
  values: string[];
  set: (a: string[]) => void;
  scope: "vehicles" | "parts";
  busy: boolean;
  setBusy: (v: boolean) => void;
}) {
  const { demo } = useStore();
  return (
    <div className="image-upload">
      <div className="photos">
        {values.map((value, i) => (
          <div key={value + i}>
            <Photo value={value} alt={"Uploaded image " + (i + 1)} />
            <button
              type="button"
              className="icon"
              aria-label={"Remove image " + (i + 1)}
              onClick={() => set(values.filter((_, n) => n !== i))}
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>
      <label className="upload-zone">
        <ImagePlus size={24} />
        <strong>{busy ? "Uploading…" : "Add photographs"}</strong>
        <small>
          JPG, PNG or WebP · 2 MB maximum per image · 8 images maximum
        </small>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={busy}
          onChange={async (e) => {
            const input = e.currentTarget;
            setBusy(true);
            try {
              if (values.length + (input.files?.length || 0) > 8)
                throw new Error("Keep up to eight images.");
              set([
                ...values,
                ...(await uploadImages(input.files, scope, demo)),
              ]);
            } catch (e) {
              toast.error((e as Error).message);
            } finally {
              setBusy(false);
              input.value = "";
            }
          }}
        />
      </label>
    </div>
  );
}
export function Vehicles() {
  const { data } = useStore();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const rows = data.vehicles.filter(
    (v) =>
      [v.id, v.registration, v.vin, v.make, v.model, v.variant, v.year]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()) &&
      (!status || v.status === status),
  );
  return (
    <>
      <PageHeading
        eyebrow="VEHICLE INTAKE"
        title="Vehicles"
        description="Register donor vehicles and follow their dismantling progress."
        actions={
          <Link className="button primary" to="/admin/vehicles/new">
            <Plus size={17} /> Register vehicle
          </Link>
        }
      />
      <Card>
        <div className="filter-bar">
          <SearchBar
            value={query}
            set={setQuery}
            placeholder="Search vehicles, VIN or registration"
          />
          <Select
            aria-label="Dismantling status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={[{ value: "", label: "All statuses" }, ...vehicleStates]}
          />
        </div>
        <Table
          headers={[
            "Vehicle",
            "Registration",
            "Intake date",
            "Parts",
            "Estimated weight",
            "Status",
          ]}
        >
          {rows.map((v) => (
            <tr key={v.id}>
              <td>
                <Link
                  className="record record-with-icon"
                  to={"/admin/vehicles/" + v.id}
                >
                  <span className="thumb">
                    <CarFront size={20} />
                  </span>
                  <span>
                    {v.make} {v.model}
                    <small>
                      {v.id} · {v.year} {v.variant}
                    </small>
                  </span>
                </Link>
              </td>
              <td>{v.registration}</td>
              <td>{v.date}</td>
              <td>{data.parts.filter((p) => p.vehicleId === v.id).length}</td>
              <td>{v.weight} kg</td>
              <td>
                <Badge>{v.status}</Badge>
              </td>
            </tr>
          ))}
        </Table>
        {!rows.length && <Empty />}
        <div className="table-foot">{rows.length} vehicles</div>
      </Card>
    </>
  );
}
export function VehiclePage({ create = false }: { create?: boolean }) {
  const { vehicleId } = useParams();
  const { data } = useStore();
  const [params] = useSearchParams();
  const v = data.vehicles.find((v) => v.id === vehicleId);
  if (!create && !v)
    return (
      <Empty
        title="Vehicle unavailable"
        description="This vehicle could not be found."
      />
    );
  if (create || params.has("edit"))
    return <VehicleForm key={v?.id || "create"} v={v} />;
  const parts = data.parts.filter((p) => p.vehicleId === v!.id);
  return (
    <>
      <Link className="back" to="/admin/vehicles">
        <ChevronLeft size={16} /> Vehicles
      </Link>
      <PageHeading
        eyebrow={v!.id}
        title={v!.make + " " + v!.model}
        description={v!.year + " · " + v!.variant + " · " + v!.status}
        actions={
          <Link className="button primary" to="?edit=1">
            <Pencil size={15} /> Edit vehicle
          </Link>
        }
      />
      <div className="chart-row equal">
        <Card title="Donor vehicle">
          <dl className="details">
            {Object.entries({
              Registration: v!.registration,
              "VIN / chassis": v!.vin,
              "Vehicle type": v!.type,
              Fuel: v!.fuel,
              Transmission: v!.transmission,
              Condition: v!.condition,
              Source: v!.source,
              "Acquired on": v!.date,
              "Acquisition cost": money(v!.cost, data.currency),
              "Estimated weight": v!.weight + " kg",
              "Extracted parts": parts.length,
              Notes: v!.notes,
            }).map(([l, text]) => (
              <div key={l}>
                <dt>{l}</dt>
                <dd>{text || "—"}</dd>
              </div>
            ))}
          </dl>
          <div className="photos card-pad">
            {v!.photos.map((p) => (
              <div key={p}>
                <Photo value={p} alt={v!.make + " " + v!.model} />
              </div>
            ))}
          </div>
        </Card>
        <Card title="Dismantling timeline">
          <Timeline items={v!.history} />
        </Card>
      </div>
      <Card
        title="Extracted components"
        action={
          <Link className="button" to={"/admin/inventory/new?vehicle=" + v!.id}>
            <Plus size={16} /> Add part
          </Link>
        }
      >
        <Table headers={["Part", "Category", "Status"]}>
          {parts.map((p) => (
            <tr key={p.id}>
              <td>
                <Link className="record" to={"/admin/inventory/" + p.id}>
                  {p.name}
                  <small>{p.id}</small>
                </Link>
              </td>
              <td>{p.category}</td>
              <td>
                <Badge>{p.status}</Badge>
              </td>
            </tr>
          ))}
        </Table>
        {!parts.length && (
          <Empty
            title="No components recorded"
            description="Add parts as they are removed from this vehicle."
          />
        )}
      </Card>
    </>
  );
}
function VehicleForm({ v }: { v?: Vehicle }) {
  const { update } = useStore();
  const go = useNavigate();
  const [photos, setPhotos] = useState(v?.photos || []);
  const [busy, setBusy] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(vehicleSchema),
    defaultValues: v || {
      status: "Received",
      date: today(),
      year: new Date().getFullYear(),
      type: "Passenger car",
      fuel: "Petrol",
      transmission: "Manual",
      condition: "End of life",
      variant: "",
      notes: "",
    },
  });
  const submit = handleSubmit(async (values) => {
    const id = v?.id || uid("VH");
    const vehicle: Vehicle = {
      ...values,
      photos,
      id,
      history: [
        ...(v?.history || []),
        event(
          !v
            ? "Vehicle received"
            : v.status !== values.status
              ? "Dismantling status: " + values.status
              : "Vehicle details updated",
        ),
      ],
    };
    if (
      await update(
        (d) => {
          if (
            d.vehicles.some(
              (other) =>
                other.id !== id &&
                (other.vin.toLowerCase() === vehicle.vin.toLowerCase() ||
                  other.registration.toLowerCase() ===
                    vehicle.registration.toLowerCase()),
            )
          )
            throw new Error("A vehicle already uses that VIN or registration.");
          return {
            ...d,
            vehicles: v
              ? d.vehicles.map((row) => (row.id === id ? vehicle : row))
              : [vehicle, ...d.vehicles],
          };
        },
        v ? "Vehicle updated" : "Vehicle registered",
      )
    )
      go("/admin/vehicles/" + id);
  });
  return (
    <>
      <Link
        className="back"
        to={v ? "/admin/vehicles/" + v.id : "/admin/vehicles"}
      >
        <ChevronLeft size={16} /> Back to vehicles
      </Link>
      <PageHeading
        eyebrow="VEHICLE INTAKE"
        title={v ? "Edit vehicle" : "Register vehicle"}
        description="Record intake details for internal recovery operations."
      />
      <form onSubmit={submit}>
        <Card title="Vehicle and acquisition details">
          <div className="form-grid card-pad">
            {(
              [
                ["registration", "Registration number"],
                ["vin", "VIN / chassis"],
                ["make", "Manufacturer"],
                ["model", "Model"],
                ["variant", "Variant"],
                ["source", "Source / acquisition"],
              ] as const
            ).map(([key, label]) => (
              <Input
                key={key}
                label={label}
                {...register(key)}
                required={key !== "variant"}
              />
            ))}
            <Input
              label="Manufacturing year"
              type="number"
              min={1900}
              max={new Date().getFullYear() + 1}
              required
              {...register("year", { valueAsNumber: true })}
            />
            <Field label="Vehicle type">
              <Select
                options={["Passenger car", "SUV", "Van", "Truck", "Other"]}
                {...register("type")}
              />
            </Field>
            <Field label="Fuel type">
              <Select
                options={[
                  "Petrol",
                  "Diesel",
                  "Hybrid",
                  "Electric",
                  "CNG",
                  "Other",
                ]}
                {...register("fuel")}
              />
            </Field>
            <Field label="Transmission">
              <Select
                options={["Manual", "Automatic", "CVT", "Other"]}
                {...register("transmission")}
              />
            </Field>
            <Field label="Vehicle condition">
              <Select
                options={[
                  "End of life",
                  "Accident damaged",
                  "Retired",
                  "Mechanical damage",
                ]}
                {...register("condition")}
              />
            </Field>
            <Input
              label="Acquisition date"
              type="date"
              required
              {...register("date")}
            />
            <Input
              label="Acquisition cost"
              type="number"
              step=".01"
              min="0"
              required
              {...register("cost", { valueAsNumber: true })}
            />
            <Input
              label="Estimated weight (kg)"
              type="number"
              step=".01"
              min=".01"
              required
              {...register("weight", { valueAsNumber: true })}
            />
            <Field label="Dismantling status">
              <Select options={vehicleStates} {...register("status")} />
            </Field>
            <TextArea label="Internal notes" {...register("notes")} />
          </div>
        </Card>
        <Card title="Vehicle photos">
          <div className="card-pad">
            <ImageUpload
              values={photos}
              set={setPhotos}
              scope="vehicles"
              busy={busy}
              setBusy={setBusy}
            />
          </div>
        </Card>
        {Object.keys(errors).length > 0 && (
          <p className="form-error">
            Check the year and complete all required fields.
          </p>
        )}
        <div className="actions right">
          <Link
            className="button"
            to={v ? "/admin/vehicles/" + v.id : "/admin/vehicles"}
          >
            Cancel
          </Link>
          <button className="primary" disabled={busy || isSubmitting}>
            Save vehicle
          </button>
        </div>
      </form>
    </>
  );
}
export function Inventory({ recovery = false }: { recovery?: boolean }) {
  const { data, user, update } = useStore();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [grade, setGrade] = useState("");
  const [path, setPath] = useState("");
  const [sort, setSort] = useState("Newest extracted");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulk, setBulk] = useState<Status>("Awaiting inspection");
  const [confirm, setConfirm] = useState(false);
  const [myJobs, setMyJobs] = useState(false);
  const status = params.get("status") || "";
  const low = params.get("stock") === "low";
  const hazard = params.get("hazard") === "1";
  const editable = canEditPart(user?.role);
  const rows = data.parts
    .filter(
      (p) =>
        (!recovery ||
          p.assessment ||
          p.inspection ||
          p.status === "Under testing") &&
        (!myJobs || p.job?.assignedTo === user?.id) &&
        (!hazard || p.inspection?.hazardous) &&
        (!low ||
          p.status === "Reserved" ||
          (p.status === "Listed" && p.stock === 1)) &&
        (!status || p.status === status) &&
        (!grade || p.grade === grade) &&
        (!path || p.assessment?.chosen === path) &&
        (!category || p.category === category) &&
        [p.name, p.id, p.oem, p.brand, p.models, p.years]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Price: low to high"
        ? a.price - b.price
        : sort === "Name: A to Z"
          ? a.name.localeCompare(b.name)
          : b.extraction.localeCompare(a.extraction),
    );
  const pages = Math.max(1, Math.ceil(rows.length / 10));
  const active = Math.min(page, pages);
  const shown = rows.slice((active - 1) * 10, active * 10);
  const bulkRows = selected.filter((id) =>
    rows.some(
      (p) =>
        p.id === id &&
        !p.approved &&
        !["Sold", "Recycled", "Disposed"].includes(p.status),
    ),
  );
  function filter(fn: () => void) {
    fn();
    setPage(1);
    setSelected([]);
  }
  return (
    <>
      <PageHeading
        eyebrow={recovery ? "CIRCULAR RECOVERY" : "COMPONENT OPERATIONS"}
        title={recovery ? "Recovery workflow" : "Parts inventory"}
        description={
          recovery
            ? "Review inspections, compare recovery pathways and move parts into processing."
            : "Search extracted components and manage their inspection, recovery and listing status."
        }
        actions={
          editable &&
          !recovery && (
            <Link className="button primary" to="/admin/inventory/new">
              <Plus size={17} /> Add part
            </Link>
          )
        }
      />
      {recovery && (
        <div className="stats-grid compact">
          {[
            "Awaiting recovery decision",
            "Processing",
            "Pending approval",
            "Recycled",
          ].map((s) => (
            <button
              key={s}
              className="stat filter-stat"
              onClick={() =>
                filter(() => setParams(status === s ? {} : { status: s }))
              }
            >
              <span>{s}</span>
              <strong>{data.parts.filter((p) => p.status === s).length}</strong>
            </button>
          ))}
        </div>
      )}
      <Card>
        <div className="filter-bar">
          <SearchBar
            value={query}
            set={(v) => filter(() => setQuery(v))}
            placeholder="Search part, OEM or compatibility"
          />
          <Select
            aria-label="Inventory category"
            options={[{ value: "", label: "All categories" }, ...categories]}
            value={category}
            onChange={(e) => filter(() => setCategory(e.target.value))}
          />
          <Select
            aria-label="Inventory status"
            options={[{ value: "", label: "All statuses" }, ...statuses]}
            value={status}
            onChange={(e) =>
              filter(() => {
                const next = new URLSearchParams(params);
                if (e.target.value) next.set("status", e.target.value);
                else next.delete("status");
                setParams(next);
              })
            }
          />
          <Select
            aria-label="Condition grade"
            options={[{ value: "", label: "All grades" }, ...grades]}
            value={grade}
            onChange={(e) => filter(() => setGrade(e.target.value))}
          />
          {recovery && user?.role === "Processing Staff" && (
            <label className="check-field">
              <input
                type="checkbox"
                checked={myJobs}
                onChange={(e) => filter(() => setMyJobs(e.target.checked))}
              />{" "}
              My jobs
            </label>
          )}
          {recovery && (
            <Select
              aria-label="Recovery pathway"
              options={[{ value: "", label: "All pathways" }, ...paths]}
              value={path}
              onChange={(e) => filter(() => setPath(e.target.value))}
            />
          )}
          <Select
            aria-label="Sort parts"
            options={["Newest extracted", "Price: low to high", "Name: A to Z"]}
            value={sort}
            onChange={(e) => filter(() => setSort(e.target.value))}
          />
          {(low || hazard) && (
            <button onClick={() => filter(() => setParams({}))}>
              Clear {low ? "low-stock" : "hazard"} filter
            </button>
          )}
        </div>
        {editable && bulkRows.length > 0 && (
          <div className="filter-bar bulk">
            <strong>{bulkRows.length} selected</strong>
            <Select
              aria-label="Bulk status"
              options={[
                "Extracted",
                "Awaiting inspection",
                "Under testing",
                "Rejected",
              ]}
              value={bulk}
              onChange={(e) => setBulk(e.target.value as Status)}
            />
            <button onClick={() => setConfirm(true)}>Update status</button>
          </div>
        )}
        <Table
          headers={[
            ...(editable && !recovery
              ? [
                  <input
                    aria-label="Select all eligible visible parts"
                    type="checkbox"
                    checked={
                      shown.some(
                        (p) =>
                          !p.approved &&
                          !["Sold", "Recycled", "Disposed"].includes(p.status),
                      ) &&
                      shown
                        .filter(
                          (p) =>
                            !p.approved &&
                            !["Sold", "Recycled", "Disposed"].includes(
                              p.status,
                            ),
                        )
                        .every((p) => selected.includes(p.id))
                    }
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [
                              ...new Set([
                                ...selected,
                                ...shown
                                  .filter(
                                    (p) =>
                                      !p.approved &&
                                      ![
                                        "Sold",
                                        "Recycled",
                                        "Disposed",
                                      ].includes(p.status),
                                  )
                                  .map((p) => p.id),
                              ]),
                            ]
                          : selected.filter(
                              (id) => !shown.some((p) => p.id === id),
                            ),
                      )
                    }
                  />,
                ]
              : []),
            "Part",
            "Category",
            "Condition",
            recovery ? "Recovery pathway" : "Stock",
            "Status",
            "Price",
          ]}
        >
          {shown.map((p) => (
            <tr key={p.id}>
              {editable && !recovery && (
                <td>
                  <input
                    type="checkbox"
                    disabled={
                      p.approved ||
                      ["Sold", "Recycled", "Disposed"].includes(p.status)
                    }
                    checked={selected.includes(p.id)}
                    aria-label={"Select " + p.id}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [...selected, p.id]
                          : selected.filter((id) => id !== p.id),
                      )
                    }
                  />
                </td>
              )}
              <td>
                <Link
                  className="record record-with-icon"
                  to={
                    "/admin/inventory/" +
                    p.id +
                    (recovery ? "?tab=Recovery" : "")
                  }
                >
                  <PartImage part={p} className="thumb" />
                  <span>
                    {p.name}
                    <small>
                      {p.id} · {p.brand}
                    </small>
                  </span>
                </Link>
              </td>
              <td>{p.category}</td>
              <td>
                <Badge>Grade {p.grade}</Badge>
              </td>
              <td>
                {recovery ? (
                  p.inspection?.hazardous ? (
                    <Badge>Hazardous</Badge>
                  ) : p.assessment ? (
                    <Badge>{p.assessment.chosen}</Badge>
                  ) : (
                    "Unassigned"
                  )
                ) : (
                  p.stock
                )}
              </td>
              <td>
                <Badge>{p.status}</Badge>
              </td>
              <td>{money(p.price, data.currency)}</td>
            </tr>
          ))}
        </Table>
        {!shown.length && <Empty />}
        <div className="table-foot">
          <span>
            {rows.length
              ? (active - 1) * 10 +
                1 +
                "–" +
                Math.min(active * 10, rows.length) +
                " of " +
                rows.length
              : "0"}{" "}
            parts
          </span>
          <div className="actions">
            <button
              className="icon"
              aria-label="Previous page"
              disabled={active <= 1}
              onClick={() => setPage(active - 1)}
            >
              <ChevronLeft size={17} />
            </button>
            <span>
              {active} / {pages}
            </span>
            <button
              className="icon"
              aria-label="Next page"
              disabled={active >= pages}
              onClick={() => setPage(active + 1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </Card>
      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Update selected components?"
        description={
          "Change " + bulkRows.length + " components to " + bulk + "."
        }
        onConfirm={async () => {
          if (
            await update(
              (d) => ({
                ...d,
                parts: d.parts.map((p) =>
                  bulkRows.includes(p.id) &&
                  !p.approved &&
                  !["Sold", "Recycled", "Disposed"].includes(p.status)
                    ? changePart(p, bulk, "Bulk status: " + bulk)
                    : p,
                ),
              }),
              "Status updated",
            )
          ) {
            setSelected([]);
            setConfirm(false);
          }
        }}
      />
    </>
  );
}
const tabs = [
  "Overview",
  "Inspection",
  "Recovery",
  "Pricing",
  "Listing",
  "History",
];
export function PartPage({ create = false }: { create?: boolean }) {
  const { partId } = useParams();
  const { data, user, update } = useStore();
  const [params, setParams] = useSearchParams();
  const [remove, setRemove] = useState(false);
  const go = useNavigate();
  const p = data.parts.find((p) => p.id === partId);
  const tab = params.get("tab") || "Overview";
  if ((create || params.has("edit")) && canEditPart(user?.role))
    return (
      <PartForm
        key={p?.id || "new"}
        p={p}
        vehicle={params.get("vehicle") || ""}
      />
    );
  if (create)
    return (
      <Empty
        title="Access restricted"
        description="An inventory manager can create components."
      />
    );
  if (!p)
    return (
      <Empty
        title="Part unavailable"
        description="This component could not be found."
      />
    );
  const v = data.vehicles.find((v) => v.id === p.vehicleId);
  return (
    <>
      <Link className="back" to="/admin/inventory">
        <ChevronLeft size={16} /> Parts inventory
      </Link>
      <PageHeading
        eyebrow={p.id}
        title={p.name}
        description={p.category + " · " + p.brand}
        actions={
          <>
            <Badge>{p.status}</Badge>
            {canEditPart(user?.role) && (
              <>
                <Link className="button" to="?edit=1">
                  <Pencil size={15} /> Edit part
                </Link>
                <button
                  className="icon"
                  aria-label="Delete part"
                  onClick={() => setRemove(true)}
                >
                  <Trash2 size={17} />
                </button>
              </>
            )}
          </>
        }
      />
      {p.inspection?.hazardous && (
        <Info>
          <CircleAlert size={16} /> Hazardous component. Specialist handling
          required.
        </Info>
      )}
      <nav className="tabs" aria-label="Part details">
        {tabs.map((t) => (
          <button
            className={t === tab ? "current" : ""}
            key={t}
            onClick={() => setParams(t === "Overview" ? {} : { tab: t })}
          >
            {t}
          </button>
        ))}
      </nav>
      {tab === "Overview" && (
        <div className="chart-row equal">
          <Card title="Component profile">
            <dl className="details">
              {Object.entries({
                "Part ID": p.id,
                OEM: p.oem,
                "Condition grade": "Grade " + p.grade,
                "Functional status": p.functional,
                Compatibility: [p.makes, p.models, p.variants, p.years]
                  .filter(Boolean)
                  .join(" · "),
                "Manufacturing date": p.manufacture || "Unknown",
                "Extraction date": p.extraction,
                "Age at extraction": p.manufacture
                  ? Math.floor(
                      (Date.parse(p.extraction) - Date.parse(p.manufacture)) /
                        31557600000,
                    ) + " years"
                  : "Unknown",
                Weight: p.weight + " kg",
                Material: p.material,
                Location: p.location,
                Stock: p.stock,
                Damage: p.damage,
                "Admin notes": p.notes,
              }).map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || "—"}</dd>
                </div>
              ))}
              <div>
                <dt>Donor vehicle</dt>
                <dd>
                  {v ? (
                    <Link to={"/admin/vehicles/" + v.id}>
                      {v.make} {v.model} · {v.id}
                    </Link>
                  ) : (
                    p.vehicleId
                  )}
                </dd>
              </div>
            </dl>
          </Card>
          <Card title="Component media">
            <div className="card-pad gallery">
              {p.images.length ? (
                p.images.map((path) => (
                  <Photo key={path} value={path} alt={p.name} expand />
                ))
              ) : (
                <PartImage part={p} />
              )}
            </div>
            {p.video && (
              <div className="card-pad">
                <a href={p.video} target="_blank" rel="noreferrer">
                  Open component video
                </a>
              </div>
            )}
          </Card>
        </div>
      )}
      {tab === "Inspection" && (
        <InspectionForm key={p.id} part={p} editable={canInspect(user?.role)} />
      )}
      {tab === "Recovery" && (
        <RecoveryWizard
          key={p.id}
          part={p}
          editable={
            canInspect(user?.role) ||
            canProcess(user?.role) ||
            user?.role === "Inventory Manager"
          }
        />
      )}
      {tab === "Pricing" && (
        <Pricing
          key={p.id}
          part={p}
          editable={canProcess(user?.role) || canSell(user?.role)}
        />
      )}
      {tab === "Listing" && <Approval part={p} />}
      {tab === "History" && (
        <Card title="Component status and approval timeline">
          <Timeline items={p.history} />
        </Card>
      )}
      <Confirm
        open={remove}
        onClose={() => setRemove(false)}
        title="Remove component?"
        description="This removes the component from inventory, its public listing and its QR. Order records are retained."
        onConfirm={async () => {
          if (
            await update((d) => {
              if (d.orders.some((o) => o.items.some((i) => i.id === p.id)))
                throw new Error(
                  "This component has order history and cannot be removed.",
                );
              return { ...d, parts: d.parts.filter((row) => row.id !== p.id) };
            }, "Component removed")
          )
            go("/admin/inventory");
        }}
      />
    </>
  );
}
function PartForm({ p, vehicle }: { p?: Part; vehicle: string }) {
  const { data, update } = useStore();
  const go = useNavigate();
  const [images, setImages] = useState(p?.images || []);
  const [busy, setBusy] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(partSchema),
    defaultValues: p || {
      category: categories[0],
      vehicleId: vehicle,
      grade: "B",
      functional: "Evaluation required",
      extraction: today(),
      stock: 1,
      original: 0,
      subcategory: "",
      oem: "",
      variants: "",
      manufacture: "",
      damage: "",
      video: "",
      warranty: "",
      returns: "",
      notes: "",
    },
  });
  const submit = handleSubmit(async (values) => {
    const id = p?.id || uid("PT");
    if (
      await update(
        (d) => {
          if (!d.vehicles.some((v) => v.id === values.vehicleId))
            throw new Error("Select an existing donor vehicle.");
          if (p)
            return {
              ...d,
              parts: d.parts.map((row) => {
                if (row.id !== id) return row;
                if (row.stock !== p.stock)
                  throw new Error(
                    "Stock changed while this form was open. Reopen the form to review the current quantity.",
                  );
                if (
                  ["Sold", "Recycled", "Disposed"].includes(row.status) &&
                  values.stock !== row.stock
                )
                  throw new Error(
                    "Stock cannot change after the component lifecycle closes.",
                  );
                const status =
                  row.status === "Listed" && values.stock === 0
                    ? "Reserved"
                    : row.status;
                return {
                  ...row,
                  ...values,
                  status,
                  images,
                  history: [...row.history, event("Component details updated")],
                };
              }),
            };
          const part: Part = {
            ...values,
            images,
            id,
            price: 0,
            costs: [0, 0, 0, 0, 0, 0, 0, 0, 0],
            status: "Extracted",
            approved: false,
            listingDate: "",
            qr: "",
            active: false,
            history: [event("Component extracted")],
          };
          return { ...d, parts: [part, ...d.parts] };
        },
        p ? "Component updated" : "Component added",
      )
    )
      go("/admin/inventory/" + id);
  });
  return (
    <>
      <Link
        className="back"
        to={p ? "/admin/inventory/" + p.id : "/admin/inventory"}
      >
        <ChevronLeft size={16} /> Parts inventory
      </Link>
      <PageHeading
        eyebrow="COMPONENT OPERATIONS"
        title={p ? "Edit component" : "Add extracted component"}
        description="Record the component and its fitment before inspection."
      />
      {!data.vehicles.length ? (
        <Empty
          title="Donor vehicle required"
          description="Register a vehicle before adding extracted components."
        >
          <Link className="button" to="/admin/vehicles/new">
            Register vehicle
          </Link>
        </Empty>
      ) : (
        <form onSubmit={submit}>
          <Card title="Identification and compatibility">
            <div className="form-grid card-pad">
              {(
                [
                  ["name", "Part name"],
                  ["subcategory", "Subcategory"],
                  ["oem", "OEM number"],
                  ["brand", "Brand"],
                  ["makes", "Compatible makes"],
                  ["models", "Compatible models"],
                  ["variants", "Compatible variants"],
                  ["years", "Compatible years"],
                ] as const
              ).map(([key, label]) => (
                <Input
                  key={key}
                  label={label}
                  {...register(key)}
                  required={!["subcategory", "oem", "variants"].includes(key)}
                />
              ))}
              <Field label="Category">
                <Select options={categories} {...register("category")} />
              </Field>
              <Field label="Donor vehicle">
                <Select
                  required
                  options={[
                    { value: "", label: "Select a vehicle" },
                    ...data.vehicles.map((v) => ({
                      value: v.id,
                      label: v.id + " · " + v.make + " " + v.model,
                    })),
                  ]}
                  {...register("vehicleId")}
                />
              </Field>
              <Input
                label="Manufacturing date (if known)"
                type="date"
                {...register("manufacture")}
              />
              <Input
                label="Extraction date"
                type="date"
                required
                {...register("extraction")}
              />
            </div>
          </Card>
          <Card title="Condition and warehouse">
            <div className="form-grid card-pad">
              <Input
                label="Weight (kg)"
                type="number"
                min=".01"
                step=".01"
                required
                {...register("weight", { valueAsNumber: true })}
              />
              <Input
                label="Material composition"
                required
                {...register("material")}
              />
              <Field label="Condition grade">
                <Select options={grades} {...register("grade")} />
              </Field>
              <Field label="Functional status">
                <Select
                  options={[
                    "Evaluation required",
                    "Operational",
                    "Repair required",
                    "Non-functional",
                  ]}
                  {...register("functional")}
                />
              </Field>
              <Input
                label="Warehouse location"
                required
                {...register("location")}
              />
              <Input
                label="Stock quantity"
                type="number"
                min="0"
                required
                {...register("stock", { valueAsNumber: true })}
              />
              <Input
                label="Estimated original price"
                type="number"
                min="0"
                step=".01"
                required
                {...register("original", { valueAsNumber: true })}
              />
              <Input
                label="Video URL (optional)"
                type="url"
                {...register("video")}
              />
              <TextArea label="Damage description" {...register("damage")} />
              <TextArea label="Admin notes" {...register("notes")} />
            </div>
          </Card>
          <Card title="Public listing content">
            <div className="form-grid card-pad">
              <TextArea
                required
                label="Public description"
                {...register("description")}
              />
              <TextArea label="Warranty" {...register("warranty")} />
              <TextArea label="Return policy" {...register("returns")} />
            </div>
            <div className="card-pad">
              <ImageUpload
                values={images}
                set={setImages}
                scope="parts"
                setBusy={setBusy}
                busy={busy}
              />
            </div>
          </Card>
          {Object.keys(errors).length > 0 && (
            <p className="form-error">
              {Object.values(errors).find(Boolean)?.message ||
                "Check the required component fields."}
            </p>
          )}
          <div className="actions right">
            <Link
              className="button"
              to={p ? "/admin/inventory/" + p.id : "/admin/inventory"}
            >
              Cancel
            </Link>
            <button className="primary" disabled={busy || isSubmitting}>
              Save component
            </button>
          </div>
        </form>
      )}
    </>
  );
}
