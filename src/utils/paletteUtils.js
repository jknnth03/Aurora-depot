export const PALETTES = [
  {
    id: "default-orange",
    name: "Default Orange",
    primary: "#f37925",
    light: "#fff5ec",
    dark: "#c85c00",
    rowBg: "#fff5ec",
    // The logo keeps its own yellow and orange in the default palette.
    logoMain: "#ffc936",
    logoAccent: "#f37925",
  },
  {
    id: "ambatali",
    name: "Ambatali",
    primary: "#e05a5a",
    light: "#fff0f0",
    dark: "#b03030",
    rowBg: "#fff0f0",
  },
  {
    id: "arjay",
    name: "Arjay",
    primary: "#5b7fd4",
    light: "#eef2fc",
    dark: "#3a5faa",
    rowBg: "#eef2fc",
  },
  {
    id: "berry",
    name: "Berry",
    primary: "#9c2d6e",
    light: "#fdf0f7",
    dark: "#6e1a4a",
    rowBg: "#fdf0f7",
  },
  {
    id: "blue",
    name: "Blue",
    primary: "#1e88e5",
    light: "#e8f4fd",
    dark: "#1565c0",
    rowBg: "#e8f4fd",
  },
  {
    id: "boris",
    name: "Boris",
    primary: "#e91e8c",
    light: "#fde8f4",
    dark: "#b0006a",
    rowBg: "#fde8f4",
  },
  {
    id: "boss-bry",
    name: "Boss Bry",
    primary: "#3a3a3a",
    light: "#f0f0f0",
    dark: "#1a1a1a",
    rowBg: "#f0f0f0",
  },
  {
    id: "carljustine",
    name: "CarlJustine",
    primary: "#1c3a5e",
    light: "#edf2f8",
    dark: "#0e2040",
    rowBg: "#edf2f8",
  },
  {
    id: "forest",
    name: "Forest",
    primary: "#2e7d32",
    light: "#edf7ee",
    dark: "#1b5e20",
    rowBg: "#edf7ee",
  },
  {
    id: "lavender",
    name: "Lavender",
    primary: "#7b5ea7",
    light: "#f3eefb",
    dark: "#553d80",
    rowBg: "#f3eefb",
  },
  {
    id: "crimson",
    name: "Crimson",
    primary: "#c62828",
    light: "#fdeaea",
    dark: "#8e0000",
    rowBg: "#fdeaea",
  },
  {
    id: "teal",
    name: "Teal",
    primary: "#00796b",
    light: "#e0f2f1",
    dark: "#004d40",
    rowBg: "#e0f2f1",
  },
];

// The sidebar background in dark mode, which the logo must stand out from.
const DARK_SIDEBAR_BG = "#1c1c28";

const toRgb = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const toHex = (rgb) =>
  "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

const luminance = (rgb) => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// Mixes the color with white, step by step, until it is easy to see on the
// dark sidebar. Colors that are already light enough stay as they are.
const lightenForDark = (hex, minContrast) => {
  const bg = toRgb(DARK_SIDEBAR_BG);
  const rgb = toRgb(hex);
  for (let amount = 0; amount <= 1; amount += 0.05) {
    const mixed = rgb.map((v) => v + (255 - v) * amount);
    if (contrast(mixed, bg) >= minContrast) return toHex(mixed);
  }
  return "#ffffff";
};

export const applyPalette = (paletteId) => {
  const palette = PALETTES.find((p) => p.id === paletteId);
  if (!palette) return;
  const root = document.documentElement;
  root.style.setProperty("--palette-primary", palette.primary);
  root.style.setProperty("--palette-primary-light", palette.light);
  root.style.setProperty(
    "--palette-primary-dark",
    palette.dark ?? palette.primary,
  );
  root.style.setProperty("--palette-row-bg", palette.rowBg);
  root.style.setProperty("--bg-left", palette.primary);
  // The sidebar logo: the big "A" in the main color, the inner shape darker.
  root.style.setProperty("--logo-main", palette.logoMain ?? palette.primary);
  root.style.setProperty(
    "--logo-accent",
    palette.logoAccent ?? palette.dark ?? palette.primary,
  );
  // In dark mode the logo is lightened when the palette is too dark to see.
  const logoMain = palette.logoMain ?? palette.primary;
  const logoAccent = palette.logoAccent ?? palette.dark ?? palette.primary;
  root.style.setProperty("--logo-main-on-dark", lightenForDark(logoMain, 4.5));
  root.style.setProperty(
    "--logo-accent-on-dark",
    lightenForDark(logoAccent, 3),
  );
  // The palette colors made light enough for drawings on a dark background.
  root.style.setProperty(
    "--palette-primary-on-dark",
    lightenForDark(palette.primary, 4),
  );
  root.style.setProperty(
    "--palette-primary-dark-on-dark",
    lightenForDark(palette.dark ?? palette.primary, 2.5),
  );
  localStorage.setItem("selectedPalette", paletteId);
  window.dispatchEvent(new CustomEvent("paletteChanged"));
};

export const initPalette = () => {
  const saved = localStorage.getItem("selectedPalette") || "default-orange";
  applyPalette(saved);
  return saved;
};
