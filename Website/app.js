import { initCatfoodInteraction } from "./catfood-interaction.js";

const LISTING_URL = "https://vpm.k-neco.com/index.json";
const LISTING_ORIGIN = "https://vpm.k-neco.com/";
const LANG_STORAGE_KEY = "k-neco-vpm-lang";
const THEME_STORAGE_KEY = "k-neco-vpm-theme";

const I18N = {
  ja: {
    pageTitle: "K-Lab VPM — VRChat アバター向けエディター拡張リポジトリ",
    heroSubtitle: "VRChat アバター向けエディター拡張リポジトリ（VCC / ALCOM 対応）",
    addToVcc: "VCC / ALCOM に追加",
    copyUrl: "URL をコピー",
    copied: "コピーしました",
    packagesHeading: "パッケージ",
    loadingPackages: "パッケージ一覧を読み込み中...",
    loadError: "index.json の読み込みに失敗しました。再読み込みをお試しください。",
    emptyPackages: "公開中のパッケージはありません。",
    themeToLight: "ライトテーマに切り替え",
    themeToDark: "ダークテーマに切り替え",
    langLabel: "日本語",
    langSwitchAria: "言語を切り替え",
  },
  en: {
    pageTitle: "K-Lab VPM — VRChat Avatar Editor Tools",
    heroSubtitle: "VPM package repository for VRChat avatar editor tools (VCC & ALCOM)",
    addToVcc: "Add to VCC / ALCOM",
    copyUrl: "Copy URL",
    copied: "Copied",
    packagesHeading: "Packages",
    loadingPackages: "Loading packages...",
    loadError: "Failed to load index.json. Please refresh the page.",
    emptyPackages: "No packages published yet.",
    themeToLight: "Switch to light theme",
    themeToDark: "Switch to dark theme",
    langLabel: "English",
    langSwitchAria: "Switch language",
  },
  zh: {
    pageTitle: "K-Lab VPM — VRChat 模型编辑器工具源",
    heroSubtitle: "VRChat 模型编辑器工具源（支持 VCC 与 ALCOM）",
    addToVcc: "添加到 VCC / ALCOM",
    copyUrl: "复制 URL",
    copied: "已复制",
    packagesHeading: "工具包",
    loadingPackages: "正在加载工具包列表...",
    loadError: "无法读取 index.json，请刷新重试。",
    emptyPackages: "暂无已发布的工具包。",
    themeToLight: "切换为浅色主题",
    themeToDark: "切换为深色主题",
    langLabel: "简体中文",
    langSwitchAria: "切换语言",
  },
};

const PACKAGE_EXTRAS = {
  "com.the-cattail.afk-motion-patcher": {
    descriptions: {
      ja: "既存の Action レイヤーや表情設定を壊さずに、別アバターの AFK 待機モーションをそのまま移植できる NDMF 非破壊エディター拡張。",
      en: "Non-destructive NDMF editor tool that transfers AFK idle animations from another avatar while keeping your existing Action layers and expressions intact.",
      zh: "基于 NDMF 的非破坏编辑器插件，在不改动原有 Action 动作层与表情设置的前提下，将其他模型的 AFK 待机动作迁移到当前模型。",
    },
    boothUrl: "https://the-cattail.booth.pm/items/8783972",
    githubUrl: "https://github.com/rinchan-hoshino/afk-motion-patcher",
  },
};

const DEP_LABELS = {
  "com.vrchat.avatars": "VRChat Avatars SDK",
  "nadena.dev.ndmf": "NDMF",
};

let currentLang = "ja";
let currentTheme = "dark";
let cachedListing = null;
let copyResetTimer = null;

function detectInitialLang() {
  const paramLang = new URLSearchParams(window.location.search).get("lang");
  if (paramLang && I18N[paramLang]) return paramLang;

  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved && I18N[saved]) return saved;
  } catch {
    // Ignore storage errors in restricted contexts.
  }

  const langs = navigator.languages && navigator.languages.length
    ? navigator.languages
    : [navigator.language || "en"];

  for (const raw of langs) {
    const code = String(raw).toLowerCase();
    if (code.startsWith("ja")) return "ja";
    if (code.startsWith("zh")) return "zh";
    if (code.startsWith("en")) return "en";
  }
  return "en";
}

function detectInitialTheme() {
  const attr = document.documentElement.getAttribute("data-cf-mode");
  if (attr === "light" || attr === "dark") return attr;

  const paramTheme = new URLSearchParams(window.location.search).get("theme");
  if (paramTheme === "light" || paramTheme === "dark") return paramTheme;

  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage errors.
  }

  if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) {
    return "light";
  }
  return "dark";
}

