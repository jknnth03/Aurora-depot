import { useState, useRef, useEffect, useCallback } from "react";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import AddIcon from "@mui/icons-material/Add";
import CheckIcon from "@mui/icons-material/Check";
import AppModal from "../../reusable-components/app-modal/AppModal";
import TextFormatIcon from "@mui/icons-material/TextFormat";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import "./TextColorPickerDialog.scss";
import { hsvToRgb, rgbToHsv, hexToRgb, rgbToHex } from "../../utils/colorUtils";

const TEXT_COLOR_VARS = [
  {
    id: "sidebar-text",
    label: "Sidebar Text",
    cssVar: "--text-sidebar",
    defaultLight: "#4A3728",
    defaultDark: "#d4d0cb",
  },
  {
    id: "sidebar-icon",
    label: "Sidebar Icons",
    cssVar: "--text-sidebar-icon",
    defaultLight: "#4A3728",
    defaultDark: "#a8a49d",
  },
  {
    id: "appbar-text",
    label: "App Bar Text",
    cssVar: "--text-appbar",
    defaultLight: "#262210",
    defaultDark: "#d4d0cb",
  },
  {
    id: "appbar-icon",
    label: "App Bar Icons",
    cssVar: "--text-appbar-icon",
    defaultLight: "#f37925",
    defaultDark: "#f37925",
  },
  {
    id: "breadcrumb-text",
    label: "Breadcrumb Text",
    cssVar: "--text-breadcrumb",
    defaultLight: "#4A3728",
    defaultDark: "#a8a49d",
  },
  {
    id: "breadcrumb-active",
    label: "Breadcrumb Active",
    cssVar: "--text-breadcrumb-active",
    defaultLight: "#f37925",
    defaultDark: "#f37925",
  },
  {
    id: "table-header",
    label: "Table Header Text",
    cssVar: "--text-table-header",
    // Follows the selected palette (see colors.scss)
    defaultLight: "palette",
    defaultDark: "palette-light",
  },
  {
    id: "table-body",
    label: "Table Body Text",
    cssVar: "--text-table-body",
    defaultLight: "#433b20",
    defaultDark: "#d4d0cb",
  },
  {
    id: "table-action",
    label: "Table Action Icons",
    cssVar: "--text-table-action",
    defaultLight: "#4A3728",
    defaultDark: "#a8a49d",
  },
  {
    id: "pagination-text",
    label: "Pagination Text",
    cssVar: "--text-pagination",
    defaultLight: "#433b20",
    defaultDark: "#d4d0cb",
  },
  {
    id: "pagination-muted",
    label: "Pagination Muted Text",
    cssVar: "--text-pagination-muted",
    defaultLight: "#4A3728",
    defaultDark: "#a8a49d",
  },
  {
    id: "login-tagline",
    label: "Login Tagline",
    cssVar: "--text-login-tagline",
    defaultLight: "#ffffff",
    defaultDark: "#ffffff",
  },
  {
    id: "login-brand-primary",
    label: "Login Brand Primary",
    cssVar: "--text-login-brand-primary",
    defaultLight: "#f37925",
    defaultDark: "#f37925",
  },
  {
    id: "login-brand-sub",
    label: "Login Brand Subtitle",
    cssVar: "--text-login-brand-sub",
    defaultLight: "#f37925",
    defaultDark: "#f37925",
  },
  {
    id: "login-title",
    label: "Login Title (User Login)",
    cssVar: "--text-login-title",
    defaultLight: "#262210",
    defaultDark: "#d4d0cb",
  },
  {
    id: "login-label",
    label: "Login Field Labels",
    cssVar: "--text-login-label",
    defaultLight: "#4A3728",
    defaultDark: "#a8a49d",
  },
  {
    id: "login-input",
    label: "Login Input Text",
    cssVar: "--text-login-input",
    defaultLight: "#262210",
    defaultDark: "#d4d0cb",
  },
  {
    id: "login-error",
    label: "Login Error Text",
    cssVar: "--text-login-error",
    defaultLight: "#d32f2f",
    defaultDark: "#ef9a9a",
  },
  {
    id: "login-btn",
    label: "Login Button Text",
    cssVar: "--text-login-btn",
    defaultLight: "#ffffff",
    defaultDark: "#ffffff",
  },
  {
    id: "login-footer",
    label: "Login Footer Text",
    cssVar: "--text-login-footer",
    defaultLight: "#4A3728",
    defaultDark: "#a0a0b8",
  },
];

