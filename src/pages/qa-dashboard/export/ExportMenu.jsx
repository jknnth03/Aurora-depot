import { useState } from "react";
import Button from "@mui/material/Button";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import CalculateOutlinedIcon from "@mui/icons-material/CalculateOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import { useLazyGetMyChecklistsQuery } from "../../../features/api/qa-dashboard/qaDashboardApi";
import ScoreGeneratorDialog from "./ScoreGeneratorDialog";
import { showExportMessage, showExportError } from "./exportMessages";
import { exportPerformanceReport } from "./performanceReport";
import "./ExportMenu.scss";

const PAST_YEARS = 4;

// This year and the years before it, plus the year shown on the page
const getYearOptions = (year) => {
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: PAST_YEARS + 1 }, (_, i) => thisYear - i);
  return [...new Set([year, ...years])].sort((a, b) => b - a);
};

const ExportMenu = ({ month, year }) => {
  const [anchorEl, setAnchorEl] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [getMyChecklists] = useLazyGetMyChecklistsQuery();

  const closeMenu = () => setAnchorEl(null);

  const handlePerformance = async () => {
    closeMenu();
    setIsExporting(true);
    try {
      // weekly_records holds every month, so one request covers the year
      const result = await getMyChecklists({ month, year }).unwrap();
      const items = result?.data?.data ?? result?.data ?? [];
      const exported = await exportPerformanceReport(items, year);
      if (!exported) {
        showExportMessage(`No completed weeks to export for ${year}.`);
      }
    } catch (error) {
      showExportError(error, `No completed weeks to export for ${year}.`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleScoreGenerator = () => {
    closeMenu();
    setDialogOpen(true);
  };

  return (
    <>
      <Button
        className="export-menu__btn"
        size="small"
        disableElevation
        disabled={isExporting}
        startIcon={<FileDownloadOutlinedIcon />}
        endIcon={<ArrowDropDownIcon />}
        aria-haspopup="menu"
        aria-expanded={anchorEl ? "true" : undefined}
        onClick={(e) => setAnchorEl(e.currentTarget)}>
        {isExporting ? "Exporting..." : "Export"}
      </Button>

      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={closeMenu}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { className: "export-menu__paper" } }}>
        <MenuItem className="export-menu__item" onClick={handlePerformance}>
          <AssessmentOutlinedIcon />
          <span>
            Performance Report
            <small>All areas, {year}</small>
          </span>
        </MenuItem>
        <MenuItem className="export-menu__item" onClick={handleScoreGenerator}>
          <CalculateOutlinedIcon />
          <span>
            Score Generator
            <small>One area checklist, per section</small>
          </span>
        </MenuItem>
      </Menu>

      {dialogOpen && (
        <ScoreGeneratorDialog
          month={month}
          defaultYear={year}
          yearOptions={getYearOptions(year)}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </>
  );
};

export default ExportMenu;
