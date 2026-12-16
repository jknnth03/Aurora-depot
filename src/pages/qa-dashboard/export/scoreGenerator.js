import {
  BORDER,
  CATEGORIES,
  CENTER,
  GREY_FILL,
  MONTH_NAMES,
  columnLetter,
  createWorkbook,
  downloadWorkbook,
  formula,
  toNumber,
} from "./excelUtils";

const FONT = { name: "Calibri", size: 11 };
const BOLD = { ...FONT, bold: true };
const WEEK_NAMES = ["1st", "2nd", "3rd", "4th", "5th"];
const FIRST_COL = 2;

const answerOf = (question, category) => {
  const answers = question.answers;
  if (Array.isArray(answers)) {
    return answers.find((a) => a?.category === category) ?? null;
  }
  return answers?.[category] ?? null;
};

// Sections scored under a category, with the saved grade of each question
const sectionsOf = (record, category) =>
  (record.sections ?? [])
    .map((section) => ({
      name: section.name ?? "—",
      weight: (toNumber(section[`${category}_percentage`]) ?? 0) / 100,
      grades: (section.questions ?? [])
        .map((question) => answerOf(question, category))
        .filter((answer) => answer && !answer.is_na)
        .map((answer) => toNumber(answer.percentage))
        .filter((percentage) => percentage !== null),
    }))
    .filter((section) => section.grades.length > 0);

const addBlock = (sheet, startRow, record, sections, scores) => {
  const count = scores.length;
  const col = {
    name: FIRST_COL,
    weight: FIRST_COL + 1,
    score: (i) => FIRST_COL + 2 + i,
    count: FIRST_COL + 2 + count,
    product: (i) => FIRST_COL + 3 + count + i,
  };
  col.grade = col.product(count);
  col.percent = col.grade + 1;
  col.final = col.grade + 2;
  const L = columnLetter;

  const title = sheet.getCell(startRow, col.name);
  title.value = `${WEEK_NAMES[record.week - 1] ?? record.week} Week of ${MONTH_NAMES[record.month - 1]} ${record.year}`;
  title.font = BOLD;
  const doneOn = record.time_out_date ?? record.time_in_date;
  if (doneOn) {
    const cell = sheet.getCell(startRow, col.weight);
    cell.value = new Date(`${doneOn.slice(0, 10)}T00:00:00Z`);
    cell.numFmt = "mm/dd/yyyy";
    cell.font = BOLD;
  }

  const headerRow = startRow + 1;
  const setCell = (row, column, value, { font = FONT, fill, numFmt } = {}) => {
    const cell = sheet.getCell(row, column);
    cell.value = value;
    cell.font = font;
    cell.border = BORDER;
    cell.alignment =
      column === col.name ? { vertical: "middle", wrapText: true } : CENTER;
    if (fill) cell.fill = fill;
    if (numFmt) cell.numFmt = numFmt;
  };
  const head = { font: BOLD, fill: GREY_FILL };
  setCell(headerRow, col.name, "Area", head);
  setCell(headerRow, col.weight, "%", head);
  scores.forEach((score, i) => {
    setCell(headerRow, col.score(i), score / 100, {
      ...head,
      numFmt: Number.isInteger(score) ? "0%" : "0.00%",
    });
    setCell(headerRow, col.product(i), null, head);
  });
  setCell(headerRow, col.count, "COUNT", head);
  setCell(headerRow, col.grade, "GRADE", head);
  setCell(headerRow, col.percent, "%", head);
  setCell(headerRow, col.final, "FINAL GRADE", head);

  let total = 0;
  sections.forEach((section, s) => {
    const row = headerRow + 1 + s;
    const ref = (column) => `${L(column)}${row}`;
    const counts = scores.map(
      (score) => section.grades.filter((grade) => grade === score).length,
    );
    const products = counts.map((n, i) => (n * scores[i]) / 100);
    const grade = products.reduce((a, b) => a + b, 0);
    const percent = grade / section.grades.length;
    total += percent * section.weight;

    setCell(row, col.name, section.name);
    setCell(row, col.weight, section.weight, { numFmt: "0.00%" });
    counts.forEach((n, i) => {
      // Like the manual file, the highest score is whatever is left
      const others = counts.slice(0, -1).map((_, j) => `-${ref(col.score(j))}`);
      setCell(
        row,
        col.score(i),
        i === count - 1
          ? formula(`${ref(col.count)}${others.join("")}`, n)
          : n || null,
      );
      setCell(
        row,
        col.product(i),
        formula(
          `${ref(col.score(i))}*$${L(col.score(i))}$${headerRow}`,
          products[i],
        ),
      );
    });
    setCell(row, col.count, section.grades.length);
    setCell(
      row,
      col.grade,
      formula(`SUM(${ref(col.product(0))}:${ref(col.product(count - 1))})`, grade),
    );
    setCell(
      row,
      col.percent,
      formula(`${ref(col.grade)}/${ref(col.count)}`, percent),
      { numFmt: "0.00%" },
    );
    setCell(
      row,
      col.final,
      formula(`${ref(col.percent)}*${ref(col.weight)}`, percent * section.weight),
      { numFmt: "0.00%" },
    );
  });

  const firstRow = headerRow + 1;
  const totalRow = firstRow + sections.length;
  const setTotal = (column, result) => {
    const cell = sheet.getCell(totalRow, column);
    const letter = L(column);
    cell.value = formula(
      `SUM(${letter}${firstRow}:${letter}${totalRow - 1})`,
      result,
    );
    cell.font = BOLD;
    cell.alignment = CENTER;
    cell.numFmt = "0.00%";
  };
  setTotal(
    col.weight,
    sections.reduce((sum, section) => sum + section.weight, 0),
  );
  setTotal(col.final, total);
  return totalRow + 3;
};

// records: weekly record details of one area checklist, oldest first
export const exportScoreGenerator = async (records, { name, year }) => {
  const sheets = CATEGORIES.map(({ key, label }) => ({
    label,
    blocks: records
      .map((record) => ({ record, sections: sectionsOf(record, key) }))
      .filter(({ sections }) => sections.length > 0),
  })).filter(({ blocks }) => blocks.length > 0);
  if (sheets.length === 0) return false;

  // Every sheet gets the same score columns, even the scores nobody used
  const scores = [
    ...new Set([
      ...records.flatMap((record) =>
        (record.score_grading_options ?? []).map((o) => toNumber(o.percentage)),
      ),
      ...sheets.flatMap(({ blocks }) =>
        blocks.flatMap((b) => b.sections.flatMap((s) => s.grades)),
      ),
    ]),
  ]
    .filter((score) => score !== null)
    .sort((a, b) => a - b);

  const workbook = await createWorkbook();
  sheets.forEach(({ label, blocks }) => {
    const sheet = workbook.addWorksheet(label);
    sheet.getColumn(1).width = 4;
    sheet.getColumn(FIRST_COL).width = 30;
    sheet.getColumn(FIRST_COL + 1).width = 12;
    sheet.getColumn(FIRST_COL + 5 + scores.length * 2).width = 15;

    let row = 1;
    blocks.forEach(({ record, sections }) => {
      row = addBlock(sheet, row, record, sections, scores);
    });
  });

  await downloadWorkbook(workbook, `${name} - SCORE GENERATOR ${year}`);
  return true;
};
