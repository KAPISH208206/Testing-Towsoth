import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { RootErrorBoundary } from "./RootErrorBoundary";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <RootErrorBoundary>
    {/* v7_relativeSplatPath stays off: the /student/* app navigates with
        paths relative to its mount point, which that flag would change. */}
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: false }}>
      <App />
    </BrowserRouter>
  </RootErrorBoundary>
);
