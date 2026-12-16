import { useState } from "react";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import CloseIcon from "@mui/icons-material/Close";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import {
  useGetMyChecklistsQuery,
  useLazyGetMyChecklistWeeklyRecordQuery,
} from "../../../features/api/qa-dashboard/qaDashboardApi";
import { showExportMessage, showExportError } from "./exportMessages";
import { exportScoreGenerator } from "./scoreGenerator";

const labelOf = (item) =>
  [item.area?.name, item.checklist?.name].filter(Boolean).join(" - ");

const ScoreGeneratorDialog = ({ month, defaultYear, yearOptions, onClose }) => {
  const [checklistId, setChecklistId] = useState("");
  const [year, setYear] = useState(defaultYear);
  const [showError, setShowError] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const { data, isLoading } = useGetMyChecklistsQuery({
    month,
    year: defaultYear,
  });
  const [getWeeklyRecord] = useLazyGetMyChecklistWeeklyRecordQuery();
  const items = data?.data?.data ?? data?.data ?? [];

  const handleClose = () => {
    if (!isExporting) onClose();
  };

  const handleExport = async () => {
    const item = items.find((i) => String(i.id) === checklistId);
    if (!item) {
      setShowError(true);
      return;
    }

    const emptyMessage = `No completed weeks to export for ${labelOf(item)} in ${year}.`;
    const weeks = (item.weekly_records ?? [])
      .filter((r) => r.status === "completed" && Number(r.year) === year)
      .sort((a, b) => a.month - b.month || a.week - b.week);
    if (weeks.length === 0) {
      showExportMessage(emptyMessage);
      return;
    }

    setIsExporting(true);
    try {
      const records = [];
      for (const week of weeks) {
        const result = await getWeeklyRecord({
          id: item.id,
          recordId: week.id,
        }).unwrap();
        records.push(result?.data ?? result);
      }
      const exported = await exportScoreGenerator(records, {
        name: labelOf(item),
        year,
      });
      if (exported) onClose();
      else showExportMessage(emptyMessage);
    } catch (error) {
      showExportError(error, emptyMessage);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog
      open
      onClose={handleClose}
      maxWidth="xs"
      fullWidth
      classes={{ paper: "export-dialog" }}>
      <div className="export-dialog__header">
        <div className="export-dialog__title">
          <FileDownloadOutlinedIcon className="export-dialog__title-icon" />
          <span>Export Score Generator</span>
        </div>
        <IconButton
          className="export-dialog__close-btn"
          aria-label="Close"
          onClick={handleClose}
          size="small">
          <CloseIcon fontSize="small" />
        </IconButton>
      </div>

      <DialogContent className="export-dialog__content">
        <div className="export-dialog__field">
          <label className="export-dialog__label" htmlFor="export-checklist">
            Area Checklist <span className="export-dialog__required">*</span>
          </label>
          <div className="export-dialog__select-wrap">
            <select
              id="export-checklist"
              className={`export-dialog__input${
                showError ? " export-dialog__input--error" : ""
              }`}
              value={checklistId}
              disabled={isLoading || isExporting}
              onChange={(e) => {
                setChecklistId(e.target.value);
                setShowError(false);
              }}>
              <option value="">
                {isLoading ? "Loading..." : "Select Area Checklist"}
              </option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {labelOf(item)}
                </option>
              ))}
            </select>
            <KeyboardArrowDownIcon className="export-dialog__select-arrow" />
          </div>
          {showError && (
            <span className="export-dialog__error-text">
              Area checklist is required
            </span>
          )}
        </div>

        <div className="export-dialog__field">
          <label className="export-dialog__label" htmlFor="export-year">
            Year <span className="export-dialog__required">*</span>
          </label>
          <div className="export-dialog__select-wrap">
            <select
              id="export-year"
              className="export-dialog__input"
              value={year}
              disabled={isExporting}
              onChange={(e) => setYear(Number(e.target.value))}>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <KeyboardArrowDownIcon className="export-dialog__select-arrow" />
          </div>
        </div>

        <div className="export-dialog__footer">
          <Button
            className="export-dialog__cancel-btn"
            disabled={isExporting}
            onClick={handleClose}>
            Cancel
          </Button>
          <Button
            className="export-dialog__export-btn"
            variant="contained"
            disableElevation
            disabled={isExporting || isLoading}
            startIcon={<FileDownloadOutlinedIcon />}
            onClick={handleExport}>
            {isExporting ? "Exporting..." : "Export"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ScoreGeneratorDialog;
