import type {
  ReactNode,
  SelectHTMLAttributes,
  InputHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  CircleHelp,
  PackageOpen,
  Recycle,
  Search,
  X,
  CircleAlert,
  LoaderCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { History } from "./domain";
import { Button } from "./components/ui/button";
export function Brand({ to = "/" }: { to?: string }) {
  return (
    <Link className="brand" to={to}>
      <span>
        <Recycle size={22} />
      </span>
      ReVParts
    </Link>
  );
}
export function Badge({ children }: { children: ReactNode }) {
  const s = String(children);
  const tone =
    /Listed|Pass|Direct reuse|Completed|Delivered|Grade A|Active|Verified|Available/.test(
      s,
    )
      ? "green"
      : /Awaiting|Pending|Reserved|Processing|Grade B/.test(s)
        ? "amber"
        : /Rejected|Fail|Disposed|Cancelled|Grade D|Hazard/.test(s)
          ? "red"
          : /Recycled|Shipped|Under testing|Material recovery|Grade C/.test(s)
            ? "blue"
            : "gray";
  return (
    <span className={"badge " + tone}>
      <i />
      {children}
    </span>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className="actions">{actions}</div>}
    </header>
  );
}
export function Card({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={"card " + className}>
      {title && (
        <header className="card-title">
          <div>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
export function SearchBar({
  value,
  set,
  placeholder = "Search…",
}: {
  value: string;
  set: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="search">
      <Search size={17} />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
export function Select({
  options,
  ...props
}: {
  options: (string | { value: string; label: string })[];
} & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props}>
      {options.map((o) =>
        typeof o === "string" ? (
          <option key={o}>{o}</option>
        ) : (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ),
      )}
    </select>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Input({
  label,
  ...props
}: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={label}>
      <input {...props} />
    </Field>
  );
}
export function TextArea({
  label,
  ...props
}: { label: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Field label={label}>
      <textarea rows={3} {...props} />
    </Field>
  );
}
export function Empty({
  title = "No records found",
  description = "Try a different search or filter.",
  children,
}: {
  title?: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <PackageOpen size={30} />
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </div>
  );
}
export function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <div className="empty">
      <CircleAlert />
      <h3>Couldn’t complete the request</h3>
      <p>{message}</p>
      {retry && <button onClick={retry}>Try again</button>}
    </div>
  );
}
export function Loading() {
  return (
    <div className="empty" role="status">
      <LoaderCircle className="spin" />
      Loading…
    </div>
  );
}
export function Table({
  headers,
  children,
}: {
  headers: ReactNode[];
  children: ReactNode;
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
export function Timeline({ items }: { items: History[] }) {
  return (
    <ol className="timeline">
      {[...items].reverse().map((h, i) => (
        <li key={i}>
          <span />
          <div>
            <strong>{h.label}</strong>
            <small>
              {new Date(h.date).toLocaleDateString("en-IN", {
                dateStyle: "medium",
              })}
            </small>
          </div>
        </li>
      ))}
    </ol>
  );
}
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content className="modal">
          <Dialog.Close className="icon modal-close" aria-label="Close">
            <X size={19} />
          </Dialog.Close>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{description}</Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Confirm({
  open,
  onClose,
  onConfirm,
  title,
  description,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
}) {
  return (
    <Modal {...{ open, onClose, title, description }}>
      <div className="actions right">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="destructive" onClick={onConfirm}>
          Confirm
        </Button>
      </div>
    </Modal>
  );
}
export function Info({ children }: { children: ReactNode }) {
  return (
    <div className="info">
      <CircleHelp size={18} />
      <span>{children}</span>
    </div>
  );
}
