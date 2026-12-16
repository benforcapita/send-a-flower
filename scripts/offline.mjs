import { build } from "esbuild";
import { writeFile } from "node:fs/promises";
await build({
  stdin: {
    contents: `
    import {createRoot} from "react-dom/client";
    import View from "./app/view/page";
    import "@fontsource/caveat/400.css";
    import "@fontsource/dm-serif-display/400.css";
    import "@fontsource/dm-sans/400.css";
    import "./app/style.css";
    createRoot(document.getElementById("root")).render(<View/>);
  `,
    loader: "tsx",
    resolveDir: process.cwd(),
  },
  jsx: "automatic",
  define: { "process.env.NEXT_PUBLIC_FLOWER_DEMO": '"0"' },
  outfile: "offline/view.js",
  bundle: true,
  minify: true,
  loader: { ".woff2": "dataurl", ".woff": "dataurl" },
});
await writeFile(
  "offline/index.html",
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Send a Flower</title><link rel="stylesheet" href="view.css"><div id="root"></div><script src="view.js"></script>`,
);
