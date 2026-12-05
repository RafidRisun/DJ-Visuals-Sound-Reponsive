import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const host = '127.0.0.1';
const port = Number(process.env.PORT ?? 5173);
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/spectral-blossom.png', ['spectral-blossom.png', 'image/png']],
  ...[
    'main.mjs', 'audio.mjs', 'branches.mjs', 'scenes.mjs', 'optical-scenes.mjs', 'scatter.mjs',
    'spectral-bloom.mjs', 'prismatic-vortex.mjs', 'light-scenes.mjs', 'scene-transition.mjs',
    'projection-editor.mjs', 'projection-mask.mjs',
  ].map(name => [
    '/' + name, [name, 'text/javascript; charset=utf-8'],
  ]),
]);

const server = createServer(async (request, response) => {
  const file = files.get((request.url ?? '/').split('?')[0]);
  if (!file) {
    response.writeHead(404).end();
    return;
  }
  try {
    const [name, mime] = file;
    const content = await readFile(new URL(name, import.meta.url));
    response.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' }).end(content);
  } catch (error) {
    console.error(error.message);
    response.writeHead(500).end();
  }
});

server.listen(port, host, () => {
  console.log('Disco Guitar Visualizer is running at http://' + host + ':' + server.address().port);
});
