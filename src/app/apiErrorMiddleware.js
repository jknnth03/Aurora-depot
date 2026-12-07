import { isRejectedWithValue } from "@reduxjs/toolkit";

export const apiErrorMiddleware = () => (next) => (action) => {
  if (isRejectedWithValue(action)) {
    const { enqueueSnackbar } = window.__snackbar__ || {};
    if (!enqueueSnackbar) return next(action);

    const status = action.payload?.status;

    // The API answers 404 when a list or record has no data; pages already
    // show "No Data", so a fetch (query) 404 is not worth a warning.
    // A 404 from a save/archive (mutation) still shows.
    if (status === 404 && action.meta?.arg?.type === "query") {
      return next(action);
    }

    const errors = action.payload?.data?.errors;

    const message =
      errors?.[0]?.title ||
      errors?.[0]?.detail ||
      action.payload?.data?.message ||
      "Something went wrong.";

    const variant =
      status >= 500 ? "error" : status >= 400 ? "warning" : "error";

    enqueueSnackbar(message, { variant });
  }

  return next(action);
};
