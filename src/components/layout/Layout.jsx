import { useState } from "react";
import Sidebar from "../sidebar/Sidebar";
import Appbar from "../appbar/Appbar";
import "./Layout.scss";
// import { useGetApprovalsStatusCountQuery } from "../../features/api/login/loginApiSlice";

const Layout = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // TODO: uncomment pag may backend na
  // const { data: approvalsStatusCount } = useGetApprovalsStatusCountQuery(
  //   undefined,
  //   { refetchOnMountOrArgChange: true }
  // );

  return (
    <div className="layout">
      <Sidebar
        open={sidebarOpen}
        mobileSidebarOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onToggleSidebar={() => setSidebarOpen((p) => !p)}
        onCloseSidebar={() => setSidebarOpen(false)}
        approvalsStatusCount={undefined}
      />

      <div className="layout__body">
        <Appbar
          open={sidebarOpen}
          setOpen={setSidebarOpen}
          isMobileSidebarOpen={mobileSidebarOpen}
          setMobileSidebarOpen={setMobileSidebarOpen}
        />

        <main className="layout__content">
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;
