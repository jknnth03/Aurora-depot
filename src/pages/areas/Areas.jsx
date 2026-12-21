import useListPage from "../../hooks/useListPage";
import useArchiveRestore from "../../hooks/useArchiveRestore";
import MapIcon from "@mui/icons-material/Map";
import AddIcon from "@mui/icons-material/Add";
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";
import Chip from "@mui/material/Chip";
import PageContainer from "../../reusable-components/page-container/PageContainer";
import UniversalTable from "../../reusable-components/universal-table/UniversalTable";
import TablePagination from "../../reusable-components/table-pagination/TablePagination";
import UniversalButton from "../../reusable-components/universal-buttons/UniversalButtons";
import {
  TableSearchField,
  ArchivedButton,
} from "../../reusable-components/table-search/TableSearch";
import {
  useGetAreasQuery,
  useToggleArchiveAreaMutation,
} from "../../features/api/areas/areasApi";
import ConfirmDialog from "../../reusable-components/confirm-dialog/ConfirmDialog";
import RowMenu from "../../reusable-components/row-menu/RowMenu";
import AreasModal from "./AreasModal";
import {
  getChipBg,
  getChipTextColor,
  getChipName,
  useChipColors,
  CHIP_SX,
} from "../../components/accountmenu/ChipColorPickerUtils";
import "./Areas.scss";

const Areas = () => {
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

  const { data, isFetching, error } = useGetAreasQuery({
    status: currentStatus,
    search: debouncedSearch,
    sorts: sortBy,
    page,
    per_page: rowsPerPage,
  });
  const [toggleArchiveArea, { isLoading: isArchiving }] =
    useToggleArchiveAreaMutation();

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
  } = useArchiveRestore(toggleArchiveArea, "Area", {
    onArchived: resetAfterArchive,
    onRestored: resetAfterRestore,
  });

  const is404 = error?.status === 404;
  const tableData = is404 ? [] : (data?.data?.data ?? []);
  const total = is404 ? 0 : (data?.data?.total ?? 0);

  const getAreaHeadName = (areaHead) => {
    if (!areaHead) return "-";
    const parts = [
      areaHead.first_name,
      areaHead.middle_name,
      areaHead.last_name,
      areaHead.suffix,
    ].filter(Boolean);
    return parts.length ? parts.join(" ") : "-";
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

  const columns = [
    { key: "code", label: "Code", sortable: true },
    { key: "name", label: "Name", sortable: true },
    {
      key: "area_head",
      label: "Area Head",
      sortable: false,
      render: (val) => getAreaHeadName(val),
    },
    {
      key: "is_archived",
      label: "Status",
      sortable: false,
      // Some list APIs leave is_archived out, so fall back to the list being shown
      render: (val) => renderStatusChip(val ?? showArchived),
    },
  ];

  return (
    <>
      <PageContainer
        className="page-container--wrap-actions"
        title="Areas"
        titleIcon={<MapIcon />}
        isEmpty={!isFetching && (tableData.length === 0 || is404)}
        titleAction={
          <UniversalButton
            label="Add Area"
            tooltip="Click this button to add a new area"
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
              placeholder="Search areas..."
            />
            {/* TODO: enable when the backend has an import API for areas */}
            <div className="page-container__actions-end">
              <UniversalButton
                label="Import"
                tooltip="Import is not available yet"
                icon={<FileUploadOutlinedIcon />}
                disabled
              />
            </div>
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

      <AreasModal
        open={modalOpen}
        onClose={handleClose}
        selectedId={selectedId}
      />

      <ConfirmDialog
        open={confirmOpen}
        onClose={closeArchive}
        onConfirm={handleConfirmArchive}
        isLoading={isArchiving}
        title="Archive Area"
        message={`Are you sure you want to archive "${toArchive?.name}"? This action will set the area as inactive.`}
      />

      <ConfirmDialog
        open={restoreConfirmOpen}
        onClose={closeRestore}
        onConfirm={handleConfirmRestore}
        isLoading={isArchiving}
        title="Restore Area"
        message={`Are you sure you want to restore "${toRestore?.name}"? This will set it back to active.`}
      />
    </>
  );
};

export default Areas;
