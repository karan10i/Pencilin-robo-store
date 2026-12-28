import DOMPurify from "dompurify";
import { Marked } from "marked";
import { useMemo } from "react";
import { api } from "../api/client";
import type { Item } from "../api/types";
import { useLoad } from "../lib/useLoad";
import { Loading, Problem } from "./shared";
import { MAX_TEXT, TooBig } from "./TextViewer";
import "./MarkdownViewer.css";

// Notes can come from anyone, so only these tags stay. No tag here can load anything:
// pictures would tell a stranger's server that the note was opened.
const TAGS =
  "h1 h2 h3 h4 h5 h6 p a ul ol li blockquote pre code strong em b i u s del sup sub mark kbd br hr " +
  "table thead tbody tr th td details summary";
const ATTRIBUTES = ["href", "title", "align", "start", "colspan", "rowspan", "open"];

const marked = new Marked({
  renderer: {
    image: ({ text }) => `<em>[Picture${text ? `: ${escape(text)}` : ""}]</em>`,
    checkbox: ({ checked }) => (checked ? "☑ " : "☐ "),
  },
});

const purify = DOMPurify();
purify.addHook("afterSanitizeAttributes", (node) => {
  if (node.tagName !== "A") return;
  if (/^(https?:|mailto:|tel:)/i.test(node.getAttribute("href") ?? "")) {
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer");
  } else {
    node.removeAttribute("href"); // a link to another note, which has no address here
  }
});

function toSafeHtml(markdown: string): string {
  const html = marked.parse(markdown, { async: false });
  return purify.sanitize(html, {
    ALLOWED_TAGS: TAGS.split(" "),
    ALLOWED_ATTR: ATTRIBUTES,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
}

function escape(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
}

export function MarkdownViewer({ item }: { item: Item }) {
  if (item.size >= MAX_TEXT) return <TooBig />;
  return <Note item={item} />;
}

function Note({ item }: { item: Item }) {
  const { data, error } = useLoad(item.path, () => api.text(item.path));
  const html = useMemo(() => toSafeHtml(data ?? ""), [data]);
  if (error) return <Problem>{error}</Problem>;
  if (data === undefined) return <Loading>Loading the note…</Loading>;
  if (data.trim() === "") return <Problem>This note is empty.</Problem>;
  return (
    <div className="v-scroll" tabIndex={0} role="region" aria-label={item.name}>
      <article className="v-markdown" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
