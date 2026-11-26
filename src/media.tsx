import { useEffect, useState } from "react";
import { Boxes } from "lucide-react";
import type { Part } from "./domain";
import { photoSource } from "./store";

function useMedia(value: string) {
  const [signed, setSigned] = useState({ value: "", src: "" });
  const stored =
    value.startsWith("vehicle-media/") || value.startsWith("part-media/");
  useEffect(() => {
    if (!stored) return;
    let live = true;
    void photoSource(value)
      .then((src) => {
        if (live) setSigned({ value, src });
      })
      .catch(() => {
        if (live) setSigned({ value, src: "" });
      });
    return () => {
      live = false;
    };
  }, [value, stored]);
  return stored ? (signed.value === value ? signed.src : "") : value;
}
export function Photo({
  value,
  alt,
  expand = false,
}: {
  value: string;
  alt: string;
  expand?: boolean;
}) {
  const src = useMedia(value);
  if (!src)
    return (
      <div
        className="photo-fallback"
        role="img"
        aria-label={alt || "Image unavailable"}
      >
        <Boxes size={24} />
      </div>
    );
  const img = <img src={src} alt={alt} />;
  return expand ? (
    <a href={src} target="_blank" rel="noreferrer">
      {img}
    </a>
  ) : (
    img
  );
}
export function PartImage({
  part,
  className = "",
}: {
  part: Part;
  className?: string;
}) {
  const src = useMedia(part.images?.[0] || "");
  const [failed, setFailed] = useState("");
  return src && failed !== src ? (
    <img
      className={"part-image " + className}
      src={src}
      alt={part.name}
      onError={() => setFailed(src)}
    />
  ) : (
    <div
      className={"part-image part-fallback " + className}
      role="img"
      aria-label="No image available"
    >
      <Boxes size={35} />
    </div>
  );
}