const GROUPS = [
  { label: "Sidebar", ids: ["sidebar-text", "sidebar-icon"] },
  {
    label: "App Bar & Breadcrumbs",
    ids: ["appbar-text", "appbar-icon", "breadcrumb-text", "breadcrumb-active"],
  },
  {
    label: "Table & Pagination",
    ids: [
      "table-header",
      "table-body",
      "table-action",
      "pagination-text",
      "pagination-muted",
    ],
  },
  {
    label: "Login Page",
    note: "Shows on the login screen only.",
    ids: [
      "login-tagline",
      "login-brand-primary",
      "login-brand-sub",
      "login-title",
      "login-label",
      "login-input",
      "login-error",
      "login-btn",
      "login-footer",
    ],
  },
];

function getIsDark() {
  return document.documentElement.getAttribute("data-theme") === "dark";
}

function getPalettePrimary() {
  return (
    getComputedStyle(document.documentElement)
      .getPropertyValue("--palette-primary")
      .trim() || "#f37925"
  );
}

// "palette" = the palette's primary color; "palette-light" = the same color
// mixed 65/35 with white, matching the dark-mode color-mix in colors.scss.
function getDefault(item) {
  const value = getIsDark() ? item.defaultDark : item.defaultLight;
  if (value === "palette") return getPalettePrimary();
  if (value === "palette-light") {
    const rgb = hexToRgb(getPalettePrimary());
    if (!rgb) return "#f37925";
    return rgbToHex(...rgb.map((c) => Math.round(c * 0.65 + 255 * 0.35)));
  }
  return value;
}

// Light and dark keep separate custom colors, so a dark text picked for light
// mode doesn't carry over to dark mode. Light keeps the original key so colors
// saved before this change are kept.
function tcKey(cssVar) {
  return getIsDark() ? `tc_dark_${cssVar}` : `tc_${cssVar}`;
}

// A custom color goes inline on <html>. Without one the inline value is
// removed, so the default from colors.scss applies (and can follow the palette).
function applyTextColor(cssVar, hex) {
  if (hex) document.documentElement.style.setProperty(cssVar, hex);
  else document.documentElement.style.removeProperty(cssVar);
}

function initTextColors() {
  TEXT_COLOR_VARS.forEach((item) => {
    applyTextColor(item.cssVar, localStorage.getItem(tcKey(item.cssVar)));
  });
}

export { initTextColors };

