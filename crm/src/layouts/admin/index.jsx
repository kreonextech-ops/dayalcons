import React from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import Navbar from "components/navbar";
import Sidebar from "components/sidebar";
import Footer from "components/footer/Footer";

import routes from "routes.js";

export default function Admin(props) {
  const { ...rest } = props;
  const location = useLocation();
  const [open, setOpen] = React.useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1200 : true
  );
  const [currentRoute, setCurrentRoute] = React.useState("Main Dashboard");

  React.useEffect(() => {
    const handleResize = () => {
      window.innerWidth < 1200 ? setOpen(false) : setOpen(true);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);
  React.useEffect(() => {
    getActiveRoute(routes);
  }, [location.pathname]);

  const getActiveRoute = (routes) => {
    let activeRoute = "Main Dashboard";
    for (let i = 0; i < routes.length; i++) {
      if (
        window.location.href.indexOf(
          routes[i].layout + "/" + routes[i].path
        ) !== -1
      ) {
        setCurrentRoute(routes[i].name);
      }
    }
    return activeRoute;
  };

  const getActiveNavbar = (routes) => {
    let activeNavbar = false;
    for (let i = 0; i < routes.length; i++) {
      if (
        window.location.href.indexOf(routes[i].layout + routes[i].path) !== -1
      ) {
        return routes[i].secondary;
      }
    }
    return activeNavbar;
  };

  const getRoutes = (routes) => {
    return routes.map((prop, key) => {
      if (prop.layout === "/admin" || prop.layout === "/auth") {
        
        let hasPermission = false;
        const userStr = sessionStorage.getItem("dayal_user");
        const loggedInUser = userStr ? JSON.parse(userStr) : null;
        const isAdmin = loggedInUser?.role === 'Admin';
        const isCRO = loggedInUser?.role === 'CRO';
  
        if (isAdmin) {
          hasPermission = true;
        } else if (isCRO && prop.layout === "/admin") {
          const allowedForCRO = [
            "Dashboard",
            "Leads",
            "Clients",
            "Consultancy Services",
            "Construction Projects",
            "Tasks",
            "Follow Ups",
            "Assignment Workflow",
            "Client Logins",
            "Profile Settings"
          ];
          if (allowedForCRO.includes(prop.name)) hasPermission = true;
        } else if (prop.layout === "/admin") {
          const allowedForEmployees = [
            "Dashboard", 
            "Leads", 
            "Clients", 
            "Consultancy Services", 
            "Construction Projects", 
            "Tasks",
            "Follow Ups",
            "Assignment Workflow",
            "Profile Settings"
          ];
          if (allowedForEmployees.includes(prop.name)) {
            hasPermission = true;
          }
        }
  
        if (prop.layout === "/admin" && hasPermission) {
        return (
          <Route path={`/${prop.path}`} element={prop.component} key={key} />
        );
      } else if (prop.layout === "/admin") {
         return <Route path={`/${prop.path}`} element={<div className="p-10 text-center font-bold text-red-500">You do not have permission to access this module.</div>} key={key} />;
      } else {
        return null;
      }
      }
      return null;
    });
  };

  document.documentElement.dir = "ltr";
  return (
    <div className="flex h-full w-full">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      {/* Mobile Backdrop */}
      {open ? (
        <div 
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-300 xl:hidden"
          onClick={() => setOpen(false)}
        />
      ) : null}

      <div className="h-full w-full bg-lightPrimary dark:!bg-navy-900">
        <main
          className={`mx-[12px] h-full flex-none transition-all duration-200 md:pr-2 ${
            open ? "xl:ml-[313px]" : "xl:ml-0"
          }`}
        >
          <div className={`h-full mx-auto w-full transition-all duration-200 ${open ? "max-w-[1400px]" : "max-w-full px-2 md:px-4"}`}>
            <Navbar
              onOpenSidenav={() => setOpen((prev) => !prev)}
              isSidebarOpen={open}
              logoText={"Horizon UI Tailwind React"}
              brandText={currentRoute}
              secondary={getActiveNavbar(routes)}
              {...rest}
            />
            <div className="pt-5 mx-auto mb-auto h-full min-h-[84vh] p-2 md:pr-2">
              <Routes>
                {getRoutes(routes)}
                <Route
                  path="/"
                  element={<Navigate to={
                     // Find first permitted route
                     (() => {
                       const userStr = sessionStorage.getItem("dayal_user");
                       const loggedInUser = userStr ? JSON.parse(userStr) : null;
                       const isAdmin = loggedInUser?.role === 'Admin';
                       const isCRO = loggedInUser?.role === 'CRO';
                       if (isAdmin) return "/admin/default";
                       if (isCRO) return "/admin/clients";
                       
                       const allowed = ["Dashboard", "Leads", "Clients", "Consultancy Services", "Construction Projects", "Tasks", "Follow Ups", "Profile Settings"];
                       const firstMatch = routes.find(r => r.layout === "/admin" && allowed.includes(r.name));
                       return firstMatch ? `/admin/${firstMatch.path}` : "/admin/default";
                     })()
                  } replace />}
                />
              </Routes>
            </div>
            <div className="p-3">
              <Footer />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
