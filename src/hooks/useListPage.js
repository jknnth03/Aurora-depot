import { useState } from "react";
import { useRememberQueryParams } from "./useRememberQueryParams";
import useDebounce from "./useDebounce";

/**
 * Shared state for list pages (table + add/view/edit modal).
 * Handles paging, sorting, search, the active/archived toggle and
 * which row the modal is showing.
 *
 * @param {string|null} initialSortBy     Starting sort column, e.g. "created_at"
 * @param {"asc"|"desc"} initialSortOrder Starting sort direction
 * @param {number} debounceMs             Delay before the search is sent
 */
const useListPage = ({
  initialSortBy = null,
  initialSortOrder = "asc",
  debounceMs = 500,
} = {}) => {
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState(initialSortBy);
  const [sortOrder, setSortOrder] = useState(initialSortOrder);
  const [queryParams, setQueryParams, , resetAfterArchive, resetAfterRestore] =
    useRememberQueryParams();
  const showArchived = queryParams.status === "inactive";
  const search = queryParams.search ?? "";
  const debouncedSearch = useDebounce(search, debounceMs);
  const currentStatus = showArchived ? "inactive" : "active";

  const [modalOpen, setModalOpen] = useState(false);
  // The row the modal is showing (null when adding a new one)
  const [selectedRow, setSelectedRow] = useState(null);
  const selectedId = selectedRow?.id ?? null;

  const handleSort = (key, order) => {
    setSortBy(key);
    setSortOrder(order);
    setPage(1);
  };
  const handleRowsPerPage = (val) => {
    setRowsPerPage(val);
    setPage(1);
  };
  const handleSearch = (val) => {
    setQueryParams({ search: val || null }, { retain: true });
    setPage(1);
  };
  // Switch between the active and archived lists
  const toggleArchived = () => {
    setQueryParams(
      { status: showArchived ? "active" : "inactive" },
      { retain: true },
    );
    setPage(1);
  };

  const handleAdd = () => {
    setSelectedRow(null);
    setModalOpen(true);
  };
  const handleRowClick = (row) => {
    setSelectedRow(row);
    setModalOpen(true);
  };
  const handleClose = () => {
    setModalOpen(false);
    setSelectedRow(null);
  };

  return {
    page,
    setPage,
    rowsPerPage,
    sortBy,
    sortOrder,
    queryParams,
    setQueryParams,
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
    selectedId,
    handleAdd,
    handleRowClick,
    handleClose,
  };
};

export default useListPage;