const ColorPicker = ({ color, position, onChange, onClose }) => {
  const canvasRef = useRef(null);
  const popupRef = useRef(null);
  const dragging = useRef(false);

  const [hsv, setHsv] = useState(() => {
    const rgb = hexToRgb(color);
    return rgb ? rgbToHsv(...rgb) : [0, 1, 1];
  });
  const [hexVal, setHexVal] = useState(color);

  const getHex = (h, s, v) => {
    const [r, g, b] = hsvToRgb(h, s, v);
    return rgbToHex(r, g, b);
  };

  const drawCanvas = useCallback((h) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width,
      ht = canvas.height;
    const wGrad = ctx.createLinearGradient(0, 0, w, 0);
    wGrad.addColorStop(0, "#fff");
    wGrad.addColorStop(1, `hsl(${h},100%,50%)`);
    ctx.fillStyle = wGrad;
    ctx.fillRect(0, 0, w, ht);
    const bGrad = ctx.createLinearGradient(0, 0, 0, ht);
    bGrad.addColorStop(0, "rgba(0,0,0,0)");
    bGrad.addColorStop(1, "#000");
    ctx.fillStyle = bGrad;
    ctx.fillRect(0, 0, w, ht);
  }, []);

  useEffect(() => {
    drawCanvas(hsv[0]);
  }, [hsv[0], drawCanvas]);

  useEffect(() => {
    const handle = (e) => {
      if (popupRef.current && !popupRef.current.contains(e.target)) onClose();
    };
    setTimeout(() => document.addEventListener("mousedown", handle), 0);
    return () => document.removeEventListener("mousedown", handle);
  }, [onClose]);

  const handleCanvasMove = useCallback((clientX, clientY) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
    const y = Math.max(0, Math.min(clientY - rect.top, rect.height));
    setHsv((prev) => {
      const next = [prev[0], x / rect.width, 1 - y / rect.height];
      const hex = getHex(...next);
      setHexVal(hex);
      onChange(hex);
      return next;
    });
  }, []); // eslint-disable-line

  const vpW = window.innerWidth;
  const vpH = window.innerHeight;
  let left = position.left;
  let top = position.top;
  if (left + 228 > vpW - 8) left = vpW - 236;
  if (top + 270 > vpH - 8) top = position.top - 276;
  if (left < 8) left = 8;

  const cursorX = hsv[1] * 196;
  const cursorY = (1 - hsv[2]) * 140;
  const previewHex = getHex(...hsv);

  return (
    <div
      ref={popupRef}
      className="tcp-popup"
      style={{ position: "fixed", left, top, zIndex: 9999 }}
      onMouseDown={(e) => e.stopPropagation()}>
      <div className="tcp-sb-wrap">
        <canvas
          ref={canvasRef}
          width={196}
          height={140}
          className="tcp-canvas"
          onMouseDown={(e) => {
            dragging.current = true;
            handleCanvasMove(e.clientX, e.clientY);
          }}
          onMouseMove={(e) => {
            if (dragging.current) handleCanvasMove(e.clientX, e.clientY);
          }}
          onMouseUp={() => {
            dragging.current = false;
          }}
          onMouseLeave={() => {
            dragging.current = false;
          }}
          onTouchStart={(e) =>
            handleCanvasMove(e.touches[0].clientX, e.touches[0].clientY)
          }
          onTouchMove={(e) =>
            handleCanvasMove(e.touches[0].clientX, e.touches[0].clientY)
          }
        />
        <div className="tcp-cursor" style={{ left: cursorX, top: cursorY }} />
      </div>

      <input
        type="range"
        className="tcp-hue"
        min={0}
        max={360}
        step={1}
        value={Math.round(hsv[0])}
        onChange={(e) => {
          const newH = parseFloat(e.target.value);
          drawCanvas(newH);
          setHsv((prev) => {
            const next = [newH, prev[1], prev[2]];
            const hex = getHex(...next);
            setHexVal(hex);
            onChange(hex);
            return next;
          });
        }}
      />

      <div className="tcp-hex-row">
        <div className="tcp-hex-preview" style={{ background: previewHex }} />
        <input
          className="tcp-hex-input"
          value={hexVal}
          maxLength={7}
          onChange={(e) => {
            setHexVal(e.target.value);
            if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) {
              const rgb = hexToRgb(e.target.value);
              if (rgb) {
                const newHsv = rgbToHsv(...rgb);
                setHsv(newHsv);
                drawCanvas(newHsv[0]);
                onChange(e.target.value);
              }
            }
          }}
        />
        <button className="tcp-done-btn" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
};

// One-click colors shown on every row; "+" opens the full picker.
function getQuickColors(item) {
  const primary =
    getComputedStyle(document.documentElement)
      .getPropertyValue("--palette-primary")
      .trim() || "#f37925";
  const list = [
    getDefault(item),
    primary,
    "#262210",
    "#5f5f5f",
    "#9e9e9e",
    "#ffffff",
  ];
  // Drop duplicates (e.g. when the default is the palette color).
  return list.filter(
    (c, i) => list.findIndex((x) => x.toLowerCase() === c.toLowerCase()) === i,
  );
}

const sameColor = (a, b) => (a || "").toLowerCase() === (b || "").toLowerCase();

