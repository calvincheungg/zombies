interface ToggleProps {
  label: string;
  hint?: string;
  checked: boolean;
  onChange(value: boolean): void;
}

export function Toggle({ label, hint, checked, onChange }: ToggleProps) {
  return (
    <label className="opt-row">
      <span className="opt-text">
        <span className="opt-label">{label}</span>
        {hint && <span className="opt-hint">{hint}</span>}
      </span>
      <input type="checkbox" className="opt-switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
