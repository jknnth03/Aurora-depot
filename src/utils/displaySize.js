// Text and icon size preferences (account menu → Text & Icon Size).
//
// Text: most font sizes in the app are in rem, so changing the root font-size
// scales them all at once. Percent values keep the user's browser setting.
// Icons: MuiTheme multiplies MUI icon sizes by the --icon-scale variable.
// Icons and text with a fixed px size, or a size set inline (sx), don't scale.

export const TEXT_SIZES = [
  { id: "small", label: "Small", value: "87.5%" },
  { id: "default", label: "Default", value: "100%" },
  { id: "large", label: "Large", value: "112.5%" },
  { id: "xlarge", label: "Extra Large", value: "125%" },
];

export const ICON_SIZES = [
  { id: "small", label: "Small", value: 0.85 },
  { id: "default", label: "Default", value: 1 },
  { id: "large", label: "Large", value: 1.2 },
  { id: "xlarge", label: "Extra Large", value: 1.4 },
];

const TEXT_KEY = "textSize";
const ICON_KEY = "iconSize";

const find = (list, id) =>
  list.find((s) => s.id === id) ?? list.find((s) => s.id === "default");

export const getTextSize = () => find(TEXT_SIZES, localStorage.getItem(TEXT_KEY)).id;
export const getIconSize = () => find(ICON_SIZES, localStorage.getItem(ICON_KEY)).id;

export const applyTextSize = (id) => {
  const size = find(TEXT_SIZES, id);
  document.documentElement.style.fontSize =
    size.id === "default" ? "" : size.value;
  localStorage.setItem(TEXT_KEY, size.id);
};

export const applyIconSize = (id) => {
  const size = find(ICON_SIZES, id);
  document.documentElement.style.setProperty("--icon-scale", String(size.value));
  localStorage.setItem(ICON_KEY, size.id);
};

export const initDisplaySize = () => {
  applyTextSize(getTextSize());
  applyIconSize(getIconSize());
};