const TextColorPickerDialog = ({ open, onClose }) => {
  const buildColorMap = () => {
    const map = {};
    TEXT_COLOR_VARS.forEach((item) => {
      map[item.id] = localStorage.getItem(tcKey(item.cssVar)) || getDefault(item);
    });
    return map;
  };

  const [colors, setColors] = useState(buildColorMap);
  const [openGroup, setOpenGroup] = useState(GROUPS[0].label);
  const [pickerState, setPickerState] = useState(null);
  const isDark = getIsDark();

  // Re-read saved colors each time the dialog opens (the theme may have changed).
  const [lastOpen, setLastOpen] = useState(open);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) setColors(buildColorMap());
  }

  const setColor = (item, hex) => {
    if (sameColor(hex, getDefault(item))) {
      applyTextColor(item.cssVar, null);
      localStorage.removeItem(tcKey(item.cssVar));
    } else {
      applyTextColor(item.cssVar, hex);
      localStorage.setItem(tcKey(item.cssVar), hex);
    }
    setColors((prev) => ({ ...prev, [item.id]: hex }));
  };

  const handleMore = (e, id) => {
    e.stopPropagation();
    if (pickerState?.id === id) {
      setPickerState(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setPickerState({ id, position: { top: rect.bottom + 6, left: rect.left } });
  };

  const handleResetAll = () => {
    TEXT_COLOR_VARS.forEach((item) => {
      applyTextColor(item.cssVar, null);
      localStorage.removeItem(tcKey(item.cssVar));
    });
    setColors(buildColorMap());
    setPickerState(null);
  };

  const handleClose = () => {
    setPickerState(null);
    onClose();
  };

  const changedIn = (group) =>
    group.ids.filter((id) => {
      const item = TEXT_COLOR_VARS.find((t) => t.id === id);
      return item && !sameColor(colors[id], getDefault(item));
    }).length;

  const pickerItem = pickerState
    ? TEXT_COLOR_VARS.find((t) => t.id === pickerState.id)
    : null;

  return (
    <AppModal
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      icon={<TextFormatIcon className="app-modal__header-icon" />}
      title="Text Colors">
      <div className="tcd" onClick={() => setPickerState(null)}>
        <div className="tcd-mode">
          <span>
            Editing colors for <strong>{isDark ? "Dark" : "Light"} Mode</strong>.
            Switch the theme to edit the other one.
          </span>
          <button
            type="button"
            className="tcd-reset-all"
            onClick={handleResetAll}>
            <RestartAltIcon fontSize="small" />
            Reset all
          </button>
        </div>

        {GROUPS.map((group) => {
          const isOpen = openGroup === group.label;
          const changed = changedIn(group);
          return (
            <div
              key={group.label}
              className={`tcd-group${isOpen ? " tcd-group--open" : ""}`}>
              <button
                type="button"
                className="tcd-group-head"
                aria-expanded={isOpen}
                onClick={() => setOpenGroup(isOpen ? null : group.label)}>
                <span className="tcd-group-title">{group.label}</span>
                {changed > 0 && (
                  <span className="tcd-group-badge">{changed} changed</span>
                )}
                <ExpandMoreIcon className="tcd-group-arrow" fontSize="small" />
              </button>

              {isOpen && (
                <div className="tcd-group-body">
                  {group.note && <p className="tcd-group-note">{group.note}</p>}
                  {group.ids.map((id) => {
                    const item = TEXT_COLOR_VARS.find((t) => t.id === id);
                    if (!item) return null;
                    const current = colors[id];
                    const quick = getQuickColors(item);
                    const isCustom = !quick.some((c) => sameColor(c, current));
                    return (
                      <div key={id} className="tcd-row">
                        <span className="tcd-sample" style={{ color: current }}>
                          Aa
                        </span>
                        <span className="tcd-label">{item.label}</span>
                        <div className="tcd-swatches">
                          {quick.map((c, i) => (
                            <button
                              key={c}
                              type="button"
                              className={`tcd-swatch${sameColor(c, current) ? " tcd-swatch--selected" : ""}`}
                              style={{ background: c }}
                              title={i === 0 ? "Default" : c}
                              onClick={(e) => {
                                e.stopPropagation();
                                setColor(item, c);
                              }}>
                              {sameColor(c, current) && (
                                <CheckIcon className="tcd-swatch-check" />
                              )}
                            </button>
                          ))}
                          <button
                            type="button"
                            className={`tcd-swatch tcd-swatch--more${isCustom ? " tcd-swatch--selected" : ""}`}
                            style={isCustom ? { background: current } : undefined}
                            title="More colors"
                            onClick={(e) => handleMore(e, id)}>
                            {isCustom ? (
                              <CheckIcon className="tcd-swatch-check" />
                            ) : (
                              <AddIcon className="tcd-swatch-plus" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        <p className="tcd-hint">
          The first color in each row is the default. Changes apply right away.
        </p>
      </div>

      {pickerItem && (
        <ColorPicker
          key={pickerItem.id}
          color={colors[pickerItem.id]}
          position={pickerState.position}
          onChange={(hex) => setColor(pickerItem, hex)}
          onClose={() => setPickerState(null)}
        />
      )}
    </AppModal>
  );
};

export default TextColorPickerDialog;
