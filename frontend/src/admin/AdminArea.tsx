import { GoElsewhere } from "../components/GoElsewhere";
import { SessionWarning } from "../components/SessionWarning";
import { Text } from "../components/ui/Text";
import { useMe, useSession } from "../stores/session";
import { AdminPage } from "./pages/AdminPage";

/** Shows the dashboard to the admin. When the session ends, `me` changes and the dashboard goes away. */
export function AdminArea() {
  const me = useMe();
  const error = useSession((s) => s.error);

  if (me && me.role !== "admin") return <GoElsewhere me={me} />;
  return (
    <div className="brutal admin">
      {me ? (
        <AdminPage />
      ) : (
        <main>
          <Text role="status">{error ? `${error} Reload the page to try again.` : "Loading…"}</Text>
        </main>
      )}
      <SessionWarning />
    </div>
  );
}
