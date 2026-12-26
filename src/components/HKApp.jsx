import { useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import AppNavBar from "./nav/AppNavBar";
import Footer from "./nav/Footer";
import { DataProvider } from "./DataContext";
import { SavedProvider } from "./SavedCompositeContext";

export default function HKApp() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <DataProvider>
      <SavedProvider>
        <AppNavBar />
        <main style={{ padding: "1rem" }}>
          <Outlet />
        </main>
        <Footer />
      </SavedProvider>
    </DataProvider>
  );
}
