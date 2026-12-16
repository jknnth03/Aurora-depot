export const getCompletedWeeksCount = (weeks = []) =>
  weeks.filter(
    (w) =>
      w.status === "completed" ||
      w.status === "skipped" ||
      w.status === "backlogged",
  ).length;

export const getDerivedChecklistStatus = (weeks = []) => {
  const completedCount = weeks.filter((w) => w.status === "completed").length;
  const skippedCount = weeks.filter((w) => w.status === "skipped").length;
  const backloggedCount = weeks.filter((w) => w.status === "backlogged").length;
  const draftCount = weeks.filter((w) => w.status === "in_progress").length;
  const doneCount = completedCount + skippedCount + backloggedCount;

  if (doneCount === 0 && draftCount === 0) return "Pending";
  // A week saved as draft is not done yet
  if (doneCount === weeks.length) return "Completed";
  return "On Going";
};

export const isWeekActionable = (weeks = [], index) => {
  const week = weeks[index];
  if (!week || week.status !== "not_started") return false;
  if (index === 0) return true;
  const previous = weeks[index - 1];
  return previous?.status !== "not_started";
};
