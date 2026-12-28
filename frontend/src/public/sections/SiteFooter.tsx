import { Link } from "react-router";
import { Text } from "../../components/ui/Text";
import "./SiteFooter.css";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <Text>Pikauvent, a small document storage service from India.</Text>
      <nav aria-label="Footer">
        <Link to="/">Home</Link>
        <Link to="/signup">Ask for access</Link>
        <Link to="/login">Sign in</Link>
      </nav>
    </footer>
  );
}
