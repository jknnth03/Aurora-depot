import { useState } from "react";

/**
 * Archive / restore confirm-dialog state for list pages.
 * Failed requests are already shown by apiErrorMiddleware, so on failure
 * the dialog just stays open.
 *
 * @param {Function} toggleStatus  RTK mutation trigger that archives/restores by id
 * @param {string}   label         Entity name for the snackbar, e.g. "Area"
 * @param {Function} onArchived    Called after a successful archive
 * @param {Function} onRestored    Called after a successful restore
 */
const useArchiveRestore = (
  toggleStatus,
  label,
  { onArchived, onRestored } = {},
) => {
  const [toArchive, setToArchive] = useState(null);
  const [toRestore, setToRestore] = useState(null);

  const handleArchiveClick = (row) => setToArchive(row);
  const closeArchive = () => setToArchive(null);
  const handleConfirmArchive = async () => {
    try {
      await toggleStatus(toArchive.id).unwrap();
      window.__snackbar__?.enqueueSnackbar(`${label} archived successfully.`, {
        variant: "success",
      });
      setToArchive(null);
      onArchived?.();
    } catch (err) {
      console.error("Archive failed:", err);
    }
  };

  const handleRestoreClick = (row) => setToRestore(row);
  const closeRestore = () => setToRestore(null);
  const handleConfirmRestore = async () => {
    try {
      await toggleStatus(toRestore.id).unwrap();
      window.__snackbar__?.enqueueSnackbar(`${label} restored successfully.`, {
        variant: "success",
      });
      setToRestore(null);
      onRestored?.();
    } catch (err) {
      console.error("Restore failed:", err);
    }
  };

  return {
    toArchive,
    confirmOpen: Boolean(toArchive),
    handleArchiveClick,
    closeArchive,
    handleConfirmArchive,
    toRestore,
    restoreConfirmOpen: Boolean(toRestore),
    handleRestoreClick,
    closeRestore,
    handleConfirmRestore,
  };
};

export default useArchiveRestore;
