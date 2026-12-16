import { build } from "esbuild";
import { writeFile } from "node:fs/promises";

const outdir = "send-a-flower";
await build({
  stdin: {
    contents: `
    import {createRoot} from "react-dom/client";
    import "./app/layout";
    import Create from "./app/page";
    import View from "./app/view/page";
    const root=createRoot(document.getElementById("root"));
    function render(){root.render(location.hash ? <View/> : <Create/>)}
    window.addEventListener("hashchange",render);
    render();
  `,
    loader: "tsx",
    resolveDir: process.cwd(),
  },
  jsx: "automatic",
  outfile: `${outdir}/demo.js`,
  bundle: true,
  minify: true,
  define: { "process.env.NEXT_PUBLIC_FLOWER_DEMO": '"1"' },
  loader: { ".woff2": "dataurl", ".woff": "dataurl" },
});
await writeFile(
  `${outdir}/index.html`,
  `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="referrer" content="no-referrer">
<title>Send a Flower</title><meta property="og:title" content="A bouquet for you">
<meta property="og:description" content="Open your 3D bouquet and personal note.">
<link rel="stylesheet" href="/demo.css"></head><body><div id="root"></div><script src="/demo.js"></script></body></html>`,
);
