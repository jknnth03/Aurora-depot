import {
  BORDER,
  CATEGORIES,
  CENTER,
  GREY_FILL,
  MONTH_NAMES,
  WEEKS,
  WEEK_LABELS,
  average,
  averageFormula,
  columnLetter,
  createWorkbook,
  downloadWorkbook,
  formula,
  round2,
  toNumber,
} from "./excelUtils";

const RAW_SHEET = "AUDIT_RAW DATA";
const FONT = { name: "Arial Narrow", size: 10 };
const BOLD = { ...FONT, bold: true };

// In the raw sheet each category takes 7 columns: type, 5 weeks, average
const FIRST_CATEGORY_COL = 5;
const typeCol = (categoryIndex) => FIRST_CATEGORY_COL + categoryIndex * 7;
const weekCol = (categoryIndex, weekIndex) =>
  typeCol(categoryIndex) + 1 + weekIndex;
const averageCol = (categoryIndex) => typeCol(categoryIndex) + 6;

const fullName = (person) =>
  [person?.first_name, person?.middle_name, person?.last_name, person?.suffix]
    .filter(Boolean)
    .join(" ");

const styleCell = (cell, { font = FONT, fill, alignment, numFmt } = {}) => {
  cell.font = font;
  cell.border = BORDER;
  if (fill) cell.fill = fill;
  if (alignment) cell.alignment = alignment;
  if (numFmt) cell.numFmt = numFmt;
};

// One entry per area checklist, with scores[month][category][week]
const toAreas = (items, year) => {
  const names = items.map((item) => item.area?.name ?? "—");
  return items.map((item, i) => {
    const records = (item.weekly_records ?? []).filter(
      (r) => r.status === "completed" && Number(r.year) === year,
    );
    const isShared = names.filter((name) => name === names[i]).length > 1;
    return {
      name: isShared
        ? `${names[i]} - ${item.checklist?.name ?? item.id}`
        : names[i],
      protech: fullName(item.area?.area_head),
      scores: MONTH_NAMES.map((_, m) =>
        CATEGORIES.map(({ key }) =>
          WEEKS.map((week) => {
            const record = records.find(
              (r) => Number(r.month) === m + 1 && Number(r.week) === week,
            );
            return round2(toNumber(record?.categories?.[key]?.score));
          }),
        ),
      ),
    };
  });
};

const addRawSheet = (workbook, areas, year) => {
  const sheet = workbook.addWorksheet(RAW_SHEET, {
    views: [{ state: "frozen", xSplit: 4, ySplit: 1 }],
  });
  sheet.columns = [
    14,
    10,
    30,
    32,
    ...CATEGORIES.flatMap(() => [20, 13, 13, 13, 13, 13, 18]),
  ].map((width) => ({ width }));

  const header = sheet.addRow([
    "MONTH",
    "YEAR",
    "DEPT/UNIT",
    "PROTECH",
    ...CATEGORIES.flatMap(({ label }) => [
      "TYPE OF AUDIT",
      ...WEEK_LABELS,
      label.toUpperCase(),
    ]),
  ]);
  header.eachCell((cell) =>
    styleCell(cell, { font: BOLD, alignment: CENTER, fill: GREY_FILL }),
  );

  MONTH_NAMES.forEach((monthName, m) => {
    areas.forEach((area) => {
      const rowNumber = sheet.rowCount + 1;
      const row = sheet.addRow([
        monthName,
        year,
        area.name,
        area.protech,
        ...CATEGORIES.flatMap(({ label }, c) => {
          const first = columnLetter(weekCol(c, 0));
          const last = columnLetter(weekCol(c, 4));
          return [
            label,
            ...area.scores[m][c],
            averageFormula(
              `${first}${rowNumber}:${last}${rowNumber}`,
              average(area.scores[m][c]),
            ),
          ];
        }),
      ]);
      row.eachCell({ includeEmpty: true }, (cell, col) => {
        const isAverage = CATEGORIES.some((_, c) => averageCol(c) === col);
        const isWeek =
          col > FIRST_CATEGORY_COL &&
          !isAverage &&
          !CATEGORIES.some((_, c) => typeCol(c) === col);
        styleCell(cell, {
          font: isAverage ? BOLD : FONT,
          fill: isAverage ? GREY_FILL : undefined,
          alignment: isAverage || isWeek ? CENTER : { horizontal: "left" },
          numFmt: isAverage || isWeek ? "0.00" : undefined,
        });
      });
    });
  });

  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: sheet.rowCount, column: averageCol(CATEGORIES.length - 1) },
  };
  return sheet.rowCount;
};

// Average of a raw sheet column for one area, or for one area and month
const averageIfs = (col, lastRow, areaRef, monthRef) => {
  const range = (letter) => `'${RAW_SHEET}'!$${letter}$2:$${letter}$${lastRow}`;
  const month = monthRef ? `,${range("A")},${monthRef}` : "";
  return `IFERROR(AVERAGEIFS(${range(columnLetter(col))},${range("C")},${areaRef}${month}),"")`;
};

