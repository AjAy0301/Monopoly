// Bundle the same client and assets into a single double-clickable file for local games.
import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'

const result = await build({
  stdin: {
    contents: `
    import {createRoot} from 'react-dom/client'
    import Page from './src/app/page.tsx'
    import '@fontsource-variable/outfit'
    import './src/app/style.css'
    createRoot(document.getElementById('app')).render(<Page/>)
  `,
    loader: 'tsx',
    resolveDir: process.cwd(),
  },
  define: { 'process.env.NODE_ENV': '"production"' },
  jsx: 'automatic',
  bundle: true,
  minify: true,
  write: false,
  outdir: 'dist',
  loader: { '.woff2': 'dataurl', '.webp': 'dataurl' },
  plugins: [
    {
      name: 'public-assets',
      setup(builder) {
        builder.onResolve({ filter: /^\/[^/]+\.webp$/ }, ({ path }) => ({
          path: process.cwd() + '/public' + path,
        }))
      },
    },
  ],
})
const css = result.outputFiles.find((f) => f.path.endsWith('.css')).text
const js = result.outputFiles.find((f) => f.path.endsWith('.js')).text
const icon = (await readFile('src/app/icon.svg')).toString('base64')
await mkdir('dist', { recursive: true })
await writeFile(
  'dist/Vyapaar Empire.html',
  `<!doctype html><html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vyapaar Empire · Metro India</title>
<link rel="icon" href="data:image/svg+xml;base64,${icon}"><style>${css}</style></head>
<body><div id="app"></div><script>${js.replaceAll('</script', '<\\/script')}</script></body></html>`,
)
