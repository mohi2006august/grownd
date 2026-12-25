// Dev-only. Run: node tools/render-stills/server.js  then open http://localhost:5199
// Draws the 3D artwork in the browser and saves it to wwwroot/img as WebP. See index.html for the options.
const http = require('http'), fs = require('fs'), path = require('path');
const here = __dirname, images = path.join(here, '../../src/Grownd.Web/wwwroot/img');
const types = { '.js': 'text/javascript', '.html': 'text/html', '.webp': 'image/webp', '.json': 'application/json' };
const inside = (root, url) => { const file = path.join(root, path.normalize(url)); return file.startsWith(root + path.sep) ? file : null; };
http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (req.method === 'POST') {
    const file = /^\/(save|drafts)\/([a-z0-9-]+\/)?[a-z0-9-]+\.(webp|json)$/.test(url) && (url.startsWith('/save/') ? inside(images, url.slice(6)) : inside(here, url));
    if (!file) return res.writeHead(400).end();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    return req.pipe(fs.createWriteStream(file)).on('finish', () => res.end('saved'));
  }
  const file = inside(here, url === '/' ? '/index.html' : url);
  if (!file) return res.writeHead(403).end();
  fs.readFile(file, (err, data) => err ? res.writeHead(404).end() :
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data));
}).listen(5199, '127.0.0.1');
