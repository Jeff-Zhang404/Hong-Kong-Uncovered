import { useLocation } from "react-router-dom";
import { createContext, useContext, useEffect, useState } from "react";
import { Toast, ToastContainer } from "react-bootstrap";

const STORAGE_KEY = "savedItemsComposite";
const SavedContext = createContext(null);

function readSaved() {
  const values = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  if (!Array.isArray(values)) throw new Error("Invalid bookmarks");
  return new Set(values);
}

function loadBookmarks() {
  try {
    return { saved: readSaved(), error: false };
  } catch {
    return { saved: new Set(), error: true };
  }
}

export function SavedProvider({ children }) {
  const [{ saved, error }, setBookmarks] = useState(loadBookmarks);
  const [notification, setNotification] = useState(null);
  const { pathname } = useLocation();

  useEffect(() => {
    setNotification(null);
  }, [pathname]);

  useEffect(() => {
    function sync(event) {
      if (event.key === STORAGE_KEY || event.key === null) setBookmarks(loadBookmarks());
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function toggle(key) {
    try {
      // Use the latest list, including changes from other tabs.
      const next = readSaved();
      const removing = next.delete(key);
      if (!removing) next.add(key);
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
      setBookmarks({ saved: next, error: false });
      setNotification({
        message: removing ? "Removed from bookmarks." : "Saved to bookmarks.",
        variant: removing ? "secondary" : "success",
      });
    } catch {
      setNotification({ message: "Could not update bookmarks. Check browser storage.", variant: "danger" });
    }
  }

  return (
    <SavedContext.Provider value={{ saved, toggle }}>
      {error && <p role="alert" className="alert alert-warning">Could not read bookmarks. Check browser storage and reload.</p>}
      {children}
      <ToastContainer position="bottom-end" className="hk-toast p-3 position-fixed">
        <Toast key={notification?.message} show={Boolean(notification)} onClose={() => setNotification(null)}
          delay={2500} autohide bg={notification?.variant} role="status" aria-live="polite">
          <Toast.Body className="text-white d-flex align-items-center gap-3">
            <span className="me-auto">{notification?.message}</span>
            <button aria-label="Dismiss notification" className="btn-close btn-close-white"
              onClick={() => setNotification(null)} />
          </Toast.Body>
        </Toast>
      </ToastContainer>
    </SavedContext.Provider>
  );
}

export function useSavedComposite() {
  const context = useContext(SavedContext);
  if (!context) throw new Error("useSavedComposite must be inside SavedProvider");
  return context;
}
