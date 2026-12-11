import { useId, type InputHTMLAttributes } from "react";

/** Labelled text input. */
export function Field({
  label,
  ...input
}: { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "id">) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-[var(--bone-dim)]">
        {label}
      </label>
      <input {...input} id={id} className="field" />
    </div>
  );
}
