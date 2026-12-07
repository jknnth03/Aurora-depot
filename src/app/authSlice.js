import { createSlice } from "@reduxjs/toolkit";

const getAccessPermissions = (user) =>
  user?.role?.access_permission || user?.access_permission || [];

const toStateUser = (user) => ({
  ...user,
  access_permissions: getAccessPermissions(user),
  role_name: user?.role?.name || null,
});

// Restore the saved user on page refresh so permissions are not empty
const loadStoredUser = () => {
  try {
    const stored = JSON.parse(localStorage.getItem("user"));
    return stored ? toStateUser(stored) : null;
  } catch {
    return null;
  }
};

const storedToken = localStorage.getItem("token");

const initialState = {
  user: storedToken ? loadStoredUser() : null,
  token: storedToken,
  isAuthenticated: Boolean(storedToken),
  isLoggingOut: false,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setCredentials: (state, action) => {
      const { user, token } = action.payload;
      state.user = toStateUser(user);
      state.token = token;
      state.isAuthenticated = true;
      state.isLoggingOut = false;
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));
    },
    updateUser: (state, action) => {
      if (state.user) {
        state.user = {
          ...state.user,
          ...action.payload,
          access_permissions: action.payload.role
            ? getAccessPermissions(action.payload)
            : state.user.access_permissions,
        };
      }
    },
    clearCredentials: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.isLoggingOut = false;
    },
    setLoggingOut: (state, action) => {
      state.isLoggingOut = action.payload;
    },
  },
});

export const { setCredentials, clearCredentials, updateUser, setLoggingOut } =
  authSlice.actions;
export default authSlice.reducer;

export const selectCurrentUser = (state) => state.auth.user;
export const selectCurrentToken = (state) => state.auth.token;
export const selectIsAuthenticated = (state) => state.auth.isAuthenticated;
export const selectIsLoggingOut = (state) => state.auth.isLoggingOut;
export const selectUserPermissions = (state) =>
  state.auth?.user?.access_permissions || [];
export const selectHasPermission = (permission) => (state) =>
  (state.auth?.user?.access_permissions || []).some(
    (p) => p === permission || p.startsWith(`${permission}.`),
  );
