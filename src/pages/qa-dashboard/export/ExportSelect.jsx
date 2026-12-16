import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";

// The hover color of a native <select> list can't be changed, so this uses
// MUI's Select, styled like the other fields.
const ExportSelect = ({
  id,
  label,
  value,
  options,
  placeholder,
  error,
  disabled,
  onChange,
}) => (
  <div className="export-dialog__field">
    <label id={`${id}-label`} className="export-dialog__label">
      {label} <span className="export-dialog__required">*</span>
    </label>
    <Select
      id={id}
      labelId={`${id}-label`}
      className={`export-dialog__select${
        error ? " export-dialog__select--error" : ""
      }`}
      fullWidth
      displayEmpty
      value={value}
      disabled={disabled}
      IconComponent={KeyboardArrowDownIcon}
      renderValue={(selected) =>
        options.find((option) => option.value === selected)?.label ??
        placeholder
      }
      onChange={(e) => onChange(e.target.value)}
      MenuProps={{
        slotProps: { paper: { className: "export-dialog__options" } },
      }}>
      {options.length === 0 && (
        <MenuItem disabled value="">
          No options
        </MenuItem>
      )}
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </Select>
    {error && <span className="export-dialog__error-text">{error}</span>}
  </div>
);

export default ExportSelect;
