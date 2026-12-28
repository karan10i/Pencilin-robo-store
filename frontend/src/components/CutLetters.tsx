import type { CSSProperties } from "react";
import "./CutLetters.css";

/**
 * Words made of letters that were cut from magazines. Screen readers get the words as they are.
 * The CSS of its parent says how large they are (--letter-size).
 */
export function CutLetters({ text }: { text: string }) {
  const words = text.split(/\s+/).filter(Boolean);
  const longest = Math.max(...words.map((word) => [...word].length));
  const sizes = { "--letters": [...text].length, "--longest": longest } as CSSProperties;
  return (
    <span className="cut-letters" role="img" aria-label={text} style={sizes}>
      {words.map((word, i) => (
        <span key={i} className="cut-word">
          {[...word].map((letter, j) => (
            <span key={j}>{letter}</span>
          ))}
        </span>
      ))}
    </span>
  );
}
