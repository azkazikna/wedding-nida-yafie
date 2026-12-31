const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const batasi = (n) => Math.min(1, Math.max(0, n));
const SVG = 'http://www.w3.org/2000/svg';
const kurangiGerak = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (document.documentElement.classList.contains('desktop')) tampilkanBingkai();
else mulai();

// Pindah antara tampilan ponsel dan bingkai desktop
if (window === top) matchMedia('(min-width: 768px)').addEventListener('change', () => location.reload());

function tampilkanBingkai() {
  const url = new URL(location.href);
  url.searchParams.set('embed', 'true');
  const meja = document.createElement('div');
  meja.className = 'meja';
  meja.innerHTML = '<div class="ponsel"><iframe title="Undangan Nida &amp; Yafie" allow="autoplay; clipboard-write; fullscreen"></iframe><img src="assets/img/mockup-white.webp" alt=""></div>';
  $('iframe', meja).src = url;
  document.body.replaceChildren(meja);
  const skala = () => { $('.ponsel').style.scale = Math.min(1, innerHeight * .9 / 850, innerWidth * .9 / 420.45); };
  addEventListener('resize', skala);
  skala();
}

function mulai() {
  // ?to=budi-santoso menjadi "Budi Santoso"
  const tamu = new URLSearchParams(location.search).get('to')?.replace(/[-_\s]+/g, ' ').trim();
  if (tamu) $('#tamu').textContent = tamu.slice(0, 60).replace(/(^|\s)\S/g, (h) => h.toUpperCase());

  history.scrollRestoration = 'manual';
  scrollTo(0, 0);

  $$('[data-bunga]').forEach(tanamBunga);
  siapkanMusik();
  siapkanGulir();
  siapkanGaleri();
  siapkanUcapan();
  $$('.salin').forEach((b) => b.addEventListener('click', () => salin(b)));

  $('#buka').addEventListener('click', () => {
    $('#pembuka').classList.add('tutup');
    document.body.classList.remove('terkunci');
    $('#musik').play().catch(() => {}); // diblokir browser: tamu bisa menekan tombol musik
    setTimeout(() => $('#pembuka').remove(), 2000);
  });
}

