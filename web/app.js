(() => {
  "use strict";

  const THEME_KEY = "hs-theme";
  const VALID_THEMES = ["system", "light", "dark"];
  const VALID_TABS = ["files", "sites", "scripts"];
  const MAX_LOG_LINES = 1000;

  // --- Static Trusted SVG Icon Factory ---
  const SVG_NS = "http://www.w3.org/2000/svg";
  const ICON_PATHS = {
    folder: `<path d="M3 7a2 2 0 0 1 2-2h4.2a2 2 0 0 1 1.4.6l1.3 1.3a2 2 0 0 0 1.4.6H19a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>`,
    parent: `<path d="M9 14L4 9l5-5"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>`,
    image: `<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="M21 15l-4.5-4.5L7 20"/>`,
    archive: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M10 13h4"/>`,
    code: `<path d="M8.5 8L4 12l4.5 4"/><path d="M15.5 8L20 12l-4.5 4"/><path d="M13.5 6l-3 12"/>`,
    audio: `<path d="M9 18V6l11-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>`,
    video: `<rect x="3" y="5" width="14" height="14" rx="2"/><path d="M17 10l4-2.5v9L17 14z"/>`,
    doc: `<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="13" y2="17"/>`,
    file: `<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>`,
    chevronRight: `<path d="M9 6l6 6-6 6"/>`,
    chevronUp: `<path d="M7 14l5-5 5 5"/>`,
    download: `<path d="M12 4v12"/><path d="M7 11l5 5 5-5"/><path d="M4 20h16"/>`,
    trash: `<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/>`,
    external: `<path d="M14 5h5v5"/><path d="M10 14L19 5"/><path d="M19 14v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>`,
    copy: `<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>`,
    check: `<path d="M5 12.5l4.5 4.5L19 7.5"/>`,
    play: `<path d="M7 5l12 7-12 7z" fill="currentColor" stroke="none"/>`,
    stop: `<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>`,
    monitor: `<rect x="3" y="4" width="18" height="12" rx="2"/><line x1="8" y1="20" x2="16" y2="20"/><line x1="12" y1="16" x2="12" y2="20"/>`,
    sun: `<circle cx="12" cy="12" r="4"/><line x1="12" y1="2.5" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="21.5"/><line x1="2.5" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="21.5" y2="12"/><line x1="5.3" y1="5.3" x2="7.1" y2="7.1"/><line x1="16.9" y1="16.9" x2="18.7" y2="18.7"/><line x1="18.7" y1="5.3" x2="16.9" y2="7.1"/><line x1="7.1" y1="16.9" x2="5.3" y2="18.7"/>`,
    moon: `<path d="M20 14.5A8 8 0 0 1 9.5 4a8.2 8.2 0 1 0 10.5 10.5z"/>`,
  };

  function createIcon(name, size = 16, strokeWidth = 1.65) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", String(strokeWidth));
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = ICON_PATHS[name] || ICON_PATHS.file;
    return svg;
  }

  function getFileCategory(name) {
    const dot = name.lastIndexOf(".");
    if (dot <= 0) return "file";
    const ext = name.slice(dot + 1).toLowerCase();
    if (["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico", "avif", "heic"].includes(ext)) return "image";
    if (["zip", "tar", "gz", "bz2", "xz", "7z", "rar", "zst"].includes(ext)) return "archive";
    if (["py", "js", "ts", "jsx", "tsx", "html", "css", "json", "toml", "yaml", "yml", "sh", "bash", "c", "cpp", "h", "rs", "go", "sql", "xml", "ini", "conf", "env"].includes(ext)) return "code";
    if (["mp3", "wav", "flac", "ogg", "m4a", "aac", "opus"].includes(ext)) return "audio";
    if (["mp4", "mkv", "webm", "mov", "avi", "m4v"].includes(ext)) return "video";
    if (["pdf", "txt", "md", "doc", "docx", "odt", "rtf", "csv", "xls", "xlsx", "pptx"].includes(ext)) return "doc";
    return "file";
  }

  // --- State ---
  const state = {
    theme: "system",
    activeTab: "files",
    currentPath: "",
    filesItems: [],
    filesQuery: "",
    sortKey: "name",
    sortDir: "asc",
    selectedPaths: new Set(),
    lastSelectedIndex: null,
    bulkDeleting: false,
    bulkDownloading: false,
    uploading: false,
    dragDepth: 0,
    scripts: [],
    selectedScript: null,
    ws: null,
    wsReconnectTimer: null,
    wsReconnectDelay: 1000,
    logLines: [],
    logFilter: "",
    autoScroll: true,
    hasLoadedScriptsOnce: false,
  };

  // --- DOM Refs ---
  const allTabButtons = document.querySelectorAll("[data-tab]");
  const tabPanels = {
    files: document.getElementById("tab-files"),
    sites: document.getElementById("tab-sites"),
    scripts: document.getElementById("tab-scripts"),
  };
  const themeButtons = document.querySelectorAll("[data-theme-choice]");
  const btnMobileTheme = document.getElementById("btn-mobile-theme");
  const navScriptsDot = document.getElementById("nav-scripts-dot");
  const mobileScriptsDot = document.getElementById("mobile-scripts-dot");
  const toastEl = document.getElementById("toast");

  // Confirm dialog DOM
  const confirmDialog = document.getElementById("confirm-dialog");
  const confirmTitle = document.getElementById("confirm-title");
  const confirmMessage = document.getElementById("confirm-message");
  const confirmOk = document.getElementById("confirm-ok");

  // Drop overlay DOM
  const dropOverlay = document.getElementById("drop-overlay");
  const dropOverlayTarget = document.getElementById("drop-overlay-target");

  // Files DOM
  const breadcrumbsEl = document.getElementById("breadcrumbs");
  const filesSummaryEl = document.getElementById("files-summary");
  const filesSearchInput = document.getElementById("files-search");
  const filesSearchClear = document.getElementById("files-search-clear");
  const btnNewFolder = document.getElementById("btn-new-folder");
  const btnUpload = document.getElementById("btn-upload");
  const btnEmptyUpload = document.getElementById("btn-empty-upload");
  const btnRefreshFiles = document.getElementById("btn-refresh-files");
  const fileInput = document.getElementById("file-input");
  const inlineFolderForm = document.getElementById("inline-folder-form");
  const inlineFolderInput = document.getElementById("inline-folder-input");
  const btnCancelFolder = document.getElementById("btn-cancel-folder");
  const uploadProgressWrap = document.getElementById("upload-progress-wrap");
  const uploadStatusText = document.getElementById("upload-status-text");
  const uploadPercentText = document.getElementById("upload-percent-text");
  const uploadProgressBar = document.getElementById("upload-progress-bar");
  const bulkActionBar = document.getElementById("bulk-action-bar");
  const bulkSelectionCount = document.getElementById("bulk-selection-count");
  const bulkSelectionMeta = document.getElementById("bulk-selection-meta");
  const btnBulkDownload = document.getElementById("btn-bulk-download");
  const btnBulkDownloadLabel = document.getElementById("btn-bulk-download-label");
  const btnBulkDelete = document.getElementById("btn-bulk-delete");
  const btnBulkClear = document.getElementById("btn-bulk-clear");
  const selectAllCheckbox = document.getElementById("files-select-all");
  const sortButtons = document.querySelectorAll(".sort-btn");
  const fileListEl = document.getElementById("file-list");
  const filesEmptyEl = document.getElementById("files-empty");
  const filesEmptyTitle = document.getElementById("files-empty-title");
  const filesEmptyDesc = document.getElementById("files-empty-desc");

  // Sites DOM
  const sitesSummaryEl = document.getElementById("sites-summary");
  const sitesGridEl = document.getElementById("sites-grid");
  const sitesEmptyEl = document.getElementById("sites-empty");
  const btnRefreshSites = document.getElementById("btn-refresh-sites");

  // Scripts DOM
  const scriptsSummaryEl = document.getElementById("scripts-summary");
  const scriptsListEl = document.getElementById("scripts-list");
  const scriptsEmptyEl = document.getElementById("scripts-empty");
  const btnRefreshScripts = document.getElementById("btn-refresh-scripts");
  const terminalScriptName = document.getElementById("terminal-script-name");
  const terminalScriptStatus = document.getElementById("terminal-script-status");
  const btnTerminalToggle = document.getElementById("btn-terminal-toggle");
  const wsStatusEl = document.getElementById("ws-status");
  const wsStatusText = document.getElementById("ws-status-text");
  const terminalFilterInput = document.getElementById("terminal-filter");
  const terminalFilterCount = document.getElementById("terminal-filter-count");
  const btnCopyLogs = document.getElementById("btn-copy-logs");
  const btnClearTerminal = document.getElementById("btn-clear-terminal");
  const terminalOutput = document.getElementById("terminal-output");
  const btnScrollBottom = document.getElementById("btn-scroll-bottom");

  // Insert sort chevron icons once
  sortButtons.forEach((btn) => {
    const ind = btn.querySelector(".sort-indicator");
    if (ind) ind.appendChild(createIcon("chevronUp", 12, 2));
  });

  // --- Helpers ---
  let toastTimer = null;
  function showToast(message, type = "") {
    toastEl.textContent = message;
    toastEl.className = "toast" + (type ? " " + type : "");
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  function pulseRefreshBtn(btn) {
    btn.classList.remove("spinning");
    void btn.offsetWidth;
    btn.classList.add("spinning");
  }

  async function apiJson(url, options = {}) {
    const resp = await fetch(url, options);
    let data = null;
    try {
      data = await resp.json();
    } catch {
      data = null;
    }
    if (!resp.ok) {
      const detail = data && data.detail ? data.detail : `HTTP ${resp.status}`;
      const err = new Error(detail);
      err.status = resp.status;
      throw err;
    }
    return data;
  }

  function pluralize(count, one, few, many) {
    const mod100 = Math.abs(count) % 100;
    const mod10 = mod100 % 10;
    if (mod100 > 10 && mod100 < 20) return many;
    if (mod10 > 1 && mod10 < 5) return few;
    if (mod10 === 1) return one;
    return many;
  }

  function formatSize(bytes) {
    if (bytes === null || bytes === undefined || Number.isNaN(Number(bytes))) {
      return "—";
    }
    const num = Number(bytes);
    if (num < 1024) return `${num} B`;
    const units = ["KB", "MB", "GB", "TB"];
    let value = num / 1024;
    let idx = 0;
    while (value >= 1024 && idx < units.length - 1) {
      value /= 1024;
      idx += 1;
    }
    return `${value.toFixed(value >= 10 ? 1 : 2)} ${units[idx]}`;
  }

  function formatDate(value) {
    if (value === null || value === undefined || value === "") return "—";
    let date;
    if (typeof value === "number") {
      date = new Date(value < 1e12 ? value * 1000 : value);
    } else {
      date = new Date(value);
    }
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString("ru-RU", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function joinRelPath(base, name) {
    const cleanBase = (base || "").replace(/^\/+|\/+$/g, "");
    const cleanName = (name || "").replace(/^\/+|\/+$/g, "");
    if (!cleanBase) return cleanName;
    if (!cleanName) return cleanBase;
    return `${cleanBase}/${cleanName}`;
  }

  function parentPath(relPath) {
    const parts = (relPath || "").split("/").filter(Boolean);
    parts.pop();
    return parts.join("/");
  }

  function encodePathSegments(relPath) {
    return (relPath || "")
      .split("/")
      .filter(Boolean)
      .map((s) => encodeURIComponent(s))
      .join("/");
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // fallback below
      }
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  // --- Custom Confirm Dialog ---
  let confirmResolver = null;
  function showConfirm({ title, message, okLabel = "Удалить" }) {
    if (typeof confirmDialog.showModal !== "function") {
      return Promise.resolve(window.confirm(`${title}\n\n${message}`));
    }
    confirmTitle.textContent = title;
    confirmMessage.textContent = message;
    confirmOk.textContent = okLabel;
    confirmDialog.returnValue = "cancel";
    confirmDialog.showModal();
    return new Promise((resolve) => {
      confirmResolver = resolve;
    });
  }

  confirmDialog.addEventListener("close", () => {
    if (confirmResolver) {
      const resolve = confirmResolver;
      confirmResolver = null;
      resolve(confirmDialog.returnValue === "confirm");
    }
  });

  confirmDialog.addEventListener("click", (ev) => {
    if (ev.target === confirmDialog) {
      confirmDialog.close("cancel");
    }
  });

  // --- Theme Manager ---
  const THEME_LABELS = {
    system: "Тема: авто (как в системе)",
    light: "Тема: светлая",
    dark: "Тема: тёмная",
  };
  const THEME_ICONS = {
    system: "monitor",
    light: "sun",
    dark: "moon",
  };

  function readSavedTheme() {
    try {
      const val = localStorage.getItem(THEME_KEY);
      if (VALID_THEMES.includes(val)) return val;
    } catch {
      // ignore storage errors
    }
    return "system";
  }

  function applyTheme(choice, persist = true) {
    const next = VALID_THEMES.includes(choice) ? choice : "system";
    state.theme = next;
    if (next === "system") {
      document.documentElement.removeAttribute("data-theme");
    } else {
      document.documentElement.setAttribute("data-theme", next);
    }
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        // ignore storage errors
      }
    }
    themeButtons.forEach((btn) => {
      const active = btn.dataset.themeChoice === next;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    btnMobileTheme.textContent = "";
    btnMobileTheme.appendChild(createIcon(THEME_ICONS[next], 17, 1.7));
    btnMobileTheme.title = THEME_LABELS[next];
    btnMobileTheme.setAttribute("aria-label", THEME_LABELS[next]);
  }

  themeButtons.forEach((btn) => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.themeChoice));
  });

  btnMobileTheme.addEventListener("click", () => {
    const idx = VALID_THEMES.indexOf(state.theme);
    const next = VALID_THEMES[(idx + 1) % VALID_THEMES.length];
    applyTheme(next);
    const shortLabels = { system: "Тема: как в системе", light: "Светлая тема", dark: "Тёмная тема" };
    showToast(shortLabels[next]);
  });

  // --- Hash Router ---
  function buildHash(tab, sub = "") {
    if (tab === "files") {
      const encoded = encodePathSegments(sub);
      return encoded ? `#files/${encoded}` : "#files";
    }
    if (tab === "scripts") {
      return sub ? `#scripts/${encodeURIComponent(sub)}` : "#scripts";
    }
    return "#sites";
  }

  function parseHash() {
    const raw = (window.location.hash || "").replace(/^#/, "");
    if (!raw) return { tab: "files", sub: "" };
    const slashIdx = raw.indexOf("/");
    const tabRaw = slashIdx === -1 ? raw : raw.slice(0, slashIdx);
    const restRaw = slashIdx === -1 ? "" : raw.slice(slashIdx + 1);
    const tab = VALID_TABS.includes(tabRaw) ? tabRaw : "files";
    let sub = "";
    if (restRaw) {
      if (tab === "files") {
        sub = restRaw
          .split("/")
          .filter(Boolean)
          .map((seg) => {
            try {
              return decodeURIComponent(seg);
            } catch {
              return seg;
            }
          })
          .join("/");
      } else if (tab === "scripts") {
        try {
          sub = decodeURIComponent(restRaw);
        } catch {
          sub = restRaw;
        }
      }
    }
    return { tab, sub };
  }

  function updateHash(tab, sub = "", replace = false) {
    const nextHash = buildHash(tab, sub);
    if (window.location.hash === nextHash) return;
    if (replace) {
      history.replaceState(null, "", nextHash);
    } else {
      history.pushState(null, "", nextHash);
    }
  }

  // --- Tabs ---
  function setActiveTabUI(tabName) {
    state.activeTab = tabName;
    allTabButtons.forEach((btn) => {
      const isActive = btn.dataset.tab === tabName;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });
    Object.entries(tabPanels).forEach(([name, panel]) => {
      const isActive = name === tabName;
      panel.classList.toggle("active", isActive);
      panel.hidden = !isActive;
    });
    if (tabName !== "files") {
      resetDragOverlay();
      closeInlineFolder();
    }
  }

  async function navigate({ tab, sub = "", push = true, replace = false }) {
    const validTab = VALID_TABS.includes(tab) ? tab : "files";
    setActiveTabUI(validTab);

    if (validTab === "files") {
      const targetPath = sub || "";
      updateHash("files", targetPath, replace || !push);
      await loadFiles(targetPath);
    } else if (validTab === "sites") {
      updateHash("sites", "", replace || !push);
      await loadSites();
    } else if (validTab === "scripts") {
      const targetScript = sub || state.selectedScript || "";
      updateHash("scripts", targetScript, replace || !push);
      await loadScripts(targetScript || null);
    }
  }

  allTabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.tab;
      if (tab === "files") {
        navigate({ tab: "files", sub: state.currentPath });
      } else if (tab === "scripts") {
        navigate({ tab: "scripts", sub: state.selectedScript || "" });
      } else {
        navigate({ tab: "sites" });
      }
    });
  });

  window.addEventListener("hashchange", () => {
    const route = parseHash();
    if (route.tab === "files" && (state.activeTab !== "files" || route.sub !== state.currentPath)) {
      navigate({ tab: "files", sub: route.sub, push: false });
    } else if (route.tab === "sites" && state.activeTab !== "sites") {
      navigate({ tab: "sites", push: false });
    } else if (route.tab === "scripts") {
      if (state.activeTab !== "scripts" || (route.sub || null) !== state.selectedScript) {
        navigate({ tab: "scripts", sub: route.sub, push: false });
      }
    }
  });

  // =========================================================================
  // Tab 1: Файлы
  // =========================================================================
  function renderBreadcrumbs(relPath) {
    breadcrumbsEl.textContent = "";
    const parts = (relPath || "").split("/").filter(Boolean);

    const rootEl =
      parts.length === 0 ? document.createElement("span") : document.createElement("button");
    rootEl.textContent = "Файлы";
    if (parts.length === 0) {
      rootEl.className = "crumb-current";
    } else {
      rootEl.type = "button";
      rootEl.className = "crumb-btn";
      rootEl.addEventListener("click", () => navigate({ tab: "files", sub: "" }));
    }
    breadcrumbsEl.appendChild(rootEl);

    let acc = "";
    parts.forEach((part, idx) => {
      const sep = document.createElement("span");
      sep.className = "crumb-sep";
      sep.appendChild(createIcon("chevronRight", 18, 1.7));
      breadcrumbsEl.appendChild(sep);

      acc = acc ? `${acc}/${part}` : part;
      const target = acc;
      const isLast = idx === parts.length - 1;
      const node = document.createElement(isLast ? "span" : "button");
      node.textContent = part;
      if (isLast) {
        node.className = "crumb-current";
      } else {
        node.type = "button";
        node.className = "crumb-btn";
        node.addEventListener("click", () => navigate({ tab: "files", sub: target }));
      }
      breadcrumbsEl.appendChild(node);
    });
  }

  function updateSortHeaders() {
    sortButtons.forEach((btn) => {
      const active = btn.dataset.sort === state.sortKey;
      btn.classList.toggle("active", active);
      btn.classList.toggle("desc", active && state.sortDir === "desc");
    });
  }

  function getFilteredAndSortedItems() {
    const query = state.filesQuery.trim().toLowerCase();
    const list = query
      ? state.filesItems.filter((item) => item.name.toLowerCase().includes(query))
      : [...state.filesItems];

    const dirMul = state.sortDir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      // Always keep directories grouped above files
      if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
      if (state.sortKey === "size") {
        const diff = (Number(a.size) || 0) - (Number(b.size) || 0);
        if (diff !== 0) return diff * dirMul;
      } else if (state.sortKey === "modified") {
        const ta = new Date(a.modified || 0).getTime() || 0;
        const tb = new Date(b.modified || 0).getTime() || 0;
        if (ta !== tb) return (ta - tb) * dirMul;
      }
      return a.name.localeCompare(b.name, "ru", { numeric: true, sensitivity: "base" }) * dirMul;
    });
    return list;
  }

  function updateFilesSummary(visibleItems) {
    const total = state.filesItems.length;
    const query = state.filesQuery.trim();
    if (query) {
      filesSummaryEl.textContent = `Найдено: ${visibleItems.length} из ${total}`;
      return;
    }
    if (total === 0) {
      filesSummaryEl.textContent = "Папка пуста";
      return;
    }
    let dirs = 0;
    let files = 0;
    state.filesItems.forEach((item) => {
      if (item.type === "dir") dirs += 1;
      else files += 1;
    });
    const parts = [];
    if (dirs > 0) parts.push(`${dirs} ${pluralize(dirs, "папка", "папки", "папок")}`);
    if (files > 0) parts.push(`${files} ${pluralize(files, "файл", "файла", "файлов")}`);
    filesSummaryEl.textContent = parts.join(" · ");
  }

  function getItemPath(item) {
    return item.path || joinRelPath(state.currentPath, item.name);
  }

  function pruneSelection(validItems) {
    const validSet = new Set(validItems.map((item) => getItemPath(item)));
    let changed = false;
    for (const p of Array.from(state.selectedPaths)) {
      if (!validSet.has(p)) {
        state.selectedPaths.delete(p);
        changed = true;
      }
    }
    if (changed || state.selectedPaths.size === 0) {
      state.lastSelectedIndex = null;
    }
  }

  function clearSelection(sync = true) {
    state.selectedPaths.clear();
    state.lastSelectedIndex = null;
    if (sync) syncSelectionUI();
  }

  function syncSelectionUI(visibleItems = getFilteredAndSortedItems()) {
    const rows = fileListEl.querySelectorAll("tr[data-path]");
    rows.forEach((tr) => {
      const path = tr.dataset.path;
      const isSelected = state.selectedPaths.has(path);
      tr.classList.toggle("is-selected", isSelected);
      const cb = tr.querySelector(".file-checkbox");
      if (cb) cb.checked = isSelected;
    });

    const selectedItems = visibleItems.filter((item) =>
      state.selectedPaths.has(getItemPath(item))
    );

    if (selectAllCheckbox) {
      selectAllCheckbox.disabled = visibleItems.length === 0;
      selectAllCheckbox.checked =
        visibleItems.length > 0 && selectedItems.length === visibleItems.length;
      selectAllCheckbox.indeterminate =
        selectedItems.length > 0 && selectedItems.length < visibleItems.length;
    }

    if (selectedItems.length === 0) {
      bulkActionBar.hidden = true;
      bulkSelectionMeta.hidden = true;
      bulkSelectionMeta.textContent = "";
      return;
    }

    const files = [];
    const dirs = [];
    let totalFileSize = 0;
    selectedItems.forEach((item) => {
      if (item.type === "dir") {
        dirs.push(item);
      } else {
        files.push(item);
        totalFileSize += Number(item.size) || 0;
      }
    });

    bulkActionBar.hidden = false;
    bulkSelectionCount.textContent = `Выбрано: ${selectedItems.length}`;

    if (dirs.length === 0) {
      bulkSelectionMeta.textContent = formatSize(totalFileSize);
      bulkSelectionMeta.hidden = false;
    } else if (files.length === 0) {
      bulkSelectionMeta.textContent = `${dirs.length} ${pluralize(
        dirs.length,
        "папка",
        "папки",
        "папок"
      )}`;
      bulkSelectionMeta.hidden = false;
    } else {
      bulkSelectionMeta.textContent = `${files.length} ${pluralize(
        files.length,
        "файл",
        "файла",
        "файлов"
      )} (${formatSize(totalFileSize)}), ${dirs.length} ${pluralize(
        dirs.length,
        "папка",
        "папки",
        "папок"
      )}`;
      bulkSelectionMeta.hidden = false;
    }

    btnBulkDownload.disabled =
      files.length === 0 || state.bulkDeleting || state.bulkDownloading;
    btnBulkDownload.title =
      files.length === 0 ? "Папки не скачиваются — выберите файлы" : "";
    if (files.length === 0) {
      btnBulkDownloadLabel.textContent = "Скачать";
    } else if (dirs.length > 0) {
      btnBulkDownloadLabel.textContent = `Скачать файлы (${files.length})`;
    } else if (files.length > 1) {
      btnBulkDownloadLabel.textContent = `Скачать (${files.length})`;
    } else {
      btnBulkDownloadLabel.textContent = "Скачать";
    }

    btnBulkDelete.disabled = state.bulkDeleting;
    btnBulkClear.disabled = state.bulkDeleting;
  }

  function renderFileList() {
    fileListEl.textContent = "";
    const relPath = state.currentPath;
    const visible = getFilteredAndSortedItems();
    const query = state.filesQuery.trim();

    pruneSelection(visible);
    updateSortHeaders();
    updateFilesSummary(visible);

    // Parent directory row inside subfolders when not filtering
    if (relPath && !query) {
      const tr = document.createElement("tr");
      tr.className = "is-folder";

      const tdCheckEmpty = document.createElement("td");
      tdCheckEmpty.className = "col-check";

      const td = document.createElement("td");
      td.colSpan = 4;

      const wrap = document.createElement("div");
      wrap.className = "item-name-cell";

      const icon = document.createElement("span");
      icon.className = "file-icon icon-parent";
      icon.appendChild(createIcon("parent", 17, 1.65));

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "folder-link";
      btn.textContent = "..";

      const goParent = () => navigate({ tab: "files", sub: parentPath(relPath) });
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        goParent();
      });
      tr.addEventListener("click", goParent);

      wrap.append(icon, btn);
      td.appendChild(wrap);
      tr.append(tdCheckEmpty, td);
      fileListEl.appendChild(tr);
    }

    if (visible.length === 0) {
      filesEmptyEl.hidden = false;
      if (query) {
        filesEmptyTitle.textContent = "Ничего не найдено";
        filesEmptyDesc.textContent = `В этой папке нет элементов по запросу «${query}».`;
        btnEmptyUpload.hidden = true;
      } else {
        filesEmptyTitle.textContent = "В этой папке пока пусто";
        filesEmptyDesc.textContent = "Перетащите файлы прямо в окно браузера или выберите их вручную.";
        btnEmptyUpload.hidden = false;
      }
      syncSelectionUI(visible);
      return;
    }

    filesEmptyEl.hidden = true;

    visible.forEach((item, idx) => {
      const isDir = item.type === "dir";
      const itemPath = getItemPath(item);
      const isSelected = state.selectedPaths.has(itemPath);

      const tr = document.createElement("tr");
      tr.dataset.path = itemPath;
      if (isDir) tr.classList.add("is-folder");
      if (isSelected) tr.classList.add("is-selected");

      // Checkbox column
      const tdCheck = document.createElement("td");
      tdCheck.className = "col-check";
      const checkLabel = document.createElement("label");
      checkLabel.className = "checkbox-hit";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "file-checkbox";
      cb.dataset.path = itemPath;
      cb.checked = isSelected;
      cb.setAttribute("aria-label", `Выбрать ${item.name}`);

      cb.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (
          ev.shiftKey &&
          state.lastSelectedIndex !== null &&
          state.lastSelectedIndex < visible.length
        ) {
          const start = Math.min(state.lastSelectedIndex, idx);
          const end = Math.max(state.lastSelectedIndex, idx);
          for (let i = start; i <= end; i += 1) {
            const p = getItemPath(visible[i]);
            if (cb.checked) state.selectedPaths.add(p);
            else state.selectedPaths.delete(p);
          }
        } else if (cb.checked) {
          state.selectedPaths.add(itemPath);
        } else {
          state.selectedPaths.delete(itemPath);
        }
        state.lastSelectedIndex = idx;
        syncSelectionUI(visible);
      });

      checkLabel.addEventListener("click", (ev) => ev.stopPropagation());
      tdCheck.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (ev.target === tdCheck) cb.click();
      });

      checkLabel.appendChild(cb);
      tdCheck.appendChild(checkLabel);

      // Name column
      const tdName = document.createElement("td");
      const nameWrap = document.createElement("div");
      nameWrap.className = "item-name-cell";

      const category = isDir ? "folder" : getFileCategory(item.name);
      const icon = document.createElement("span");
      icon.className = `file-icon icon-${category}`;
      icon.appendChild(createIcon(category, 19, 1.55));

      if (isDir) {
        const folderBtn = document.createElement("button");
        folderBtn.type = "button";
        folderBtn.className = "folder-link";
        folderBtn.textContent = item.name;
        const openFolder = () => navigate({ tab: "files", sub: itemPath });
        folderBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          openFolder();
        });
        tr.addEventListener("click", (ev) => {
          if (ev.target.closest(".row-actions, .col-check")) return;
          openFolder();
        });
        nameWrap.append(icon, folderBtn);
      } else {
        const nameSpan = document.createElement("span");
        nameSpan.className = "file-name-text";
        nameSpan.textContent = item.name;
        nameWrap.append(icon, nameSpan);
      }
      tdName.appendChild(nameWrap);

      // Size column
      const tdSize = document.createElement("td");
      tdSize.className = "col-size cell-muted";
      tdSize.textContent = isDir ? "—" : formatSize(item.size);

      // Modified column
      const tdDate = document.createElement("td");
      tdDate.className = "col-date cell-muted";
      tdDate.textContent = formatDate(item.modified);

      // Actions column
      const tdActions = document.createElement("td");
      tdActions.className = "col-actions";
      const actionsWrap = document.createElement("div");
      actionsWrap.className = "row-actions";

      if (!isDir) {
        const dlLink = document.createElement("a");
        dlLink.className = "row-action-btn";
        dlLink.href = `/api/storage/download?path=${encodeURIComponent(itemPath)}`;
        dlLink.setAttribute("download", item.name);
        dlLink.title = "Скачать";
        dlLink.setAttribute("aria-label", `Скачать ${item.name}`);
        dlLink.appendChild(createIcon("download", 16, 1.7));
        actionsWrap.appendChild(dlLink);
      }

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "row-action-btn delete";
      delBtn.title = "Удалить";
      delBtn.setAttribute("aria-label", `Удалить ${item.name}`);
      delBtn.appendChild(createIcon("trash", 16, 1.7));
      delBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        handleDeleteItem(item, itemPath);
      });
      actionsWrap.appendChild(delBtn);

      tdActions.appendChild(actionsWrap);
      tr.append(tdCheck, tdName, tdSize, tdDate, tdActions);
      fileListEl.appendChild(tr);
    });

    syncSelectionUI(visible);
  }

  async function loadFiles(relPath = "", allowFallback = true) {
    const prevPath = state.currentPath;
    try {
      const data = await apiJson(`/api/storage/list?path=${encodeURIComponent(relPath)}`);
      const nextPath = data.path || "";
      state.currentPath = nextPath;
      state.filesItems = Array.isArray(data.items) ? data.items : [];
      if (nextPath !== prevPath) {
        state.selectedPaths.clear();
        state.lastSelectedIndex = null;
      } else {
        pruneSelection(state.filesItems);
      }
      renderBreadcrumbs(state.currentPath);
      renderFileList();
    } catch (err) {
      if (err.status === 404 && relPath && allowFallback) {
        showToast("Папка не найдена — открыт корень хранилища", "error");
        updateHash("files", "", true);
        await loadFiles("", false);
        return;
      }
      showToast(`Ошибка загрузки списка: ${err.message}`, "error");
    }
  }

  // Sort headers
  sortButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.sort;
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
      } else {
        state.sortKey = key;
        state.sortDir = key === "modified" ? "desc" : "asc";
      }
      state.lastSelectedIndex = null;
      renderFileList();
    });
  });

  // Select all & bulk actions
  selectAllCheckbox.addEventListener("change", () => {
    const visible = getFilteredAndSortedItems();
    if (selectAllCheckbox.checked) {
      visible.forEach((item) => state.selectedPaths.add(getItemPath(item)));
    } else {
      state.selectedPaths.clear();
    }
    state.lastSelectedIndex = null;
    syncSelectionUI(visible);
  });

  btnBulkClear.addEventListener("click", () => clearSelection(true));

  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    if (state.activeTab !== "files" || state.selectedPaths.size === 0) return;
    if (confirmDialog.open) return;
    const tag = document.activeElement ? document.activeElement.tagName : "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    clearSelection(true);
  });

  // Search filter
  filesSearchInput.addEventListener("input", () => {
    state.filesQuery = filesSearchInput.value;
    filesSearchClear.hidden = !state.filesQuery;
    renderFileList();
  });

  filesSearchClear.addEventListener("click", () => {
    filesSearchInput.value = "";
    state.filesQuery = "";
    filesSearchClear.hidden = true;
    filesSearchInput.focus();
    renderFileList();
  });

  // Inline New Folder
  function openInlineFolder() {
    inlineFolderForm.hidden = false;
    inlineFolderInput.value = "";
    requestAnimationFrame(() => inlineFolderInput.focus());
  }

  function closeInlineFolder() {
    inlineFolderForm.hidden = true;
    inlineFolderInput.value = "";
  }

  btnNewFolder.addEventListener("click", () => {
    if (inlineFolderForm.hidden) {
      openInlineFolder();
    } else {
      inlineFolderInput.focus();
    }
  });

  btnCancelFolder.addEventListener("click", closeInlineFolder);

  inlineFolderInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      ev.preventDefault();
      closeInlineFolder();
    }
  });

  inlineFolderForm.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const name = inlineFolderInput.value.trim();
    if (!name) {
      inlineFolderInput.focus();
      return;
    }
    if (name.includes("/") || name.includes("\\") || name === ".." || name === ".") {
      showToast("Недопустимое имя папки", "error");
      inlineFolderInput.select();
      return;
    }

    const targetPath = joinRelPath(state.currentPath, name);
    try {
      await apiJson("/api/storage/mkdir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: targetPath }),
      });
      closeInlineFolder();
      showToast(`Папка «${name}» создана`, "success");
      await loadFiles(state.currentPath);
    } catch (err) {
      showToast(`Не удалось создать папку: ${err.message}`, "error");
    }
  });

  async function handleDeleteItem(item, itemPath) {
    const isDir = item.type === "dir";
    const confirmed = await showConfirm({
      title: isDir ? "Удалить папку?" : "Удалить файл?",
      message: isDir
        ? `Папка «${item.name}» будет удалена безвозвратно вместе со всем содержимым.`
        : `Файл «${item.name}» будет удалён безвозвратно.`,
      okLabel: "Удалить",
    });
    if (!confirmed) return;

    try {
      await apiJson(`/api/storage/delete?path=${encodeURIComponent(itemPath)}`, {
        method: "DELETE",
      });
      state.selectedPaths.delete(itemPath);
      showToast(`Удалено: ${item.name}`, "success");
      await loadFiles(state.currentPath);
    } catch (err) {
      showToast(`Ошибка удаления: ${err.message}`, "error");
    }
  }

  function triggerFileDownload(item) {
    const itemPath = getItemPath(item);
    const link = document.createElement("a");
    link.href = `/api/storage/download?path=${encodeURIComponent(itemPath)}`;
    link.setAttribute("download", item.name);
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function handleBulkDownload() {
    if (state.bulkDownloading || state.bulkDeleting) return;
    const selectedItems = getFilteredAndSortedItems().filter((item) =>
      state.selectedPaths.has(getItemPath(item))
    );
    const files = selectedItems.filter((item) => item.type !== "dir");
    const dirs = selectedItems.filter((item) => item.type === "dir");

    if (files.length === 0) {
      showToast("Выберите хотя бы один файл (папки не скачиваются)");
      return;
    }

    state.bulkDownloading = true;
    syncSelectionUI();
    try {
      for (let i = 0; i < files.length; i += 1) {
        if (i > 0) {
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
        triggerFileDownload(files[i]);
      }

      if (dirs.length > 0) {
        showToast(
          `Скачивание файлов: ${files.length} (папки пропущены: ${dirs.length})`,
          "success"
        );
      } else if (files.length === 1) {
        showToast(`Скачивание: ${files[0].name}`, "success");
      } else {
        showToast(`Запущено скачивание файлов: ${files.length}`, "success");
      }
    } finally {
      state.bulkDownloading = false;
      syncSelectionUI();
    }
  }

  async function handleBulkDelete() {
    if (state.bulkDeleting) return;
    const selectedItems = getFilteredAndSortedItems().filter((item) =>
      state.selectedPaths.has(getItemPath(item))
    );
    if (selectedItems.length === 0) return;

    if (selectedItems.length === 1) {
      const only = selectedItems[0];
      await handleDeleteItem(only, getItemPath(only));
      return;
    }

    const dirsCount = selectedItems.filter((item) => item.type === "dir").length;
    const filesCount = selectedItems.length - dirsCount;

    const parts = [];
    if (filesCount > 0) {
      parts.push(`${filesCount} ${pluralize(filesCount, "файл", "файла", "файлов")}`);
    }
    if (dirsCount > 0) {
      parts.push(`${dirsCount} ${pluralize(dirsCount, "папка", "папки", "папок")}`);
    }

    const message =
      dirsCount > 0
        ? `Будут удалены безвозвратно: ${parts.join(" и ")} (папки — вместе со всем содержимым).`
        : `Будут удалены безвозвратно: ${parts.join(" и ")}.`;

    const confirmed = await showConfirm({
      title: `Удалить выбранное (${selectedItems.length})?`,
      message,
      okLabel: `Удалить (${selectedItems.length})`,
    });
    if (!confirmed) return;

    state.bulkDeleting = true;
    syncSelectionUI();

    let deletedCount = 0;
    let failedCount = 0;
    try {
      for (const item of selectedItems) {
        const itemPath = getItemPath(item);
        try {
          await apiJson(`/api/storage/delete?path=${encodeURIComponent(itemPath)}`, {
            method: "DELETE",
          });
          state.selectedPaths.delete(itemPath);
          deletedCount += 1;
        } catch {
          failedCount += 1;
        }
      }

      if (failedCount === 0) {
        showToast(`Удалено элементов: ${deletedCount}`, "success");
      } else {
        showToast(
          `Удалено: ${deletedCount}, ошибок: ${failedCount}`,
          "error"
        );
      }
    } finally {
      state.bulkDeleting = false;
      await loadFiles(state.currentPath);
    }
  }

  btnBulkDownload.addEventListener("click", handleBulkDownload);
  btnBulkDelete.addEventListener("click", handleBulkDelete);

  function uploadSingleFile(file, destPath, index, total) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const url = `/api/storage/upload?path=${encodeURIComponent(destPath)}`;
      xhr.open("POST", url, true);

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          const pct = Math.round((ev.loaded / ev.total) * 100);
          uploadStatusText.textContent = `Загрузка (${index}/${total}): ${file.name}`;
          uploadPercentText.textContent = `${pct}%`;
          uploadProgressBar.style.width = `${pct}%`;
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve();
        } else {
          let detail = `HTTP ${xhr.status}`;
          try {
            const parsed = JSON.parse(xhr.responseText);
            if (parsed && parsed.detail) detail = parsed.detail;
          } catch {
            // ignore parse errors
          }
          reject(new Error(`${file.name}: ${detail}`));
        }
      };

      xhr.onerror = () => reject(new Error(`${file.name}: ошибка сети`));

      const form = new FormData();
      form.append("file", file, file.name);
      xhr.send(form);
    });
  }

  async function uploadFiles(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    if (state.uploading) {
      showToast("Дождитесь завершения текущей загрузки", "error");
      return;
    }

    state.uploading = true;
    const destPath = state.currentPath;
    uploadProgressWrap.hidden = false;
    uploadProgressBar.style.width = "0%";
    uploadPercentText.textContent = "0%";

    let uploadedCount = 0;
    try {
      for (let i = 0; i < files.length; i += 1) {
        uploadStatusText.textContent = `Загрузка (${i + 1}/${files.length}): ${files[i].name}`;
        uploadPercentText.textContent = "0%";
        uploadProgressBar.style.width = "0%";
        await uploadSingleFile(files[i], destPath, i + 1, files.length);
        uploadedCount += 1;
      }
      showToast(
        uploadedCount === 1
          ? `Файл загружен: ${files[0].name}`
          : `Загружено файлов: ${uploadedCount}`,
        "success"
      );
    } catch (err) {
      showToast(`Ошибка загрузки: ${err.message}`, "error");
    } finally {
      state.uploading = false;
      uploadProgressWrap.hidden = true;
      fileInput.value = "";
      await loadFiles(state.currentPath);
    }
  }

  btnUpload.addEventListener("click", () => fileInput.click());
  btnEmptyUpload.addEventListener("click", () => fileInput.click());
  btnRefreshFiles.addEventListener("click", () => {
    pulseRefreshBtn(btnRefreshFiles);
    loadFiles(state.currentPath);
  });
  fileInput.addEventListener("change", () => uploadFiles(fileInput.files));

  // Full-window drag & drop overlay
  function hasDraggedFiles(ev) {
    return Boolean(
      ev.dataTransfer &&
        ev.dataTransfer.types &&
        Array.from(ev.dataTransfer.types).includes("Files")
    );
  }

  function showDragOverlay() {
    const folderLabel = state.currentPath
      ? `в папку «${state.currentPath.split("/").pop()}»`
      : "в корневую папку «Файлы»";
    dropOverlayTarget.textContent = folderLabel;
    dropOverlay.hidden = false;
  }

  function resetDragOverlay() {
    state.dragDepth = 0;
    dropOverlay.hidden = true;
  }

  window.addEventListener("dragenter", (ev) => {
    if (state.activeTab !== "files" || !hasDraggedFiles(ev)) return;
    ev.preventDefault();
    state.dragDepth += 1;
    if (state.dragDepth === 1) showDragOverlay();
  });

  window.addEventListener("dragover", (ev) => {
    if (state.activeTab !== "files" || !hasDraggedFiles(ev)) return;
    ev.preventDefault();
  });

  window.addEventListener("dragleave", (ev) => {
    if (state.activeTab !== "files") return;
    if (state.dragDepth > 0) state.dragDepth -= 1;
    if (state.dragDepth === 0 || (!ev.relatedTarget && ev.clientX === 0 && ev.clientY === 0)) {
      resetDragOverlay();
    }
  });

  window.addEventListener("drop", (ev) => {
    if (state.activeTab !== "files" || !hasDraggedFiles(ev)) return;
    ev.preventDefault();
    const files = ev.dataTransfer && ev.dataTransfer.files;
    resetDragOverlay();
    if (files && files.length > 0) {
      uploadFiles(files);
    }
  });

  // =========================================================================
  // Tab 2: Сайты
  // =========================================================================
  function getSiteMonogram(name) {
    const cleaned = (name || "").replace(/[_-]+/g, " ").trim();
    const words = cleaned.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return (cleaned.slice(0, 2) || "S").toUpperCase();
  }

  function getMonogramTone(name) {
    let hash = 0;
    const str = String(name || "");
    for (let i = 0; i < str.length; i += 1) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    return hash % 5;
  }

  function renderSites(sites) {
    sitesGridEl.textContent = "";
    if (!sites || sites.length === 0) {
      sitesSummaryEl.textContent = "Папки с index.html автоматически появляются здесь.";
      sitesEmptyEl.hidden = false;
      return;
    }
    sitesEmptyEl.hidden = true;
    sitesSummaryEl.textContent = `${sites.length} ${pluralize(
      sites.length,
      "сайт готов",
      "сайта готовы",
      "сайтов готовы"
    )} к открытию.`;

    sites.forEach((site) => {
      const card = document.createElement("article");
      card.className = "site-card";

      card.addEventListener("click", (ev) => {
        if (ev.target.closest("button") || ev.target.closest("a")) return;
        window.open(site.url, "_blank", "noopener,noreferrer");
      });

      const top = document.createElement("div");
      top.className = "site-card-top";

      const monogram = document.createElement("div");
      monogram.className = `site-monogram mono-tone-${getMonogramTone(site.name)}`;
      monogram.textContent = getSiteMonogram(site.name);
      monogram.setAttribute("aria-hidden", "true");

      const extIcon = document.createElement("span");
      extIcon.className = "site-ext-icon";
      extIcon.appendChild(createIcon("external", 17, 1.65));

      top.append(monogram, extIcon);

      const body = document.createElement("div");
      body.className = "site-card-body";

      const title = document.createElement("h2");
      title.className = "site-card-title";
      title.textContent = site.name;

      const urlText = document.createElement("div");
      urlText.className = "site-card-url";
      urlText.textContent = site.url;

      body.append(title, urlText);

      const footer = document.createElement("div");
      footer.className = "site-card-footer";

      const openLink = document.createElement("a");
      openLink.className = "site-open-link";
      openLink.href = site.url;
      openLink.target = "_blank";
      openLink.rel = "noopener noreferrer";
      openLink.textContent = "Открыть";
      openLink.appendChild(createIcon("chevronRight", 14, 2));

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "site-copy-btn";
      const setCopyIdle = () => {
        copyBtn.classList.remove("copied");
        copyBtn.textContent = "";
        copyBtn.appendChild(createIcon("copy", 14, 1.7));
        const span = document.createElement("span");
        span.textContent = "Ссылка";
        copyBtn.appendChild(span);
      };
      setCopyIdle();
      copyBtn.title = "Скопировать полную ссылку";

      copyBtn.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        const fullUrl = new URL(site.url, window.location.origin).href;
        const ok = await copyTextToClipboard(fullUrl);
        if (ok) {
          copyBtn.classList.add("copied");
          copyBtn.textContent = "";
          copyBtn.appendChild(createIcon("check", 14, 2));
          const span = document.createElement("span");
          span.textContent = "Скопировано";
          copyBtn.appendChild(span);
          showToast("Ссылка скопирована", "success");
          setTimeout(setCopyIdle, 1800);
        } else {
          showToast("Не удалось скопировать ссылку", "error");
        }
      });

      footer.append(openLink, copyBtn);
      card.append(top, body, footer);
      sitesGridEl.appendChild(card);
    });
  }

  async function loadSites() {
    try {
      const data = await apiJson("/api/sites");
      renderSites(data.sites || []);
    } catch (err) {
      showToast(`Ошибка загрузки сайтов: ${err.message}`, "error");
    }
  }

  btnRefreshSites.addEventListener("click", () => {
    pulseRefreshBtn(btnRefreshSites);
    loadSites();
  });

  // =========================================================================
  // Tab 3: Скрипты
  // =========================================================================
  function syncRunningDots() {
    const anyRunning = state.scripts.some((s) => s.status === "running");
    navScriptsDot.hidden = !anyRunning;
    mobileScriptsDot.hidden = !anyRunning;
  }

  function applyStatusBadge(el, status, returncode) {
    const st = status || "idle";
    let badgeClass = "badge badge-idle";
    let label = "idle";

    if (st === "running") {
      badgeClass = "badge badge-running";
      label = "running";
    } else if (st === "stopped") {
      badgeClass = "badge badge-stopped";
      label = returncode !== null && returncode !== undefined ? `stopped (${returncode})` : "stopped";
    } else if (st === "exited") {
      const hasErr = returncode !== null && returncode !== undefined && returncode !== 0;
      badgeClass = hasErr ? "badge badge-exited-err" : "badge badge-exited";
      label = returncode !== null && returncode !== undefined ? `exited (${returncode})` : "exited";
    }

    el.className = badgeClass;
    el.textContent = label;
    el.hidden = false;
  }

  function renderScriptNameParts(container, name) {
    container.textContent = "";
    if (name.endsWith(".py") && name.length > 3) {
      const base = document.createTextNode(name.slice(0, -3));
      const ext = document.createElement("span");
      ext.className = "script-ext";
      ext.textContent = ".py";
      container.append(base, ext);
    } else {
      container.textContent = name;
    }
  }

  function syncTerminalControls() {
    const hasScript = Boolean(state.selectedScript);
    terminalFilterInput.disabled = !hasScript;
    btnCopyLogs.disabled = !hasScript;
    btnClearTerminal.disabled = !hasScript;

    if (!hasScript) {
      btnTerminalToggle.hidden = true;
      terminalScriptStatus.hidden = true;
      return;
    }

    const current = state.scripts.find((s) => s.name === state.selectedScript);
    const isRunning = Boolean(current && current.status === "running");

    btnTerminalToggle.hidden = false;
    btnTerminalToggle.textContent = "";
    btnTerminalToggle.className = "btn btn-sm terminal-run-btn " + (isRunning ? "is-stop" : "is-start");
    btnTerminalToggle.appendChild(createIcon(isRunning ? "stop" : "play", 11, 2));
    const lbl = document.createElement("span");
    lbl.textContent = isRunning ? "Stop" : "Start";
    btnTerminalToggle.appendChild(lbl);
  }

  function renderScriptsList() {
    scriptsListEl.textContent = "";
    syncRunningDots();

    if (!state.scripts || state.scripts.length === 0) {
      scriptsSummaryEl.textContent = "Запуск Python-файлов и просмотр вывода в реальном времени.";
      scriptsEmptyEl.hidden = false;
      syncTerminalControls();
      return;
    }
    scriptsEmptyEl.hidden = true;

    const runningCount = state.scripts.filter((s) => s.status === "running").length;
    scriptsSummaryEl.textContent =
      runningCount > 0
        ? `${state.scripts.length} ${pluralize(state.scripts.length, "скрипт", "скрипта", "скриптов")} · работает: ${runningCount}`
        : `${state.scripts.length} ${pluralize(state.scripts.length, "скрипт", "скрипта", "скриптов")} · все остановлены`;

    state.scripts.forEach((script) => {
      const isRunning = script.status === "running";
      const item = document.createElement("div");
      item.className =
        "script-item" + (state.selectedScript === script.name ? " selected" : "");
      item.addEventListener("click", () => {
        navigate({ tab: "scripts", sub: script.name });
      });

      const head = document.createElement("div");
      head.className = "script-item-head";

      const nameEl = document.createElement("span");
      nameEl.className = "script-name";
      renderScriptNameParts(nameEl, script.name);
      head.appendChild(nameEl);

      const foot = document.createElement("div");
      foot.className = "script-item-foot";

      const badge = document.createElement("span");
      applyStatusBadge(badge, script.status, script.returncode);

      const actionBtn = document.createElement("button");
      actionBtn.type = "button";
      actionBtn.className = "btn btn-sm " + (isRunning ? "btn-script-stop" : "btn-script-start");
      actionBtn.appendChild(createIcon(isRunning ? "stop" : "play", 11, 2));
      const actionLabel = document.createElement("span");
      actionLabel.textContent = isRunning ? "Stop" : "Start";
      actionBtn.appendChild(actionLabel);

      actionBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (isRunning) {
          stopScript(script.name);
        } else {
          startScript(script.name);
        }
      });

      foot.append(badge, actionBtn);
      item.append(head, foot);
      scriptsListEl.appendChild(item);
    });

    syncTerminalControls();
  }

  function updateScriptState(name, status, returncode) {
    const found = state.scripts.find((s) => s.name === name);
    if (found) {
      found.status = status;
      found.returncode = returncode;
    }
    renderScriptsList();
    if (state.selectedScript === name) {
      applyStatusBadge(terminalScriptStatus, status, returncode);
      syncTerminalControls();
    }
  }

  async function loadScripts(preferredScript = null) {
    try {
      const data = await apiJson("/api/scripts");
      state.scripts = data.scripts || [];
      state.hasLoadedScriptsOnce = true;

      if (preferredScript && state.scripts.some((s) => s.name === preferredScript)) {
        if (state.selectedScript !== preferredScript || !state.ws) {
          selectScript(preferredScript);
        }
      } else if (state.selectedScript) {
        const current = state.scripts.find((s) => s.name === state.selectedScript);
        if (current) {
          applyStatusBadge(terminalScriptStatus, current.status, current.returncode);
        } else {
          disconnectScriptWs();
          state.selectedScript = null;
          state.logLines = [];
          terminalScriptName.textContent = "Выберите скрипт";
          terminalScriptStatus.hidden = true;
          terminalFilterInput.value = "";
          state.logFilter = "";
          terminalFilterCount.hidden = true;
          terminalOutput.classList.add("is-empty");
          terminalOutput.textContent = "Выберите скрипт из списка, чтобы открыть поток логов.";
          btnScrollBottom.hidden = true;
        }
      }
      renderScriptsList();
    } catch (err) {
      showToast(`Ошибка загрузки скриптов: ${err.message}`, "error");
    }
  }

  async function startScript(name) {
    if (state.selectedScript !== name) {
      updateHash("scripts", name, false);
      selectScript(name);
    } else {
      state.logLines = [];
      state.autoScroll = true;
      renderTerminal();
    }
    try {
      const data = await apiJson(`/api/scripts/${encodeURIComponent(name)}/start`, {
        method: "POST",
      });
      updateScriptState(name, data.status, data.returncode);
    } catch (err) {
      showToast(`Не удалось запустить ${name}: ${err.message}`, "error");
    }
  }

  async function stopScript(name) {
    try {
      const data = await apiJson(`/api/scripts/${encodeURIComponent(name)}/stop`, {
        method: "POST",
      });
      updateScriptState(name, data.status, data.returncode);
    } catch (err) {
      showToast(`Не удалось остановить ${name}: ${err.message}`, "error");
    }
  }

  btnTerminalToggle.addEventListener("click", () => {
    if (!state.selectedScript) return;
    const current = state.scripts.find((s) => s.name === state.selectedScript);
    if (current && current.status === "running") {
      stopScript(state.selectedScript);
    } else {
      startScript(state.selectedScript);
    }
  });

  function setWsStatus(text, cls = "") {
    wsStatusText.textContent = text;
    wsStatusEl.className = "ws-indicator" + (cls ? " " + cls : "");
  }

  function isNearBottom() {
    return terminalOutput.scrollHeight - terminalOutput.scrollTop - terminalOutput.clientHeight < 48;
  }

  function getDisplayedLogLines() {
    const filter = state.logFilter.trim().toLowerCase();
    if (!filter) return state.logLines;
    return state.logLines.filter((line) => String(line).toLowerCase().includes(filter));
  }

  function renderTerminal(forceScrollBottom = false) {
    if (!state.selectedScript) {
      terminalOutput.classList.add("is-empty");
      terminalOutput.textContent = "Выберите скрипт из списка, чтобы открыть поток логов.";
      terminalFilterCount.hidden = true;
      btnScrollBottom.hidden = true;
      return;
    }

    const filter = state.logFilter.trim();
    const lines = getDisplayedLogLines();

    if (filter) {
      terminalFilterCount.textContent = `${lines.length}/${state.logLines.length}`;
      terminalFilterCount.hidden = false;
    } else {
      terminalFilterCount.hidden = true;
    }

    if (state.logLines.length === 0) {
      terminalOutput.classList.add("is-empty");
      terminalOutput.textContent = "(логов пока нет)";
    } else if (lines.length === 0) {
      terminalOutput.classList.add("is-empty");
      terminalOutput.textContent = `Нет строк, содержащих «${filter}».`;
    } else {
      terminalOutput.classList.remove("is-empty");
      terminalOutput.textContent = lines.join("\n");
    }

    if (forceScrollBottom || state.autoScroll) {
      terminalOutput.scrollTop = terminalOutput.scrollHeight;
      state.autoScroll = true;
      btnScrollBottom.hidden = true;
    } else {
      btnScrollBottom.hidden = lines.length === 0;
    }
  }

  terminalOutput.addEventListener("scroll", () => {
    const near = isNearBottom();
    state.autoScroll = near;
    btnScrollBottom.hidden = near || !state.selectedScript || state.logLines.length === 0;
  });

  btnScrollBottom.addEventListener("click", () => {
    state.autoScroll = true;
    terminalOutput.scrollTo({ top: terminalOutput.scrollHeight, behavior: "smooth" });
    btnScrollBottom.hidden = true;
  });

  terminalFilterInput.addEventListener("input", () => {
    state.logFilter = terminalFilterInput.value;
    renderTerminal(false);
  });

  btnCopyLogs.addEventListener("click", async () => {
    const lines = getDisplayedLogLines();
    if (lines.length === 0) {
      showToast("Нет логов для копирования");
      return;
    }
    const ok = await copyTextToClipboard(lines.join("\n"));
    if (ok) {
      btnCopyLogs.classList.add("copied");
      const labelSpan = btnCopyLogs.querySelector("span");
      const prev = labelSpan ? labelSpan.textContent : "Копировать";
      if (labelSpan) labelSpan.textContent = "Готово";
      showToast(`Скопировано строк: ${lines.length}`, "success");
      setTimeout(() => {
        btnCopyLogs.classList.remove("copied");
        if (labelSpan) labelSpan.textContent = prev;
      }, 1500);
    } else {
      showToast("Не удалось скопировать логи", "error");
    }
  });

  btnClearTerminal.addEventListener("click", () => {
    state.logLines = [];
    state.autoScroll = true;
    renderTerminal(true);
  });

  function disconnectScriptWs() {
    clearTimeout(state.wsReconnectTimer);
    state.wsReconnectTimer = null;
    if (state.ws) {
      const oldWs = state.ws;
      state.ws = null;
      oldWs.onopen = null;
      oldWs.onmessage = null;
      oldWs.onerror = null;
      oldWs.onclose = null;
      oldWs.close();
    }
    setWsStatus("отключено");
  }

  function connectScriptWs(name) {
    disconnectScriptWs();
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${proto}//${window.location.host}/ws/scripts/${encodeURIComponent(name)}/logs`;

    setWsStatus("подключение…", "reconnecting");
    const ws = new WebSocket(wsUrl);
    state.ws = ws;

    ws.onopen = () => {
      if (state.ws !== ws) return;
      state.wsReconnectDelay = 1000;
      setWsStatus("подключено", "connected");
    };

    ws.onmessage = (ev) => {
      if (state.ws !== ws) return;
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }

      if (msg.type === "history") {
        state.logLines = Array.isArray(msg.logs) ? msg.logs.slice(-MAX_LOG_LINES) : [];
        updateScriptState(name, msg.status, msg.returncode);
        renderTerminal(true);
      } else if (msg.type === "log") {
        state.logLines.push(msg.line ?? "");
        if (state.logLines.length > MAX_LOG_LINES) {
          state.logLines.shift();
        }
        renderTerminal(false);
      } else if (msg.type === "status") {
        const prev = state.scripts.find((s) => s.name === name);
        const wasRunning = prev && prev.status === "running";
        if (msg.status === "running" && !wasRunning) {
          state.logLines = [];
          state.autoScroll = true;
          renderTerminal(true);
        }
        updateScriptState(name, msg.status, msg.returncode);
      }
    };

    ws.onerror = () => {
      // onclose handles reconnect
    };

    ws.onclose = (ev) => {
      if (state.ws !== ws) return;
      state.ws = null;
      if (ev.code === 1008 || state.selectedScript !== name) {
        setWsStatus("отключено");
        return;
      }
      setWsStatus("переподключение…", "reconnecting");
      const delay = state.wsReconnectDelay;
      state.wsReconnectDelay = Math.min(state.wsReconnectDelay * 2, 10000);
      state.wsReconnectTimer = setTimeout(() => {
        if (state.selectedScript === name) {
          connectScriptWs(name);
        }
      }, delay);
    };
  }

  function selectScript(name) {
    if (state.selectedScript === name && state.ws) return;
    state.selectedScript = name;
    state.wsReconnectDelay = 1000;
    state.logLines = [];
    state.autoScroll = true;
    terminalScriptName.textContent = name;
    const found = state.scripts.find((s) => s.name === name);
    if (found) {
      applyStatusBadge(terminalScriptStatus, found.status, found.returncode);
    }
    syncTerminalControls();
    renderScriptsList();
    renderTerminal(true);
    connectScriptWs(name);
  }

  btnRefreshScripts.addEventListener("click", () => {
    pulseRefreshBtn(btnRefreshScripts);
    loadScripts();
  });

  // --- Init ---
  applyTheme(readSavedTheme(), false);

  const initialRoute = parseHash();
  navigate({ tab: initialRoute.tab, sub: initialRoute.sub, push: false, replace: true });

  // Quietly probe running scripts once so sidebar dot reflects reality immediately
  if (initialRoute.tab !== "scripts") {
    apiJson("/api/scripts")
      .then((data) => {
        if (!state.hasLoadedScriptsOnce && data && Array.isArray(data.scripts)) {
          state.scripts = data.scripts;
          syncRunningDots();
        }
      })
      .catch(() => {});
  }
})();
