import { GoElsewhere } from "../components/GoElsewhere";
import { LoadError } from "../components/LoadError";
import { Loading } from "../components/Loading";
import { SessionWarning } from "../components/SessionWarning";
import { useMe, useSession } from "../stores/session";
import { ClientLayout } from "./ClientLayout";
import { UploadProvider } from "./UploadProvider";
import "./App.css";

/** The client area. Everything it shows, dialogs too, is inside the element that carries its look. */
export const App = () => (
  <div className="collage">
    <ForCustomers />
  </div>
);

/** When the session ends, `me` changes, and everything in here goes away. */
function ForCustomers() {
  const me = useMe();
  const { error, load } = useSession();

  if (!me) return <main className="starting">{error ? <LoadError message={error} onRetry={load} /> : <Loading />}</main>;
  if (me.role !== "customer") return <GoElsewhere me={me} />;
  return (
    <UploadProvider accept={me.accept} maxSize={me.max_upload}>
      <ClientLayout me={me} />
      <SessionWarning />
    </UploadProvider>
  );
}
