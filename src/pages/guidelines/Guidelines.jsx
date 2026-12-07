import { useState } from "react";
import useListPage from "../../hooks/useListPage";
import useArchiveRestore from "../../hooks/useArchiveRestore";
import DescriptionIcon from "@mui/icons-material/Description";
import AddIcon from "@mui/icons-material/Add";
import RemoveRedEyeIcon from "@mui/icons-material/RemoveRedEye";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";

import {
  useGetGuidelinesQuery,
  useArchiveGuidelineMutation,
} from "../../features/api/guidelines/guidelinesApi";
import GuidelinesModal from "./GuidelinesModal";
import GuidelineFileDialog from "./GuidelineFileDialog";
import "./Guidelines.scss";
import PageContainer from "../../reusable-components/page-container/PageContainer";
import UniversalButton from "../../reusable-components/universal-buttons/UniversalButtons";
import UniversalTable from "../../reusable-components/universal-table/UniversalTable";
import TablePagination from "../../reusable-components/table-pagination/TablePagination";
import {
  ArchivedButton,
  TableSearchField,
} from "../../reusable-components/table-search/TableSearch";
import ConfirmDialog from "../../reusable-components/confirm-dialog/ConfirmDialog";
import RowMenu from "../../reusable-components/row-menu/RowMenu";
import {
  useChipColors,
  getChipName,
  CHIP_SX,
} from "../../components/accountmenu/ChipColorPickerUtils";

const buildColumns = (isArchived, onViewFile) => [
  {
    key: "title",
    label: "Title",
    sortable: true,
    render: (val) => val ?? "—",
  },
  {
    key: "file_url",
    label: "View Guideline",
    sortable: false,
    render: (val, row) =>
      val ? (
        <div className="guidelines__view-cell">
          <IconButton
            size="small"
            className="guidelines__view-btn"
            onClick={(e) => {
              e.stopPropagation();
              onViewFile(row);
            }}>
            <RemoveRedEyeIcon fontSize="small" />
          </IconButton>
        </div>
      ) : (
        "—"
      ),
  },
  {
    key: "applies_to_all",
    label: "Applies To",
    sortable: false,
    render: (val, row) =>
      val ? "All Checklists" : `${row?.checklists?.length ?? 0} Checklist(s)`,
  },
  {
    key: "is_in_use",
    label: "In Use",
    sortable: false,
    render: (val) => {
      const chipId = val ? "chip-active" : "chip-inactive";
      return (
        <Chip
          label={val ? "Yes" : "No"}
          size="small"
          sx={{
            ...CHIP_SX,
            backgroundColor: `var(--${chipId}-bg)`,
            color: `var(--${chipId}-text)`,
          }}
        />
      );
    },
  },
  {
    key: "status",
    label: "Status",
    sortable: false,
    render: (val) => {
      const chipId = val === "active" ? "chip-active" : "chip-inactive";
      return (
        <Chip
          label={getChipName(chipId)}
          size="small"
          sx={{
            ...CHIP_SX,
            backgroundColor: `var(--${chipId}-bg)`,
            color: `var(--${chipId}-text)`,
          }}
        />
      );
    },
  },
];

const Guidelines = () => {
  const {
    page,
    setPage,
    rowsPerPage,
    sortBy,
    sortOrder,
    showArchived,
    search,
    debouncedSearch,
    currentStatus,
    resetAfterArchive,
    resetAfterRestore,
    handleSort,
    handleRowsPerPage,
    handleSearch,
    toggleArchived,
    modalOpen,
    selectedRow,
    handleAdd,
    handleRowClick,
    handleClose,
  } = useListPage();
  const [fileDialogOpen, setFileDialogOpen] = useState(false);
  const [fileToView, setFileToView] = useState(null);

  const handleViewFile = (row) => {
    setFileToView(row);
    setFileDialogOpen(true);
  };

  useChipColors();

  const { data, isFetching, error } = useGetGuidelinesQuery({
    status: currentStatus,
    search: debouncedSearch,
    page,
    per_page: rowsPerPage,
  });
  const [archiveGuideline, { isLoading: isArchiving }] =
    useArchiveGuidelineMutation();

  const {
    toArchive,
    confirmOpen,
    handleArchiveClick,
    closeArchive,
    handleConfirmArchive,
    toRestore,
    restoreConfirmOpen,
    handleRestoreClick,
    closeRestore,
    handleConfirmRestore,
  } = useArchiveRestore(archiveGuideline, "Guideline", {
    onArchived: resetAfterArchive,
    onRestored: resetAfterRestore,
  });

  const is404 = error?.status === 404;
  const tableData = data?.data?.data ?? [];
  const total = data?.data?.total ?? tableData.length;

  return (
    <>
      <PageContainer
        title="Guidelines"
        titleIcon={<DescriptionIcon />}
        isEmpty={!isFetching && (tableData.length === 0 || is404)}
        titleAction={
          <UniversalButton
            label="Add Guideline"
            shortLabel="Add Gl.."
            tooltip="Click this button to add a new guideline"
            icon={<AddIcon />}
            onClick={handleAdd}
          />
        }
        actions={
          <>
            <ArchivedButton
              active={showArchived}
              onClick={toggleArchived}
            />
            <TableSearchField
              value={search}
              onChange={handleSearch}
              placeholder="Search guidelines..."
            />
          </>
        }
        pagination={
          <TablePagination
            total={total}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={setPage}
            onRowsPerPageChange={handleRowsPerPage}
          />
        }>
        <UniversalTable
          columns={buildColumns(showArchived, handleViewFile)}
          data={tableData}
          isLoading={isFetching}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={handleSort}
          onRowClick={handleRowClick}
          actions={(row) => (
            <RowMenu
              isArchived={showArchived}
              onArchive={() => handleArchiveClick(row)}
              onRestore={() => handleRestoreClick(row)}
            />
          )}
        />
      </PageContainer>

      <GuidelinesModal
        open={modalOpen}
        onClose={handleClose}
        selectedRow={selectedRow}
      />

      <GuidelineFileDialog
        open={fileDialogOpen}
        onClose={() => {
          setFileDialogOpen(false);
          setFileToView(null);
        }}
        fileUrl={fileToView?.file_url}
        filename={fileToView?.filename}
      />

      <ConfirmDialog
        open={confirmOpen}
        onClose={closeArchive}
        onConfirm={handleConfirmArchive}
        isLoading={isArchiving}
        title="Archive Guideline"
        message={`Are you sure you want to archive guideline "${toArchive?.title}"? This action will set the guideline as inactive.`}
      />

      <ConfirmDialog
        open={restoreConfirmOpen}
        onClose={closeRestore}
        onConfirm={handleConfirmRestore}
        isLoading={isArchiving}
        title="Restore Guideline"
        message={`Are you sure you want to restore guideline "${toRestore?.title}"? This will set it back to active.`}
      />
    </>
  );
};

export default Guidelines;
