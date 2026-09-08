import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { RootErrorBoundary } from "./RootErrorBoundary";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <RootErrorBoundary>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </RootErrorBoundary>
);
