import { readFile, writeFile } from 'node:fs/promises'

const dist = new URL('../dist/', import.meta.url)
const read = (path) => readFile(new URL(path, dist), 'utf8')
let page = await read('index.html')
const script = page.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/)
const style = page.match(/<link rel="stylesheet" crossorigin href="([^"]+)">/)
if (!script || !style) throw Error('Cannot locate the Vite entry script and stylesheet for inlining')
const js = await read(script[1])
if (js.includes('import.meta.url')) throw Error('Unexpected external asset in offline build')
const css = await read(style[1])
for (const [, url] of css.matchAll(/url\(\s*["']?([^"')]+)/gi)) {
  if (!url.startsWith('data:') && !url.startsWith('#')) throw Error('Unexpected external CSS asset: ' + url)
}
page = page
  .replace(script[0], '')
  .replace(style[0], () => '<style>' + css + '</style>')
  .replace(
    '</body>',
    () => '<script>' + js.replace(/<\/script/gi, (value) => '<\\/' + value.slice(2)) + '</script></body>',
  )
const packages = [
  'react',
  'react-dom',
  'scheduler',
  'world-atlas',
  'topojson-client',
  'lucide-react',
  'flag-icons',
  '@fontsource-variable/inter',
  'd3-array',
  'd3-color',
  'd3-dispatch',
  'd3-drag',
  'd3-ease',
  'd3-geo',
  'd3-interpolate',
  'd3-selection',
  'd3-timer',
  'd3-transition',
  'd3-zoom',
  'internmap',
]
const notices = await Promise.all(
  packages.map(async (name) => {
    const license = await readFile(new URL('../node_modules/' + name + '/LICENSE', import.meta.url), 'utf8')
    return name + '\n' + license
  }),
)
page = page.replace(
  '</body>',
  () =>
    '<template id="licenses">' +
    notices.join('\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
    '</template></body>',
)
await writeFile(new URL('index.html', dist), page)
