export default function Progress({
  label,
  value,
  max,
}: {
  label: string;
  value: number;
  max: number;
}) {
  return (
    <div className="progress">
      <progress aria-label={label} max={max} value={value} />
      <span style={{ transform: `scaleX(${value / max})` }} />
    </div>
  );
}
