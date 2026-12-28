import { useTitle } from "../../lib/useTitle";
import { Closing } from "../sections/Closing";
import { Facts } from "../sections/Facts";
import { Hero } from "../sections/Hero";
import { Steps } from "../sections/Steps";

export function LandingPage() {
  useTitle("Pikauvent");
  return (
    <main>
      <Hero />
      <Facts />
      <Steps />
      <Closing />
    </main>
  );
}
