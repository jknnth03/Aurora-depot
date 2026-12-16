export const showExportMessage = (message, variant = "warning") =>
  window.__snackbar__?.enqueueSnackbar(message, { variant });

// API errors already show a message (apiErrorMiddleware), except a 404 on a
// fetch, which means there is no data.
export const showExportError = (error, emptyMessage) => {
  if (error?.status === 404) {
    showExportMessage(emptyMessage);
  } else if (error?.status === undefined) {
    console.error("Export failed", error);
    showExportMessage("Export failed. Please try again.", "error");
  }
};
