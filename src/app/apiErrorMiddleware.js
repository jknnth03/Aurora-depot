import { isRejectedWithValue } from "@reduxjs/toolkit";
import { clearCredentials } from "./authSlice";

// Expired or revoked token. Other 401s (wrong login, invalid One RDF API key)
// have a different message and must not log the user out.
const isSessionExpired = (action) =>
  action.payload?.status === 401 &&
  action.payload?.data?.message === "Unauthenticated.";

export const apiErrorMiddleware = (store) => (next) => (action) => {
  if (isRejectedWithValue(action)) {
    const { enqueueSnackbar } = window.__snackbar__ || {};

    if (isSessionExpired(action)) {
      const { token, isLoggingOut } = store.getState().auth;
      // Several requests can fail at once; only the first one logs out
      if (token && !isLoggingOut) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        store.dispatch(clearCredentials());
        enqueueSnackbar?.("Your session has expired. Please log in again.", {
          variant: "warning",
        });
      }
      return next(action);
    }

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
