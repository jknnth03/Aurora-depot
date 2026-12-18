import { useEffect, useMemo, useState } from "react";
import { useLottie } from "lottie-react";
import defaultAnimation from "../../assets/NoDataFound.json";
import { PALETTES } from "../../utils/paletteUtils";
import { useTheme } from "../../styles/Themecontext";

const ORIGINAL_PRIMARY = "f37925";

// How far each orange or yellow of the animation is from white: 0 is the
// palette color itself, higher is lighter.
const RECOLOR = { f37925: 0, ff9649: 0.25, ffc936: 0.45, ffdc69: 0.6 };

const toHex = (rgb) =>
  rgb
    .slice(0, 3)
    .map((v) =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
const fromHex = (hex) =>
  [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const lighten = (rgb, amount) => rgb.map((v) => v + (1 - v) * amount);
// The "Oops!" text beside the laptop, made light in dark mode so it can be
// read. The laptop keeps its dark lines: its screen stays light.
const TEXT_LAYERS = new Set([
  "Oops Outlines",
  "Oops Outlines 2",
  "Layer 6 Outlines",
  "Layer 7 Outlines",
  "Layer 8 Outlines",
]);
const DARK_INK = "262210";
const LIGHT_INK = fromHex("e6e6e6");

const recolor = (rgb, primary, lightText) => {
  const hex = toHex(rgb);
  if (lightText && hex === DARK_INK) return [...LIGHT_INK, ...rgb.slice(3)];
  const amount = RECOLOR[hex];
  return amount === undefined
    ? rgb
    : [...lighten(primary, amount), ...rgb.slice(3)];
};

const isColor = (k) =>
  Array.isArray(k) && k.length >= 3 && k.every((v) => typeof v === "number");

// Copies the animation with its oranges and yellows in the palette color.
const paintAnimation = (animation, primaryHex, isDark) => {
  const primary = fromHex(primaryHex);
  const walk = (node, lightText) => {
    if (Array.isArray(node)) return node.map((item) => walk(item, lightText));
    if (!node || typeof node !== "object") return node;
    const copy = {};
    const text = lightText || (isDark && TEXT_LAYERS.has(node.nm));
    for (const [key, value] of Object.entries(node)) {
      if (key === "c" && value && isColor(value.k)) {
        copy.c = { ...value, k: recolor(value.k, primary, text) };
      } else if (key === "s" && node.e !== undefined && isColor(value)) {
        copy.s = recolor(value, primary, text);
      } else {
        copy[key] = walk(value, text);
      }
    }
    return copy;
  };
  return walk(animation, false);
};

// The primary color, read from the palette list so edited colors count too.
const getPrimary = () => {
  const id = localStorage.getItem("selectedPalette") || "default-orange";
  const hex = PALETTES.find((p) => p.id === id)?.primary ?? "";
  const clean = hex.replace("#", "").toLowerCase();
  return /^[0-9a-f]{6}$/.test(clean) ? clean : ORIGINAL_PRIMARY;
};

// useLottie reads the animation only once, so a new color remounts this.
const Player = ({ animationData }) => {
  const { View } = useLottie({ animationData, loop: true, autoplay: true });
  return View;
};

const NoDataAnimation = () => {
  const { isDark = false } = useTheme() ?? {};
  const [primary, setPrimary] = useState(getPrimary);

  useEffect(() => {
    const onChange = () => setPrimary(getPrimary());
    window.addEventListener("paletteChanged", onChange);
    return () => window.removeEventListener("paletteChanged", onChange);
  }, []);

  const data = useMemo(
    () =>
      primary === ORIGINAL_PRIMARY && !isDark
        ? defaultAnimation
        : paintAnimation(defaultAnimation, primary, isDark),
    [primary, isDark],
  );

  return <Player key={`${primary}-${isDark}`} animationData={data} />;
};

export default NoDataAnimation;
