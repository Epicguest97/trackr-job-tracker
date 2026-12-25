/** Label + input (or select/textarea via `as`) + inline error message. */
export default function Field({ label, name, error, as: Tag = 'input', children, ...props }) {
  const id = `field-${name}`;
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <Tag id={id} name={name} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-err` : undefined} {...props}>
        {children}
      </Tag>
      {error && <p className="field-error" id={`${id}-err`}>{error}</p>}
    </div>
  );
}
