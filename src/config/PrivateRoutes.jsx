// import { useEffect } from "react";
import Layout from "../components/layout/Layout.jsx";
import { Outlet, Navigate, useLocation, useMatches } from "react-router";
import { useSelector } from "react-redux";
import { selectCurrentToken, selectCurrentUser } from "../app/authSlice.js";
import { extractUserPermissions, hasPermission } from "../utils/permissions.js";
import NoAccess from "../pages/no-access/NoAccess.jsx";

// const ONE_RDF_URL =
//   import.meta.env.VITE_ONE_RDF_URL || "https://pretest-one.rdfmis.com/";

const PrivateRoutes = () => {
  const token = useSelector(selectCurrentToken);
  const user = useSelector(selectCurrentUser);
  const location = useLocation();
  const matches = useMatches();

  // useEffect(() => {
  //   if (!token) {
  //     window.location.href = ONE_RDF_URL;
  //   }
  // }, [token]);

  // if (!token) return null;

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Same rule as the sidebar, so a hidden page can't be opened by its URL
  const permissions = extractUserPermissions(user);
  const canOpen = matches.every((match) =>
    hasPermission(permissions, match.handle?.permission),
  );

  return <Layout>{canOpen ? <Outlet /> : <NoAccess />}</Layout>;
};

export default PrivateRoutes;
