// Dev-only. Run: node tools/render-stills/server.js  then open http://localhost:5199
// Add ?only=clubs for one picture, or ?only=props for the small floating objects.
// Renders the 3D objects in the browser and saves them to wwwroot/img as WebP.
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../../src/Grownd.Web/wwwroot');
const types = { '.js': 'text/javascript', '.html': 'text/html', '.webp': 'image/webp', '.css': 'text/css', '.woff2': 'font/woff2' };
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x').pathname;
  if (req.method === 'POST' && /^\/save\/(props\/)?[a-z-]+$/.test(url)) {
    const out = fs.createWriteStream(path.join(root, 'img', url.slice(6) + '.webp'));
    req.pipe(out).on('finish', () => res.end('saved'));
    return;
  }
  const local = { '/': 'index.html', '/props.js': 'props.js' }[url];
  const file = local ? path.join(__dirname, local) : path.join(root, path.normalize(url));
  if (!file.startsWith(root) && !local) return res.writeHead(403).end();
  fs.readFile(file, (err, data) => err ? res.writeHead(404).end() :
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data));
}).listen(5199, '127.0.0.1');
