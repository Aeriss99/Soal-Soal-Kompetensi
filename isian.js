/* Mode tes isian: semua soal dalam satu halaman, jawaban diketik (bukan pilihan ganda),
   dikirim sekali, lalu dinilai otomatis dan ditampilkan penjelasan langkah demi langkah. */
(function () {
  "use strict";

  var LULUS = 80;
  var app, bank, st;

  function load(k) { try { return JSON.parse(localStorage.getItem("bs:" + k)); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem("bs:" + k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // Semua nilai yang mungkin dimaksud dari teks jawaban. Titik dan koma bisa berarti ribuan atau desimal.
  function nilai(teks) {
    var t = String(teks || "").replace(/(\d)\s+(?=\d{3}(\D|$))/g, "$1");
    var m = t.match(/-?\d+(?:[.,]\d+)*/);
    if (!m) return [];
    var s = m[0], hasil = [];
    if (/^-?\d+$/.test(s)) return [Number(s)];
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) hasil.push(Number(s.replace(/\./g, "").replace(",", ".")));
    if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) hasil.push(Number(s.replace(/,/g, "")));
    if (/^-?\d+[.,]\d+$/.test(s)) hasil.push(Number(s.replace(",", ".")));
    return hasil;
  }
  function cocok(teks, a) { return nilai(teks).some(function (v) { return Math.abs(v - a) < 1e-9; }); }

  function angka(a) {
    var p = String(a).split(".");
    return p[0].replace(/\B(?=(\d{3})+$)/g, ".") + (p[1] ? "," + p[1] : "");
  }
  function fmt(it, v) { return it.sat === "Rp" ? "Rp " + angka(v) : angka(v) + (it.sat ? " " + it.sat : ""); }
  function kunci(it) { return fmt(it, it.a); }
  function acak(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function adaPg() { return st.paket.items.every(function (it) { return it.pg && it.pg.length; }); }
  function pgArtikel(it) {
    var s = st.pg.j[it.n];
    if (!s || !s.urut) { s = st.pg.j[it.n] = { urut: acak([it.a].concat(it.pg)) }; }
    var dipilih = s.pilih != null, ok = dipilih && s.urut[s.pilih] === it.a;
    var h = '<article class="q" id="pg' + it.n + '"><div class="qh"><span class="num">' + it.n + '.</span><div class="qbody">' +
      (it.tanda ? '<span class="is-tanda ' + esc(it.tanda.jenis) + '">' + esc(it.tanda.teks) + "</span>" : "") +
      '<p class="qt">' + esc(it.q) + '</p><div class="pg-ops">';
    s.urut.forEach(function (v, k) {
      var c = !dipilih ? "" : v === it.a ? " ok" : k === s.pilih ? " no" : " redup";
      h += '<button type="button" class="pg-op' + c + '" data-pg="' + it.n + '" data-k="' + k + '"' + (dipilih ? " disabled" : "") + ">" +
        '<span class="pg-huruf">' + "ABCD".charAt(k) + "</span>" + esc(fmt(it, v)) + "</button>";
    });
    h += "</div>";
    if (dipilih) {
      h += '<div class="qz-umpan ' + (ok ? "ok" : "no") + '"><b>' + (ok ? "✓ Benar!" : "✕ Salah. Jawaban yang benar: " + esc(kunci(it))) + "</b>" +
        '<p class="is-singkat">Cara hitung: ' + esc(it.singkat || it.langkah.join(" ")) + "</p>" +
        (ok ? "" : '<button type="button" class="btn pg-lagi" data-act="pg-lagi" data-n="' + it.n + '">Coba lagi</button>') + "</div>";
    }
    return h + "</div></div></article>";
  }
  function pgSkor() {
    var f = st.pg.first, benar = 0, jawab = 0;
    st.paket.items.forEach(function (it) { if (f[it.n] != null) { jawab++; if (f[it.n]) benar++; } });
    return { benar: benar, jawab: jawab, tot: st.paket.items.length };
  }
  function penjelasan(it) {
    var lengkap = "<p>" + esc(it.ide) + "</p><b>Cara menghitung</b>" +
      (it.langkah.length > 1 ? "<ol>" + it.langkah.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ol>" : "<p>" + esc(it.langkah[0]) + "</p>") +
      (it.cepat ? '<p class="is-cepat"><b>' + (it.singkat ? "Cara cepat di kepala (kalau mau):" : "Cara cepat:") + "</b> " + esc(it.cepat) + "</p>" : "") +
      '<p class="is-ingat"><b>Ingat:</b> ' + esc(it.ingat) + "</p>";
    if (it.singkat) {
      return '<div class="qz-pjl is-pjl"><p class="is-singkat">' + esc(it.singkat) + "</p>" +
        '<details class="is-detail"><summary>Lihat langkah lengkap</summary>' + lengkap + "</details></div>";
    }
    return '<div class="qz-pjl is-pjl">' + lengkap + "</div>";
  }
  function kode() { return bank.key + ":" + st.paket.id; }

  function gambar() {
    if (st.mode === "pg" && !adaPg()) st.mode = "tes";
    var p = st.paket, belajar = st.mode === "belajar", pg = st.mode === "pg", tot = p.items.length, benar = 0;
    p.items.forEach(function (it) { if (cocok(st.isi[it.n], it.a)) benar++; });
    var h = '<a class="back" href="#/">← Semua mata kuliah</a><h1>' + esc(bank.name) + "</h1>" +
      '<p class="sub">' + esc(p.desc) + "</p>" +
      '<div class="bar">';
    if (bank.paket.length > 1) {
      h += '<div class="seg" role="group" aria-label="Paket soal">' + bank.paket.map(function (x) {
        return '<button type="button" data-paket="' + x.id + '" aria-pressed="' + (x === p) + '">' + esc(x.title) + "</button>";
      }).join("") + "</div>";
    }
    h += '<div class="seg" role="group" aria-label="Mode">' +
      '<button type="button" data-mode="tes" aria-pressed="' + (st.mode === "tes") + '">Tes</button>' +
      (adaPg() ? '<button type="button" data-mode="pg" aria-pressed="' + pg + '">PG</button>' : "") +
      '<button type="button" data-mode="belajar" aria-pressed="' + belajar + '">Lihat jawaban</button></div>' +
      '<div class="stat"><span id="is-isi"></span>' + (st.mode === "tes" && !st.kirim ? '<span class="is-tm-box" id="is-tm-box"></span>' : "") + "</div></div>";
    if (st.mode === "tes" && st.tm && st.tm.habis) {
      h += '<section class="es-card is-tm-habis" role="alert"><b>⏰ Waktu habis</b><p class="meta" style="margin:6px 0 0">Terisi ' + hitungTerisi() + " dari " + tot + " soal. Jawaban dikunci, tapi tombol Cek tetap bisa dipakai. Tekan Matikan di atas untuk lanjut mengerjakan.</p></section>";
    }
    if (pg) {
      h += '<section class="es-card" id="pg-hasil"></section>';
    } else if (!belajar && st.kirim) {
      var skor = Math.round(benar / tot * 100), lulus = skor >= LULUS;
      h += '<section class="qz-card qz-hasil" role="status"><div class="qz-ikon ' + (lulus ? "ok" : "no") + '" aria-hidden="true">' + (lulus ? "✓" : "✕") + "</div>" +
        '<h2 style="margin:10px 0 0">' + (lulus ? "Lulus!" : "Belum lulus") + '</h2><p class="qz-skor">' + skor + "</p>" +
        '<p class="meta">Benar ' + benar + " dari " + tot + " soal · batas lulus latihan " + LULUS + "</p>" + waktuHtml() +
        '<div class="qz-row" style="justify-content:center;margin-top:16px"><button type="button" class="btn" data-act="ulang">Ulangi tes</button></div></section>';
    }
    (bank.panduan || []).forEach(function (c) {
      h += '<section class="es-card"><b>' + esc(c.judul) + '</b><ul class="hr-poin">' + c.poin.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></section>";
    });
    p.items.forEach(function (it) {
      if (pg) { h += pgArtikel(it); return; }
      var v = st.isi[it.n] || "", ok = cocok(v, it.a);
      h += '<article class="q"><div class="qh"><span class="num">' + it.n + '.</span><div class="qbody">' + (it.tanda ? '<span class="is-tanda ' + esc(it.tanda.jenis) + '">' + esc(it.tanda.teks) + "</span>" : "") + '<label class="qt" for="is' + it.n + '">' + esc(it.q) + "</label>";
      if (!belajar) {
        h += '<div class="is-baris"><input class="is-in' + (st.kirim ? (ok ? " ok" : " no") : "") + '" id="is' + it.n + '" data-n="' + it.n + '" type="text" inputmode="decimal" autocomplete="off" placeholder="Isi angka saja" value="' + esc(v) + '"' + (st.kirim || (st.tm && st.tm.habis) ? " readonly" : "") + ">" +
          (st.kirim ? "" : '<button type="button" class="is-cek" data-cek="' + it.n + '">Cek</button><span class="is-hasil" id="ih' + it.n + '" role="status"></span>') + "</div>";
      }
      if (belajar || st.kirim) {
        h += '<div class="qz-umpan ' + (belajar ? "kunci" : ok ? "ok" : "no") + '"><b>' +
          (belajar ? "" : ok ? "✓ Benar. " : v.trim() ? "✕ Kurang tepat. " : "✕ Belum dijawab. ") + "Jawaban: " + esc(angka(it.a)) + "</b>" +
          penjelasan(it) + "</div>";
      }
      h += "</div></div></article>";
    });
    if (pg) h += '<button type="button" class="btn qz-next" data-act="pg-ulang">Ulangi semua</button>';
    else if (!belajar && !st.kirim) h += '<div class="is-aksi"><button type="button" class="btn qz-next" data-act="kirim">Kirim jawaban</button><button type="button" class="btn ghost qz-next" data-act="reset-isi">Reset progress</button></div>';
    app.innerHTML = h;
    hitungIsi();
  }

  var DURASI = 15 * 60 * 1000, detak = null;
  function hitungTerisi() { var n = 0; st.paket.items.forEach(function (it) { if ((st.isi[it.n] || "").trim()) n++; }); return n; }
  function tmSisa() { var t = st.tm; return !t ? 0 : t.jalan ? Math.max(0, t.end - Date.now()) : t.sisa; }
  function tmSimpan() { save("timer:" + kode(), st.tm); }
  function tmGambar() {
    var box = app.querySelector("#is-tm-box");
    if (!box) return;
    var t = st.tm;
    if (!t) { box.innerHTML = '<button type="button" class="is-tm-btn" data-act="tm-mulai">⏱ Timer 15 menit</button>'; return; }
    var s = Math.ceil(tmSisa() / 1000), m = Math.floor(s / 60), d = s % 60;
    box.innerHTML = '<span class="is-tm' + (s <= 60 ? " mepet" : "") + (t.jalan ? "" : " jeda") + '" id="is-tm" aria-live="off">⏱ ' + m + ":" + (d < 10 ? "0" : "") + d + "</span>" +
      (t.habis ? "" : '<button type="button" class="is-tm-btn" data-act="tm-jeda">' + (t.jalan ? "Jeda" : "Lanjut") + "</button>") +
      '<button type="button" class="is-tm-btn" data-act="tm-off">Matikan</button>';
  }
  function tmDetak() {
    clearInterval(detak); detak = null;
    if (!st.tm || !st.tm.jalan) return;
    detak = setInterval(function () {
      if (!st.tm || !st.tm.jalan) { clearInterval(detak); detak = null; return; }
      if (tmSisa() <= 0) {
        st.tm.jalan = false; st.tm.sisa = 0; st.tm.habis = true; tmSimpan();
        clearInterval(detak); detak = null;
        try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (e) {}
        if (st.mode === "tes" && app.querySelector("#is-tm-box")) { gambar(); window.scrollTo(0, 0); }
        return;
      }
      var el = app.querySelector("#is-tm");
      if (el) tmGambar();
    }, 500);
  }
  function tmAksi(act) {
    if (act === "tm-mulai") { st.tm = { jalan: true, end: Date.now() + DURASI, sisa: DURASI }; st.mulai = Date.now(); simpan(); }
    else if (act === "tm-jeda") {
      if (st.tm.jalan) { st.tm.sisa = tmSisa(); st.tm.jalan = false; }
      else { st.tm.end = Date.now() + st.tm.sisa; st.tm.jalan = true; }
    } else if (act === "tm-off") {
      var habis = st.tm && st.tm.habis; st.tm = null; tmSimpan(); tmDetak();
      if (habis) gambar(); else tmGambar();
      return;
    }
    tmSimpan(); tmDetak(); tmGambar();
  }
  function hitungIsi() {
    if (st.mode === "pg") { pgStat(); return 0; }
    tmGambar();
    var el = app.querySelector("#is-isi"), n = 0, best = load("isian-terbaik:" + kode());
    st.paket.items.forEach(function (it) { if ((st.isi[it.n] || "").trim()) n++; });
    if (el) el.textContent = (st.mode === "tes" ? "Terisi " + n + " dari " : "") + st.paket.items.length + " soal" + (best != null ? " · nilai terbaik " + best : "");
    return n;
  }
  function pgStat() {
    var k = pgSkor(), el = app.querySelector("#is-isi"), box = app.querySelector("#pg-hasil");
    if (el) el.textContent = "Dijawab " + k.jawab + " dari " + k.tot + " soal";
    if (box) box.innerHTML = '<div class="pg-kepala"><b>Benar di percobaan pertama: ' + k.benar + " dari " + k.tot + "</b>" +
      (k.jawab ? '<button type="button" class="pg-reset" data-act="pg-ulang" aria-label="Reset semua jawaban PG">↺ Reset</button>' : "") + "</div>" +
      '<p class="meta" style="margin:6px 0 0">' + (k.jawab === k.tot ? "Semua soal sudah dijawab. Nilai " + Math.round(k.benar / k.tot * 100) + ". Tekan Ulangi semua untuk mulai lagi dengan urutan pilihan baru." : "Pilih satu jawaban. Kalau salah, jawaban yang benar langsung muncul dan bisa dicoba lagi.") + "</p>";
  }
  function cek(n) {
    var it = st.paket.items.filter(function (x) { return String(x.n) === n; })[0];
    var inp = app.querySelector("#is" + n), out = app.querySelector("#ih" + n), v = inp.value;
    inp.classList.remove("ok", "no"); out.className = "is-hasil";
    if (!v.trim()) { out.textContent = "Isi dulu"; return; }
    var ok = cocok(v, it.a);
    inp.classList.add(ok ? "ok" : "no"); out.classList.add(ok ? "ok" : "no");
    out.textContent = ok ? "✓ Benar" : "✕ Salah";
  }
  function pgSimpan() { save("pg:" + kode(), st.pg); }
  function simpan() { save("isian:" + kode(), { isi: st.isi, kirim: st.kirim, mulai: st.mulai, waktu: st.waktu }); }
  function durasi(ms) {
    var s = Math.max(0, Math.round(ms / 1000)), m = Math.floor(s / 60), d = s % 60;
    return (m ? m + " menit " : "") + (d || !m ? d + " detik" : "").trim();
  }
  function waktuHtml() {
    var w = st.waktu;
    if (!w || w.pakai == null) return "";
    return '<div class="is-waktu"><div><span>Waktu dipakai</span><b>' + durasi(w.pakai) + "</b></div>" +
      "<div><span>Sisa waktu</span><b>" + (w.sisa == null ? "Timer tidak dinyalakan" : w.habis ? "Habis" : durasi(w.sisa)) + "</b></div></div>";
  }
  function buka(id) {
    st.paket = bank.paket.filter(function (x) { return x.id === id; })[0] || bank.paket[0];
    var d = load("isian:" + kode()) || {};
    st.isi = d.isi || {}; st.kirim = !!d.kirim; st.mulai = d.mulai || null; st.waktu = d.waktu || null;
    st.pg = load("pg:" + kode()) || { j: {}, first: {} };
    st.tm = load("timer:" + kode());
    if (st.tm && st.tm.jalan && st.tm.end - Date.now() <= 0) { st.tm.jalan = false; st.tm.sisa = 0; st.tm.habis = true; }
    tmDetak();
  }

  function onClick(e) {
    var t = e.target.closest("[data-act],[data-paket],[data-mode],[data-pg],[data-cek]");
    if (!t) return;
    if (t.hasAttribute("data-cek")) { cek(t.getAttribute("data-cek")); return; }
    var act = t.getAttribute("data-act");
    if (act && act.indexOf("tm-") === 0) { tmAksi(act); return; }
    if (t.hasAttribute("data-pg") || act === "pg-lagi") {
      var n = t.getAttribute("data-pg") || t.getAttribute("data-n");
      var it = st.paket.items.filter(function (x) { return String(x.n) === n; })[0], s = st.pg.j[n];
      if (act === "pg-lagi") { s.pilih = null; s.urut = acak(s.urut); }
      else {
        s.pilih = +t.getAttribute("data-k");
        if (st.pg.first[n] == null) st.pg.first[n] = s.urut[s.pilih] === it.a;
      }
      pgSimpan();
      var art = app.querySelector("#pg" + n), tmp = document.createElement("div");
      tmp.innerHTML = pgArtikel(it); art.parentNode.replaceChild(tmp.firstChild, art);
      if (act === "pg-lagi") { var b0 = app.querySelector("#pg" + n + " .pg-op"); if (b0) b0.focus({ preventScroll: true }); }
      pgStat();
      return;
    }
    if (act === "pg-ulang") { st.pg = { j: {}, first: {} }; pgSimpan(); gambar(); window.scrollTo(0, 0); return; }
    if (t.hasAttribute("data-paket")) buka(t.getAttribute("data-paket"));
    else if (t.hasAttribute("data-mode")) st.mode = t.getAttribute("data-mode");
    else if (t.getAttribute("data-act") === "kirim") {
      var tot = st.paket.items.length, kosong = tot - hitungIsi();
      if (kosong && !window.confirm(kosong + " soal belum dijawab. Kirim sekarang?")) return;
      if (st.tm) {
        var sisa = tmSisa();
        st.waktu = { pakai: DURASI - sisa, sisa: sisa, habis: !!st.tm.habis };
        st.tm = null; tmSimpan(); tmDetak();
      } else st.waktu = { pakai: st.mulai ? Date.now() - st.mulai : null, sisa: null };
      st.kirim = true; simpan();
      var benar = st.paket.items.filter(function (it) { return cocok(st.isi[it.n], it.a); }).length;
      var skor = Math.round(benar / tot * 100), best = load("isian-terbaik:" + kode());
      if (best == null || skor > best) save("isian-terbaik:" + kode(), skor);
    } else { st.isi = {}; st.kirim = false; st.mulai = null; st.waktu = null; simpan(); st.tm = null; tmSimpan(); tmDetak(); }
    gambar();
    window.scrollTo(0, 0);
  }

  window.renderIsian = function (appEl, b) {
    app = appEl; bank = b; st = { mode: "tes" };
    buka(bank.paket[0].id);
    document.title = bank.name + " · Bank Soal UT";
    app.onclick = onClick;
    app.onkeydown = function (e) {
      if (e.key === "Enter" && e.target.classList.contains("is-in") && !st.kirim && !e.target.readOnly) { e.preventDefault(); cek(e.target.getAttribute("data-n")); }
    };
    app.oninput = function (e) {
      if (!e.target.classList.contains("is-in")) return;
      var bersih = e.target.value.replace(/[^\d.,]/g, "");
      if (bersih !== e.target.value) e.target.value = bersih;
      var n = e.target.getAttribute("data-n"), out = app.querySelector("#ih" + n);
      e.target.classList.remove("ok", "no"); if (out) { out.textContent = ""; out.className = "is-hasil"; }
      st.isi[n] = e.target.value;
      if (!st.mulai && e.target.value) st.mulai = Date.now();
      simpan(); hitungIsi();
    };
    gambar();
  };
})();
