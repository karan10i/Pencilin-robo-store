import "./styles/reset.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { adminRoutes } from "./admin/routes";
import { clientRoutes } from "./client/routes";
import { publicRoutes } from "./public/routes";
import { watchActivity } from "./stores/activity";

watchActivity();

const router = createBrowserRouter([...publicRoutes, ...adminRoutes, ...clientRoutes]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
