// Jalankan: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'ucapan-'));
process.env.UCAPAN_FILE = path.join(folder, 'ucapan.txt');
const server = require('./server');

let asal;
test.before(() => new Promise((ok) => server.listen(0, () => { asal = `http://localhost:${server.address().port}`; ok(); })));
test.after(() => { server.close(); server.closeAllConnections(); fs.rmSync(folder, { recursive: true }); });

const kirim = (data) => fetch(`${asal}/api/ucapan`, { method: 'POST', body: typeof data === 'string' ? data : JSON.stringify(data) });
const daftar = async () => (await fetch(`${asal}/api/ucapan`)).json();

test('ucapan tersimpan ke txt, terbaru di atas, kehadiran tidak dipublikasikan', async () => {
  assert.deepEqual(await daftar(), []);
  assert.equal((await kirim({ nama: ' Budi ', ucapan: 'Baris 1\nBaris 2 <b>🙏</b>', hadir: true })).status, 201);
  assert.equal((await kirim({ nama: 'Sari', ucapan: 'Selamat', hadir: false })).status, 201);
  assert.deepEqual(await daftar(), [{ nama: 'Sari', ucapan: 'Selamat' }, { nama: 'Budi', ucapan: 'Baris 1\nBaris 2 <b>🙏</b>' }]);
  assert.equal(fs.readFileSync(process.env.UCAPAN_FILE, 'utf8').trim().split('\n').length, 2);
});

test('kiriman bersamaan tidak hilang, baris rusak dilewati', async () => {
  const awal = (await daftar()).length;
  await Promise.all(Array.from({ length: 30 }, (_, i) => kirim({ nama: `T${i}`, ucapan: 'x', hadir: true })));
  fs.appendFileSync(process.env.UCAPAN_FILE, 'baris rusak\n');
  assert.equal((await daftar()).length, awal + 30);
});

test('data tidak valid ditolak', async () => {
  for (const d of ['bukan json', 'null', { nama: '', ucapan: 'a', hadir: true }, { nama: 'a', ucapan: ' ', hadir: true }, { nama: 'a', ucapan: 'a' }, { nama: 'a'.repeat(101), ucapan: 'a', hadir: true }]) {
    assert.equal((await kirim(d)).status, 400);
  }
  assert.equal((await kirim({ nama: 'a', ucapan: 'a'.repeat(20_000), hadir: true })).status, 413);
});

test('berkas di luar public tidak bisa diakses, Range didukung', async () => {
  for (const u of ['/..%2fucapan.txt', '/..%5cserver.js', '/ucapan.txt', '/server.js', '/%00']) assert.equal((await fetch(asal + u)).status, 404);
  assert.equal((await fetch(`${asal}/%`)).status, 400);
  assert.equal((await fetch(`${asal}/?to=Budi`)).status, 200);
  const res = await fetch(`${asal}/assets/audio/music.mp3`, { headers: { Range: 'bytes=0-1' } });
  assert.equal(res.status, 206);
  assert.equal((await res.arrayBuffer()).byteLength, 2);
});
