// Like src/main.tsx, with the same pages. The address bar belongs to the page around it, so the
// addresses of the pages stay in memory.
import "./browser"; // first
import "../../src/styles/reset.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { adminRoutes } from "../../src/admin/routes";
import { clientRoutes } from "../../src/client/routes";
import { publicRoutes } from "../../src/public/routes";
import { watchActivity } from "../../src/stores/activity";
import { connectBar } from "./bridge";
import "./pdfWorker";

watchActivity();

const router = createMemoryRouter([...publicRoutes, ...adminRoutes, ...clientRoutes]);
connectBar(async (page) => router.navigate(page));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
