import { useState } from "react";
import FormatSizeIcon from "@mui/icons-material/FormatSize";
import HomeIcon from "@mui/icons-material/Home";
import SettingsIcon from "@mui/icons-material/Settings";
import VisibilityIcon from "@mui/icons-material/Visibility";
import AppModal from "../../reusable-components/app-modal/AppModal";
import {
  TEXT_SIZES,
  ICON_SIZES,
  getTextSize,
  getIconSize,
  applyTextSize,
  applyIconSize,
} from "../../utils/displaySize";
import "./DisplaySizeDialog.scss";

const SizeOptions = ({ options, value, onChange }) => (
  <div className="display-size__options" role="radiogroup">
    {options.map((opt) => (
      <button
        key={opt.id}
        type="button"
        role="radio"
        aria-checked={value === opt.id}
        className={`display-size__option${value === opt.id ? " display-size__option--active" : ""}`}
        onClick={() => onChange(opt.id)}>
        {opt.label}
      </button>
    ))}
  </div>
);

// Changes apply right away and are saved in this browser.
const DisplaySizeDialog = ({ open, onClose }) => {
  const [textSize, setTextSize] = useState(getTextSize);
  const [iconSize, setIconSize] = useState(getIconSize);

  const handleText = (id) => {
    applyTextSize(id);
    setTextSize(id);
  };

  const handleIcon = (id) => {
    applyIconSize(id);
    setIconSize(id);
  };

  const handleReset = () => {
    handleText("default");
    handleIcon("default");
  };

  return (
    <AppModal
      open={open}
      onClose={onClose}
      icon={<FormatSizeIcon className="app-modal__header-icon" />}
      title="Text & Icon Size">
      <div className="app-modal__stack">
        <div className="app-modal__group">
          <p className="app-modal__group-label">Text Size</p>
          <SizeOptions
            options={TEXT_SIZES}
            value={textSize}
            onChange={handleText}
          />
        </div>

        <div className="app-modal__group">
          <p className="app-modal__group-label">Icon Size</p>
          <SizeOptions
            options={ICON_SIZES}
            value={iconSize}
            onChange={handleIcon}
          />
        </div>

        <div className="display-size__preview">
          <div className="display-size__preview-icons">
            <HomeIcon fontSize="small" />
            <SettingsIcon fontSize="small" />
            <VisibilityIcon fontSize="small" />
          </div>
          <p className="display-size__preview-title">Preview</p>
          <p className="display-size__preview-text">
            This is how text and icons will look across the system.
          </p>
        </div>

        <div className="display-size__footer">
          <button
            type="button"
            className="app-modal__cancel-btn"
            onClick={handleReset}>
            Reset to default
          </button>
        </div>
      </div>
    </AppModal>
  );
};

export default DisplaySizeDialog;