/* ---------- Bunga ---------- */
function tanamBunga(wadah) {
  const data = ANIMASI[wadah.dataset.bunga];
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${data.w} ${data.h}`);
  svg.setAttribute('aria-hidden', 'true');
  if (wadah.dataset.bunga === 'galeri') {
    svg.innerHTML = '<path transform="translate(20.52 8.52)" fill="none" stroke="#93495b" stroke-width="1.046" d="M0 146.094C0 65.408 65.356 0 145.977 0S291.954 65.408 291.954 146.094V376.954H0Z"/>';
  }
  const gerak = data.items.map((b) => {
    const img = document.createElementNS(SVG, 'image');
    for (const [k, v] of Object.entries({ href: `assets/flowers/${b.img}.webp`, x: -b.w / 2, y: -b.h / 2, width: b.w, height: b.h })) img.setAttribute(k, v);
    svg.append(img);
    const anim = img.animate(
      b.keys.map(([offset, x, y, r, opacity]) => ({ offset, opacity, transform: `translate(${x}px, ${y}px) rotate(${r}deg)`, easing: data.ease })),
      { duration: data.dur, iterations: Infinity });
    anim.pause();
    return anim;
  });
  wadah.append(svg);
  if (!kurangiGerak) new IntersectionObserver(([e]) => gerak.forEach((a) => (e.isIntersecting ? a.play() : a.pause()))).observe(wadah);
}

/* ---------- Musik ---------- */
function siapkanMusik() {
  const musik = $('#musik'), tombol = $('#tombol-audio'), judul = $('.judul-lagu span');
  let lanjut = false, tutup;
  musik.volume = .75;
  tombol.addEventListener('click', () => (musik.paused ? musik.play().catch(() => {}) : musik.pause()));
  musik.addEventListener('play', () => {
    $('img', tombol).src = 'assets/img/audio-play.svg';
    tombol.setAttribute('aria-label', 'Jeda musik');
    tombol.classList.add('lebar');
    clearTimeout(tutup);
    tutup = setTimeout(() => {
      const lebih = Math.max(0, judul.offsetWidth - judul.parentNode.offsetWidth);
      judul.animate({ transform: ['none', `translateX(${-lebih}px)`] }, { duration: lebih / 60 * 1000, fill: 'forwards' });
      tutup = setTimeout(() => tombol.classList.remove('lebar'), lebih / 60 * 1000 + 1000);
    }, 900);
  });
  musik.addEventListener('pause', () => {
    $('img', tombol).src = 'assets/img/audio-mute.svg';
    tombol.setAttribute('aria-label', 'Putar musik');
    tombol.classList.remove('lebar');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { lanjut = !musik.paused; musik.pause(); }
    else if (lanjut) musik.play().catch(() => {});
  });
}

/* ---------- Efek gulir ---------- */
function siapkanGulir() {
  const io = new IntersectionObserver((daftar) => daftar.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('tampil');
    io.unobserve(e.target);
  }));
  $$('.muncul').forEach((el) => io.observe(el));

  const cerita = $('.cerita'), titik = $('.titik'), mekar = $$('.mekar');
  const [garis1, garis2] = $$('.garis-tebal');
  let kotak1, kotak2;

  const gambarGaris = () => {
    const atas = cerita.getBoundingClientRect(), tengah = atas.width / 2, h = atas.height;
    const p1 = [[tengah, -28], [tengah, 0], [tengah, 20], [tengah, 82], [tengah, 83], [tengah - 10, 120]];
    $$('article', cerita).forEach((a, i, semua) => {
      const r = a.getBoundingClientRect(), y = r.top - atas.top;
      if (i < semua.length - 1) p1.push([32, y], [16, y + r.height / 2 + 20], [64, y + r.height + 90]);
      else p1.push([32, y + 12]);
    });
    const p2 = [p1.at(-1), [80, h - 40], [atas.width - 40, h - 80], [atas.width, h - 65]];
    $$('.garis-tipis').forEach((g, i) => g.setAttribute('d', kurva(i ? p2 : p1)));
    garis1.setAttribute('d', kurva(p1));
    garis2.setAttribute('d', kurva(p2));
    [garis1, garis2].forEach((g) => { g.style.strokeDasharray = g.getTotalLength(); });
    kotak1 = garis1.getBBox();
    kotak2 = garis2.getBBox();
    saatGulir();
  };

  const saatGulir = () => {
    const vh = innerHeight, atas = cerita.getBoundingClientRect().top;
    const halus = (p) => (p < .5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2);
    const k1 = halus(batasi((vh - atas - kotak1.y) / (kotak1.height + vh / 2)));
    const pjg1 = garis1.getTotalLength(), t = garis1.getPointAtLength(pjg1 * k1);
    garis1.style.strokeDashoffset = pjg1 * (1 - k1);
    titik.setAttribute('transform', `translate(${t.x - 10} ${t.y - 10})`);
    titik.style.visibility = scrollY ? 'visible' : 'hidden';

    const m2 = batasi((vh / 2 - atas - kotak2.y) / kotak2.height), pjg2 = garis2.getTotalLength();
    garis2.style.strokeDashoffset = pjg2 * (1 - halus(m2));
    mekar.forEach((b, i) => {
      const mulaiDi = .6 + i * .15, k = batasi((m2 - mulaiDi) / .1), p = garis2.getPointAtLength(pjg2 * mulaiDi), s = b.width.baseVal.value;
      b.style.opacity = k;
      b.setAttribute('transform', `translate(${p.x - s * k} ${p.y - s * k})`);
    });

    // Foto mempelai membesar memenuhi layar, teks berubah dari marun ke putih
    $$('.mempelai').forEach((el) => {
      const r = el.getBoundingClientRect(), p = (vh - r.top) / (vh + r.height);
      const buka = 1 - batasi((p - .37) / .12), w = batasi((p - .4) / .05);
      const sisi = el.classList.contains('wanita') ? [12.34, 29, 24, 10] : [12.34, 10, 24, 29];
      $('.foto img', el).style.clipPath = `inset(${sisi.map((n) => (n * buka).toFixed(3) + '%').join(' ')})`;
      el.style.setProperty('--warna', `rgb(${[147, 73, 91].map((c) => Math.round(c + (255 - c) * w))})`);
      el.style.setProperty('--terang', .5 + .5 * w);
    });
  };

  new ResizeObserver(gambarGaris).observe(cerita);
  let antre = false;
  addEventListener('scroll', () => {
    if (antre) return;
    antre = true;
    requestAnimationFrame(() => { antre = false; saatGulir(); });
  }, { passive: true });
}

// Kurva Bezier halus melewati semua titik
function kurva(titik, lengkung = 1.2) {
  let d = `M${titik[0]}C${titik[0]}`;
  for (let i = 1; i < titik.length - 1; i++) {
    const [[x0, y0], [x, y], [x2, y2]] = titik.slice(i - 1, i + 2);
    const r1 = Math.hypot(x - x0, y - y0), r2 = Math.hypot(x2 - x, y2 - y);
    const r3 = Math.hypot((x2 - x) / r2 + (x - x0) / r1, (y2 - y) / r2 + (y - y0) / r1);
    const tl = (r1 + r2) * lengkung * .25 / r3;
    const bobot = (r1 * 3 / (r1 + r2) + .5) / 4;
    const sumbu = (a0, a, a2) => {
      const m1 = a - (a - a0) * tl / r1, m2 = a + (a2 - a) * tl / r2, geser = a - (m1 + (m2 - m1) * bobot);
      return [m1 + geser, m2 + geser];
    };
    const [ax, bx] = sumbu(x0, x, x2), [ay, by] = sumbu(y0, y, y2);
    d += ` ${ax},${ay} ${x},${y} ${bx},${by}`;
  }
  return `${d} ${titik.at(-1)} ${titik.at(-1)}`;
}

/* ---------- Galeri ---------- */
function siapkanGaleri() {
  const galeri = $('#galeri'), kolase = $('.kolase');
  const atur = (buka) => {
    galeri.classList.toggle('terbuka', buka);
    kolase.tabIndex = buka ? 0 : -1;
    if (buka) galeri.scrollIntoView({ behavior: 'smooth' });
  };
  $('#buka-galeri').addEventListener('click', () => atur(true));
  $('#tutup-galeri').addEventListener('click', () => atur(false));
}

/* ---------- RSVP dan ucapan ---------- */
function siapkanUcapan() {
  const form = $('#form-rsvp'), kirim = $('[type=submit]', form), daftar = $('#daftar-ucapan'), gulir = $('#gulir');
  const cekGulir = () => { gulir.hidden = daftar.scrollHeight - daftar.scrollTop - daftar.clientHeight < 2; };
  const isi = () => {
    const d = new FormData(form);
    return { nama: (d.get('nama') || '').trim(), ucapan: (d.get('ucapan') || '').trim(), hadir: d.has('hadir') ? d.get('hadir') === 'true' : null };
  };

  const muat = async () => {
    try {
      const res = await fetch('ucapan.php');
      if (!res.ok) throw new Error(res.status);
      const semua = await res.json();
      daftar.replaceChildren(...semua.map(({ nama, ucapan }) => {
        const kartu = document.createElement('div'), b = document.createElement('b'), p = document.createElement('p');
        b.textContent = nama;
        p.textContent = ucapan;
        kartu.append(b, p);
        return kartu;
      }));
      if (!semua.length) daftar.textContent = 'Jadilah yang pertama mengirim ucapan.';
    } catch {
      daftar.textContent = 'Ucapan belum bisa dimuat. Coba muat ulang halaman.';
    }
    cekGulir();
  };

  form.addEventListener('input', () => {
    const { nama, ucapan, hadir } = isi(), area = form.elements.ucapan;
    kirim.disabled = !nama || !ucapan || hadir === null;
    area.style.height = 'auto';
    area.style.height = `${area.scrollHeight}px`;
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    kirim.disabled = true;
    kirim.textContent = 'Mengirim...';
    $('#galat').textContent = '';
    try {
      const res = await fetch('ucapan.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(isi()) });
      if (!res.ok) throw new Error(res.status);
      form.hidden = true;
      $('#terima-kasih').hidden = false;
      daftar.scrollTop = 0;
      await muat();
    } catch {
      $('#galat').textContent = 'Ucapan gagal dikirim. Periksa koneksi lalu coba lagi.';
      kirim.disabled = false;
    }
    kirim.textContent = 'Kirim';
  });

  daftar.addEventListener('scroll', cekGulir);
  gulir.addEventListener('click', () => daftar.scrollBy({ top: 200, behavior: 'smooth' }));
  muat();
}

async function salin(tombol) {
  try {
    await navigator.clipboard.writeText(tombol.dataset.salin);
  } catch {
    // navigator.clipboard hanya ada di HTTPS atau localhost
    const t = document.createElement('textarea');
    t.value = tombol.dataset.salin;
    document.body.append(t);
    t.select();
    const berhasil = document.execCommand('copy');
    t.remove();
    if (!berhasil) return;
  }
  tombol.textContent = 'Tersalin';
  tombol.classList.add('selesai');
}
