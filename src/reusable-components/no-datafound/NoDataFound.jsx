import { Suspense, lazy } from "react";
import "./NoDataFound.scss";

// The animation is heavy, so it is downloaded only when a list is empty.
const NoDataAnimation = lazy(() => import("./NoDataAnimation"));

const NoDataFound = () => (
  <div className="no-data">
    <div className="no-data__animation">
      <Suspense fallback={null}>
        <NoDataAnimation />
      </Suspense>
    </div>
  </div>
);

export default NoDataFound;
