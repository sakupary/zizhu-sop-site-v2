(function () {
  "use strict";

  const DATA = window.SOP_DATA;
  if (!DATA) {
    document.body.innerHTML = '<div style="padding:48px;font-family:sans-serif">数据加载失败：请确认 data/site.js 存在。</div>';
    return;
  }

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));
  const progressKey = "zizhu-sop-progress-v2";

  const state = {
    activeCat: "全部",
    docQuery: "",
    timers: {}
  };

  const extLabels = {
    pdf: "PDF",
    docx: "DOCX",
    doc: "DOC",
    xlsx: "XLSX",
    pptx: "PPTX",
    png: "图片",
    jpg: "图片",
    jpeg: "图片",
    webp: "图片",
    gif: "图片",
    txt: "TXT"
  };

  function escapeHtml(value) {
    return String(value === null || value === undefined ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/\n/g, " ");
  }

  function fileUrl(name) {
    return "files/" + String(name).split("/").map(encodeURIComponent).join("/");
  }

  function formatKb(kb) {
    const n = Number(kb) || 0;
    if (n >= 1024) return (n / 1024).toFixed(1) + " MB";
    return Math.max(1, Math.round(n)) + " KB";
  }

  function scrollToId(id) {
    const target = document.getElementById(id);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function loadCompleted() {
    try {
      const raw = localStorage.getItem(progressKey);
      const arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) return new Set(arr.map(String));
    } catch (error) {
      /* localStorage may be unavailable */
    }
    return new Set();
  }

  let completed = loadCompleted();

  function saveCompleted() {
    try {
      localStorage.setItem(progressKey, JSON.stringify(Array.from(completed)));
    } catch (error) {
      /* ignore */
    }
  }

  /* ---------------------------------- stats ---------------------------------- */
  function initStats() {
    const meta = DATA.meta || {};
    const docs = DATA.docs || [];
    const sops = DATA.sops || [];
    const diseases = (DATA.poverty && DATA.poverty.diseases) || [];
    const lists = (DATA.poverty && DATA.poverty.lists) || [];
    const set = function (id, value) {
      const node = document.getElementById(id);
      if (node) node.textContent = value;
    };
    set("stat-sops", sops.length);
    set("stat-docs", docs.length);
    set("stat-diseases", diseases.length);
    set("stat-lists", lists.length);
    const about = document.getElementById("about-note");
    if (about) {
      about.textContent =
        (meta.note || "") +
        " 本站共收录 " +
        sops.length +
        " 项工作 SOP、" +
        docs.length +
        " 份公开资料、" +
        lists.length +
        " 份户籍名单和 " +
        diseases.length +
        " 种疾病定义。";
    }
    const footer = document.getElementById("footer-meta");
    if (footer) {
      footer.textContent =
        "公开版 · 更新于 " +
        (meta.generated || "2026-12-24") +
        " · 已排除含学生姓名、学号、手机号或内部名单的材料。";
    }
  }

  /* ---------------------------------- SOPs ---------------------------------- */
  function renderSops() {
    const list = document.getElementById("sop-list");
    if (!list) return;
    const sops = (DATA.sops || []).slice().sort(function (a, b) {
      return String(a.no).localeCompare(String(b.no));
    });
    list.innerHTML = sops
      .map(function (s) {
        const no = escapeAttr(s.no || "");
        const steps = Array.isArray(s.steps) ? s.steps : [];
        const tips = Array.isArray(s.tips) ? s.tips : [];
        const done = completed.has(String(s.no));
        return (
          '<article class="sop-card' +
          (done ? " done" : "") +
          '" id="sop-' +
          no +
          '" data-no="' +
          no +
          '">' +
          '<div class="sop-head" role="button" tabindex="0" aria-expanded="false" data-toggle="' +
          no +
          '">' +
          '<span class="sop-no">' +
          escapeHtml(s.no) +
          "</span>" +
          '<div class="sop-title"><h3>' +
          escapeHtml(s.title) +
          "</h3><p>" +
          escapeHtml(s.when || "") +
          "</p></div>" +
          '<span class="sop-meta">' +
          steps.length +
          " 步 · " +
          tips.length +
          " 条小贴士</span>" +
          '<button class="sop-check' +
          (done ? " done" : "") +
          '" type="button" data-check="' +
          no +
          '" aria-pressed="' +
          (done ? "true" : "false") +
          '" aria-label="' +
          (done ? "标记为未完成" : "标记为已完成") +
          '" title="' +
          (done ? "已完成，点击取消" : "做完了，点一下打勾") +
          '">✓</button>' +
          '<span class="sop-chevron" aria-hidden="true">⌄</span>' +
          "</div>" +
          '<div class="sop-body" hidden>' +
          '<div class="sop-body-grid">' +
          '<div class="sop-steps"><h4>要做的事</h4><ol>' +
          steps.map(function (step) { return "<li>" + escapeHtml(step) + "</li>"; }).join("") +
          "</ol></div>" +
          '<div class="sop-side">' +
          (tips.length
            ? '<div class="tip-box"><h4>小贴士</h4><ul>' +
              tips.map(function (tip) { return "<li>" + escapeHtml(tip) + "</li>"; }).join("") +
              "</ul></div>"
            : "") +
          '<div class="archive-box"><h4>要交 / 要存档</h4><p>' +
          escapeHtml(s.archive || "暂无说明") +
          "</p></div>" +
          "</div>" +
          "</div>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");
    updateProgress();
  }

  function updateProgress() {
    const total = (DATA.sops || []).length;
    const current = (DATA.sops || []).filter(function (s) { return completed.has(String(s.no)); }).length;
    const label = document.getElementById("sop-progress-label");
    const bar = document.getElementById("sop-progress-bar");
    const track = document.getElementById("sop-progress-track");
    const percent = total ? Math.round((current / total) * 100) : 0;
    if (label) label.textContent = current + " / " + total;
    if (bar) bar.style.width = percent + "%";
    if (track) track.setAttribute("aria-valuenow", String(current));
  }

  function toggleSop(card) {
    if (!card) return;
    const body = $(".sop-body", card);
    const head = $(".sop-head", card);
    if (!body || !head) return;
    const willOpen = body.hidden;
    body.hidden = !willOpen;
    card.classList.toggle("open", willOpen);
    head.setAttribute("aria-expanded", willOpen ? "true" : "false");
  }

  function openSopById(no) {
    const card = document.getElementById("sop-" + no);
    if (!card) return;
    const body = $(".sop-body", card);
    const head = $(".sop-head", card);
    if (body && head && body.hidden) {
      body.hidden = false;
      card.classList.add("open");
      head.setAttribute("aria-expanded", "true");
    }
    card.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function setDone(no, done) {
    const key = String(no);
    if (done) completed.add(key);
    else completed.delete(key);
    saveCompleted();
    const card = document.getElementById("sop-" + key);
    if (card) {
      card.classList.toggle("done", done);
      const check = $(".sop-check", card);
      if (check) {
        check.classList.toggle("done", done);
        check.setAttribute("aria-pressed", done ? "true" : "false");
        check.setAttribute("aria-label", done ? "标记为未完成" : "标记为已完成");
        check.title = done ? "已完成，点击取消" : "做完了，点一下打勾";
      }
    }
    updateProgress();
  }

  /* ---------------------------------- library ---------------------------------- */
  function renderFilters() {
    const container = document.getElementById("doc-filters");
    if (!container) return;
    const docs = DATA.docs || [];
    const categories = ["全部"];
    docs.forEach(function (doc) {
      if (doc.cat && categories.indexOf(doc.cat) === -1) categories.push(doc.cat);
    });
    container.innerHTML = categories
      .map(function (cat) {
        const count = cat === "全部" ? docs.length : docs.filter(function (d) { return d.cat === cat; }).length;
        return (
          '<button type="button" class="chip' +
          (state.activeCat === cat ? " active" : "") +
          '" data-cat="' +
          escapeAttr(cat) +
          '">' +
          escapeHtml(cat) +
          "<span>" +
          count +
          "</span></button>"
        );
      })
      .join("");
  }

  function renderDocs() {
    const grid = document.getElementById("doc-grid");
    const countNode = document.getElementById("doc-count");
    if (!grid) return;
    const docs = DATA.docs || [];
    const query = state.docQuery.trim().toLowerCase();
    const filtered = docs.filter(function (doc) {
      if (state.activeCat !== "全部" && doc.cat !== state.activeCat) return false;
      if (query) {
        const haystack = (doc.name || "") + " " + (doc.cat || "") + " " + (doc.text || "");
        if (haystack.toLowerCase().indexOf(query) === -1) return false;
      }
      return true;
    });
    if (countNode) {
      countNode.textContent =
        filtered.length === docs.length
          ? "共 " + docs.length + " 份公开资料"
          : "筛选出 " + filtered.length + " 份资料（共 " + docs.length + " 份）";
    }
    if (!filtered.length) {
      grid.innerHTML = '<div class="empty-state">没有找到匹配的资料，换个关键词或类别试试。</div>';
      return;
    }
    const indexOf = new Map();
    docs.forEach(function (doc, index) { indexOf.set(doc, index); });
    grid.innerHTML = filtered
      .map(function (doc) {
        const index = indexOf.get(doc);
        const ext = String(doc.ext || "").toLowerCase();
        const extLabel = extLabels[ext] || (ext ? ext.toUpperCase() : "文件");
        const extClass = extLabels[ext] ? ext : "default";
        const dl = doc.dl || doc.file;
        return (
          '<article class="doc-card">' +
          '<div class="doc-top"><span class="doc-icon ext-' +
          escapeAttr(extClass) +
          '">' +
          escapeHtml(extLabel) +
          '</span><span class="doc-cat">' +
          escapeHtml(doc.cat || "") +
          "</span></div>" +
          '<h3 class="doc-title">' +
          escapeHtml(doc.name) +
          "</h3>" +
          '<div class="doc-meta">' +
          escapeHtml(formatKb(doc.kb)) +
          (doc.dlKind ? " · " + escapeHtml(doc.dlKind) : "") +
          "</div>" +
          '<div class="doc-actions">' +
          '<button class="doc-action" type="button" data-preview="' +
          index +
          '">预览</button>' +
          (dl
            ? '<a class="doc-action download" href="' +
              escapeAttr(fileUrl(dl)) +
              '" download="' +
              escapeAttr(dl) +
              '">下载</a>'
            : "") +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  /* ---------------------------------- preview ---------------------------------- */
  function renderBlocks(blocks) {
    let html = "";
    let inList = false;
    const closeList = function () {
      if (inList) {
        html += "</ul>";
        inList = false;
      }
    };
    blocks.forEach(function (block) {
      if (!block || typeof block !== "object") return;
      const type = block.t;
      if (type === "li") {
        if (!inList) {
          html += "<ul>";
          inList = true;
        }
        html += "<li>" + escapeHtml(block.x || "") + "</li>";
        return;
      }
      closeList();
      if (type === "h") {
        html += "<h3>" + escapeHtml(block.x || "") + "</h3>";
      } else if (type === "table") {
        const rows = Array.isArray(block.rows) ? block.rows : [];
        html += '<table class="doc-table">';
        rows.forEach(function (row) {
          html += "<tr>";
          (Array.isArray(row) ? row : []).forEach(function (cell) {
            html += "<td>" + escapeHtml(cell) + "</td>";
          });
          html += "</tr>";
        });
        html += "</table>";
      } else {
        const text = String(block.x || "");
        html += "<p>" + escapeHtml(text).replace(/\n/g, "<br>") + "</p>";
      }
    });
    closeList();
    return html;
  }

  function renderSlides(slides) {
    return slides
      .map(function (slide) {
        const lines = Array.isArray(slide.lines) ? slide.lines : [];
        const body = lines
          .map(function (line) {
            return escapeHtml(String(line).replace(/\x0b/g, "\n")).replace(/\n/g, "<br>");
          })
          .join("<br>");
        return (
          '<div class="slide-card"><div class="slide-no">第 ' +
          escapeHtml(slide.no || "") +
          ' 页</div><div class="slide-lines">' +
          body +
          "</div></div>"
        );
      })
      .join("");
  }

  function renderPreviewBody(doc, container) {
    container.innerHTML = "";
    const view = doc.view;
    if (view && view.kind === "doc" && Array.isArray(view.blocks) && view.blocks.length) {
      container.innerHTML = '<div class="doc-preview">' + renderBlocks(view.blocks) + "</div>";
      return;
    }
    if (view && view.kind === "slides" && Array.isArray(view.slides) && view.slides.length) {
      container.innerHTML = renderSlides(view.slides);
      return;
    }
    const ext = String(doc.ext || "").toLowerCase();
    const file = doc.file;
    if (file && ext === "pdf") {
      const iframe = document.createElement("iframe");
      iframe.className = "pdf-frame";
      iframe.src = fileUrl(file);
      iframe.title = doc.name || "PDF 预览";
      container.appendChild(iframe);
      return;
    }
    if (file && ["png", "jpg", "jpeg", "webp", "gif"].indexOf(ext) !== -1) {
      const image = document.createElement("img");
      image.className = "preview-image";
      image.src = fileUrl(file);
      image.alt = doc.name || "图片预览";
      container.appendChild(image);
      return;
    }
    if (doc.text) {
      container.innerHTML = '<pre class="text-preview">' + escapeHtml(doc.text) + "</pre>";
      return;
    }
    container.innerHTML = '<div class="empty-state">这份资料暂时没有可在线预览的内容，请下载原文件查看。</div>';
  }

  function openPreview(index) {
    const doc = (DATA.docs || [])[index];
    if (!doc) return;
    const modal = document.getElementById("modal");
    const title = document.getElementById("modal-title");
    const cat = document.getElementById("modal-cat");
    const body = document.getElementById("modal-body");
    const download = document.getElementById("modal-download");
    if (!modal || !title || !body || !download) return;
    title.textContent = doc.name || "资料预览";
    if (cat) cat.textContent = doc.cat || "";
    const dl = doc.dl || doc.file;
    if (dl) {
      download.hidden = false;
      download.href = fileUrl(dl);
      download.setAttribute("download", dl);
      download.textContent = "下载" + (doc.dlKind ? " " + doc.dlKind : "");
    } else {
      download.hidden = true;
    }
    renderPreviewBody(doc, body);
    if (doc.note) {
      const note = document.createElement("p");
      note.className = "preview-note";
      note.textContent = doc.note;
      body.appendChild(note);
    }
    body.scrollTop = 0;
    modal.hidden = false;
    document.body.classList.add("modal-open");
    const close = document.getElementById("modal-close");
    if (close) close.focus();
  }

  function closeModal() {
    const modal = document.getElementById("modal");
    if (!modal) return;
    modal.hidden = true;
    document.body.classList.remove("modal-open");
  }

  /* ---------------------------------- special queries ---------------------------------- */
  function renderCounty(query) {
    const container = document.getElementById("county-results");
    if (!container) return;
    const lists = (DATA.poverty && DATA.poverty.lists) || [];
    const q = String(query || "").trim();
    const totalLines = lists.reduce(function (sum, list) {
      return sum + String(list.text || "").split(/\r?\n/).filter(function (line) { return line.trim(); }).length;
    }, 0);
    if (!q) {
      const summaries = lists
        .map(function (list) {
          const lines = String(list.text || "").split(/\r?\n/).filter(function (line) { return line.trim(); }).length;
          return (
            '<div class="county-summary-row"><span>' +
            escapeHtml(list.label || list.name || "参考名单") +
            "</span><span>" +
            lines +
            " 行</span></div>"
          );
        })
        .join("");
      container.innerHTML =
        '<div class="query-hint">输入县 / 市名，比如“阳山县”“恩平”。7 份参考名单共 ' +
        totalLines +
        " 行，会逐字匹配，一个地方可能同时命中多个名单。</div>" +
        summaries;
      return;
    }
    const needle = q.toLowerCase();
    const matches = [];
    lists.forEach(function (list) {
      const lines = String(list.text || "").split(/\r?\n/);
      lines.forEach(function (line) {
        if (line.toLowerCase().indexOf(needle) !== -1) {
          matches.push({ label: list.label || list.name || "参考名单", line: line.trim() });
        }
      });
    });
    if (!matches.length) {
      container.innerHTML =
        '<div class="query-hint">没有在 7 份名单里找到“' + escapeHtml(q) + '”。可以只输入县名，或换一个写法再试。</div>';
      return;
    }
    const groups = [];
    const seen = {};
    matches.slice(0, 80).forEach(function (match) {
      const key = match.label;
      if (!seen[key]) {
        seen[key] = { label: key, lines: [] };
        groups.push(seen[key]);
      }
      seen[key].lines.push(match.line);
    });
    container.innerHTML = groups
      .map(function (group) {
        return (
          '<div class="county-group"><div class="county-label">' +
          escapeHtml(group.label) +
          "</div>" +
          group.lines.map(function (line) { return '<div class="county-line">' + escapeHtml(line) + "</div>"; }).join("") +
          "</div>"
        );
      })
      .join("");
  }

  function renderDiseases(query) {
    const container = document.getElementById("disease-list");
    if (!container) return;
    const diseases = (DATA.poverty && DATA.poverty.diseases) || [];
    const q = String(query || "").trim().toLowerCase();
    const list = diseases.filter(function (disease) {
      if (!q) return true;
      return ((disease.name || "") + " " + (disease.level || "") + " " + (disease.text || "")).toLowerCase().indexOf(q) !== -1;
    });
    if (!list.length) {
      container.innerHTML = '<div class="query-hint">没有找到匹配的疾病，换个关键词试试。</div>';
      return;
    }
    container.innerHTML = list
      .map(function (disease) {
        const level = disease.level || "";
        const levelClass = level.indexOf("轻") !== -1 ? "level-mild" : "level-severe";
        return (
          '<details class="disease-item"><summary><span>' +
          escapeHtml(disease.name) +
          '</span><span class="disease-level ' +
          levelClass +
          '">' +
          escapeHtml(level) +
          '</span></summary><div class="disease-body">' +
          escapeHtml(disease.text || "") +
          "</div></details>"
        );
      })
      .join("");
  }

  function renderNotice() {
    const container = document.getElementById("notice-content");
    if (!container) return;
    const poverty = DATA.poverty || {};
    const criteria = poverty.criteria || "";
    const notice = poverty.notice || "";
    if (!criteria && !notice) {
      const box = document.getElementById("notice-box");
      if (box) box.hidden = true;
      return;
    }
    container.innerHTML =
      (criteria ? "<h4>认定材料要点</h4><div>" + escapeHtml(criteria).replace(/\n/g, "<br>") + "</div>" : "") +
      (notice ? "<h4>2026—2027 学年通知原文</h4><div>" + escapeHtml(notice).replace(/\n/g, "<br>") + "</div>" : "");
  }

  /* ---------------------------------- calendar / usb / rules ---------------------------------- */
  function renderCalendar() {
    const container = document.getElementById("calendar-list");
    if (!container) return;
    container.innerHTML = (DATA.cal || [])
      .map(function (item) {
        return (
          '<div class="calendar-row"><div class="calendar-time">' +
          escapeHtml(item.t) +
          '</div><div class="calendar-work">' +
          escapeHtml(item.w) +
          "</div></div>"
        );
      })
      .join("");
  }

  function renderUsb() {
    const container = document.getElementById("usb-list");
    if (!container) return;
    container.innerHTML = (DATA.usb || [])
      .map(function (item) {
        return (
          '<div class="usb-card"><span class="usb-no">' +
          escapeHtml(item.w || "·") +
          '</span><div><div class="usb-name">' +
          escapeHtml(item.n) +
          '</div><div class="usb-work">对应工作 ' +
          escapeHtml(item.w || "") +
          "</div></div></div>"
        );
      })
      .join("");
  }

  function renderRules() {
    const rules = document.getElementById("rules-list");
    const notours = document.getElementById("notours-list");
    if (rules) {
      rules.innerHTML = (DATA.rules || [])
        .map(function (rule) {
          return (
            '<div class="rule-card"><h3 class="rule-title">' +
            escapeHtml(rule.t) +
            '</h3><p class="rule-text">' +
            escapeHtml(rule.d) +
            "</p></div>"
          );
        })
        .join("");
    }
    if (notours) {
      notours.innerHTML = (DATA.notours || [])
        .map(function (item) { return "<li>" + escapeHtml(item) + "</li>"; })
        .join("");
    }
  }

  /* ---------------------------------- search ---------------------------------- */
  const searchIndex = [];

  function addSearch(type, label, title, subtitle, text, action, id) {
    searchIndex.push({
      type: type,
      label: label,
      title: title || "",
      subtitle: subtitle || "",
      text: text || "",
      action: action,
      id: id === undefined || id === null ? "" : String(id),
      titleLower: String(title || "").toLowerCase(),
      subtitleLower: String(subtitle || "").toLowerCase(),
      textLower: String(text || "").toLowerCase()
    });
  }

  function buildSearchIndex() {
    (DATA.sops || []).forEach(function (s) {
      const parts = [s.title, s.when, s.archive]
        .concat(Array.isArray(s.steps) ? s.steps : [])
        .concat(Array.isArray(s.tips) ? s.tips : [])
        .concat(Array.isArray(s.kw) ? s.kw : []);
      addSearch("sop", "工作流程", s.title, s.when, parts.join(" "), "sop", s.no);
    });
    (DATA.docs || []).forEach(function (doc, index) {
      addSearch("doc", "资料", doc.name, doc.cat, doc.text || "", "doc", index);
    });
    (DATA.rules || []).forEach(function (rule) {
      addSearch("rule", "站内约定", rule.t, "站内原则", rule.d, "rules", "");
    });
    (DATA.notours || []).forEach(function (item) {
      addSearch("rule", "站内约定", item, "不归我们管", item, "rules", "");
    });
    (DATA.cal || []).forEach(function (item) {
      addSearch("cal", "时间表", item.t, item.w, item.w, "calendar", "");
    });
    (DATA.usb || []).forEach(function (item) {
      addSearch("usb", "U 盘", item.n, "对应工作 " + (item.w || ""), item.n, "usb", "");
    });
    ((DATA.poverty && DATA.poverty.diseases) || []).forEach(function (disease) {
      addSearch("disease", "疾病定义", disease.name, disease.level || "", disease.text || "", "disease", "");
    });
    ((DATA.poverty && DATA.poverty.lists) || []).forEach(function (list) {
      addSearch("county", "户籍名单", list.label || list.name, list.name, list.text || "", "county", "");
    });
  }

  function searchAll(query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return [];
    const terms = q.split(/\s+/).filter(Boolean);
    const results = [];
    searchIndex.forEach(function (item) {
      const haystack = item.titleLower + " " + item.subtitleLower + " " + item.textLower;
      if (terms.length > 1 && !terms.every(function (term) { return haystack.indexOf(term) !== -1; })) return;
      let score = 0;
      if (item.titleLower.indexOf(q) !== -1) score += 120;
      if (item.titleLower.indexOf(q) === 0) score += 40;
      if (item.subtitleLower.indexOf(q) !== -1) score += 30;
      if (item.textLower.indexOf(q) !== -1) score += 12;
      if (terms.length > 1) {
        score += terms.filter(function (term) { return item.titleLower.indexOf(term) !== -1; }).length * 10;
      }
      if (score <= 0) return;
      let snippet = item.subtitle;
      const hit = item.textLower.indexOf(q);
      if (hit !== -1) {
        const start = Math.max(0, hit - 34);
        const end = Math.min(item.text.length, hit + 72);
        snippet =
          (start > 0 ? "…" : "") +
          item.text.slice(start, end).replace(/\s+/g, " ") +
          (end < item.text.length ? "…" : "");
      }
      results.push({
        label: item.label,
        title: item.title,
        subtitle: item.subtitle,
        snippet: snippet,
        action: item.action,
        id: item.id,
        score: score
      });
    });
    results.sort(function (a, b) { return b.score - a.score; });
    return results.slice(0, 20);
  }

  function hideSearchPanel() {
    const panel = document.getElementById("search-panel");
    if (panel) panel.hidden = true;
  }

  function renderSearchResults(query, results) {
    const panel = document.getElementById("search-panel");
    if (!panel) return;
    if (!results.length) {
      panel.innerHTML =
        '<div class="search-panel-head">搜索“' +
        escapeHtml(query) +
        '”</div><div class="search-empty">没有找到相关内容。可以试试更短的关键词，或在对应板块里按类别筛选。</div>';
      panel.hidden = false;
      return;
    }
    panel.innerHTML =
      '<div class="search-panel-head">搜索“' +
      escapeHtml(query) +
      "” · 找到 " +
      results.length +
      " 条</div>" +
      results
        .map(function (item) {
          return (
            '<button type="button" class="search-result" data-action="' +
            item.action +
            '" data-id="' +
            escapeAttr(item.id) +
            '" data-query="' +
            escapeAttr(query) +
            '"><span class="result-type">' +
            escapeHtml(item.label) +
            '</span><span class="result-title">' +
            escapeHtml(item.title) +
            '</span><span class="result-snippet">' +
            escapeHtml(item.snippet || item.subtitle) +
            "</span></button>"
          );
        })
        .join("");
    panel.hidden = false;
  }

  function runGlobalSearch() {
    const input = document.getElementById("global-search");
    const clear = document.getElementById("search-clear");
    if (!input) return;
    const query = input.value.trim();
    if (clear) clear.hidden = !query;
    if (!query) {
      hideSearchPanel();
      return;
    }
    renderSearchResults(query, searchAll(query));
  }

  function handleSearchResult(event) {
    const button = event.target.closest(".search-result");
    if (!button) return;
    const action = button.getAttribute("data-action");
    const id = button.getAttribute("data-id");
    const query = button.getAttribute("data-query") || "";
    hideSearchPanel();
    if (action === "sop") {
      openSopById(id);
    } else if (action === "doc") {
      openPreview(Number(id));
    } else if (action === "rules") {
      scrollToId("rules");
    } else if (action === "calendar") {
      scrollToId("calendar");
    } else if (action === "usb") {
      scrollToId("usb");
    } else if (action === "disease") {
      const diseaseInput = document.getElementById("disease-search");
      if (diseaseInput) diseaseInput.value = query;
      renderDiseases(query);
      scrollToId("special");
    } else if (action === "county") {
      const countyInput = document.getElementById("county-search");
      if (countyInput) countyInput.value = query;
      renderCounty(query);
      scrollToId("special");
    }
  }

  /* ---------------------------------- events ---------------------------------- */
  function bindEvents() {
    const globalSearch = document.getElementById("global-search");
    const searchClear = document.getElementById("search-clear");
    const searchPanel = document.getElementById("search-panel");
    const navSearch = document.getElementById("nav-search");
    const docSearch = document.getElementById("doc-search");
    const docFilters = document.getElementById("doc-filters");
    const docGrid = document.getElementById("doc-grid");
    const sopList = document.getElementById("sop-list");
    const countySearch = document.getElementById("county-search");
    const diseaseSearch = document.getElementById("disease-search");
    const modal = document.getElementById("modal");
    const modalClose = document.getElementById("modal-close");

    if (globalSearch) {
      globalSearch.addEventListener("input", function () {
        const clear = document.getElementById("search-clear");
        if (clear) clear.hidden = !globalSearch.value.trim();
        clearTimeout(state.timers.search);
        state.timers.search = setTimeout(runGlobalSearch, 110);
      });
      globalSearch.addEventListener("focus", function () {
        if (globalSearch.value.trim()) runGlobalSearch();
      });
      globalSearch.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
          hideSearchPanel();
          globalSearch.blur();
        }
      });
    }

    if (searchClear) {
      searchClear.addEventListener("click", function () {
        if (globalSearch) {
          globalSearch.value = "";
          globalSearch.focus();
        }
        searchClear.hidden = true;
        hideSearchPanel();
      });
    }

    if (navSearch) {
      navSearch.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
        setTimeout(function () {
          if (globalSearch) globalSearch.focus({ preventScroll: true });
        }, 280);
      });
    }

    if (searchPanel) {
      searchPanel.addEventListener("click", handleSearchResult);
    }

    document.addEventListener("click", function (event) {
      if (!event.target.closest(".hero-search")) hideSearchPanel();
    });

    if (docFilters) {
      docFilters.addEventListener("click", function (event) {
        const chip = event.target.closest(".chip");
        if (!chip) return;
        state.activeCat = chip.getAttribute("data-cat") || "全部";
        renderFilters();
        renderDocs();
      });
    }

    if (docGrid) {
      docGrid.addEventListener("click", function (event) {
        const button = event.target.closest("[data-preview]");
        if (button) openPreview(Number(button.getAttribute("data-preview")));
      });
    }

    if (docSearch) {
      docSearch.addEventListener("input", function () {
        clearTimeout(state.timers.doc);
        state.timers.doc = setTimeout(function () {
          state.docQuery = docSearch.value;
          renderDocs();
        }, 110);
      });
    }

    if (sopList) {
      sopList.addEventListener("click", function (event) {
        const check = event.target.closest("[data-check]");
        if (check) {
          event.stopPropagation();
          const no = check.getAttribute("data-check");
          setDone(no, !completed.has(String(no)));
          return;
        }
        const head = event.target.closest("[data-toggle]");
        if (head) toggleSop(head.closest(".sop-card"));
      });
      sopList.addEventListener("keydown", function (event) {
        if (event.key !== "Enter" && event.key !== " ") return;
        if (!event.target.matches("[data-toggle]")) return;
        const head = event.target.closest("[data-toggle]");
        if (head) {
          event.preventDefault();
          toggleSop(head.closest(".sop-card"));
        }
      });
    }

    const expandAll = document.getElementById("expand-all");
    const collapseAll = document.getElementById("collapse-all");
    const resetProgress = document.getElementById("reset-progress");
    if (expandAll) {
      expandAll.addEventListener("click", function () {
        $$(".sop-card", sopList).forEach(function (card) {
          const body = $(".sop-body", card);
          const head = $(".sop-head", card);
          if (body && head && body.hidden) {
            body.hidden = false;
            card.classList.add("open");
            head.setAttribute("aria-expanded", "true");
          }
        });
      });
    }
    if (collapseAll) {
      collapseAll.addEventListener("click", function () {
        $$(".sop-card", sopList).forEach(function (card) {
          const body = $(".sop-body", card);
          const head = $(".sop-head", card);
          if (body && head && !body.hidden) {
            body.hidden = true;
            card.classList.remove("open");
            head.setAttribute("aria-expanded", "false");
          }
        });
      });
    }
    if (resetProgress) {
      resetProgress.addEventListener("click", function () {
        if (!window.confirm("确定要清空所有 SOP 完成进度吗？")) return;
        completed = new Set();
        saveCompleted();
        $$(".sop-card", sopList).forEach(function (card) {
          card.classList.remove("done");
          const check = $(".sop-check", card);
          if (check) {
            check.classList.remove("done");
            check.setAttribute("aria-pressed", "false");
            check.setAttribute("aria-label", "标记为已完成");
            check.title = "做完了，点一下打勾";
          }
        });
        updateProgress();
      });
    }

    if (countySearch) {
      countySearch.addEventListener("input", function () {
        clearTimeout(state.timers.county);
        state.timers.county = setTimeout(function () { renderCounty(countySearch.value); }, 110);
      });
    }
    if (diseaseSearch) {
      diseaseSearch.addEventListener("input", function () {
        clearTimeout(state.timers.disease);
        state.timers.disease = setTimeout(function () { renderDiseases(diseaseSearch.value); }, 110);
      });
    }

    if (modal) {
      modal.addEventListener("click", function (event) {
        if (event.target.matches("[data-close]")) closeModal();
      });
    }
    if (modalClose) {
      modalClose.addEventListener("click", closeModal);
    }
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && modal && !modal.hidden) closeModal();
    });

    const toTop = document.getElementById("to-top");
    if (toTop) {
      window.addEventListener("scroll", function () {
        toTop.classList.toggle("show", window.scrollY > 500);
      }, { passive: true });
      toTop.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
  }

  function init() {
    initStats();
    renderSops();
    renderFilters();
    renderDocs();
    renderCounty("");
    renderDiseases("");
    renderNotice();
    renderCalendar();
    renderUsb();
    renderRules();
    buildSearchIndex();
    bindEvents();
  }

  init();
})();
