import { Disc } from "../../components/Disc";
import { Sticker } from "../../components/Sticker";
import "./Pile.css";

/**
 * What lies around the page of the album: its wire binding on the left, and on the right the torn papers and
 * stickers of the pages below. In the order they lie on each other, the lowest first.
 */
export function Pile() {
  return (
    <div className="pile" aria-hidden="true">
      <div className="pile-paper pink" />
      <Sticker shape="flower" material="gel" className="pile-flower" />
      <div className="pile-paper cobalt" />
      <Disc />
      <div className="pile-paper lime" />
      <Sticker shape="star" material="chrome" className="pile-star" />
      <div className="pile-paper sheet" />
      <div className="binding" />
    </div>
  );
}
