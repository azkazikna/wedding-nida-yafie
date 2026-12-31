<?php
ini_set('display_errors', '0');

// ucapan.txt ada di luar folder publik supaya kehadiran tamu tidak bisa diunduh.
// Subdomain di dalam public_html: naik sampai ke atas public_html, bukan hanya satu tingkat
define('BERKAS', getenv('UCAPAN_FILE') ?: (strstr(__DIR__, DIRECTORY_SEPARATOR . 'public_html', true) ?: dirname(__DIR__)) . '/ucapan.txt');
const MAKS_BODY = 10000;

function kirim_json($kode, $data) {
    http_response_code($kode);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// ucapan.txt: satu ucapan per baris, format JSON
function baca_ucapan() {
    if (!file_exists(BERKAS)) return [];
    $baris = file(BERKAS);
    if ($baris === false) kirim_json(500, ['pesan' => 'Ucapan tidak bisa dibaca']);
    $hasil = [];
    foreach ($baris as $b) {
        // Baris yang rusak karena diedit manual dilewati, sisanya tetap tampil
        $d = json_decode($b, true);
        if (isset($d['nama'], $d['ucapan'])) $hasil[] = ['nama' => $d['nama'], 'ucapan' => $d['ucapan']];
    }
    return array_reverse($hasil);
}

function simpan_ucapan() {
    $isi = file_get_contents('php://input', false, null, 0, MAKS_BODY + 1);
    if (strlen($isi) > MAKS_BODY) kirim_json(413, ['pesan' => 'Ucapan terlalu panjang']);
    $d = json_decode($isi, true);
    if (!is_array($d)) kirim_json(400, ['pesan' => 'Data tidak valid']);
    $nama = is_string($d['nama'] ?? null) ? trim($d['nama']) : '';
    $ucapan = is_string($d['ucapan'] ?? null) ? trim($d['ucapan']) : '';
    if ($nama === '' || mb_strlen($nama, 'UTF-8') > 100 || $ucapan === '' || mb_strlen($ucapan, 'UTF-8') > 1000 || !is_bool($d['hadir'] ?? null)) {
        kirim_json(400, ['pesan' => 'Nama, ucapan, dan kehadiran wajib diisi']);
    }
    $baris = json_encode(['waktu' => gmdate('Y-m-d\TH:i:s.000\Z'), 'nama' => $nama, 'hadir' => $d['hadir'], 'ucapan' => $ucapan], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    // Baris baru di depan: ucapan terakhir tidak menempel bila berkas diedit manual tanpa Enter di akhir
    // shortcut: tanpa pembatas spam, tambahkan rate limit per IP bila tautan disebar luas
    if (file_put_contents(BERKAS, "\n" . $baris, FILE_APPEND | LOCK_EX) === false) kirim_json(500, ['pesan' => 'Ucapan gagal disimpan']);
    kirim_json(201, ['nama' => $nama, 'ucapan' => $ucapan]);
}

switch ($_SERVER['REQUEST_METHOD']) {
    case 'GET': kirim_json(200, baca_ucapan());
    case 'POST': simpan_ucapan();
    default: kirim_json(405, ['pesan' => 'Metode tidak didukung']);
}
