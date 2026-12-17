export default function FormInput({
  label,
  type = "text",
  value,
  onChange,
  placeholder = "",
  error = "",
}) {
  return (
    <div className="field">
      <label>{label}</label>
      <input
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
      />
      {error && <p className="field-err">{error}</p>}
    </div>
  );
}
