export function SelectionButton({
  disabled,
  installedLabel,
  describedBy,
  current = false,
  select,
}: {
  disabled?: boolean;
  installedLabel: string;
  describedBy?: string;
  current?: boolean;
  select(): void;
}) {
  return (
    <button
      type="button"
      aria-describedby={describedBy}
      aria-current={current ? 'true' : undefined}
      disabled={disabled || current}
      onClick={select}
    >
      {installedLabel}
      {current ? ' · 已选中' : ''}
    </button>
  );
}
