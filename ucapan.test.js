// Jalankan: node --test (butuh perintah php)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'ucapan-'));
const BERKAS = path.join(folder, 'ucapan.txt');
// php -S melayani satu per satu, jadi dua server dipakai agar penulisan benar-benar bersamaan
const PORT = [38471, 38472];
let server;

const api = (i = 0) => `http://127.0.0.1:${PORT[i]}/ucapan.php`;
const kirim = (data, i) => fetch(api(i), { method: 'POST', body: typeof data === 'string' ? data : JSON.stringify(data) });
const daftar = async () => (await fetch(api())).json();

test.before(async () => {
  server = PORT.map((p) => spawn('php', ['-S', `127.0.0.1:${p}`, '-t', path.join(__dirname, 'public')], { env: { ...process.env, UCAPAN_FILE: BERKAS }, stdio: 'ignore' }));
  for (const i of PORT.keys()) {
    for (let n = 0; !(await fetch(api(i)).catch(() => null)); n++) {
      if (n > 50) throw new Error('php -S tidak mau jalan');
      await new Promise((ok) => setTimeout(ok, 100));
    }
  }
});
test.after(async () => {
  await Promise.all(server.map((s) => new Promise((ok) => { s.on('exit', ok); s.kill(); })));
  fs.rmSync(folder, { recursive: true });
});

test('ucapan tersimpan ke txt, terbaru di atas, kehadiran tidak dipublikasikan', async () => {
  assert.deepEqual(await daftar(), []);
  assert.equal((await kirim({ nama: ' Budi ', ucapan: 'Baris 1\nBaris 2 <b>🙏</b>', hadir: true })).status, 201);
  assert.equal((await kirim({ nama: 'Sari', ucapan: 'Selamat', hadir: false })).status, 201);
  assert.deepEqual(await daftar(), [{ nama: 'Sari', ucapan: 'Selamat' }, { nama: 'Budi', ucapan: 'Baris 1\nBaris 2 <b>🙏</b>' }]);
  const { waktu, ...isi } = JSON.parse(fs.readFileSync(BERKAS, 'utf8').trim().split('\n')[1]);
  assert.deepEqual(isi, { nama: 'Sari', hadir: false, ucapan: 'Selamat' });
  assert.ok(Math.abs(Date.now() - Date.parse(waktu)) < 10_000);
});

test('kiriman bersamaan tidak hilang, baris rusak dilewati', async () => {
  const awal = (await daftar()).length;
  fs.appendFileSync(BERKAS, '\nbaris rusak');
  await Promise.all(Array.from({ length: 60 }, (_, i) => kirim({ nama: `T${i}`, ucapan: 'x', hadir: true }, i % 2)));
  assert.equal((await daftar()).length, awal + 60);
});

test('data tidak valid ditolak', async () => {
  const sebelum = fs.readFileSync(BERKAS, 'utf8');
  for (const d of ['bukan json', 'null', '"teks"', { nama: '', ucapan: 'a', hadir: true }, { nama: ['a'], ucapan: 'a', hadir: true }, { nama: 'a', ucapan: ' ', hadir: true }, { nama: 'a', ucapan: 'a' }, { nama: 'a'.repeat(101), ucapan: 'a', hadir: true }]) {
    assert.equal((await kirim(d)).status, 400);
  }
  assert.equal((await kirim({ nama: 'a', ucapan: 'a'.repeat(20_000), hadir: true })).status, 413);
  assert.equal((await fetch(api(), { method: 'DELETE' })).status, 405);
  assert.equal(fs.readFileSync(BERKAS, 'utf8'), sebelum);
});

test('ucapan.txt dibaca dari luar public_html, juga untuk subdomain', () => {
  const { UCAPAN_FILE, ...env } = process.env;
  ['public_html', 'public_html/undangan', 'undangan.contoh.com'].forEach((situs, i) => {
    const akun = path.join(folder, `akun${i}`), php = path.join(akun, situs, 'ucapan.php');
    fs.mkdirSync(path.dirname(php), { recursive: true });
    fs.copyFileSync(path.join(__dirname, 'public', 'ucapan.php'), php);
    fs.writeFileSync(path.join(akun, 'ucapan.txt'), JSON.stringify({ nama: situs, ucapan: 'x' }));
    const kode = `$_SERVER['REQUEST_METHOD'] = 'GET'; require '${php.replaceAll('\\', '/')}';`;
    assert.deepEqual(JSON.parse(execFileSync('php', ['-r', kode], { env })), [{ nama: situs, ucapan: 'x' }]);
  });
});
