(function () {
  "use strict";

  var COURSES = [
    { key: "aps", code: "STSI4208", name: "Analisis dan Perancangan Sistem", total: 6, kind: "Uraian · 2 variasi", fixed: 0, review: 0 },
    { key: "pwb", code: "STSI4209", name: "Pemrograman Berbasis Web", total: 52, fixed: 0, review: 1 },
    { key: "po", code: "EMBS4207", name: "Perilaku Organisasi", total: 88, fixed: 0, review: 0 },
    { key: "pb", code: "", name: "Proses Bisnis", total: 135, fixed: 15, review: 0 },
    { key: "sim", code: "", name: "Sistem Informasi Manajemen", total: 135, fixed: 1, review: 0 },
    { key: "kwu", code: "", name: "Kewirausahaan di Era Digital", total: 135, fixed: 3, review: 0 },
    { key: "avd", code: "", name: "Analisis dan Visualisasi Data", total: 89, kind: "89 soal pilihan ganda · kunci dibuat dari analisis", fixed: 0, review: 2 },
    { key: "alfa", code: "", name: "Psikotes & Wawancara Crewstore Alfamart", total: 100, kind: "100 soal psikotes · Kraepelin · kepribadian · wawancara", fixed: 0, review: 0, group: "Persiapan kerja" },
    { key: "crew", code: "", name: "Service Kompetensi & Training AS Selection Crewstore", total: 164, kind: "164 soal pilihan ganda · dari 16 video materi Alfamart", fixed: 0, review: 3 },
    { key: "hitung", code: "", name: "Psikotes Hitungan Alfamart · Soal Asli", total: 40, kind: "40 soal isian · tes online dan lembar soal", fixed: 0, review: 0, group: "Tes isian (jawaban diketik)" },
    { key: "hitung2", code: "", name: "Psikotes Hitungan · Soal Latihan Baru", total: 40, kind: "40 soal isian · 2 paket", fixed: 0, review: 0 },
    { key: "hr", code: "", name: "Interview dengan HR", total: 58, kind: "58 pertanyaan · perkenalan diri dan tanya jawab, untuk berbagai bidang kerja", fixed: 0, review: 0, group: "Persiapan interview" }
  ];

  var VERSION = "20270101-10"; // naikkan setiap update agar browser tidak memakai data lama
  var app = document.getElementById("app");
  var state = { mode: "belajar", filter: "all", query: "", picks: {} };

  function load(k) { try { return localStorage.getItem("bs:" + k); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem("bs:" + k, v); } catch (e) {} }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function loadBank(key, cb) {
    window.BANK = window.BANK || {};
    if (BANK[key]) return cb(BANK[key]);
    var s = document.createElement("script");
    s.src = "data/" + key + ".js?v=" + VERSION;
    s.onload = function () { cb(BANK[key]); };
    s.onerror = function () { app.innerHTML = '<p class="empty">Data gagal dimuat. Coba muat ulang halaman.</p>'; };
    document.body.appendChild(s);
  }

  function metaLine(c) {
    var parts = [];
    parts.push(c.kind || c.total + " soal pilihan ganda");
    if (c.fixed) parts.push(c.fixed + " kunci dikoreksi");
    if (c.review) parts.push(c.review + " perlu tinjau");
    return parts.join(" · ");
  }

  // ---------- home
  function renderHome() {
    document.title = "Bank Soal UT";
    var html = '<h1>Bank Soal UT</h1><p class="sub">Soal dan kunci jawaban yang sudah dicek ulang. Pilih mata kuliah.</p><ul class="list">';
    COURSES.forEach(function (c) {
      if (c.group) html += '</ul><div class="lbl">' + esc(c.group) + '</div><ul class="list">';
      html += '<li><a href="#/' + c.key + '"><span class="txt"><span class="t">' + esc(c.name) + "</span>" +
        '<span class="m">' + (c.code ? esc(c.code) + " · " : "") + esc(metaLine(c)) + "</span></span>" +
        '<span class="arr" aria-hidden="true">→</span></a></li>';
    });
    html += "</ul>";
    html += '<div class="legend">' +
      '<div><span class="tag fixed">Dikoreksi</span> kunci di PDF salah dan sudah diganti; kunci lama tetap ditandai garis putus-putus.</div>' +
      '<div><span class="tag review">Perlu tinjau</span> soal ambigu atau tanpa kunci pasti; ada catatan dan prompt untuk ditanyakan ke Gemini.</div>' +
      "</div>";
    app.innerHTML = html;
  }

  // ---------- prompt Gemini untuk soal yang ragu
  function mcPrompt(it) {
    var p = "Saya mahasiswa Universitas Terbuka, mata kuliah " + (state.bankName || "") + ". Tolong jawab soal pilihan ganda berikut.\n\n";
    p += it.q + "\n";
    if (it.code) p += "\n" + it.code + "\n";
    if (it.q2) p += "\n" + it.q2 + "\n";
    p += "\n";
    ["A", "B", "C", "D"].forEach(function (k) { if (k in it.o) p += k + ". " + it.o[k] + "\n"; });
    p += "\nInstruksi:\n1. Pilih SATU jawaban yang paling tepat (A/B/C/D).\n2. Jelaskan alasannya singkat (maksimal 5 kalimat) dalam bahasa Indonesia dan sebutkan teori/konsep yang dipakai.\n3. Jelaskan singkat kenapa pilihan lain kurang tepat.\n4. Jika soalnya ambigu, sebutkan jawaban yang paling mungkin dimaksud modul UT.\n\nFormat jawaban:\nJawaban: [huruf]\nAlasan: [penjelasan]";
    return p;
  }
  function essayPrompt(it) {
    return "Saya mahasiswa Universitas Terbuka, mata kuliah " + (state.bankName || "") + ". Tolong jawab soal uraian berikut.\n\n" + it.soal +
      "\n\nInstruksi:\n1. Tentukan SATU jawaban yang paling tepat sesuai teori di buku Dennis, Wixom & Roth (Systems Analysis and Design) yang dipakai UT.\n2. Berikan 3 alasan singkat yang mengutip kata kunci dari soal.\n3. Jelaskan singkat kenapa pilihan lain kurang tepat.\n4. Tulis dengan bahasa mahasiswa yang natural, maksimal 2 paragraf.";
  }
  function gemBox(prompt) {
    return '<div class="gem"><div class="gem-h"><b>Ragu? Tanya Gemini</b><span>Salin prompt, lalu tempel di Gemini.</span></div>' +
      '<textarea readonly rows="5" aria-label="Prompt untuk Gemini">' + esc(prompt) + "</textarea>" +
      '<div class="gem-a"><button type="button" class="btn" data-copy>Salin prompt</button>' +
      '<a class="btn ghost" href="https://gemini.google.com/app" target="_blank" rel="noopener">Buka Gemini ↗</a></div></div>';
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-copy]");
    if (!b) return;
    var ta = b.closest(".gem").querySelector("textarea");
    function done() { b.textContent = "Tersalin ✓"; setTimeout(function () { b.textContent = "Salin prompt"; }, 1800); }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(ta.value).then(done, function () { ta.select(); document.execCommand("copy"); done(); });
    } else { ta.select(); document.execCommand("copy"); done(); }
  });

  // ---------- multiple choice course
  function renderCourse(bank) {
    document.title = bank.name + " · Bank Soal UT";
    state.bankName = bank.name + (bank.code ? " (" + bank.code + ")" : "");
    state.picks = {};
    var c = COURSES.filter(function (x) { return x.key === bank.key; })[0] || {};
    var html = '<a class="back" href="#/">← Semua mata kuliah</a>' +
      "<h1>" + esc(bank.name) + "</h1>" +
      '<p class="sub">' + (bank.code ? esc(bank.code) + " · " : "") + esc(metaLine(c)) + "</p>" +
      '<div class="bar">' +
      '<input class="search" type="search" placeholder="Cari soal atau nomor…" aria-label="Cari soal" value="' + esc(state.query) + '">' +
      '<div class="seg" role="group" aria-label="Mode">' +
      '<button data-mode="belajar" aria-pressed="true">Belajar</button>' +
      '<button data-mode="latihan" aria-pressed="false">Latihan ▸</button>' +
      (bank.kraepelin ? '<button data-mode="panduan" aria-pressed="false">Panduan ▸</button>' : "") +
      "</div>" +
      '<select aria-label="Filter"><option value="all">Semua</option><option value="fixed">Dikoreksi</option><option value="review">Perlu tinjau</option></select>' +
      '<div class="stat"><span id="count"></span><span id="score"></span></div>' +
      "</div>" +
      '<div id="qs"></div>';
    app.innerHTML = html;

    var search = app.querySelector(".search");
    var sel = app.querySelector("select");
    sel.value = state.filter;
    search.addEventListener("input", function () { state.query = search.value; drawList(bank); });
    sel.addEventListener("change", function () { state.filter = sel.value; drawList(bank); });
    app.querySelectorAll(".seg button").forEach(function (b) {
      b.addEventListener("click", function () {
        var m = b.getAttribute("data-mode");
        if (m === "latihan" || m === "panduan") location.hash = "#/" + bank.key + "/" + m;
      });
    });
    app.querySelector("#qs").addEventListener("click", function (e) {
      var btn = e.target.closest("button.opt");
      if (!btn || btn.disabled) return;
      var n = btn.getAttribute("data-n");
      state.picks[n] = btn.getAttribute("data-k");
      var item = bank.items.filter(function (x) { return String(x.n) === n; })[0];
      var el = document.getElementById("q" + n);
      el.outerHTML = qHtml(item);
      drawScore(bank);
    });
    app.querySelector("#score").addEventListener("click", function (e) {
      if (e.target.classList.contains("linkbtn")) { state.picks = {}; drawList(bank); }
    });
    drawList(bank);
  }

  function matches(item, q) {
    if (!q) return true;
    q = q.trim().toLowerCase();
    if (/^#?\d+$/.test(q)) return String(item.n) === q.replace("#", "");
    var hay = [item.q, item.code, item.q2].concat(Object.keys(item.o).map(function (k) { return item.o[k]; })).join(" ").toLowerCase();
    return q.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }

  function drawList(bank) {
    var list = bank.items.filter(function (it) {
      if (state.filter !== "all" && it.s !== state.filter) return false;
      return matches(it, state.query);
    });
    var box = app.querySelector("#qs");
    var semua = state.filter === "all" && !state.query;
    box.innerHTML = list.length ? list.map(function (it) {
      var sec = semua && bank.sections ? bank.sections.filter(function (x) { return x.from === it.n; })[0] : null;
      return (sec ? '<div class="sec"><h2>' + esc(sec.title) + "</h2>" + (sec.desc ? "<p>" + esc(sec.desc) + "</p>" : "") + "</div>" : "") + qHtml(it);
    }).join("") : '<p class="empty">Tidak ada soal yang cocok.</p>';
    app.querySelector("#count").textContent = list.length + " soal";
    drawScore(bank);
  }

  function drawScore(bank) {
    var el = app.querySelector("#score");
    if (state.mode !== "latihan") { el.innerHTML = ""; return; }
    var done = 0, right = 0;
    Object.keys(state.picks).forEach(function (n) {
      var it = bank.items.filter(function (x) { return String(x.n) === n; })[0];
      if (!it || !it.a) return;
      done++;
      if (state.picks[n] === it.a) right++;
    });
    el.innerHTML = "Benar " + right + " dari " + done + (done ? ' · <button class="linkbtn" type="button">Ulangi</button>' : "");
  }

  function qHtml(it) {
    var pick = state.picks[it.n];
    var learn = state.mode === "belajar";
    var reveal = learn || pick;
    var tag = it.rekon ? '<span class="tag review">Disusun ulang</span>' : it.s === "fixed" ? '<span class="tag fixed">Dikoreksi</span>' : it.s === "review" ? '<span class="tag review">Perlu tinjau</span>' : "";
    var h = '<article class="q" id="q' + it.n + '"><div class="qh"><span class="num">' + it.n + '.</span><div class="qbody">' + tag +
      '<div class="qt">' + esc(it.q) + "</div>";
    if (it.code) h += "<pre><code>" + esc(it.code) + "</code></pre>";
    if (it.img) h += '<figure><img src="' + esc(it.img) + '" alt="Gambar soal nomor ' + it.n + '" loading="lazy"></figure>';
    if (it.q2) h += '<div class="qt">' + esc(it.q2) + "</div>";
    h += '<ul class="opts">';
    ["A", "B", "C", "D"].forEach(function (k) {
      if (!(k in it.o)) return;
      var cls = "opt";
      if (reveal && it.a === k) cls += " right";
      if (!learn && pick === k && it.a && pick !== it.a) cls += " wrong";
      if (reveal && it.s === "fixed" && it.pdf === k) cls += " pdf";
      var inner = '<span class="k">' + k + '</span><span class="v">' + esc(it.o[k]) + "</span>";
      if (learn) h += '<li><div class="' + cls + '">' + inner + "</div></li>";
      else h += '<li><button type="button" class="' + cls + '" data-n="' + it.n + '" data-k="' + k + '"' + (pick ? " disabled" : "") + ">" + inner + "</button></li>";
    });
    h += "</ul>";
    if (reveal) {
      var meta = [];
      var ragu = it.s === "review";
      if (it.a) meta.push((ragu ? "Saran jawaban (belum pasti): <b>" : "Jawaban: <b>") + it.a + "</b>");
      else meta.push("Belum ada kunci pasti");
      if (it.s === "fixed" && it.pdf) meta.push("kunci PDF: " + it.pdf);
      h += '<div class="meta">' + meta.join(" · ") + "</div>";
      if (it.note) h += '<div class="note">' + esc(it.note) + "</div>";
      if (ragu) h += gemBox(mcPrompt(it));
    }
    h += "</div></div></article>";
    return h;
  }

  // ---------- essay course
  var DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="currentColor"/></marker></defs></svg>';

  function renderEssay(bank) {
    document.title = bank.name + " · Bank Soal UT";
    state.bankName = bank.name + (bank.code ? " (" + bank.code + ")" : "");
    var c = COURSES.filter(function (x) { return x.key === bank.key; })[0] || {};
    var v = state.variant && (state.variant === "G" || bank.variants.some(function (x) { return x.id === state.variant; })) ? state.variant : bank.variants[0].id;
    var h = DEFS + '<a class="back" href="#/">← Semua mata kuliah</a><h1>' + esc(bank.name) + "</h1>" +
      '<p class="sub">' + esc(bank.code) + " · " + esc(metaLine(c)) + "</p>" +
      '<div class="bar"><div class="seg" role="group" aria-label="Variasi soal">' +
      bank.variants.map(function (x) { return '<button data-v="' + x.id + '" aria-pressed="' + (x.id === v) + '">Variasi ' + x.id + "</button>"; }).join("") +
      (bank.guide ? '<button data-v="G" aria-pressed="' + (v === "G") + '">Cara Gambar</button>' : "") +
      "</div></div>";
    if (v === "G") h += bank.guide;
    bank.variants.forEach(function (x) {
      if (x.id !== v) return;
      h += '<p class="sub" style="margin:14px 0 0">' + esc(x.title.replace(/^Variasi [AB] — /, "")) + "</p>";
      x.items.forEach(function (it) {
        h += '<section class="es-card">' +
          '<div class="qh"><span class="num">' + it.n + '.</span><div class="qbody"><b>' + esc(it.judul) + '</b> <span class="meta">· ' + it.poin + " poin</span>" +
          (it.check ? ' <span class="tag review">Perlu tinjau</span>' : "") + "</div></div>" +
          '<details class="es"><summary>Lihat soal</summary><div class="soal">' + esc(it.soal) + "</div></details>" +
          '<div class="lbl">Jawaban</div><div class="jawab">' + it.jawab + "</div>" +
          (it.check ? '<details class="es"><summary>Kenapa perlu tinjau?</summary><div class="check">' + it.check + "</div></details>" + gemBox(essayPrompt(it)) : "") +
          "</section>";
      });
    });
    app.innerHTML = h;
    app.querySelectorAll("[data-v]").forEach(function (b) {
      b.addEventListener("click", function () { state.variant = b.getAttribute("data-v"); renderEssay(bank); });
    });
  }

  // ---------- panduan psikotes: Kraepelin, kepribadian, wawancara
  function renderPanduan(bank) {
    document.title = "Panduan · " + bank.name;
    var t = state.ptab || "K";
    var h = '<a class="back" href="#/' + bank.key + '">← Kembali ke soal</a><h1>Panduan</h1>' +
      '<p class="sub">' + esc(bank.name) + "</p>" +
      '<div class="bar"><div class="seg" role="group" aria-label="Bagian panduan">' +
      [["K", "Kraepelin"], ["P", "Kepribadian"], ["W", "Wawancara"]].map(function (x) {
        return '<button data-t="' + x[0] + '" aria-pressed="' + (t === x[0]) + '">' + x[1] + "</button>";
      }).join("") + "</div></div>";
    if (t === "K") {
      h += '<div class="case">Jumlahkan dua angka yang berdekatan <b>dari bawah ke atas</b>, tulis <b>angka satuannya saja</b>. Contoh kolom 1: 7 + 8 = 15 → tulis 5. Latihan asli: 15 detik per kolom.</div>' +
        '<div class="kr">' + bank.kraepelin.map(function (col, ci) {
          var r = '<div class="kr-col"><div class="kr-h">Kolom ' + (ci + 1) + "</div>";
          col.forEach(function (v, i) {
            r += '<div class="kr-n">' + v + "</div>";
            if (i < col.length - 1) {
              var jaw = (col[i] + col[i + 1]) % 10;
              r += '<input class="kr-in" inputmode="numeric" maxlength="1" aria-label="Kolom ' + (ci + 1) + " isian " + (col.length - 1 - i) + '" data-j="' + jaw + '">';
            }
          });
          return r + "</div>";
        }).join("") + "</div>" +
        '<div class="qz-row" style="margin-top:14px"><button type="button" class="btn" data-kr="cek">Cek jawaban</button><button type="button" class="btn ghost" data-kr="kunci">Tampilkan kunci</button><button type="button" class="linkbtn" data-kr="reset">Kosongkan</button></div>' +
        '<p class="meta" id="kr-hasil" role="status"></p>';
    } else if (t === "P") {
      h += '<div class="case">Tes kepribadian tidak punya jawaban benar-salah, tapi perusahaan mencari profil yang cocok untuk Crewstore: disiplin SOP, teliti, jujur, tahan tekanan, dan komunikatif. Jawab jujur dan konsisten.</div>';
      bank.kepribadian.forEach(function (x, i) {
        h += '<section class="es-card"><div class="qh"><span class="num">' + (i + 1) + '.</span><div class="qbody"><b>' + esc(x.judul) + "</b>" +
          '<ul class="opts">' + ["A", "B"].map(function (k) {
            return '<li><div class="opt' + (x.saran === k ? " right" : "") + '"><span class="k">' + k + '</span><span class="v">' + esc(x[k]) + "</span></div></li>";
          }).join("") + "</ul>" +
          '<div class="meta">Disarankan: <b>' + x.saran + "</b></div><div class=\"note\">" + esc(x.alasan) + "</div></div></div></section>";
      });
    } else {
      bank.wawancara.forEach(function (x, i) {
        h += '<section class="es-card"><div class="qh"><span class="num">' + (i + 1) + '.</span><div class="qbody"><b>' + esc(x.q) + "</b>" +
          '<div class="lbl">Poin jawaban</div><div class="jawab">' + esc(x.a) + "</div></div></div></section>";
      });
    }
    app.innerHTML = h;
    app.querySelectorAll("[data-t]").forEach(function (b) {
      b.addEventListener("click", function () { state.ptab = b.getAttribute("data-t"); renderPanduan(bank); });
    });
    app.onclick = function (e) {
      var b = e.target.closest("[data-kr]");
      if (!b) return;
      var ins = app.querySelectorAll(".kr-in"), act = b.getAttribute("data-kr"), benar = 0, isi = 0;
      ins.forEach(function (x) {
        x.classList.remove("ok", "no");
        if (act === "reset") x.value = "";
        else if (act === "kunci") x.value = x.getAttribute("data-j");
        else if (x.value !== "") { isi++; if (x.value === x.getAttribute("data-j")) { benar++; x.classList.add("ok"); } else x.classList.add("no"); }
      });
      app.querySelector("#kr-hasil").textContent = act === "cek" ? "Benar " + benar + " dari " + isi + " yang diisi (total " + ins.length + ")." : "";
    };
    app.querySelectorAll(".kr-in").forEach(function (x) {
      x.addEventListener("input", function () {
        x.value = x.value.replace(/\D/g, "").slice(-1);
        x.classList.remove("ok", "no");
        if (!x.value) return;
        var col = x.parentNode, prev = x.previousElementSibling && x.previousElementSibling.previousElementSibling;
        if (prev && prev.classList.contains("kr-in")) prev.focus();
        else { var nc = col.nextElementSibling; if (nc) { var l = nc.querySelectorAll(".kr-in"); if (l.length) l[l.length - 1].focus(); } }
      });
    });
  }

  // ---------- interview dengan HR (penjelasan saja)
  function renderInterview(bank) {
    document.title = bank.name + " · Bank Soal UT";
    var pos = state.hr || 0, no = 1;
    var h = '<a class="back" href="#/">← Semua mata kuliah</a><h1>' + esc(bank.name) + "</h1>" +
      '<p class="sub">Interview biasanya dimulai dengan salah satu dari dua cara: disuruh perkenalan diri, atau langsung ditanya-tanya dari CV. Siapkan dua-duanya. Contoh jawaban disusun dari CV Lingga: lulusan SMK jurusan TKJ, 2 tahun operator produksi akrilik, lalu 3 tahun Store Crew di toko ritel. Kalau dipakai orang lain, ganti dengan cerita sendiri.</p>' +
      '<div class="qz-chips hr-nav" role="group" aria-label="Bagian interview">' +
      ["Persiapan"].concat(bank.bagian.map(function (b) { return b.judul; })).map(function (j, i) {
        return '<button type="button" data-hr="' + i + '" aria-pressed="' + (i === pos) + '">' + esc(j) + "</button>";
      }).join("") + "</div>";
    if (pos === 0) {
      bank.persiapan.forEach(function (p) {
        h += '<section class="es-card"><b>' + esc(p.judul) + '</b><ul class="hr-poin">' + p.poin.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></section>";
      });
    }
    bank.bagian.forEach(function (b, i) {
      b.items.forEach(function (x) {
        var n = no++;
        if (i + 1 !== pos) return;
        h += '<section class="es-card"><div class="qh"><span class="num">' + n + '.</span><div class="qbody"><b>' + esc(x.q) + "</b>" +
          '<div class="lbl">Maksud HR</div><div>' + esc(x.maksud) + "</div>" +
          '<div class="lbl">Cara menjawab</div><div>' + esc(x.cara) + "</div>" +
          '<div class="lbl">Contoh jawaban</div><div class="hr-contoh">“' + esc(x.contoh) + "”</div>" +
          (x.variasi ? '<div class="lbl">Kalau melamar bidang lain</div><ul class="hr-var">' + x.variasi.map(function (v) { return "<li><b>" + esc(v.bidang) + ":</b> " + esc(v.kalimat) + "</li>"; }).join("") + "</ul>" : "") +
          '<div class="lbl">Hindari</div><div>' + esc(x.hindari) + "</div>" +
          (x.lanjutan || []).map(function (l) { return '<div class="lbl">Kalau HR bertanya lagi</div><div class="hr-lanjut"><b>“' + esc(l.q) + '”</b><div>' + esc(l.a) + "</div></div>"; }).join("") +
          "</div></div></section>";
      });
    });
    if (pos < bank.bagian.length) h += '<button type="button" class="btn qz-next" data-hr="' + (pos + 1) + '">Lanjut: ' + esc(bank.bagian[pos].judul) + "</button>";
    app.innerHTML = h;
    app.querySelectorAll("[data-hr]").forEach(function (b) {
      b.addEventListener("click", function () { state.hr = Number(b.getAttribute("data-hr")); renderInterview(bank); window.scrollTo(0, 0); });
    });
  }

  // ---------- theme (auto -> terang -> gelap)
  var ICON = {
    auto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>',
    light: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    dark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'
  };
  var LABEL = { auto: "Otomatis", light: "Terang", dark: "Gelap" };
  var themeBtn = document.getElementById("theme");
  var theme = load("theme");
  if (theme !== "light" && theme !== "dark") theme = "auto";
  function applyTheme() {
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
    var dark = theme === "dark" || (theme === "auto" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
    var meta = document.querySelectorAll('meta[name="theme-color"]');
    meta.forEach(function (m) { m.setAttribute("content", dark ? "#161a20" : "#f3f5f8"); m.removeAttribute("media"); });
    if (themeBtn) {
      themeBtn.innerHTML = ICON[theme] + "<span>" + LABEL[theme] + "</span>";
      themeBtn.title = "Tema: " + LABEL[theme] + " (ketuk untuk ganti)";
    }
  }
  if (themeBtn) themeBtn.addEventListener("click", function () {
    theme = theme === "auto" ? "light" : theme === "light" ? "dark" : "auto";
    save("theme", theme);
    applyTheme();
  });
  if (window.matchMedia) {
    var mq = matchMedia("(prefers-color-scheme: dark)");
    (mq.addEventListener ? mq.addEventListener.bind(mq, "change") : mq.addListener.bind(mq))(function () { if (theme === "auto") applyTheme(); });
  }
  applyTheme();

  // ---------- router
  function route() {
    var parts = (location.hash.replace(/^#\/?/, "") || "").split("/");
    var key = parts[0], sub = parts[1];
    app.onclick = null;
    window.scrollTo(0, 0);
    if (!key) return renderHome();
    var c = COURSES.filter(function (x) { return x.key === key; })[0];
    if (!c) return renderHome();
    if (key !== state.lastKey) { state.query = ""; state.filter = "all"; state.lastKey = key; }
    app.innerHTML = '<p class="empty">Memuat…</p>';
    loadBank(key, function (bank) {
      if (bank.essay) return renderEssay(bank);
      if (bank.interview) return renderInterview(bank);
      if (bank.isian) return window.renderIsian(app, bank);
      if (sub === "latihan" && window.renderLatihan) return window.renderLatihan(app, bank);
      if (sub === "panduan" && bank.kraepelin) return renderPanduan(bank);
      renderCourse(bank);
    });
  }
  window.addEventListener("hashchange", route);
  route();
})();
