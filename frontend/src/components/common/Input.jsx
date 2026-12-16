export default function Input({
  label,
  id,
  error,
  as = 'input',
  rows,
  options,
  ...rest
}) {
  const Component = as;
  return (
    <div className="form-field">
      {label && (
        <label htmlFor={id} className="form-label">
          {label}
        </label>
      )}
      {as === 'select' ? (
        <Component id={id} className="form-control" {...rest}>
          {options?.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Component>
      ) : (
        <Component id={id} className="form-control" rows={as === 'textarea' ? rows : undefined} {...rest} />
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
