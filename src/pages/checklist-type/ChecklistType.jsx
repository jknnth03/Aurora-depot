import { useState } from "react";
import useListPage from "../../hooks/useListPage";
import useArchiveRestore from "../../hooks/useArchiveRestore";
import ChecklistIcon from "@mui/icons-material/Checklist";
import AddIcon from "@mui/icons-material/Add";
import RemoveRedEyeIcon from "@mui/icons-material/RemoveRedEye";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import PageContainer from "../../reusable-components/page-container/PageContainer";
import UniversalTable from "../../reusable-components/universal-table/UniversalTable";
import TablePagination from "../../reusable-components/table-pagination/TablePagination";
import UniversalButton from "../../reusable-components/universal-buttons/UniversalButtons";
import {
  TableSearchField,
  ArchivedButton,
} from "../../reusable-components/table-search/TableSearch";
import {
  useGetChecklistTypesQuery,
  useToggleArchiveChecklistTypeMutation,
} from "../../features/api/checklist-type/checklistTypeApi";
import ConfirmDialog from "../../reusable-components/confirm-dialog/ConfirmDialog";
import RowMenu from "../../reusable-components/row-menu/RowMenu";
import ChecklistTypeModal from "./ChecklistTypeModal";
import UnitsDialog from "./UnitsDialog";
import {
  getChipBg,
  getChipTextColor,
  getChipName,
  useChipColors,
  CHIP_SX,
} from "../../components/accountmenu/ChipColorPickerUtils";
import "./ChecklistType.scss";

const ChecklistType = () => {
  useChipColors();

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
    selectedId,
    handleAdd,
    handleRowClick,
    handleClose,
  } = useListPage({ initialSortBy: "created_at" });
  const [unitsDialogOpen, setUnitsDialogOpen] = useState(false);
  const [selectedUnits, setSelectedUnits] = useState([]);

  const { data, isFetching, error } = useGetChecklistTypesQuery({
    status: currentStatus,
    search: debouncedSearch,
    sorts: sortBy,
    page,
    per_page: rowsPerPage,
  });
  const [toggleArchiveChecklistType, { isLoading: isArchiving }] =
    useToggleArchiveChecklistTypeMutation();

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
  } = useArchiveRestore(toggleArchiveChecklistType, "Checklist type", {
    onArchived: resetAfterArchive,
    onRestored: resetAfterRestore,
  });

  const is404 = error?.status === 404;
  const tableData = is404 ? [] : (data?.data?.data ?? []);
  const total = is404 ? 0 : (data?.data?.total ?? 0);

  const handleViewUnits = (e, units) => {
    e.stopPropagation();
    setSelectedUnits(units ?? []);
    setUnitsDialogOpen(true);
  };

  const renderStatusChip = (isArchivedRow) => {
    const chipId = isArchivedRow ? "chip-inactive" : "chip-active";
    return (
      <Chip
        label={getChipName(chipId)}
        sx={{
          ...CHIP_SX,
          backgroundColor: getChipBg(chipId),
          color: getChipTextColor(chipId),
        }}
      />
    );
  };

  const renderUnitsCell = (units) => {
    if (!units?.length) return "-";
    return (
      <div className="checklist-type__units-cell">
        <IconButton
          className="checklist-type__units-icon"
          size="small"
          onClick={(e) => handleViewUnits(e, units)}>
          <RemoveRedEyeIcon fontSize="small" />
        </IconButton>
      </div>
    );
  };

  const columns = [
    { key: "name", label: "Name", sortable: true },
    {
      key: "units",
      label: "Unit",
      sortable: false,
      render: (val) => renderUnitsCell(val),
    },
    {
      key: "deleted_at",
      label: "Status",
      sortable: false,
      render: (val) => renderStatusChip(!!val),
    },
  ];

  return (
    <>
      <PageContainer
        title="Checklist Types"
        titleIcon={<ChecklistIcon />}
        isEmpty={!isFetching && (tableData.length === 0 || is404)}
        titleAction={
          <UniversalButton
            label="Add Checklist Type"
            tooltip="Click this button to add a new checklist type"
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
              placeholder="Search checklist types..."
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
          columns={columns}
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

      <ChecklistTypeModal
        open={modalOpen}
        onClose={handleClose}
        selectedId={selectedId}
      />

      <UnitsDialog
        open={unitsDialogOpen}
        onClose={() => setUnitsDialogOpen(false)}
        units={selectedUnits}
      />

      <ConfirmDialog
        open={confirmOpen}
        onClose={closeArchive}
        onConfirm={handleConfirmArchive}
        isLoading={isArchiving}
        title="Archive Checklist Type"
        message={`Are you sure you want to archive "${toArchive?.name}"? This action will set the checklist type as inactive.`}
      />

      <ConfirmDialog
        open={restoreConfirmOpen}
        onClose={closeRestore}
        onConfirm={handleConfirmRestore}
        isLoading={isArchiving}
        title="Restore Checklist Type"
        message={`Are you sure you want to restore "${toRestore?.name}"? This will set it back to active.`}
      />
    </>
  );
};

export default ChecklistType;
