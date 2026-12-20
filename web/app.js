(() => {
  "use strict";

  // --- State ---
  const state = {
    activeTab: "files",
    currentPath: "",
    uploading: false,
    scripts: [],
    selectedScript: null,
    ws: null,
    wsReconnectTimer: null,
    wsReconnectDelay: 1000,
    logLines: [],
  };

  // --- DOM refs ---
  const tabButtons = document.querySelectorAll(".tab-btn");
  const tabPanels = {
    files: document.getElementById("tab-files"),
    sites: document.getElementById("tab-sites"),
    scripts: document.getElementById("tab-scripts"),
  };
  const toastEl = document.getElementById("toast");

  // Files DOM
  const breadcrumbsEl = document.getElementById("breadcrumbs");
  const fileListEl = document.getElementById("file-list");
  const filesEmptyEl = document.getElementById("files-empty");
  const btnNewFolder = document.getElementById("btn-new-folder");
  const btnUpload = document.getElementById("btn-upload");
  const btnRefreshFiles = document.getElementById("btn-refresh-files");
  const fileInput = document.getElementById("file-input");
  const dropZone = document.getElementById("drop-zone");
  const uploadProgressWrap = document.getElementById("upload-progress-wrap");
  const uploadStatusText = document.getElementById("upload-status-text");
  const uploadPercentText = document.getElementById("upload-percent-text");
  const uploadProgressBar = document.getElementById("upload-progress-bar");

  // Sites DOM
  const sitesGridEl = document.getElementById("sites-grid");
  const sitesEmptyEl = document.getElementById("sites-empty");
  const btnRefreshSites = document.getElementById("btn-refresh-sites");

  // Scripts DOM
  const scriptsListEl = document.getElementById("scripts-list");
  const scriptsEmptyEl = document.getElementById("scripts-empty");
  const btnRefreshScripts = document.getElementById("btn-refresh-scripts");
  const terminalScriptName = document.getElementById("terminal-script-name");
  const terminalScriptStatus = document.getElementById("terminal-script-status");
  const wsStatusEl = document.getElementById("ws-status");
  const btnClearTerminal = document.getElementById("btn-clear-terminal");
  const terminalOutput = document.getElementById("terminal-output");

  // --- Helpers ---
  let toastTimer = null;
  function showToast(message, type = "") {
    toastEl.textContent = message;
    toastEl.className = "toast" + (type ? " " + type : "");
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3500);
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
      throw new Error(detail);
    }
    return data;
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
      // Support both seconds and milliseconds epoch timestamps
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

  // --- Tabs ---
  function switchTab(tabName) {
    state.activeTab = tabName;
    tabButtons.forEach((btn) => {
      const isActive = btn.dataset.tab === tabName;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });
    Object.entries(tabPanels).forEach(([name, panel]) => {
      const isActive = name === tabName;
      panel.classList.toggle("active", isActive);
      panel.hidden = !isActive;
    });

    if (tabName === "files") {
      loadFiles(state.currentPath);
    } else if (tabName === "sites") {
      loadSites();
    } else if (tabName === "scripts") {
      loadScripts();
    }
  }

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // =========================================================================
  // Tab 1: Файлы
  // =========================================================================
  function renderBreadcrumbs(relPath) {
    breadcrumbsEl.textContent = "";
    const parts = (relPath || "").split("/").filter(Boolean);

    const rootEl =
      parts.length === 0
        ? document.createElement("span")
        : document.createElement("button");
    rootEl.textContent = "Файлы";
    if (parts.length === 0) {
      rootEl.className = "crumb-current";
    } else {
      rootEl.type = "button";
      rootEl.className = "crumb-btn";
      rootEl.addEventListener("click", () => loadFiles(""));
    }
    breadcrumbsEl.appendChild(rootEl);

    let acc = "";
    parts.forEach((part, idx) => {
      const sep = document.createElement("span");
      sep.className = "crumb-sep";
      sep.textContent = "/";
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
        node.addEventListener("click", () => loadFiles(target));
      }
      breadcrumbsEl.appendChild(node);
    });
  }

  function renderFileList(relPath, items) {
    fileListEl.textContent = "";

    // Optional parent directory row when inside a subfolder
    if (relPath) {
      const tr = document.createElement("tr");
      const tdName = document.createElement("td");
      tdName.colSpan = 4;

      const wrap = document.createElement("div");
      wrap.className = "item-name-cell";

      const icon = document.createElement("span");
      icon.className = "item-icon";
      icon.textContent = "↩";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "folder-link";
      btn.textContent = "..";
      btn.addEventListener("click", () => loadFiles(parentPath(relPath)));

      wrap.append(icon, btn);
      tdName.appendChild(wrap);
      tr.appendChild(tdName);
      fileListEl.appendChild(tr);
    }

    if (!items || items.length === 0) {
      filesEmptyEl.hidden = false;
      return;
    }
    filesEmptyEl.hidden = true;

    items.forEach((item) => {
      const isDir = item.type === "dir";
      const itemPath = item.path || joinRelPath(relPath, item.name);

      const tr = document.createElement("tr");

      // Name column
      const tdName = document.createElement("td");
      const nameWrap = document.createElement("div");
      nameWrap.className = "item-name-cell";

      const icon = document.createElement("span");
      icon.className = "item-icon";
      icon.textContent = isDir ? "📁" : "📄";

      if (isDir) {
        const folderBtn = document.createElement("button");
        folderBtn.type = "button";
        folderBtn.className = "folder-link";
        folderBtn.textContent = item.name;
        folderBtn.addEventListener("click", () => loadFiles(itemPath));
        nameWrap.append(icon, folderBtn);
      } else {
        const nameSpan = document.createElement("span");
        nameSpan.textContent = item.name;
        nameWrap.append(icon, nameSpan);
      }
      tdName.appendChild(nameWrap);

      // Size column
      const tdSize = document.createElement("td");
      tdSize.className = "col-size muted";
      tdSize.textContent = isDir ? "—" : formatSize(item.size);

      // Modified column
      const tdDate = document.createElement("td");
      tdDate.className = "col-date muted";
      tdDate.textContent = formatDate(item.modified);

      // Actions column
      const tdActions = document.createElement("td");
      tdActions.className = "col-actions";
      const actionsWrap = document.createElement("div");
      actionsWrap.className = "row-actions";

      if (!isDir) {
        const dlLink = document.createElement("a");
        dlLink.className = "btn btn-secondary btn-sm";
        dlLink.href = `/api/storage/download?path=${encodeURIComponent(itemPath)}`;
        dlLink.setAttribute("download", item.name);
        dlLink.textContent = "Скачать";
        actionsWrap.appendChild(dlLink);
      }

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-danger btn-sm";
      delBtn.textContent = "Удалить";
      delBtn.addEventListener("click", () => handleDeleteItem(item, itemPath));
      actionsWrap.appendChild(delBtn);

      tdActions.appendChild(actionsWrap);

      tr.append(tdName, tdSize, tdDate, tdActions);
      fileListEl.appendChild(tr);
    });
  }

  async function loadFiles(relPath = "") {
    try {
      const data = await apiJson(
        `/api/storage/list?path=${encodeURIComponent(relPath)}`
      );
      state.currentPath = data.path || "";
      renderBreadcrumbs(state.currentPath);
      renderFileList(state.currentPath, data.items || []);
    } catch (err) {
      showToast(`Ошибка загрузки списка: ${err.message}`, "error");
    }
  }

  async function handleCreateFolder() {
    const raw = window.prompt("Имя новой папки:");
    if (raw === null) return;
    const name = raw.trim();
    if (!name) return;
    if (name.includes("/") || name.includes("\\") || name === ".." || name === ".") {
      showToast("Недопустимое имя папки", "error");
      return;
    }

    const targetPath = joinRelPath(state.currentPath, name);
    try {
      await apiJson("/api/storage/mkdir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: targetPath }),
      });
      showToast(`Папка «${name}» создана`, "success");
      loadFiles(state.currentPath);
    } catch (err) {
      showToast(`Не удалось создать папку: ${err.message}`, "error");
    }
  }

  async function handleDeleteItem(item, itemPath) {
    const isDir = item.type === "dir";
    const promptMsg = isDir
      ? `Удалить папку «${item.name}» вместе со всем содержимым?`
      : `Удалить файл «${item.name}»?`;
    if (!window.confirm(promptMsg)) return;

    try {
      await apiJson(`/api/storage/delete?path=${encodeURIComponent(itemPath)}`, {
        method: "DELETE",
      });
      showToast(`Удалено: ${item.name}`, "success");
      loadFiles(state.currentPath);
    } catch (err) {
      showToast(`Ошибка удаления: ${err.message}`, "error");
    }
  }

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
      loadFiles(state.currentPath);
    }
  }

  btnNewFolder.addEventListener("click", handleCreateFolder);
  btnUpload.addEventListener("click", () => fileInput.click());
  btnRefreshFiles.addEventListener("click", () => loadFiles(state.currentPath));
  fileInput.addEventListener("change", () => uploadFiles(fileInput.files));

  dropZone.addEventListener("click", () => fileInput.click());
  dropZone.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      fileInput.click();
    }
  });

  ["dragenter", "dragover"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      dropZone.classList.add("dragover");
    });
  });

  ["dragleave", "drop"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      dropZone.classList.remove("dragover");
    });
  });

  dropZone.addEventListener("drop", (ev) => {
    const files = ev.dataTransfer && ev.dataTransfer.files;
    if (files && files.length > 0) {
      uploadFiles(files);
    }
  });

  // =========================================================================
  // Tab 2: Сайты
  // =========================================================================
  function renderSites(sites) {
    sitesGridEl.textContent = "";
    if (!sites || sites.length === 0) {
      sitesEmptyEl.hidden = false;
      return;
    }
    sitesEmptyEl.hidden = true;

    sites.forEach((site) => {
      const card = document.createElement("article");
      card.className = "site-card";

      const info = document.createElement("div");
      const title = document.createElement("h3");
      title.className = "site-card-title";
      title.textContent = site.name;

      const urlText = document.createElement("div");
      urlText.className = "site-card-url";
      urlText.textContent = site.url;

      info.append(title, urlText);

      const footer = document.createElement("div");
      footer.className = "site-card-footer";

      const openLink = document.createElement("a");
      openLink.className = "btn btn-primary btn-sm";
      openLink.href = site.url;
      openLink.target = "_blank";
      openLink.rel = "noopener noreferrer";
      openLink.textContent = "Открыть";

      footer.appendChild(openLink);
      card.append(info, footer);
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

  btnRefreshSites.addEventListener("click", loadSites);

  // =========================================================================
  // Tab 3: Скрипты
  // =========================================================================
  function applyStatusBadge(el, status, returncode) {
    const st = status || "idle";
    let badgeClass = "badge badge-idle";
    let label = st;

    if (st === "running") {
      badgeClass = "badge badge-running";
      label = "running";
    } else if (st === "stopped") {
      badgeClass = "badge badge-stopped";
      label = returncode !== null && returncode !== undefined ? `stopped (${returncode})` : "stopped";
    } else if (st === "exited") {
      badgeClass =
        returncode !== null && returncode !== undefined && returncode !== 0
          ? "badge badge-exited-err"
          : "badge badge-exited";
      label = returncode !== null && returncode !== undefined ? `exited (${returncode})` : "exited";
    } else {
      badgeClass = "badge badge-idle";
      label = "idle";
    }

    el.className = badgeClass;
    el.textContent = label;
    el.hidden = false;
  }

  function renderScriptsList() {
    scriptsListEl.textContent = "";
    if (!state.scripts || state.scripts.length === 0) {
      scriptsEmptyEl.hidden = false;
      return;
    }
    scriptsEmptyEl.hidden = true;

    state.scripts.forEach((script) => {
      const item = document.createElement("div");
      item.className =
        "script-item" + (state.selectedScript === script.name ? " selected" : "");
      item.addEventListener("click", () => selectScript(script.name));

      const top = document.createElement("div");
      top.className = "script-item-top";

      const nameEl = document.createElement("span");
      nameEl.className = "script-name";
      nameEl.textContent = script.name;

      const badge = document.createElement("span");
      applyStatusBadge(badge, script.status, script.returncode);

      top.append(nameEl, badge);

      const actions = document.createElement("div");
      actions.className = "script-item-actions";

      const isRunning = script.status === "running";

      const startBtn = document.createElement("button");
      startBtn.type = "button";
      startBtn.className = "btn btn-success btn-sm";
      startBtn.textContent = "Start";
      startBtn.disabled = isRunning;
      startBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        startScript(script.name);
      });

      const stopBtn = document.createElement("button");
      stopBtn.type = "button";
      stopBtn.className = "btn btn-stop btn-sm";
      stopBtn.textContent = "Stop";
      stopBtn.disabled = !isRunning;
      stopBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        stopScript(script.name);
      });

      actions.append(startBtn, stopBtn);
      item.append(top, actions);
      scriptsListEl.appendChild(item);
    });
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
    }
  }

  async function loadScripts() {
    try {
      const data = await apiJson("/api/scripts");
      state.scripts = data.scripts || [];
      renderScriptsList();

      if (state.selectedScript) {
        const current = state.scripts.find((s) => s.name === state.selectedScript);
        if (current) {
          applyStatusBadge(terminalScriptStatus, current.status, current.returncode);
        } else {
          disconnectScriptWs();
          state.selectedScript = null;
          terminalScriptName.textContent = "Выберите скрипт";
          terminalScriptStatus.hidden = true;
          terminalOutput.textContent = "Выберите скрипт слева, чтобы открыть live-логи.";
        }
      }
    } catch (err) {
      showToast(`Ошибка загрузки скриптов: ${err.message}`, "error");
    }
  }

  async function startScript(name) {
    if (state.selectedScript !== name) {
      selectScript(name);
    } else {
      state.logLines = [];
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

  function setWsStatus(text, cls = "") {
    wsStatusEl.textContent = text;
    wsStatusEl.className = "ws-status" + (cls ? " " + cls : "");
  }

  function renderTerminal() {
    const nearBottom =
      terminalOutput.scrollHeight - terminalOutput.scrollTop - terminalOutput.clientHeight < 40;
    terminalOutput.textContent =
      state.logLines.length > 0 ? state.logLines.join("\n") : "(логов пока нет)";
    if (nearBottom) {
      terminalOutput.scrollTop = terminalOutput.scrollHeight;
    }
  }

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
        state.logLines = Array.isArray(msg.logs) ? msg.logs.slice(-1000) : [];
        updateScriptState(name, msg.status, msg.returncode);
        renderTerminal();
        terminalOutput.scrollTop = terminalOutput.scrollHeight;
      } else if (msg.type === "log") {
        state.logLines.push(msg.line ?? "");
        if (state.logLines.length > 1000) {
          state.logLines.shift();
        }
        renderTerminal();
      } else if (msg.type === "status") {
        const prev = state.scripts.find((s) => s.name === name);
        const wasRunning = prev && prev.status === "running";
        if (msg.status === "running" && !wasRunning) {
          state.logLines = [];
          renderTerminal();
        }
        updateScriptState(name, msg.status, msg.returncode);
      }
    };

    ws.onerror = () => {
      // onclose will handle reconnect
    };

    ws.onclose = (ev) => {
      if (state.ws !== ws) return;
      state.ws = null;
      // Do not auto-reconnect if script was invalid/missing (1008) or deselected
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
    terminalScriptName.textContent = name;
    const found = state.scripts.find((s) => s.name === name);
    if (found) {
      applyStatusBadge(terminalScriptStatus, found.status, found.returncode);
    }
    renderScriptsList();
    renderTerminal();
    connectScriptWs(name);
  }

  btnRefreshScripts.addEventListener("click", loadScripts);
  btnClearTerminal.addEventListener("click", () => {
    state.logLines = [];
    renderTerminal();
  });

  // --- Init ---
  loadFiles("");
})();