const addWeeklySheet = (workbook, areas, year, lastRow) => {
  const sheet = workbook.addWorksheet("WEEKLY", {
    views: [{ state: "frozen", xSplit: 1, ySplit: 4 }],
  });
  sheet.getColumn(1).width = 32;
  sheet.getCell("A1").value = "YEAR";
  sheet.getCell("B1").value = year;
  sheet.getCell("A1").font = BOLD;
  sheet.getCell("B1").font = FONT;

  const columns = CATEGORIES.flatMap((_, c) => WEEKS.map((__, w) => [c, w]));
  const addRow = (label, cellOf, isBold) => {
    const row = sheet.getRow(sheet.rowCount + 1);
    row.getCell(1).value = label;
    columns.forEach(([c, w], i) => {
      row.getCell(i + 2).value = cellOf(c, w, i + 2);
    });
    for (let col = 1; col <= columns.length + 1; col += 1) {
      styleCell(row.getCell(col), {
        font: isBold ? BOLD : FONT,
        fill: isBold ? GREY_FILL : undefined,
        alignment: col === 1 ? { indent: isBold ? 0 : 1 } : CENTER,
        numFmt: col === 1 ? undefined : "0.00",
      });
    }
    return row;
  };

  CATEGORIES.forEach(({ label }, c) => {
    const start = 2 + c * WEEKS.length;
    sheet.getCell(3, start).value = label;
    for (let col = start; col < start + WEEKS.length; col += 1) {
      styleCell(sheet.getCell(3, col), {
        font: BOLD,
        fill: GREY_FILL,
        alignment: CENTER,
      });
    }
    sheet.mergeCells(3, start, 3, start + WEEKS.length - 1);
  });
  styleCell(sheet.getCell("A3"), { font: BOLD, fill: GREY_FILL });
  addRow("DEPT/UNIT", (c, w) => WEEK_LABELS[w], true);

  areas.forEach((area) => {
    const areaRef = `$A$${sheet.rowCount + 1}`;
    addRow(
      area.name,
      (c, w) =>
        formula(
          averageIfs(weekCol(c, w), lastRow, areaRef),
          average(area.scores.map((month) => month[c][w])),
        ),
      true,
    );
    MONTH_NAMES.forEach((monthName, m) => {
      if (!area.scores[m].flat().some((score) => score !== null)) return;
      const monthRef = `$A${sheet.rowCount + 1}`;
      addRow(monthName, (c, w) =>
        formula(
          averageIfs(weekCol(c, w), lastRow, areaRef, monthRef),
          area.scores[m][c][w],
        ),
      );
    });
  });

  addRow(
    "Grand Total",
    (c, w) => {
      const letter = columnLetter(weekCol(c, w));
      return averageFormula(
        `'${RAW_SHEET}'!${letter}2:${letter}${lastRow}`,
        average(areas.flatMap((a) => a.scores.map((month) => month[c][w]))),
      );
    },
    true,
  );
};

const addMonthlySheet = (workbook, areas, year, lastRow) => {
  const sheet = workbook.addWorksheet("MONTHLY");
  sheet.columns = [32, ...MONTH_NAMES.map(() => 11), 11].map((width) => ({
    width,
  }));
  sheet.getCell("A1").value = "YEAR";
  sheet.getCell("B1").value = year;
  sheet.getCell("A1").font = BOLD;
  sheet.getCell("B1").font = FONT;

  let rowNumber = 3;
  CATEGORIES.forEach(({ label }, c) => {
    sheet.getCell(rowNumber, 1).value = `TYPE OF AUDIT: ${label}`;
    sheet.getCell(rowNumber, 1).font = BOLD;

    const headerRow = rowNumber + 1;
    ["DEPT/UNIT", ...MONTH_NAMES, "AVERAGE"].forEach((text, i) => {
      const cell = sheet.getCell(headerRow, i + 1);
      cell.value = text;
      styleCell(cell, { font: BOLD, fill: GREY_FILL, alignment: CENTER });
    });

    const monthAverages = areas.map((area) =>
      area.scores.map((month) => average(month[c])),
    );
    areas.forEach((area, a) => {
      const r = headerRow + 1 + a;
      sheet.getCell(r, 1).value = area.name;
      MONTH_NAMES.forEach((_, m) => {
        const monthRef = `${columnLetter(m + 2)}$${headerRow}`;
        sheet.getCell(r, m + 2).value = formula(
          averageIfs(averageCol(c), lastRow, `$A${r}`, monthRef),
          monthAverages[a][m],
        );
      });
      sheet.getCell(r, 14).value = averageFormula(
        `B${r}:M${r}`,
        average(monthAverages[a]),
      );
      for (let col = 1; col <= 14; col += 1) {
        const isAverage = col === 14;
        styleCell(sheet.getCell(r, col), {
          font: isAverage ? BOLD : FONT,
          fill: isAverage ? GREY_FILL : undefined,
          alignment: col === 1 ? undefined : CENTER,
          numFmt: col === 1 ? undefined : "0.00",
        });
      }
    });
    rowNumber = headerRow + areas.length + 3;
  });
};

// Returns false when the year has no completed week to export
export const exportPerformanceReport = async (items, year) => {
  const areas = toAreas(items, year);
  const hasScores = areas.some((area) =>
    area.scores.flat(2).some((score) => score !== null),
  );
  if (!hasScores) return false;

  const workbook = await createWorkbook();
  const lastRow = addRawSheet(workbook, areas, year);
  addWeeklySheet(workbook, areas, year, lastRow);
  addMonthlySheet(workbook, areas, year, lastRow);

  const now = new Date();
  const lastMonth =
    year === now.getFullYear() ? MONTH_NAMES[now.getMonth()] : "December";
  await downloadWorkbook(
    workbook,
    `PERFORMANCE CENTRAL DEPOT - AS OF ${lastMonth.toUpperCase()} ${year}`,
  );
  return true;
};
