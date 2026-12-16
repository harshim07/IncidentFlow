export default function Badge({ value, type = 'status' }) {
  const key = String(value || '').toLowerCase().replace(/\s+/g, '-');
  return <span className={`badge badge-${type}-${key}`}>{value}</span>;
}
