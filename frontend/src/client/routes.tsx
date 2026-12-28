import "../styles/collage.css"; // before the pages, so that their own rules can adjust it
import { Navigate, type RouteObject } from "react-router";
import { features, manyKinds } from "../features";
import { App } from "./App";
import { AskPage } from "./pages/AskPage";
import { FilesPage } from "./pages/FilesPage";
import { KindPage } from "./pages/KindPage";
import { NotePage } from "./pages/NotePage";
import { PlanPage } from "./pages/PlanPage";
import { SearchPage } from "./pages/SearchPage";
import { SignOutPage } from "./pages/SignOutPage";
import { PageCrashed } from "./sections/PageCrashed";

const when = (on: boolean, ...routes: RouteObject[]) => (on ? routes : []);

export const clientRoutes: RouteObject[] = [
  {
    element: <App />,
    errorElement: (
      <div className="collage">
        <PageCrashed />
      </div>
    ),
    children: [
      {
        // A page that crashes is replaced on its own. The sidebar and running uploads stay.
        errorElement: <PageCrashed />,
        children: [
          { path: "/files/*", element: <FilesPage /> },
          ...when(features.photos, { path: "/photos", element: <KindPage key="photo" kind="photo" /> }),
          ...when(
            features.notes,
            { path: "/notes", element: <KindPage key="note" kind="note" /> },
            { path: "/note", element: <NotePage /> },
          ),
          ...when(features.audio, { path: "/audio", element: <KindPage key="audio" kind="audio" /> }),
          ...when(features.videos, { path: "/videos", element: <KindPage key="video" kind="video" /> }),
          ...when(manyKinds, { path: "/documents", element: <KindPage key="document" kind="document" /> }),
          ...when(features.ask, { path: "/ask", element: <AskPage /> }),
          { path: "/search", element: <SearchPage /> },
          { path: "/plan", element: <PlanPage /> },
          { path: "/sign-out", element: <SignOutPage /> },
          { path: "*", element: <Navigate to="/files/" replace /> },
        ],
      },
    ],
  },
];
