import "../styles/brutal.css"; // before the pages, so that their own rules can adjust it
import type { RouteObject } from "react-router";
import { Crashed } from "../components/Crashed";
import { AdminArea } from "./AdminArea";

export const adminRoutes: RouteObject[] = [{ path: "/admin", element: <AdminArea />, errorElement: <Crashed /> }];