function updateThemeButtonLabel() {
  const btn = document.getElementById("themeToggleBtn");
  if (!btn) return;
  const t = I18N[currentLang] || I18N.en;
  const label = currentTheme === "dark" ? t.themeToLight : t.themeToDark;
  btn.setAttribute("aria-label", label);
  btn.setAttribute("title", label);
  btn.setAttribute("aria-pressed", String(currentTheme === "light"));
}

function setTheme(mode, persist = true) {
  if (mode !== "light" && mode !== "dark") return;
  currentTheme = mode;
  document.documentElement.setAttribute("data-cf-mode", mode);
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors.
    }
  }
  updateThemeButtonLabel();
}

function compareSemverDesc(a, b) {
  const parse = (v) => v.split("-")[0].split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const diff = (pb[i] || 0) - (pa[i] || 0);
    if (diff !== 0) return diff;
  }
  return b.localeCompare(a);
}

function pickLatestVersion(versionsObj) {
  const keys = Object.keys(versionsObj || {});
  if (keys.length === 0) return null;
  keys.sort(compareSemverDesc);
  return versionsObj[keys[0]];
}

function formatDepRange(range) {
  const trimmed = String(range || "").trim();
  const match = trimmed.match(/^(>=|>|\^|~)?\s*(\d+\.\d+)(?:\.\d+)?/);
  if (!match) return trimmed;
  const op = match[1] || "";
  return `${op}${match[2]}`;
}

function resolveIconUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  if (rawUrl.startsWith(LISTING_ORIGIN)) {
    return `./${rawUrl.slice(LISTING_ORIGIN.length)}`;
  }
  return rawUrl;
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function createLinkIcon(kind) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  if (kind === "download") {
    path.setAttribute("d", "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3");
  } else {
    path.setAttribute("d", "M7 17L17 7M7 7h10v10");
  }
  svg.appendChild(path);
  return svg;
}

function createActionLink(label, href, kind) {
  const link = createEl("a", "pkg-link");
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("data-cf-action", "");
  link.appendChild(createEl("span", "", label));
  link.appendChild(createLinkIcon(kind));
  return link;
}

function applyTranslations() {
  const t = I18N[currentLang] || I18N.en;
  document.documentElement.lang = currentLang === "zh" ? "zh-CN" : currentLang;
  document.title = t.pageTitle;

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (key && t[key]) {
      el.textContent = t[key];
    }
  });

  const triggerLabel = document.getElementById("langTriggerLabel");
  if (triggerLabel && t.langLabel) {
    triggerLabel.textContent = t.langLabel;
  }

  const triggerBtn = document.getElementById("klab-lang-btn");
  if (triggerBtn && t.langSwitchAria) {
    triggerBtn.setAttribute("aria-label", t.langSwitchAria);
  }

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    const active = btn.dataset.lang === currentLang;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-checked", String(active));
  });

  updateThemeButtonLabel();
}

function renderPackages() {
  const container = document.getElementById("packageList");
  const countEl = document.getElementById("packageCount");
  const t = I18N[currentLang] || I18N.en;

  if (!cachedListing) return;

  const entries = Object.entries(cachedListing.packages || {});
  container.innerHTML = "";

  if (entries.length === 0) {
    countEl.hidden = true;
    container.appendChild(createEl("div", "state-card", t.emptyPackages));
    return;
  }

  countEl.hidden = false;
  countEl.textContent = String(entries.length);

  for (const [pkgId, pkgData] of entries) {
    const latest = pickLatestVersion(pkgData.versions);
    if (!latest) continue;

    const extra = PACKAGE_EXTRAS[pkgId] || null;
    const iconSrc = resolveIconUrl(latest.iconUrl);

    const card = createEl("article", iconSrc ? "package-card" : "package-card no-icon");
    card.dataset.packageId = pkgId;

    if (iconSrc) {
      const icon = createEl("img", "package-icon");
      icon.src = iconSrc;
      icon.alt = latest.displayName || pkgId;
      icon.width = 48;
      icon.height = 48;
      icon.loading = "lazy";
      card.appendChild(icon);
    }

    const body = createEl("div", "package-body");

    const titleRow = createEl("div", "package-title-row");
    titleRow.appendChild(createEl("h3", "package-name", latest.displayName || pkgId));
    titleRow.appendChild(createEl("span", "version-label", `v${latest.version}`));
    body.appendChild(titleRow);

    const descText =
      (extra && extra.descriptions && extra.descriptions[currentLang]) ||
      latest.description ||
      "";
    if (descText) {
      body.appendChild(createEl("p", "package-desc", descText));
    }

    const metaItems = [];
    if (latest.unity) {
      metaItems.push(`Unity ${latest.unity}`);
    }
    const vpmDeps = latest.vpmDependencies || {};
    for (const [depId, range] of Object.entries(vpmDeps)) {
      const label = DEP_LABELS[depId] || depId;
      metaItems.push(`${label} ${formatDepRange(range)}`);
    }
    if (latest.license) {
      metaItems.push(latest.license);
    }

    if (metaItems.length > 0) {
      const metaRow = createEl("div", "package-meta");
      metaItems.forEach((item, idx) => {
        if (idx > 0) {
          metaRow.appendChild(createEl("span", "meta-sep", "·"));
        }
        metaRow.appendChild(createEl("span", "", item));
      });
      body.appendChild(metaRow);
    }

    const linksRow = createEl("div", "package-links");
    if (extra && extra.boothUrl) {
      linksRow.appendChild(createActionLink("BOOTH", extra.boothUrl, "external"));
    }

    const githubUrl =
      (extra && extra.githubUrl) ||
      (latest.author && latest.author.url) ||
      latest.documentationUrl ||
      null;
    if (githubUrl) {
      linksRow.appendChild(createActionLink("GitHub", githubUrl, "external"));
    }

    if (latest.url) {
      linksRow.appendChild(createActionLink("ZIP", latest.url, "download"));
    }

    if (linksRow.childElementCount > 0) {
      body.appendChild(linksRow);
    }

    card.appendChild(body);
    container.appendChild(card);
  }

  initCatfoodInteraction(container);
}

