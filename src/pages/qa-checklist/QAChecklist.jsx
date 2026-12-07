import useListPage from "../../hooks/useListPage";
import useArchiveRestore from "../../hooks/useArchiveRestore";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import AddIcon from "@mui/icons-material/Add";
import Chip from "@mui/material/Chip";
import PageContainer from "../../reusable-components/page-container/PageContainer";
import UniversalTable from "../../reusable-components/universal-table/UniversalTable";
import TablePagination from "../../reusable-components/table-pagination/TablePagination";
import UniversalButton from "../../reusable-components/universal-buttons/UniversalButtons";
import {
  TableSearchField,
  ArchivedButton,
} from "../../reusable-components/table-search/TableSearch";
import ConfirmDialog from "../../reusable-components/confirm-dialog/ConfirmDialog";
import RowMenu from "../../reusable-components/row-menu/RowMenu";
import QAChecklistModal from "./QAChecklistModal";
import {
  getChipBg,
  getChipTextColor,
  getChipName,
  useChipColors,
  CHIP_SX,
} from "../../components/accountmenu/ChipColorPickerUtils";
import {
  useGetChecklistsQuery,
  useToggleArchiveChecklistMutation,
} from "../../features/api/qa-checklist/qaChecklistApi";
import "./QAChecklist.scss";

const QAChecklist = () => {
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
    selectedRow: selectedChecklist,
    handleAdd,
    handleRowClick,
    handleClose,
  } = useListPage({ initialSortBy: "created_at" });

  const { data, isFetching } = useGetChecklistsQuery({
    status: currentStatus,
    sorts: sortBy ? `${sortOrder === "desc" ? "-" : ""}${sortBy}` : undefined,
    search: debouncedSearch || undefined,
    page,
    per_page: rowsPerPage,
  });

  const [toggleArchiveChecklist] = useToggleArchiveChecklistMutation();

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
  } = useArchiveRestore(toggleArchiveChecklist, "Checklist", {
    onArchived: resetAfterArchive,
    onRestored: resetAfterRestore,
  });

  const tableData = data?.data?.data ?? [];
  const total = data?.data?.total ?? tableData.length;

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

  const columns = [
    {
      key: "name",
      label: "Checklist Name",
      sortable: true,
      render: (val) => <span className="qa-checklist__name-cell">{val}</span>,
    },
    {
      key: "checklist_type_id",
      label: "Type",
      sortable: false,
      render: (val, row) => row.checklist_type?.name ?? "—",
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
        title="QA Checklist"
        titleIcon={<FactCheckIcon />}
        isEmpty={!isFetching && tableData.length === 0}
        titleAction={
          <UniversalButton
            label="Add Checklist"
            tooltip="Click this button to add a new checklist"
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
              placeholder="Search checklists..."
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

      <QAChecklistModal
        open={modalOpen}
        onClose={handleClose}
        selectedChecklist={selectedChecklist}
      />

      <ConfirmDialog
        open={confirmOpen}
        onClose={closeArchive}
        onConfirm={handleConfirmArchive}
        title="Archive Checklist"
        message={`Are you sure you want to archive "${toArchive?.name}"? This action will set the checklist as inactive.`}
      />

      <ConfirmDialog
        open={restoreConfirmOpen}
        onClose={closeRestore}
        onConfirm={handleConfirmRestore}
        title="Restore Checklist"
        message={`Are you sure you want to restore "${toRestore?.name}"? This will set it back to active.`}
      />
    </>
  );
};

export default QAChecklist;
