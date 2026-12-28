"use client";

export function Rating<T extends string>({ value, label, labels, name, onChange }: {
  value?: T;
  label: string;
  labels: Record<T, string>;
  name: string;
  onChange: (selection: T) => void;
}) {
  return (
    <fieldset className="grid min-w-0 gap-2.5">
      <legend className="sr-only">{label}</legend>
      {(Object.keys(labels) as T[]).map(option => (
        <label key={option} className="flex min-h-14 items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-control-border)] bg-[var(--color-surface)] px-4 py-3 font-medium has-checked:border-[var(--color-primary)] has-checked:bg-[var(--color-primary-subtle)] has-checked:ring-1 has-checked:ring-[var(--color-primary)]">
          <input type="radio" name={name} value={option} checked={option === value} onChange={() => onChange(option)} className="size-5 shrink-0" />
          {labels[option]}
        </label>
      ))}
    </fieldset>
  );
}
