import { Eye, EyeOff } from "lucide-react";
import { useId, useState, type InputHTMLAttributes } from "react";

/** Labelled password input with a show/hide toggle and an optional hint. */
export function PasswordField({
  label,
  hint,
  id,
  ...input
}: { label: string; hint?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const generatedId = useId();
  const inputId = id ?? `password-${generatedId}`;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const [visible, setVisible] = useState(false);

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-[13px] font-medium text-[var(--bone-dim)]">
        {label}
      </label>
      <div className="relative">
        <input
          {...input}
          id={inputId}
          type={visible ? "text" : "password"}
          aria-describedby={hintId}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="field pr-14"
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          className="icon-btn absolute top-1/2 right-1.5 h-10 w-10 -translate-y-1/2 bg-transparent"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          aria-controls={inputId}
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      {hint && (
        <p id={hintId} className="label">
          {hint}
        </p>
      )}
    </div>
  );
}
