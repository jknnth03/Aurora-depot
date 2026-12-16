import { Link } from "react-router";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import "./NoAccess.scss";

const NoAccess = () => (
  <div className="no-access">
    <LockOutlinedIcon className="no-access__icon" />
    <h1 className="no-access__title">You don't have access to this page</h1>
    <p className="no-access__text">
      Ask your administrator if you need permission to open it.
    </p>
    <Link to="/" className="no-access__link">
      Back to Dashboard
    </Link>
  </div>
);

export default NoAccess;
