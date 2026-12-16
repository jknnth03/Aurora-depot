// Shared by the sidebar (which items show) and PrivateRoutes (which pages open)
const KEY_ALIASES = {
  "score-grade": "score-grading",
};

const normalizeKey = (key) => {
  const base = String(key).split(".")[0].replace(/_/g, "-");
  return KEY_ALIASES[base] ?? base;
};

const toPermissionNames = (list) =>
  list.map((p) => (typeof p === "string" ? p : p?.name)).filter(Boolean);

export const extractUserPermissions = (user) => {
  if (Array.isArray(user?.role?.access_permission)) {
    return toPermissionNames(user.role.access_permission);
  }

  if (Array.isArray(user?.access_permission)) {
    return toPermissionNames(user.access_permission);
  }

  if (Array.isArray(user?.access_permissions)) {
    return toPermissionNames(user.access_permissions);
  }

  if (Array.isArray(user?.role?.permissions)) {
    return toPermissionNames(user.role.permissions);
  }

  return [];
};

export const hasPermission = (userPermissions, permissionKey) => {
  if (!permissionKey) return true;
  const moduleKey = normalizeKey(permissionKey);
  return userPermissions.some(
    (p) => p === permissionKey || normalizeKey(p) === moduleKey,
  );
};
