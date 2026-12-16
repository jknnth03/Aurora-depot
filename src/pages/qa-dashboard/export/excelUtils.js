export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const WEEKS = [1, 2, 3, 4, 5];
export const WEEK_LABELS = ["1st WK", "2nd WK", "3rd WK", "4th WK", "5th WK"];

export const CATEGORIES = [
  { key: "sanitation", label: "Sanitation" },
  { key: "structural", label: "Structural" },
  { key: "equipment", label: "Equipment" },
];

const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const THIN = { style: "thin" };
export const BORDER = { top: THIN, left: THIN, bottom: THIN, right: THIN };
export const GREY_FILL = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFD9D9D9" },
};
export const CENTER = { horizontal: "center", vertical: "middle" };

export const toNumber = (value) => {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : null;
};

export const round2 = (value) =>
  value === null ? null : Number(value.toFixed(2));

export const average = (values) => {
  const nums = values.filter((v) => typeof v === "number");
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
};

// The result is saved too, so previews that don't calculate still show it
export const formula = (text, result) => ({
  formula: text,
  result: result ?? "",
});

export const averageFormula = (args, result) =>
  formula(`IFERROR(AVERAGE(${args}),"")`, result);

export const columnLetter = (number) => {
  let letters = "";
  for (let n = number; n > 0; n = Math.floor((n - 1) / 26)) {
    letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
  }
  return letters;
};

export const createWorkbook = async () => {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.calcProperties.fullCalcOnLoad = true;
  return workbook;
};

export const downloadWorkbook = async (workbook, filename) => {
  const buffer = await workbook.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], { type: XLSX_TYPE }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${filename.replace(/[\\/:*?"<>|]/g, "-")}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
