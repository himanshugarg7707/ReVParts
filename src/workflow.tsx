import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  ChevronLeft,
  ClipboardCheck,
  Hammer,
  Recycle,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  canEditPart,
  canInspect,
  canProcess,
  canSell,
  changePart,
  compare,
  costNames,
  emptyInspection,
  emptyMaterial,
  emptyProcess,
  event,
  listingEligible,
  money,
  paths,
  today,
  token,
  totalCost,
  type Inspection,
  type Material,
  type Part,
  type Path,
  type ProcessingJob,
  type Process,
  type Status,
} from "./domain";
import { useStore } from "./store";
import { Photo } from "./media";
import {
  Badge,
  Card,
  Field,
  Info,
  Input,
  Modal,
  Select,
  TextArea,
  Timeline,
} from "./ui";
export function usePartUpdate(part: Part) {
  const { update } = useStore();
  return (apply: (p: Part) => Part, message: string) =>
    update((d) => {
      const current = d.parts.find((p) => p.id === part.id);
      if (!current)
        throw new Error("This component is no longer in inventory.");
      return {
        ...d,
        parts: d.parts.map((p) => (p.id === part.id ? apply(p) : p)),
      };
    }, message);
}
function CheckField({
  label,
  checked,
  set,
}: {
  label: string;
  checked: boolean;
  set: (v: boolean) => void;
}) {
  return (
    <label className="check-field">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => set(e.target.checked)}
      />
      {label}
    </label>
  );
}
export function InspectionForm({
  part,
  editable,
}: {
  part: Part;
  editable: boolean;
}) {
  const { user } = useStore();
  const [form, setForm] = useState<Inspection>(
    part.inspection || {
      ...emptyInspection,
      date: today(),
      inspector: user?.email.split("@")[0] || "",
    },
  );
  const [grade, setGrade] = useState(part.grade);
  const [busy, setBusy] = useState(false);
  const update = usePartUpdate(part);
  const change = <K extends keyof Inspection>(k: K, v: Inspection[K]) =>
    setForm((f) => ({ ...f, [k]: v }));
  const retest =
    part.status === "Processing" &&
    !!part.assessment &&
    ["Refurbishment / remanufacturing", "Transformation"].includes(
      part.assessment.chosen,
    );
  const locked =
    !editable || ["Sold", "Recycled", "Disposed"].includes(part.status);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (form.result !== "Pending" && !form.performed) {
      toast.error("Record that a test was performed before adding a result.");
      return;
    }
    setBusy(true);
    await update((p) => {
      if (["Sold", "Recycled", "Disposed"].includes(p.status))
        throw new Error("This component has a completed lifecycle.");
      const postProcess =
        p.status === "Processing" &&
        !!p.assessment &&
        ["Refurbishment / remanufacturing", "Transformation"].includes(
          p.assessment.chosen,
        );
      const recorded = { ...form, retest: postProcess };
      return changePart(
        {
          ...p,
          grade,
          inspection: recorded,
          assessment: postProcess ? p.assessment : undefined,
          functional:
            form.result === "Pass"
              ? "Operational"
              : form.result === "Fail"
                ? "Repair required"
                : "Evaluation required",
        },
        postProcess
          ? "Processing"
          : form.performed && form.result !== "Pending"
            ? "Awaiting recovery decision"
            : "Under testing",
        (postProcess ? "Post-processing retest · " : "Inspection recorded · ") +
          form.result,
      );
    }, "Inspection saved");
    setBusy(false);
  }
  return (
    <form onSubmit={save}>
      <Card
        title={retest ? "Post-processing retest" : "Inspection and test report"}
        description="Record test results, wear and safety checks before choosing a recovery pathway."
      >
        <fieldset className="form-grid card-pad" disabled={locked || busy}>
          <Input
            label="Inspector"
            value={form.inspector}
            onChange={(e) => change("inspector", e.target.value)}
            required
          />
          <Input
            label="Inspection date"
            type="date"
            max={today()}
            value={form.date}
            onChange={(e) => change("date", e.target.value)}
            required
          />
          <Field label="Functional test result">
            <Select
              options={["Pending", "Pass", "Fail"]}
              value={form.result}
              onChange={(e) => change("result", e.target.value)}
            />
          </Field>
          <Field label="Condition grade">
            <Select
              options={["A", "B", "C", "D"]}
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
            />
          </Field>
          <Field label="Wear level">
            <Select
              options={["Light", "Moderate", "Heavy", "Severe"]}
              value={form.wear}
              onChange={(e) => change("wear", e.target.value)}
            />
          </Field>
          <div className="checks">
            <CheckField
              label="Functional test performed"
              checked={form.performed}
              set={(v) => change("performed", v)}
            />
            <CheckField
              label="Safety inspection passed"
              checked={form.safety}
              set={(v) => change("safety", v)}
            />
            <CheckField
              label="Legal requirements confirmed for evaluation"
              checked={form.legal}
              set={(v) => change("legal", v)}
            />
            <CheckField
              label="Hazardous · specialist handling required"
              checked={form.hazardous}
              set={(v) => change("hazardous", v)}
            />
          </div>
          {(
            [
              ["defects", "Defects"],
              ["cleaning", "Required cleaning"],
              ["service", "Required minor servicing"],
              ["notes", "Internal test report"],
            ] as const
          ).map(([key, label]) => (
            <TextArea
              key={key}
              label={label}
              value={form[key]}
              onChange={(e) => change(key, e.target.value)}
            />
          ))}
        </fieldset>
        {!locked && (
          <div className="card-pad actions right">
            {part.approved && (
              <small>
                Saving a new inspection suspends the public listing until
                reapproval.
              </small>
            )}
            <button className="primary" disabled={busy}>
              <ClipboardCheck size={17} /> Save inspection
            </button>
          </div>
        )}
      </Card>
    </form>
  );
}
const stageLabels = [
  "Direct reuse",
  "Material recovery",
  "Advanced processing",
  "Final decision",
];
const number = (value: string) => Number(value) || 0;
export function RecoveryWizard({
  part,
  editable,
}: {
  part: Part;
  editable: boolean;
}) {
  const { data, user } = useStore();
  const update = usePartUpdate(part);
  const [stage, setStage] = useState(0);
  const [material, setMaterial] = useState(
    part.assessment?.material || {
      ...emptyMaterial,
      weight: part.weight,
      composition: part.material,
    },
  );
  const [process, setProcess] = useState(
    part.assessment?.process || emptyProcess,
  );
  const [chosen, setChosen] = useState<Path | "">(
    part.assessment?.chosen || "",
  );
  const [override, setOverride] = useState(part.assessment?.override || "");
  const [price, setPrice] = useState(
    part.assessment?.directEstimate ?? part.price,
  );
  const [job, setJob] = useState<ProcessingJob>(
    part.job || { assignedTo: "", notes: "", outcome: "", updatedAt: "" },
  );
  const [busy, setBusy] = useState(false);
  const comparison = compare({ ...part, price }, material, process);
  const decision = chosen || comparison.recommended;
  const assignedToAnother =
    user?.role === "Processing Staff" &&
    !!part.job?.assignedTo &&
    part.job.assignedTo !== user.id;
  const locked =
    !editable ||
    ["Sold", "Recycled", "Disposed"].includes(part.status) ||
    part.approved ||
    assignedToAnother;
  const i = part.inspection;
  const completed = !!i?.performed && i.result !== "Pending";
  const m = <K extends keyof Material>(k: K, v: Material[K]) =>
    setMaterial((f) => ({ ...f, [k]: v }));
  const p = <K extends keyof Process>(k: K, v: Process[K]) =>
    setProcess((f) => ({ ...f, [k]: v }));
  const format = (value: number) => money(value, data.currency);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (stage < 3) {
      setStage(stage + 1);
      return;
    }
    setBusy(true);
    await update((current) => {
      if (
        !current.inspection?.performed ||
        current.inspection.result === "Pending" ||
        current.approved ||
        ["Sold", "Recycled", "Disposed"].includes(current.status)
      )
        throw new Error(
          "Complete inspection before recording a recovery decision.",
        );
      const result = compare({ ...current, price }, material, process);
      const saved = chosen || result.recommended;
      const option = result.options.find((o) => o.path === saved);
      if (!option?.eligible)
        throw new Error(
          "The selected pathway does not pass its safety or technical gates.",
        );
      if (saved !== result.recommended && !override.trim())
        throw new Error(
          "Explain why the recommended pathway is being overridden.",
        );
      const status: Status =
        saved === "Authorized disposal"
          ? "Processing"
          : saved === "Direct reuse"
            ? "Awaiting recovery decision"
            : "Processing";
      return changePart(
        {
          ...current,
          assessment: {
            directEstimate: price,
            material,
            process,
            chosen: saved,
            override: saved === result.recommended ? "" : override.trim(),
          },
        },
        status,
        "Recovery assessment · " + saved,
      );
    }, "Recovery assessment saved");
    setBusy(false);
  }
  async function processing(status: Status, label: string) {
    setBusy(true);
    await update((current) => {
      if (
        !current.assessment ||
        current.approved ||
        ["Sold", "Recycled", "Disposed"].includes(current.status)
      )
        throw new Error("A current recovery assessment is required.");
      if (
        user?.role === "Processing Staff" &&
        current.job?.assignedTo &&
        current.job.assignedTo !== user.id
      )
        throw new Error("This job is assigned to another staff member.");
      if (
        status === "Pending approval" &&
        (current.status !== "Processing" || !listingEligible(current))
      )
        throw new Error(
          "Complete processing first. Advanced resale also requires a passing post-processing retest.",
        );
      if (status === "Disposed" && !current.job?.outcome.trim())
        throw new Error(
          "Record the authorized treatment provider in the processing outcome first.",
        );
      if (status === "Recycled" && !current.job?.outcome.trim())
        throw new Error(
          "Record who completed the material treatment and its outcome first.",
        );
      return changePart(current, status, label);
    }, label);
    setBusy(false);
  }
  async function saveJob(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    await update((current) => {
      if (
        !current.assessment ||
        current.approved ||
        ["Sold", "Recycled", "Disposed"].includes(current.status)
      )
        throw new Error("This component cannot be updated.");
      if (
        user?.role === "Processing Staff" &&
        current.job?.assignedTo &&
        current.job.assignedTo !== user.id
      )
        throw new Error("This job is assigned to another staff member.");
      const assignedTo = canEditPart(user?.role)
        ? job.assignedTo
        : current.job?.assignedTo || user!.id;
      return {
        ...current,
        job: {
          ...job,
          assignedTo,
          notes: job.notes.trim(),
          outcome: job.outcome.trim(),
          updatedAt: new Date().toISOString(),
        },
        history: [...current.history, event("Processing job updated")],
      };
    }, "Processing job saved");
    setBusy(false);
  }
  return (
    <>
      <Card
        title="Three-level recovery assessment"
        description="Evaluate the highest viable route first. Safety and legal gates apply before financial comparison."
      >
        <div className="step-nav" aria-label="Assessment stages">
          {stageLabels.map((label, index) => (
            <button
              type="button"
              className={stage === index ? "current" : ""}
              onClick={() => setStage(index)}
              key={label}
            >
              <span>{index < stage ? <Check size={15} /> : index + 1}</span>
              {label}
            </button>
          ))}
        </div>
        {!completed && (
          <div className="card-pad">
            <Info>
              Finish and save a functional inspection before recording a final
              recovery decision.
            </Info>
          </div>
        )}
        <form onSubmit={save}>
          {stage === 0 && (
            <div className="card-pad">
              <h3>Can this component be safely reused?</h3>
              <div className="check-summary">
                <Badge>
                  {i?.performed ? "Test performed" : "Test pending"}
                </Badge>
                <Badge>{i?.result || "Pending inspection"}</Badge>
                <Badge>
                  {i?.safety ? "Safety passed" : "Safety gate incomplete"}
                </Badge>
                <Badge>
                  {i?.legal
                    ? "Legal review recorded"
                    : "Legal review incomplete"}
                </Badge>
                <Badge>Grade {part.grade}</Badge>
              </div>
              <dl className="details inline">
                {Object.entries({
                  Inspector: i?.inspector,
                  "Inspection date": i?.date,
                  Wear: i?.wear,
                  Defects: i?.defects,
                  Cleaning: i?.cleaning,
                  Servicing: i?.service,
                  "Test notes": i?.notes,
                }).map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value || "—"}</dd>
                  </div>
                ))}
              </dl>
              <fieldset disabled={locked}>
                <Input
                  label="Estimated direct resale price"
                  type="number"
                  min="0"
                  step=".01"
                  value={price}
                  onChange={(e) => setPrice(number(e.target.value))}
                />
              </fieldset>
              <p className="muted">
                {comparison.options[0].viable
                  ? "Direct reuse is viable. Plan any cleaning and minor servicing before requesting approval."
                  : "Continue to material recovery and advanced processing to explore alternatives."}
              </p>
            </div>
          )}
          {stage === 1 && (
            <fieldset disabled={locked} className="form-grid card-pad">
              <Input
                label="Material type"
                value={material.type}
                onChange={(e) => m("type", e.target.value)}
              />
              <Input
                label="Material composition"
                value={material.composition}
                onChange={(e) => m("composition", e.target.value)}
              />
              {(
                [
                  ["weight", "Estimated material weight (kg)", part.weight],
                  ["percent", "Recoverable percentage", 100],
                  ["unitPrice", "Estimated value per kg", undefined],
                  ["processing", "Processing cost", undefined],
                  ["transport", "Transport cost", undefined],
                ] as const
              ).map(([key, label, max]) => (
                <Input
                  key={key}
                  label={label}
                  type="number"
                  min="0"
                  max={max}
                  step=".01"
                  value={material[key]}
                  onChange={(e) =>
                    m(
                      key,
                      Math.min(
                        max ?? Infinity,
                        Math.max(0, number(e.target.value)),
                      ),
                    )
                  }
                />
              ))}
              <Input
                label="Recovery method"
                value={material.process}
                onChange={(e) => m("process", e.target.value)}
              />
              <Input
                label="Recovery partner (optional)"
                value={material.partner}
                onChange={(e) => m("partner", e.target.value)}
              />
              <TextArea
                label="Processing requirements"
                value={material.requirements}
                onChange={(e) => m("requirements", e.target.value)}
              />
              <TextArea
                label="Estimated environmental impact"
                value={material.impact}
                onChange={(e) => m("impact", e.target.value)}
              />
              <TextArea
                label="Recovery notes"
                value={material.notes}
                onChange={(e) => m("notes", e.target.value)}
              />
              <CheckField
                label="Technically feasible"
                checked={material.feasible}
                set={(v) => m("feasible", v)}
              />
              <Info>
                {comparison.options[1].weight.toFixed(2)} kg recoverable ·{" "}
                {format(comparison.options[1].value)} expected material value
              </Info>
            </fieldset>
          )}
          {stage === 2 && (
            <fieldset disabled={locked} className="form-grid card-pad">
              <Field label="Proposed pathway">
                <Select
                  options={[paths[2], paths[3], paths[4]]}
                  value={process.path}
                  onChange={(e) => {
                    p("path", e.target.value as Path);
                    setChosen("");
                  }}
                />
              </Field>
              <Input
                label="Proposed process"
                value={process.process}
                onChange={(e) => p("process", e.target.value)}
              />
              <Input
                label="Required machinery"
                value={process.machinery}
                onChange={(e) => p("machinery", e.target.value)}
              />
              {(
                [
                  ["hours", "Labour hours"],
                  ["labour", "Labour cost"],
                  ["materials", "Parts and material cost"],
                  ["energy", "Energy cost"],
                  ["transport", "Transport cost"],
                  ["testing", "Testing cost"],
                  ["value", "Expected output value"],
                  ["weight", "Estimated output weight (kg)"],
                ] as const
              ).map(([key, label]) => (
                <Input
                  key={key}
                  label={label}
                  type="number"
                  min="0"
                  step=".01"
                  max={key === "weight" ? part.weight : undefined}
                  value={process[key]}
                  onChange={(e) =>
                    p(
                      key,
                      Math.min(
                        key === "weight" ? part.weight : Infinity,
                        Math.max(0, number(e.target.value)),
                      ),
                    )
                  }
                />
              ))}
              {(
                [
                  ["output", "Estimated output"],
                  ["risk", "Processing risks"],
                  ["safety", "Safety requirements"],
                  ["impact", "Estimated environmental benefit"],
                  ["notes", "Feasibility notes"],
                ] as const
              ).map(([key, label]) => (
                <TextArea
                  key={key}
                  label={label}
                  value={process[key]}
                  onChange={(e) => p(key, e.target.value)}
                />
              ))}
              <CheckField
                label="Technically feasible"
                checked={process.feasible}
                set={(v) => p("feasible", v)}
              />
              <CheckField
                label="Authorized specialist handling confirmed"
                checked={process.specialist}
                set={(v) => p("specialist", v)}
              />
            </fieldset>
          )}
          {stage === 3 && (
            <div className="card-pad">
              <Info>
                Recommended pathway · <strong>{comparison.recommended}</strong>
                {i?.hazardous ? " · Specialist handling is required." : ""}
              </Info>
              <div className="decision-grid">
                {comparison.options.map((o, index) => {
                  const Icon = [ShieldCheck, Recycle, Hammer, Trash2][index];
                  return (
                    <section
                      key={o.path}
                      className={
                        "decision " +
                        (comparison.recommended === o.path ? "recommended" : "")
                      }
                    >
                      <Icon size={22} />
                      <h3>{o.path}</h3>
                      <Badge>
                        {o.viable
                          ? "Viable"
                          : o.eligible
                            ? "Below break-even"
                            : "Gate incomplete"}
                      </Badge>
                      <dl>
                        <div>
                          <dt>Expected value</dt>
                          <dd>{format(o.value)}</dd>
                        </div>
                        <div>
                          <dt>Estimated cost</dt>
                          <dd>
                            {o.path === "Authorized disposal"
                              ? "Unquoted"
                              : format(o.cost)}
                          </dd>
                        </div>
                        <div>
                          <dt>Estimated profit</dt>
                          <dd>
                            {o.path === "Authorized disposal"
                              ? "Unquoted"
                              : format(o.value - o.cost)}
                          </dd>
                        </div>
                        <div>
                          <dt>Estimated waste avoided</dt>
                          <dd>{o.weight.toFixed(2)} kg</dd>
                        </div>
                        <div>
                          <dt>Weight recovery estimate</dt>
                          <dd>
                            {part.weight
                              ? ((100 * o.weight) / part.weight).toFixed(0)
                              : 0}
                            %
                          </dd>
                        </div>
                      </dl>
                    </section>
                  );
                })}
              </div>
              <fieldset disabled={locked || !completed} className="form-grid">
                <Field label="Final pathway">
                  <Select
                    options={[
                      { value: "", label: "Use recommendation" },
                      ...comparison.options
                        .filter((o) => o.eligible || o.path === decision)
                        .map((o) => o.path),
                    ]}
                    value={chosen}
                    onChange={(e) => setChosen(e.target.value as Path)}
                  />
                </Field>
                {decision !== comparison.recommended && (
                  <TextArea
                    label="Override explanation (required)"
                    required
                    value={override}
                    onChange={(e) => setOverride(e.target.value)}
                  />
                )}
              </fieldset>
            </div>
          )}
          <div className="card-pad actions split">
            <button
              type="button"
              disabled={stage === 0}
              onClick={() => setStage(stage - 1)}
            >
              <ChevronLeft size={16} /> Previous
            </button>
            {stage < 3 ? (
              <button className="primary">Continue</button>
            ) : (
              <button
                className="primary"
                disabled={locked || !completed || busy}
              >
                Save assessment
              </button>
            )}
          </div>
        </form>
      </Card>
      {part.assessment && (
        <Card
          title="Processing and handoff"
          description={part.assessment.chosen}
        >
          <div className="card-pad">
            {(part.job ||
              (!locked &&
                (canEditPart(user?.role) || canProcess(user?.role)))) && (
              <form className="job-form" onSubmit={saveJob}>
                <fieldset
                  className="form-grid"
                  disabled={
                    locked ||
                    (!canEditPart(user?.role) && !canProcess(user?.role))
                  }
                >
                  {canEditPart(user?.role) ? (
                    <Field label="Assigned processing staff">
                      <Select
                        value={job.assignedTo}
                        onChange={(e) =>
                          setJob({ ...job, assignedTo: e.target.value })
                        }
                        options={[
                          { value: "", label: "Unassigned" },
                          ...data.staff
                            .filter((s) => s.role === "Processing Staff")
                            .map((s) => ({ value: s.id, label: s.name })),
                        ]}
                      />
                    </Field>
                  ) : (
                    <p>
                      <strong>Assignment</strong>
                      <br />
                      {!job.assignedTo
                        ? "Unassigned"
                        : job.assignedTo === user?.id
                          ? "Assigned to you"
                          : "Assigned to another staff member"}
                    </p>
                  )}
                  <TextArea
                    label="Processing notes"
                    value={job.notes}
                    onChange={(e) => setJob({ ...job, notes: e.target.value })}
                  />
                  <TextArea
                    label="Processing outcome or treatment provider"
                    value={job.outcome}
                    onChange={(e) =>
                      setJob({ ...job, outcome: e.target.value })
                    }
                  />
                </fieldset>
                {!locked &&
                  (canEditPart(user?.role) || canProcess(user?.role)) && (
                    <div className="actions">
                      <button disabled={busy}>Save processing job</button>
                    </div>
                  )}
              </form>
            )}
            <div className="actions">
              <Badge>{part.status}</Badge>
              {!locked && (
                <>
                  {(
                    [
                      "Direct reuse",
                      "Refurbishment / remanufacturing",
                      "Transformation",
                    ] as Path[]
                  ).includes(part.assessment.chosen) &&
                    part.status !== "Pending approval" && (
                      <>
                        <button
                          disabled={busy || part.status === "Processing"}
                          onClick={() =>
                            void processing("Processing", "Processing started")
                          }
                        >
                          Start processing
                        </button>
                        <button
                          className="primary"
                          disabled={
                            busy ||
                            part.status !== "Processing" ||
                            !listingEligible(part)
                          }
                          onClick={() =>
                            void processing(
                              "Pending approval",
                              "Listing submitted for approval",
                            )
                          }
                        >
                          Submit listing draft
                        </button>
                      </>
                    )}
                  {canProcess(user?.role) &&
                    ["Material recovery", "Specialized recycling"].includes(
                      part.assessment.chosen,
                    ) && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          void processing(
                            "Recycled",
                            "Material treatment completed",
                          )
                        }
                      >
                        Record recycling completion
                      </button>
                    )}
                  {canProcess(user?.role) &&
                    part.assessment.chosen === "Authorized disposal" && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          void processing(
                            "Disposed",
                            "Authorized treatment or disposal recorded",
                          )
                        }
                      >
                        Record authorized disposal
                      </button>
                    )}
                </>
              )}
            </div>
            {part.status === "Processing" &&
              !listingEligible(part) &&
              ["Refurbishment / remanufacturing", "Transformation"].includes(
                part.assessment.chosen,
              ) && (
                <p className="muted">
                  Record a passing post-processing retest under Inspection
                  before submitting a listing draft.
                </p>
              )}
            {part.assessment.override && (
              <p className="muted">
                Override explanation · {part.assessment.override}
              </p>
            )}
          </div>
        </Card>
      )}
    </>
  );
}
export function Pricing({ part, editable }: { part: Part; editable: boolean }) {
  const { data, user } = useStore();
  const canSetPrice = canSell(user?.role);
  const locked =
    !editable ||
    (user?.role === "Processing Staff" &&
      !!part.job?.assignedTo &&
      part.job.assignedTo !== user.id);
  const [costs, setCosts] = useState(part.costs);
  const [price, setPrice] = useState(part.price);
  const [busy, setBusy] = useState(false);
  const update = usePartUpdate(part);
  const cost = totalCost({ ...part, costs });
  const f = (n: number) => money(n, data.currency);
  const a = part.assessment;
  const comp = compare(
    { ...part, price, costs },
    a?.material || emptyMaterial,
    a?.process || emptyProcess,
  );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await update((p) => {
          if (
            locked ||
            (user?.role === "Processing Staff" &&
              p.job?.assignedTo &&
              p.job.assignedTo !== user.id)
          )
            throw new Error("This pricing record is restricted.");
          const sellingPrice = canSetPrice ? price : p.price;
          if (p.approved && sellingPrice <= 0)
            throw new Error("Published parts require a positive price.");
          return {
            ...p,
            price: sellingPrice,
            costs,
            history: [...p.history, event("Pricing and costs updated")],
          };
        }, "Pricing saved");
        setBusy(false);
      }}
    >
      <div className="chart-row equal">
        <Card
          title="Pricing calculator"
          description="Estimate the cost basis and set the resale price."
        >
          <fieldset disabled={locked || busy} className="form-grid card-pad">
            {costNames.map((name, i) => (
              <Input
                key={name}
                label={name}
                type="number"
                min="0"
                step=".01"
                required
                value={costs[i] || 0}
                onChange={(e) =>
                  setCosts(
                    costs.map((c, n) => (n === i ? number(e.target.value) : c)),
                  )
                }
              />
            ))}
            <Input
              label="Selling price"
              readOnly={!canSetPrice}
              type="number"
              min="0"
              step=".01"
              required
              value={price}
              onChange={(e) => setPrice(number(e.target.value))}
            />
          </fieldset>
        </Card>
        <Card title="Economic summary">
          <dl className="details">
            {Object.entries({
              "Total processing cost": f(cost),
              "Expected revenue": f(price),
              "Expected profit": f(price - cost),
              "Gross margin": price
                ? (((price - cost) / price) * 100).toFixed(1) + "%"
                : "—",
              "Break-even price": f(cost),
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="card-pad">
            {comp.options.slice(0, 3).map((o) => (
              <p key={o.path}>
                {o.path} · <strong>{f(o.value - o.cost)}</strong> estimated
                profit
              </p>
            ))}
          </div>
        </Card>
      </div>
      {!locked && (
        <div className="actions right">
          <button className="primary" disabled={busy}>
            Save pricing
          </button>
        </div>
      )}
    </form>
  );
}
export function Approval({ part }: { part: Part }) {
  const { user, data } = useStore();
  const update = usePartUpdate(part);
  const [action, setAction] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const sell = canSell(user?.role);
  const live = part.approved;
  const eligible = listingEligible(part);
  const closed = ["Sold", "Recycled", "Disposed"].includes(part.status);
  const actions = closed
    ? []
    : live
      ? [
          part.status === "Reserved"
            ? "Release reservation"
            : "Reserve listing",
          "Suspend listing",
        ]
      : part.status === "Pending approval"
        ? [
            "Approve and publish",
            "Reject listing",
            "Request additional testing",
            "Return to processing",
          ]
        : ["Request additional testing", "Return to processing"];
  return (
    <>
      <Card
        title="Listing approval"
        description="Publication requires a validated recovery assessment and sales approval."
      >
        <div className="card-pad">
          <div className="actions">
            <Badge>{part.status}</Badge>
            {live && (
              <Link className="button" to={"/parts/" + part.id}>
                Open live product
              </Link>
            )}
            <button onClick={() => setPreview(true)}>
              Preview public listing
            </button>
            {!sell &&
              (canEditPart(user?.role) ||
                canInspect(user?.role) ||
                canProcess(user?.role)) &&
              part.status === "Processing" &&
              eligible && (
                <button
                  className="primary"
                  onClick={() =>
                    void update(
                      (p) =>
                        changePart(
                          p,
                          "Pending approval",
                          "Listing draft submitted",
                        ),
                      "Listing draft submitted",
                    )
                  }
                >
                  Submit draft
                </button>
              )}
          </div>
          {!eligible && !live && (
            <Info>
              Complete the inspection and marketable recovery decision, then set
              price and stock before submission.
            </Info>
          )}
          {sell && (
            <div className="actions">
              {actions.map((a) => (
                <button
                  key={a}
                  className={a === "Approve and publish" ? "primary" : ""}
                  disabled={
                    (a === "Approve and publish" ||
                      a === "Release reservation") &&
                    !eligible
                  }
                  onClick={() => {
                    setNote("");
                    setAction(a);
                  }}
                >
                  {a}
                </button>
              ))}
            </div>
          )}
        </div>
      </Card>
      <Card title="Approval timeline">
        <Timeline items={part.history} />
      </Card>
      <Modal
        open={preview}
        onClose={() => setPreview(false)}
        title="Public listing preview"
        description="Customer-facing information"
      >
        <div className="listing-preview">
          {part.images[0] && <Photo value={part.images[0]} alt={part.name} />}
          <h3>{part.name}</h3>
          <Badge>Grade {part.grade}</Badge>
          <p>
            <strong>{money(part.price, data.currency)}</strong> · {part.id}
          </p>
          <p>{part.description}</p>
          <p>
            {part.makes} {part.models} {part.variants} · {part.years}
          </p>
          <p>{part.warranty}</p>
          <p>{part.returns}</p>
        </div>
      </Modal>
      <Modal
        open={!!action}
        onClose={() => setAction("")}
        title={action || "Update listing"}
        description="The decision will be recorded in the component history."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            if (
              await update((p) => {
                if (["Sold", "Recycled", "Disposed"].includes(p.status))
                  throw new Error("This component has a completed lifecycle.");
                if (action === "Approve and publish") {
                  if (p.status !== "Pending approval" || !listingEligible(p))
                    throw new Error("The component is not ready to publish.");
                  return {
                    ...changePart(
                      p,
                      "Listed",
                      "Listing approved and published",
                    ),
                    approved: true,
                    qr: p.qr || token(),
                    active: p.qr ? p.active : true,
                    listingDate: today(),
                  };
                }
                if (
                  action === "Reserve listing" ||
                  action === "Release reservation"
                ) {
                  if (
                    !p.approved ||
                    (action === "Reserve listing" && p.status !== "Listed") ||
                    (action === "Release reservation" &&
                      (p.status !== "Reserved" || !listingEligible(p)))
                  )
                    throw new Error(
                      "The listing or stock changed. Review its current availability.",
                    );
                  return changePart(
                    p,
                    action === "Reserve listing" ? "Reserved" : "Listed",
                    action + " · " + note.trim(),
                  );
                }
                const status =
                  action === "Reject listing"
                    ? "Rejected"
                    : action === "Request additional testing"
                      ? "Under testing"
                      : "Processing";
                return changePart(
                  {
                    ...p,
                    inspection:
                      status === "Under testing" ? undefined : p.inspection,
                    assessment:
                      status === "Under testing" ? undefined : p.assessment,
                  },
                  status,
                  action + " · " + note.trim(),
                );
              }, "Listing updated")
            )
              setAction("");
            setBusy(false);
          }}
        >
          {action !== "Approve and publish" && (
            <TextArea
              label="Decision notes"
              required
              minLength={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          )}
          <div className="actions right">
            <button type="button" onClick={() => setAction("")}>
              Cancel
            </button>
            <button className="primary" disabled={busy}>
              Confirm decision
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
