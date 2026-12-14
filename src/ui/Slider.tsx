interface SliderProps {
  label: string;
  hint?: string;
  value: number;
  disabled?: boolean;
  onChange(value: number): void;
}

/** 0–1 slider shown as a percentage. */
export function Slider({ label, hint, value, disabled, onChange }: SliderProps) {
  return (
    <label className={`opt-row ${disabled ? 'is-disabled' : ''}`}>
      <span className="opt-text">
        <span className="opt-label">{label}</span>
        {hint && <span className="opt-hint">{hint}</span>}
      </span>
      <span className="opt-slider">
        <input
          type="range"
          className="opt-range"
          min={0}
          max={1}
          step={0.05}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <span className="opt-value">{Math.round(value * 100)}%</span>
      </span>
    </label>
  );
}