function setLanguage(lang) {
  if (!I18N[lang]) return;
  currentLang = lang;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors.
  }
  applyTranslations();
  if (cachedListing) {
    renderPackages();
  }
}

async function copyRepoUrl() {
  const urlField = document.getElementById("vccUrlField");
  const copyBtn = document.getElementById("vccUrlFieldCopy");
  const copyLabel = document.getElementById("copyBtnLabel");
  const t = I18N[currentLang] || I18N.en;

  try {
    await navigator.clipboard.writeText(urlField.value);
  } catch {
    urlField.select();
    document.execCommand("copy");
  }

  copyBtn.classList.add("is-copied");
  copyLabel.textContent = t.copied;

  clearTimeout(copyResetTimer);
  copyResetTimer = setTimeout(() => {
    copyBtn.classList.remove("is-copied");
    copyLabel.textContent = (I18N[currentLang] || I18N.en).copyUrl;
  }, 1600);
}

async function loadListing() {
  const container = document.getElementById("packageList");
  const t = I18N[currentLang] || I18N.en;

  try {
    const res = await fetch("./index.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    cachedListing = await res.json();
    renderPackages();
  } catch (err) {
    console.error("Failed to load ./index.json:", err);
    container.innerHTML = "";
    container.appendChild(createEl("div", "state-card", t.loadError));
  }
}

function init() {
  currentTheme = detectInitialTheme();
  currentLang = detectInitialLang();
  setTheme(currentTheme, false);
  applyTranslations();

  const vccBtn = document.getElementById("vccAddRepoButton");
  vccBtn.href = `vcc://vpm/addRepo?url=${encodeURIComponent(LISTING_URL)}`;

  const urlField = document.getElementById("vccUrlField");
  urlField.addEventListener("focus", () => urlField.select());

  document.getElementById("vccUrlFieldCopy").addEventListener("click", copyRepoUrl);

  const themeBtn = document.getElementById("themeToggleBtn");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      setTheme(currentTheme === "dark" ? "light" : "dark", true);
    });
  }

  const langWrap = document.querySelector("[data-klab-lang-wrap]");
  const langTrigger = document.getElementById("klab-lang-btn");
  const langMenu = document.getElementById("klab-lang-pop");

  function setLangMenuOpen(open) {
    if (!langTrigger || !langMenu) return;
    langTrigger.setAttribute("aria-expanded", String(open));
    langMenu.hidden = !open;
  }

  if (langTrigger && langMenu) {
    langTrigger.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = langTrigger.getAttribute("aria-expanded") === "true";
      setLangMenuOpen(!isOpen);
    });

    document.addEventListener("click", (e) => {
      if (langWrap && !langWrap.contains(e.target)) {
        setLangMenuOpen(false);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && langTrigger.getAttribute("aria-expanded") === "true") {
        setLangMenuOpen(false);
        langTrigger.focus();
      }
    });
  }

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      setLanguage(btn.dataset.lang);
      setLangMenuOpen(false);
    });
  });

  initCatfoodInteraction();
  loadListing();
}

init();
