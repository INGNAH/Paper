import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const files = new Set(['index.html', 'style.css', 'reader.js', 'book.js', 'world.js', 'actors.js',
  'vendor/three.module.js', 'vendor/three.core.js']);
const mime = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript'};
const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  const file = url.pathname.slice(1) || 'index.html';
  if (!files.has(file)) { response.writeHead(404).end(); return; }
  try {
    const data = await readFile(path.join(root, file));
    response.writeHead(200, {'Content-Type': mime[path.extname(file)] + '; charset=utf-8'}).end(data);
  } catch { response.writeHead(500).end(); }
});
server.listen(0, '127.0.0.1', () => {
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  console.log('The Great Plateau  |  6.2astra\n' + url + '\nClose this window to stop the preview.');
  if (process.argv.includes('--open') && process.platform === 'win32') execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url]);
});
