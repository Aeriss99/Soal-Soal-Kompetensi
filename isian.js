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
  function kunci(it) { return it.sat === "Rp" ? "Rp " + angka(it.a) : angka(it.a) + (it.sat ? " " + it.sat : ""); }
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
    var p = st.paket, belajar = st.mode === "belajar", tot = p.items.length, benar = 0;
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
      '<button type="button" data-mode="tes" aria-pressed="' + !belajar + '">Tes</button>' +
      '<button type="button" data-mode="belajar" aria-pressed="' + belajar + '">Lihat jawaban</button></div>' +
      '<div class="stat"><span id="is-isi"></span></div></div>';
    if (!belajar && st.kirim) {
      var skor = Math.round(benar / tot * 100), lulus = skor >= LULUS;
      h += '<section class="qz-card qz-hasil" role="status"><div class="qz-ikon ' + (lulus ? "ok" : "no") + '" aria-hidden="true">' + (lulus ? "✓" : "✕") + "</div>" +
        '<h2 style="margin:10px 0 0">' + (lulus ? "Lulus!" : "Belum lulus") + '</h2><p class="qz-skor">' + skor + "</p>" +
        '<p class="meta">Benar ' + benar + " dari " + tot + " soal · batas lulus latihan " + LULUS + "</p>" +
        '<div class="qz-row" style="justify-content:center;margin-top:16px"><button type="button" class="btn" data-act="ulang">Ulangi tes</button></div></section>';
    }
    (bank.panduan || []).forEach(function (c) {
      h += '<section class="es-card"><b>' + esc(c.judul) + '</b><ul class="hr-poin">' + c.poin.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></section>";
    });
    p.items.forEach(function (it) {
      var v = st.isi[it.n] || "", ok = cocok(v, it.a);
      h += '<article class="q"><div class="qh"><span class="num">' + it.n + '.</span><div class="qbody">' + (it.tanda ? '<span class="is-tanda ' + esc(it.tanda.jenis) + '">' + esc(it.tanda.teks) + "</span>" : "") + '<label class="qt" for="is' + it.n + '">' + esc(it.q) + "</label>";
      if (!belajar) {
        h += '<input class="is-in' + (st.kirim ? (ok ? " ok" : " no") : "") + '" id="is' + it.n + '" data-n="' + it.n + '" type="text" inputmode="text" autocomplete="off" placeholder="Jawaban Anda" value="' + esc(v) + '"' + (st.kirim ? " readonly" : "") + ">";
      }
      if (belajar || st.kirim) {
        h += '<div class="qz-umpan ' + (belajar ? "kunci" : ok ? "ok" : "no") + '"><b>' +
          (belajar ? "" : ok ? "✓ Benar. " : v.trim() ? "✕ Kurang tepat. " : "✕ Belum dijawab. ") + "Jawaban: " + esc(kunci(it)) + "</b>" +
          penjelasan(it) + "</div>";
      }
      h += "</div></div></article>";
    });
    if (!belajar && !st.kirim) h += '<button type="button" class="btn qz-next" data-act="kirim">Kirim jawaban</button>';
    app.innerHTML = h;
    hitungIsi();
  }

  function hitungIsi() {
    var el = app.querySelector("#is-isi"), n = 0, best = load("isian-terbaik:" + kode());
    st.paket.items.forEach(function (it) { if ((st.isi[it.n] || "").trim()) n++; });
    if (el) el.textContent = (st.mode === "tes" ? "Terisi " + n + " dari " : "") + st.paket.items.length + " soal" + (best != null ? " · nilai terbaik " + best : "");
    return n;
  }
  function simpan() { save("isian:" + kode(), { isi: st.isi, kirim: st.kirim }); }
  function buka(id) {
    st.paket = bank.paket.filter(function (x) { return x.id === id; })[0] || bank.paket[0];
    var d = load("isian:" + kode()) || {};
    st.isi = d.isi || {}; st.kirim = !!d.kirim;
  }

  function onClick(e) {
    var t = e.target.closest("[data-act],[data-paket],[data-mode]");
    if (!t) return;
    if (t.hasAttribute("data-paket")) buka(t.getAttribute("data-paket"));
    else if (t.hasAttribute("data-mode")) st.mode = t.getAttribute("data-mode");
    else if (t.getAttribute("data-act") === "kirim") {
      var tot = st.paket.items.length, kosong = tot - hitungIsi();
      if (kosong && !window.confirm(kosong + " soal belum dijawab. Kirim sekarang?")) return;
      st.kirim = true; simpan();
      var benar = st.paket.items.filter(function (it) { return cocok(st.isi[it.n], it.a); }).length;
      var skor = Math.round(benar / tot * 100), best = load("isian-terbaik:" + kode());
      if (best == null || skor > best) save("isian-terbaik:" + kode(), skor);
    } else { st.isi = {}; st.kirim = false; simpan(); }
    gambar();
    window.scrollTo(0, 0);
  }

  window.renderIsian = function (appEl, b) {
    app = appEl; bank = b; st = { mode: "tes" };
    buka(bank.paket[0].id);
    document.title = bank.name + " · Bank Soal UT";
    app.onclick = onClick;
    app.oninput = function (e) {
      if (!e.target.classList.contains("is-in")) return;
      st.isi[e.target.getAttribute("data-n")] = e.target.value;
      simpan(); hitungIsi();
    };
    gambar();
  };
})();
