export default function Button({
  children,
  type = 'button',
  variant = 'primary',
  disabled = false,
  onClick,
  loading = false,
  ...rest
}) {
  return (
    <button
      type={type}
      className={`btn btn-${variant}`}
      disabled={disabled || loading}
      onClick={onClick}
      {...rest}
    >
      {loading ? 'Please wait…' : children}
    </button>
  );
}
