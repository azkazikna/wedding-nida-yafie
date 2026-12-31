const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PUBLIK = path.join(__dirname, 'public');
const BERKAS = process.env.UCAPAN_FILE || path.join(__dirname, 'ucapan.txt');
const MAKS_BODY = 10_000;
const TIPE = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp3': 'audio/mpeg',
};

const json = (res, kode, data) => {
  res.writeHead(kode, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
};

// ucapan.txt: satu ucapan per baris, format JSON
async function bacaUcapan() {
  const isi = await fs.promises.readFile(BERKAS, 'utf8').catch((e) => {
    if (e.code === 'ENOENT') return '';
    throw e;
  });
  return isi.split('\n').flatMap((baris) => {
    // Baris yang rusak karena diedit manual dilewati, sisanya tetap tampil
    try { const { nama, ucapan } = JSON.parse(baris); return [{ nama, ucapan }]; } catch { return []; }
  }).reverse();
}

async function simpanUcapan(req, res) {
  const potongan = [];
  let ukuran = 0;
  for await (const p of req) {
    ukuran += p.length;
    if (ukuran > MAKS_BODY) return json(res, 413, { pesan: 'Ucapan terlalu panjang' });
    potongan.push(p);
  }
  let data;
  try { data = JSON.parse(Buffer.concat(potongan).toString('utf8')); } catch { return json(res, 400, { pesan: 'Data tidak valid' }); }
  const nama = typeof data?.nama === 'string' ? data.nama.trim() : '';
  const ucapan = typeof data?.ucapan === 'string' ? data.ucapan.trim() : '';
  if (!nama || nama.length > 100 || !ucapan || ucapan.length > 1000 || typeof data.hadir !== 'boolean') {
    return json(res, 400, { pesan: 'Nama, ucapan, dan kehadiran wajib diisi' });
  }
  // shortcut: tanpa pembatas spam, tambahkan rate limit per IP bila tautan disebar luas
  await fs.promises.appendFile(BERKAS, JSON.stringify({ waktu: new Date().toISOString(), nama, hadir: data.hadir, ucapan }) + '\n');
  json(res, 201, { nama, ucapan });
}

async function kirimBerkas(req, res, url) {
  let lokasi;
  try { lokasi = path.join(PUBLIK, decodeURIComponent(url)); } catch { return json(res, 400, { pesan: 'URL tidak valid' }); }
  if (lokasi.endsWith(path.sep)) lokasi += 'index.html';
  if (!lokasi.startsWith(PUBLIK + path.sep) || lokasi.includes('\0')) return json(res, 404, { pesan: 'Tidak ditemukan' });
  const info = await fs.promises.stat(lokasi).catch(() => null);
  if (!info?.isFile()) return json(res, 404, { pesan: 'Tidak ditemukan' });

  const kepala = {
    'Content-Type': TIPE[path.extname(lokasi).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': url.startsWith('/assets/') ? 'public, max-age=86400' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
  };
  // Safari iOS menolak memutar audio tanpa dukungan Range
  const r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  const awal = r ? Number(r[1]) : 0;
  const akhir = r && r[2] ? Math.min(Number(r[2]), info.size - 1) : info.size - 1;
  if (r && awal > akhir) {
    res.writeHead(416, { 'Content-Range': `bytes */${info.size}` });
    return res.end();
  }
  if (r) kepala['Content-Range'] = `bytes ${awal}-${akhir}/${info.size}`;
  kepala['Content-Length'] = info.size ? akhir - awal + 1 : 0;
  res.writeHead(r ? 206 : 200, kepala);
  if (req.method === 'HEAD' || !info.size) return res.end();
  fs.createReadStream(lokasi, { start: awal, end: akhir }).on('error', () => res.destroy()).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  try {
    if (url === '/api/ucapan' && req.method === 'GET') return json(res, 200, await bacaUcapan());
    if (url === '/api/ucapan' && req.method === 'POST') return await simpanUcapan(req, res);
    if (req.method === 'GET' || req.method === 'HEAD') return await kirimBerkas(req, res, url);
    json(res, 405, { pesan: 'Metode tidak didukung' });
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, 500, { pesan: 'Terjadi kesalahan di server' });
  }
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  server.listen(port, () => console.log(`Undangan: http://localhost:${port}/?to=Nama-Tamu`));
}

module.exports = server;
