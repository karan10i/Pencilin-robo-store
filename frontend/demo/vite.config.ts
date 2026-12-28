// Builds the trial: the real pages with server/client.ts in place of src/api/client.ts, as
//   dist/index.html + dist/app.html   the bar, and the app in a frame below it (to publish)
//   dist/pikauvent-trial.html         both in one file, to open with a double click
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { ADMIN, CLIENT } from "./server/config.ts";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const code = JSON.stringify;

/** The api of the trial takes the place of the real one. Only the trial itself still sees the real one. */
const fakeServer: Plugin = {
  name: "trial-server",
  enforce: "pre",
  async resolveId(source, importer, options) {
    if (!source.endsWith("/api/client") || importer?.startsWith(here("."))) return;
    const found = await this.resolve(source, importer, { ...options, skipSelf: true });
    return found?.id === here("../src/api/client.ts") ? here("server/client.ts") : found;
  },
};

/** Puts what pdf.js loads by address into the page: its worker, character maps, fonts and decoders. */
const pdfFiles: Plugin = {
  name: "trial-pdf-files",
  enforce: "pre",
  load(id) {
    const [file, query] = id.split("?");
    if (query !== "url" || !file.includes("/pdfjs-dist/")) return;
    if (file.endsWith("worker.min.mjs")) {
      // As a plain script instead of a module, because Chrome starts no module worker in a sandboxed page
      // or in one opened from the disk.
      const worker = readFileSync(file, "utf8")
        .replaceAll("import.meta.url", "self.location.href")
        .replace(/export\{\w+\};?\s*$/, "");
      if (/\bimport\.meta|\bexport\{/.test(worker)) this.error("The worker of pdf.js has changed: see here.");
      return `export default URL.createObjectURL(new Blob([${code(worker)}], { type: "text/javascript" }));`;
    }
    const address = `trial:${file.split("/").pop()}`;
    return (
      `import { keepFile } from ${code(here("app/browser.ts"))};` +
      `export default keepFile(${code(address)}, ${code(readFileSync(file, "base64"))});`
    );
  },
};

/** Parts of jsPDF that the trial doesn't use: pictures of web pages. */
const unused: Plugin = {
  name: "trial-unused",
  enforce: "pre",
  resolveId: (source) => (/^(html2canvas|canvg)$/.test(source) ? "\0unused" : undefined),
  load: (id) => (id === "\0unused" ? "export default null;" : undefined),
};

/** Writes the script and the styles into app.html, and the bar beside it. */
const pages: Plugin = {
  name: "trial-pages",
  enforce: "post",
  generateBundle: {
    order: "post", // after Vite's own last changes to the script
    handler(_, bundle) {
      let html = "";
      let script = "";
      let style = "";
      for (const [name, file] of Object.entries(bundle)) {
        if (name === "app.html" && file.type === "asset") html = String(file.source);
        else if (file.type === "chunk") script += file.code;
        else if (name.endsWith(".css") && file.type === "asset") style += String(file.source);
        else this.error(`This would be a file of its own: ${name}`);
        delete bundle[name];
      }
      // Inside a page, these two would end the script or start a comment.
      script = script.replaceAll("</script", "<\\/script").replaceAll("<!--", "\\x3C!--");
      const app = html
        .replace(/<script type="module".*?<\/script>/s, "")
        .replace(/<link rel="stylesheet".*?>/s, () => `<style>${style}</style>`)
        .replace("</body>", () => `<script type="module">${script}</script></body>`);

      const signIn = ({ email, password }: typeof ADMIN) => `${email}<br />${password}`;
      const bar = readFileSync(here("bar/index.html"), "utf8")
        .replace("%ADMIN%", signIn(ADMIN))
        .replace("%CLIENT%", signIn(CLIENT));
      const inOne = bar.replace(' src="app.html"', "").replace(
        "<!-- app -->",
        () => `<script type="application/json" id="page">${code(app).replaceAll("<", "\\u003c")}</script>
    <script>document.getElementById("app").srcdoc = JSON.parse(document.getElementById("page").textContent);</script>`,
      );
      const emit = (fileName: string, source: string) => this.emitFile({ type: "asset", fileName, source });
      emit("app.html", app);
      emit("index.html", bar.replace("<!-- app -->", ""));
      emit("pikauvent-trial.html", inOne);
    },
  },
};

export default defineConfig({
  root: here("."),
  publicDir: false,
  plugins: [fakeServer, pdfFiles, unused, react(), pages],
  build: {
    outDir: here("dist"),
    emptyOutDir: true,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    chunkSizeWarningLimit: 20_000,
    modulePreload: false,
    cssCodeSplit: false,
    rolldownOptions: { input: here("app.html"), output: { codeSplitting: false } },
  },
});
