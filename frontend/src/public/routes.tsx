import "../styles/brutal.css"; // before the pages, so that their own rules can adjust it
import type { RouteObject } from "react-router";
import { ConfirmPage } from "./pages/ConfirmPage";
import { ForgotPage } from "./pages/ForgotPage";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { PasswordPage } from "./pages/PasswordPage";
import { SignupPage } from "./pages/SignupPage";
import { TestInboxPage } from "./pages/TestInboxPage";
import { PublicLayout } from "./PublicLayout";
import { Crashed } from "../components/Crashed";

export const publicRoutes: RouteObject[] = [
  {
    element: <PublicLayout />,
    errorElement: <Crashed />,
    children: [
      { path: "/", element: <LandingPage /> },
      { path: "/signup", element: <SignupPage /> },
      { path: "/confirm", element: <ConfirmPage /> },
      { path: "/login", element: <LoginPage /> },
      { path: "/forgot", element: <ForgotPage /> },
      { path: "/password", element: <PasswordPage /> },
      { path: "/test-inbox", element: <TestInboxPage /> },
    ],
  },
];
