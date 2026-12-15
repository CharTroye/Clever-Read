import { normalizeText, selectionAt, retrieveContext, searchTextBlocks, recordTitle, exportMarkdown, splitParagraphs, normalizeEndpoint, normalizeModelName } from './core.mjs';
import { sampleDocument, glossary, findTerm, localExplanation } from './sample.mjs';
import { loadPdf, pdfLibrary, joinedPdfWord, pdfReflowSize, PDF_FLOW_VERSION, articleBlocks, importPdf, importDocx } from './documents.mjs';
import { SlideReader } from './slides.mjs';
import { initWorkspaceLayout } from './layout.mjs';
import { readPresentationStream } from './presentation-stream.mjs';
import { importPresentationPdf } from './presentation-pdf.mjs';
import { categoryName, categoryNames, filterDocuments, documentMeta, readingPosition } from './library.mjs';
import { renderExplanation, briefExplanation } from './reading-ui.mjs';
import { sameTarget, conversationTurns, conversationHistory, turnQuestion } from './reading-thread.mjs';
import { appearancePreferences, readingStyles, documentCover } from './appearance.mjs';
import { spaces, spaceId, partitionLibrary, moveBetweenShelves, makeExtract, extractKey, extractMarkdown } from './spaces.mjs';
import { motionAllowed, move, stopMotion, revealSurface, leaveSurface, captureTransfer, questionTransfer, moveStyleFrame, openDialog, closeDialog } from './motion.mjs';
import { ReadingTools } from './reading-tools.mjs';
import { sentenceSegments, quotedContexts } from './connected-reading.mjs';
import { readAnswerStream, partialAnswer } from './answer-stream.mjs';
import { cropRegion } from './regions.mjs';
import { explanationKey } from './explanation-cache.mjs';
import { validateImportFile } from './outline.mjs';
import { OutlineSidebar } from './outline-ui.mjs';
import { pageLayout, spreadStart, spreadPages, adjacentPdfPage, spreadReadingPage, facingPageGeometry, fitPageInside } from './pdf-layout.mjs';
import { captureReadingMotion, finishReadingMotion } from './reading-motion.mjs';
import { resolvePdfSelection } from './pdf-flow.mjs';
import { TextHighlights } from './text-highlights.mjs';
import { defaultBook, bookId, checkBookName, isWord, offlineTranslation, pressContext, pressHistory } from './press.mjs';
import { readingIndex, loadReadingIndex, readingLookup, phraseAt, headword, vocabularyFor, vocabularyHits,
  shortGloss, readingHint, encounters, readingStats, groupedEntries, highlightedTerm, entryTerm } from './press-reading.mjs';

const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paths = {
  book: '<path d="M3 4h6l3 3 3-3h6v15h-6l-3 3-3-3H3z"/><path d="M12 7v15"/>',
  'open-book': '<path d="M3 4c4-1 7 0 9 2 2-2 5-3 9-2v15c-4-1-7 0-9 2-2-2-5-3-9-2z"/><path d="M12 6v15"/>',
  note: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  bookmark: '<path d="M6 3h12v19l-6-4-6 4z"/>',
  highlight: '<path d="m14 3 7 7-8 8-7-7zM6 11l-3 6 4 4 6-3M3 21h6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
  download: '<path d="M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  shield: '<path d="m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6z"/><path d="m8 12 3 3 5-6"/>',
  settings: '<path d="m9 3-1 3-3 1-2 3 2 2v3l3 2 1 4h5l1-4 3-2v-3l2-2-2-3-3-1-1-3z"/><circle cx="11.5" cy="12" r="3"/>',
  sparkles: '<path d="m12 3 2.7 6.3L21 12l-6.3 2.7L12 21l-2.7-6.3L3 12l6.3-2.7zM20 2v4M18 4h4"/>',
  refresh: '<path d="M20 8a9 9 0 1 0 1 7M20 3v5h-5"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  message: '<path d="M4 3h16v14H9l-5 4z"/><path d="M8 8h8M8 12h5"/>',
  send: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
  'arrow-right': '<path d="m9 6 6 6-6 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  file: '<path d="M5 3h9l5 5v13H5zM14 3v5h5M8 12h8M8 16h6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  link: '<path d="m9 15 6-6M8 17l-1 1a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m0 10a4 4 0 0 0 6 0l5-5a4 4 0 0 0-6-6l-1 1"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
  focus: '<path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  library: '<path d="M4 3v18M8 3v18M12 3v18m4-17 5 16"/>',
  more: '<circle cx="5" cy="12" r=".8"/><circle cx="12" cy="12" r=".8"/><circle cx="19" cy="12" r=".8"/>',
  slides: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v4m-4 0h8M7 12l3-3 3 3 4-5"/>',
  pdf: '<path d="M5 3h9l5 5v13H5zM14 3v5h5M8 16l3-7 3 7m-5-2h6"/>',
  folder: '<path d="M3 6h7l2 2h9v12H3z"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.file}</svg>`;
function hydrateIcons(root = document) { root.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon)); }

function syncSegment(group) {
  if (!group?.offsetWidth) return;
  const activeButton = group.querySelector('button.active');
  if (!activeButton) return;
  let thumb = group.querySelector('.segment-thumb');
  const created = !thumb;
  if (created) {
    thumb = document.createElement('span');
    thumb.className = 'segment-thumb';
    thumb.setAttribute('aria-hidden', 'true');
  }
  thumb.style.width = activeButton.offsetWidth + 'px';
  thumb.style.height = activeButton.offsetHeight + 'px';
  thumb.style.transform = `translate(${activeButton.offsetLeft}px, ${activeButton.offsetTop}px)`;
  if (created) group.prepend(thumb);
}

function syncSegments() { $$('[data-segmented]').forEach(syncSegment); }

function setPressed(selector, isActive) {
  $$(selector).forEach(button => {
    const pressed = isActive(button);
    button.classList.toggle('active', pressed);
    button.setAttribute('aria-pressed', String(pressed));
  });
  syncSegments();
}

document.addEventListener('pointerdown', () => { document.body.dataset.input = 'pointer'; }, { passive: true });
document.addEventListener('keydown', () => { document.body.dataset.input = 'keyboard'; stopMotion(); });
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', stopMotion);
const scrollBehavior = () => motionAllowed() ? 'smooth' : 'auto';

function updateComposer() {
  const button = $('#question-form button');
  const hasTarget = !!selection || !!readingTools?.quotes.length;
  const connected = modelReady();
  const submitLabel = connected ? '发送问题' : '检索原文';
  $('#composer-mode-label').textContent = connected ? '模型问答' : '本地原文检索';
  $('.composer-mode button').textContent = connected ? '模型设置' : '连接模型';
  $('#submit-hint').textContent = connected ? 'Enter 发送' : 'Enter 检索';
  $('#question-form label').textContent = connected ? '针对选区提问' : '检索本篇原文';
  button.disabled = !requestPending && ((connected && !hasTarget) || !$('#question').value.trim());
  button.dataset.pending = String(requestPending);
  button.title = requestPending ? '停止生成，保留问题' : connected && !hasTarget ? '先选择原文，再发送问题' : submitLabel + '（Enter）';
  button.setAttribute('aria-label', requestPending ? '停止生成' : submitLabel);
  button.innerHTML = requestPending ? '<span class="stop-mark" aria-hidden="true"></span>' : icon(connected ? 'send' : 'search');
  $('#depth').hidden = !connected;
  $('#depth').disabled = requestPending;
  $('#question-target').textContent = readingTools?.quotes.length ? `结合 ${readingTools.quotes.length} 段引用提问` : selection ? (connected ? '追问：' : '选区：') + selection.text : currentRecord && !documents.some(d => d.id === currentRecord.docId) ? '原文已移除，仍可查看解读' : '先选择原文';
  $('#question-target').title = selection?.text || '';
  $('[data-action="locate-selection"]').disabled = !selection;
  $('#question-anchor').dataset.selected = String(!!selection);
  $('#question-anchor').hidden = !connected && !hasTarget;
  $('#question').placeholder = !connected ? '输入关键词，检索本文…' : selection ? '针对选区继续提问…' : '选中原文后，在这里提问…';
  $('.assistant-clear').disabled = !selection && !currentRecord && !requestPending;
  const available = !requestPending && (panel === 'explain' ? !!currentRecord : panel === 'search' && !!searchRecord);
  $('[data-action="copy-answer"]').disabled = !available;
  const displayedRecord = panel === 'search' ? searchRecord : currentRecord;
  const star = $('[data-action="star-current"]');
  star.disabled = !available; star.setAttribute('aria-pressed', String(available && !!displayedRecord.starred));
  star.setAttribute('aria-label', available && displayedRecord.starred ? '移出术语本' : '加入术语本');
  star.title = star.getAttribute('aria-label');
  $('[data-action="regenerate-answer"]').disabled = !available || (!selection && panel !== 'search');
  sizeQuestion();
}

function sizeQuestion() {
  const textarea = $('#question');
  const expanded = $('#question-form').contains(document.activeElement) || !!textarea.value.trim() || requestPending;
  $('.question-area').dataset.expanded = String(expanded);
  textarea.style.height = 'auto';
  textarea.style.height = Math.min(140, Math.max(expanded ? 44 : 24, textarea.scrollHeight)) + 'px';
}

let db;
let documents = [];
let records = [];
let extracts = [];
let library;
let space = 'research';
let switching = false;
let pendingExtract;
let reviewFilter = false;
let deskScope = '';
let books = [defaultBook], activeBook = '', editingBook = '';
let active;
let selection = null;
let selectionRange = null;
let textHighlights = null;
let currentRecord = null;
let view = 'library';
let panel = 'explain';
let selectMode = 'word';
let pressIndex = readingIndex(), vocabulary = vocabularyFor([], pressIndex);
let pressMode = 'normal', deskView = 'contexts';
const glossCache = new Map();
let pdfMode = 'reflow';
let originalPages = new Set();
let fontSize = 18;
let pdfZoom = 1;
let pdfPageLayout = 'single';
let pdfSpreadFit = 'width';
let pendingReadingMovement = null;
let livePdf = null;
let renderedPageWidth = 0;
let pageObserver = null;
let reflowResizeObserver = null;
let reflowResizeTimer;
let renderingGeneration = 0;
let requestController = null;
let requestPending = false;
let pendingQuestion = '';
let failedRequest = null;
let requestGeneration = 0;
let liveTurn = null;
let followAnswer = true;
let streamPaint = 0;
let readingTools;
let outlineSidebar;
let visiblePdfPage = 1;
let reflowJump = null;
let history = [];
let apiKey = '';
let profiles = [];
let vaultState = { activeId: '', protection: '' };
let vaultError = '';
let editingProfileId = '';
let settingsPane = 'reading';
let termPeekRange = null;
let termPeek = null;
let composerBlurPending = false;
let slideMode = 'region';
let slideZoom = 1;
let importing = false;
let importController = null;
let toastTimer;
let searchRecord = null;
let expandNoteForm = false;
let previewExpanded = false;
let workspaceLayout;
let readerDocumentId = null;
let openGeneration = 0;
let restoringPosition = false;
let libraryState = { filter: 'all', query: '', scrollTop: 0, categories: [] };
let featuredDocumentId = null;
const readerSessions = new Map();
const answerCache = new Map();
let cacheWrites = 0;
const query = new URLSearchParams(location.search);
const reflowPreview = query.get('preview') === 'pdf-reflow';
const qaSession = reflowPreview ? 'reflow-preview' : query.get('test-session')?.replace(/[^a-z0-9-]/gi, '').slice(0, 40);
const storagePrefix = qaSession ? `clever-qa-${qaSession}` : 'clever';
try { space = reflowPreview ? 'research' : spaceId(localStorage.getItem(storagePrefix + '-space')); } catch {}
const spaceKey = key => storagePrefix + (space === 'research' ? '' : '-' + space) + '-' + key;
const defaults = { enabled: false, endpoint: '', model: '', profileId: '', vision: false, depth: '入门', fontSize: 18, lineHeight: 1.85, clickAssist: true, resumeOnLaunch: false, theme: document.documentElement.dataset.theme || 'gray' };
let hadPreferences = false;
let settings = { ...defaults };
try {
  const saved = localStorage.getItem(storagePrefix + '-settings');
  hadPreferences = !!saved;
  settings = { ...defaults, ...JSON.parse(saved || '{}') };
  if (settings.endpoint) settings.endpoint = normalizeEndpoint(settings.endpoint);
  settings.model = normalizeModelName(settings.model, settings.endpoint);
} catch { /* Use safe defaults for an interrupted settings write. */ }
settings.theme = ['graphite', 'gray'].includes(settings.theme) ? settings.theme : defaults.theme;
Object.assign(settings, appearancePreferences(settings, { existing: hadPreferences, systemTheme: defaults.theme }));
function loadLibraryPreferences() {
  libraryState = { filter: 'all', query: '', scrollTop: 0, categories: [] };
  try {
    const saved = JSON.parse(localStorage.getItem(spaceKey('library')) || '{}');
    libraryState = { filter: typeof saved.filter === 'string' ? saved.filter : 'all', query: typeof saved.query === 'string' ? saved.query.slice(0, 160) : '', scrollTop: Math.max(0, Number(saved.scrollTop) || 0), categories: Array.isArray(saved.categories) ? saved.categories.map(categoryName).filter(Boolean) : [] };
  } catch { /* Library preferences are optional. */ }
  $('#library-search').value = libraryState.query;
}

const apiHeaders = () => ({ 'Content-Type': 'application/json', ...(qaSession ? { 'X-Clever-Test-Session': qaSession } : {}) });
const isPresentation = () => ['ppt', 'pptx'].includes(active?.type) && Array.isArray(active?.slides);
const slideReader = new SlideReader($('#document-content'), {
  onSelect: (value, rect) => {
    const peek = !value.includeImage && value.text.length <= 80 && settings.clickAssist;
    const accepted = setSelection(value, null, peek);
    if (accepted && peek) { termPeekRange = { getBoundingClientRect: () => ({ ...rect, width: rect.right - rect.left, height: rect.bottom - rect.top }) }; ask('explain', '', 'peek'); }
    else if (accepted) showSelectionTools({ getClientRects: () => [rect], getBoundingClientRect: () => rect });
    return accepted;
  },
  onError: toast,
  onPage: (page, total) => { $('#slide-number').value = String(page); $('[data-action="slide-previous"]').disabled = page <= 1; $('[data-action="slide-next"]').disabled = page >= total; }
});

async function vaultRequest(path = '/api/vault', options = {}) {
  const response = await fetch(path, { ...options, headers: { ...apiHeaders(), ...options.headers } });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || '无法连接本机模型库，请重启 App 服务。');
  profiles = value.profiles || [];
  vaultState = { activeId: value.activeId || '', protection: value.protection || '' };
  vaultError = '';
  return value;
}

function applyProfile(profile, enabled = true) {
  apiKey = '';
  settings = { ...settings, profileId: profile.id, endpoint: profile.endpoint, model: profile.model, vision: profile.vision, enabled };
}

async function loadVault() {
  try {
    await vaultRequest();
    const profile = profiles.find(profile => profile.id === vaultState.activeId);
    if (profile) applyProfile(profile, hadPreferences ? settings.enabled : true);
    else if (settings.profileId) settings = { ...settings, profileId: '', enabled: false };
  } catch (error) { vaultError = '无法读取模型库，请确认已启动新版 App 服务。' + error.message; }
}

function toast(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').classList.remove('hidden'); revealSurface($('#toast'), 5, 180);
  toastTimer = setTimeout(() => { leaveSurface($('#toast'), { axis: 'y', distance: 5 }); $('#toast').classList.add('hidden'); }, 4300);
}

function storage(store, method, value) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, ['getAll', 'get'].includes(method) ? 'readonly' : 'readwrite');
    const request = tx.objectStore(store)[method](value);
    let result;
    request.onsuccess = () => { result = request.result; };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error || new Error('浏览器存储失败。'));
    tx.onabort = () => reject(tx.error || new Error('浏览器存储操作已取消。'));
  });
}

async function openStorage() {
  db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(qaSession ? 'clever-read-qa-' + qaSession : 'clever-read', 8);
    request.onupgradeneeded = () => {
      for (const name of ['documents', 'records', 'readingStates', 'translations', 'explanations', 'outlines', 'highlights', 'memberships', 'extracts', 'wordBooks']) if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath: 'id' });
    };
    let blocked = false;
    request.onblocked = () => { blocked = true; reject(new Error('请关闭或刷新其他 Clever Read 页面，完成本地文档库升级。已有文档和阅读记录会保留。')); };
    request.onsuccess = () => { if (blocked) { request.result.close(); return; } request.result.onversionchange = () => request.result.close(); resolve(request.result); };
    request.onerror = () => reject(request.error);
  });
  const savedStates = await storage('readingStates', 'getAll');
  books = [defaultBook, ...(await storage('wordBooks','getAll')).sort((a,b) => a.createdAt - b.createdAt)];
  const savedOutlines = await storage('outlines', 'getAll');
  textHighlights.load(await storage('highlights', 'getAll'));
  [documents, records] = await Promise.all([storage('documents', 'getAll'), storage('records', 'getAll')]);
  for (const record of records) if (!Array.isArray(record.contexts)) record.contexts = [];
  for (const doc of documents) {
    doc.outlineState = savedOutlines.find(state => state.id === doc.id) || doc.outlineState;
    if (doc.outlineState?.status === 'generating') doc.outlineState = { ...doc.outlineState, status: 'interrupted', message: '上次生成被中断，已保存的目录仍可使用；可点击重新生成。' };
  }
  for (const doc of documents) { const saved = savedStates.find(state => state.id === doc.id); if (saved) { doc.readingState = saved; doc.lastOpenedAt = saved.lastOpenedAt; } doc.category = categoryName(doc.category); }
  if (!documents.some(d => d.id === sampleDocument.id)) {
    const sample = structuredClone(sampleDocument);
    await storage('documents', 'put', sample);
    documents.unshift(sample);
  }
  documents.sort((a, b) => b.createdAt - a.createdAt);
  records.sort((a, b) => b.createdAt - a.createdAt);
  const [items, memberships] = await Promise.all([storage('extracts','getAll'), storage('memberships','getAll')]);
  library = partitionLibrary(documents, records, items.sort((a,b) => b.createdAt - a.createdAt), memberships);
  await loadSpace(space);
}

function shelfFor(id) {
  return library.shelves[library.index.get(id) || 'research'];
}

function removeRow(rows, id) {
  const index = rows.findIndex(row => row.id === id);
  if (index >= 0) rows.splice(index, 1);
}

function storeMembership(doc, target, insert = false) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(insert ? ['memberships','documents'] : ['memberships'], 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('阅读空间未能保存。'));
    if (insert) tx.objectStore('documents').add(doc);
    tx.objectStore('memberships').put({ id: doc.id, space: target });
  });
}

async function loadSpace(next) {
  if (next === 'press') {
    try { pressIndex = await loadReadingIndex(); }
    catch { toast('词形索引暂不可用，仍可查单词和常用搭配。'); }
  }
  space = next;
  ({ documents, records, extracts } = library.shelves[space]);
  vocabulary = vocabularyFor(space === 'press' ? extracts : [], pressIndex);
  const config = spaces[space];
  loadLibraryPreferences();
  if (!documents.length) { libraryState.query = ''; libraryState.filter = 'all'; $('#library-search').value = ''; }
  let last;
  try { last = localStorage.getItem(spaceKey('active')); } catch {}
  active = documents.find(d => d.id === last) || documents[0];
  featuredDocumentId = null;
  reviewFilter = false;
  deskScope = '';
  $('#record-search').value = '';
  $('#records-list').replaceChildren();
  $('#desk-tools').replaceChildren();
  $('#recent-reading div').replaceChildren();
  $('.app-shell').dataset.spaceId = space;
  $('#term-peek').classList.toggle('press-peek', space === 'press');
  $('#term-peek').setAttribute('aria-label', space === 'press' ? '词义与译文' : '选区解释');
  $('#selection-tools [data-action="explain"]').innerHTML = icon('open-book') + (space === 'press' ? '查词译句' : '解释');
  globalThis.CSS?.highlights?.delete('press-word');
  $('#space-tabs').innerHTML = Object.entries(spaces).map(([key, s]) =>
    `<button type="button" data-space="${key}" aria-pressed="${space === key}">${s.name}</button>`).join('');
  $('#back-label').textContent = config.name;
  for (const button of $$('button[data-view="desk"], #selection-tools [data-action="extract"]')) {
    button.hidden = !config.desk;
    button.classList.toggle('hidden', !config.desk);
  }
  $('.library-navigation [data-view="desk"] b').textContent = config.desk || '';
  $('.library-navigation [data-view="desk"] i').innerHTML = config.desk ? icon(config.icon) : '';
  $('#reader-more-menu [data-view="desk"]').textContent = config.desk || '';
  $('#selection-tools [data-action="extract"]').innerHTML = config.add ? icon(config.icon) + config.add : '';
}

async function releaseReader() {
  ++openGeneration; clearTimeout(scrollTimer);
  stopRequest(); clearSelection(); readingTools?.reset();
  readerDocumentId = null; currentRecord = null; searchRecord = null;
  panel = 'explain'; pdfMode = 'reflow'; originalPages.clear();
  $('#question').value = ''; $('#margin-query').value = '';
  $('#assistant-body').replaceChildren();
  slideReader.destroy();
  await teardownPdf();
  $('#document-content').replaceChildren();
  $('#text-chapters').replaceChildren(); $('.folio-outline').hidden = true;
}

async function switchSpace(next) {
  if (next === space || switching || importing || !library || !Object.hasOwn(spaces, next)) return;
  switching = true;
  try {
    if (view === 'library') libraryState.scrollTop = $('#library-view').scrollTop;
    persistLibrary(); rememberReader();
    await releaseReader();
    await loadSpace(next);
    try { localStorage.setItem(storagePrefix + '-space', space); } catch {}
    view = 'library'; updateView(); renderLibrary();
    $('#library-view').scrollTop = libraryState.scrollTop;
    $('#collection-view').scrollTop = 0;
    $('#space-tabs [aria-pressed="true"]').focus({ preventScroll:true });
    revealSurface($('#library-view'), 4, 160);
  } finally { switching = false; }
}

function spaceMenu(doc) {
  return `<label class="menu-category">移至<select class="document-category" data-move-document="${escape(doc.id)}" aria-label="移动到其他阅读空间">${Object.entries(spaces).map(([key,s]) =>
    `<option value="${key}" ${key === space ? 'selected' : ''}>${s.name}</option>`).join('')}</select></label>`;
}

$('#library-view').addEventListener('change', async event => {
  const id = event.target.dataset.moveDocument, target = event.target.value;
  if (!id || !Object.hasOwn(spaces, target) || target === space || switching) return;
  const doc = documents.find(d => d.id === id);
  if (!doc || doc.type === 'sample') return;
  event.target.value = space;
  event.target.closest('[popover]')?.hidePopover();
  if (doc.checksum && library.shelves[target].documents.some(d => d.checksum === doc.checksum)) {
    toast('目标空间已有相同文件。两份文档和各自的记录均已保留。'); return;
  }
  if (!await confirmRemoval(`移至${spaces[target].name}？`,
    `《${doc.title}》的进度、标注、阅读记录和摘录会一起移动。可在目标空间移回。`, '移动')) return;
  switching = true;
  try {
    if (readerDocumentId === id) await releaseReader();
    await storeMembership(doc, target);
    moveBetweenShelves(library, id, target);
    refreshVocabulary();
    if (active?.id === id) active = documents[0];
    if (!documents.length) {
      libraryState.query = ''; libraryState.filter = 'all'; $('#library-search').value = ''; persistLibrary();
    }
    renderLibrary();
    toast(`已将文档和记录移至「${spaces[target].name}」。`);
  } catch { toast('移动失败，文档仍在当前空间。'); }
  finally { switching = false; }
});

function renderVacantLibrary() {
  const config = spaces[space];
  $('#library-empty').innerHTML = `<div class="empty-spine" aria-hidden="true">${icon(config.icon)}<span>${config.name}</span></div>
    <div><h2>${space === 'study' ? '从第一章开始' : space === 'press' ? '从一篇外刊开始' : '从一篇文献开始'}</h2>
    <p>${config.guide}</p><p>已有文档可在原空间的「更多操作」中选择「移至」。</p>
    <button class="quiet-button" data-action="import">${icon('plus')}导入文件或粘贴文本</button></div>`;
}

function persistPreferences() {
  try { localStorage.setItem(storagePrefix + '-settings', JSON.stringify(settings)); }
  catch { toast('设置未能保存，请检查浏览器存储空间。'); }
}

function applyTheme(theme = settings.theme, style = settings.style, motion = settings.motion) {
  $('.rail-theme').setAttribute('aria-pressed', String(theme === 'graphite'));
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.style = style;
  document.documentElement.dataset.motion = motion ? 'on' : 'off';
  if (!motion) stopMotion();
  $('meta[name="theme-color"]').content = theme === 'graphite' ? '#1e1e1e' : style === 'paper' ? '#ece9e2' : '#efefef';
}

function coverHtml(doc) {
  const cover = documentCover(doc);
  const excerpt = doc.blocks?.find(block => !block.unreadable && block.text)?.text?.slice(0, 280) || '';
  return `<span class="document-cover cover-${cover.variant}" data-cover-type="${escape(doc.type)}"><span class="cover-format">${escape(cover.format)}</span><strong class="cover-title">${titleMarkup(cover.title)}</strong><span class="cover-excerpt">${escape(excerpt)}</span><span class="cover-art" aria-hidden="true"><i></i><i></i><i></i></span><span class="cover-imprint">CLEVER READ</span></span>`;
}

function renderFeatured(filtered, direction = 0) {
  const last = documents.filter(doc => doc.lastOpenedAt).sort((a, b) => b.lastOpenedAt - a.lastOpenedAt)[0];
  const featured = filtered.find(doc => doc.id === featuredDocumentId) || filtered.find(doc => doc.id === last?.id) || filtered[0];
  $('#resume-reading').classList.toggle('hidden', !featured);
  $('.deck-navigation').classList.toggle('hidden', filtered.length < 2);
  if (!featured) {
    for (const button of [$('#resume-document'), $('.resume-cover-button')]) delete button.dataset.document;
    $('#resume-title').replaceChildren(); $('#resume-title').removeAttribute('aria-label');
    $('#resume-thumbnail').replaceChildren(); $('.resume-cover-button').removeAttribute('aria-label');
    return;
  }
  featuredDocumentId = featured.id;
  $('#resume-document').dataset.document = featured.id;
  $('.resume-cover-button').dataset.document = featured.id;
  $('.resume-cover-button').setAttribute('aria-label', '阅读 ' + featured.title);
  $('#resume-title').innerHTML = featured.id === sampleDocument.id
    ? 'Understanding <em>Attention</em>' : titleMarkup(featured.title);
  $('#resume-subtitle').textContent = featured.subtitle || '';
  $('#resume-subtitle').hidden = !featured.subtitle;
  $('#resume-title').setAttribute('aria-label', featured.title);
  $('.resume-label').textContent = documentMeta(featured);
  const anchor = featured.blocks?.find(b => b.id === featured.readingState?.position?.blockId);
  const page = featured.readingState?.position?.page;
  const outline = featured.outlineState?.entries?.length ? featured.outlineState.entries : featured.outline;
  const chapter = space === 'study' && page && featured.type === 'pdf'
    ? outline?.findLast(entry => entry.page <= page)?.title : '';
  $('#resume-position').textContent = (featured.lastOpenedAt ? '上次读到 · ' : '') + [chapter || anchor?.section, readingPosition(featured)].filter(Boolean).join(' · ');
  $('.resume-action').firstChild.textContent = featured.lastOpenedAt ? '继续阅读' : '进入阅读';
  $('#resume-meta').textContent = documentMeta(featured) + (featured.category ? ' / ' + featured.category : ' / 本机文档');
  $('#resume-thumbnail').innerHTML = coverHtml(featured);
  const progress = Math.round(Math.min(1, Math.max(0, featured.readingState?.progress || 0)) * 100);
  const position = readingPosition(featured);
  $('#resume-progress').textContent = featured.lastOpenedAt ? position.startsWith('已读 ') ? position : `已读 ${progress}% · ${position}` : '尚未开始阅读';
  $('#feature-count').textContent = `${String(filtered.indexOf(featured) + 1).padStart(2, '0')} / ${String(filtered.length).padStart(2, '0')}`;
  $('[data-action="feature-previous"]').disabled = filtered.length < 2;
  $('[data-action="feature-next"]').disabled = filtered.length < 2;
  if (direction) {
    move($('#resume-thumbnail .document-cover'), [{ opacity: .35, transform: `translateX(${direction * 24}px) rotate(${direction * 3}deg) scale(.97)` }, { opacity: 1, transform: 'none' }], 280);
    move($('.resume-copy'), [{ opacity: .4, transform: `translateX(${direction * 8}px)` }, { opacity: 1, transform: 'none' }], 200);
  }
}

function updateCounts() {
  $('#desk-count').textContent = extracts.length;
  $('#notes-count').textContent = records.length;
  $('#terms-count').textContent = records.filter(r => r.starred).length;
  const count = records.filter(r => r.docId === active?.id).length;
  $('#history-count').textContent = count;
}

function renderLibrary() {
  if (!library) return;
  $('#library-view').classList.toggle('vacant', !documents.length);
  const previousCategory = $('#category-list .active')?.getBoundingClientRect();
  const focusedCategory = document.activeElement?.dataset.libraryFilter;
  $('#document-switch').innerHTML = documents.map(doc => `<option value="${escape(doc.id)}" ${doc.id === active?.id ? 'selected' : ''}>${escape(doc.title)}${doc.type !== 'sample' ? ' · ' + doc.type.toUpperCase() : ''}</option>`).join('');
  const names = categoryNames(documents, libraryState.categories);
  if (libraryState.filter.startsWith('category:') && !names.includes(libraryState.filter.slice(9))) libraryState.filter = 'all';
  const title = libraryState.filter === 'all' ? '文档库' : libraryState.filter === 'recent' ? '最近阅读' : libraryState.filter === 'uncategorized' ? '未分类' : libraryState.filter.slice(9);
  $('#library-title').textContent = title; $('#library-list-title').textContent = libraryState.filter === 'all' ? '所有文档' : title;
  $('#documents-count').textContent = documents.length;
  $('#category-list').innerHTML = `<button class="nav-item" data-library-filter="all">所有文档</button><button class="nav-item" data-library-filter="recent">最近阅读</button>` + names.map(name => `<button class="nav-item" data-library-filter="${escape('category:' + name)}"><span>${escape(name)}</span></button>`).join('') + `<button class="nav-item" data-library-filter="uncategorized">未分类</button><button class="nav-item category-add" data-action="new-category" aria-label="新建分类" title="新建分类">${icon('plus')}</button>`;
  const filtered = filterDocuments(documents, libraryState.filter, libraryState.query);
  $('#library-count').textContent = `${filtered.length} 份文档`;
  $('#space-hint').textContent = spaces[space].hint;
  $('#library-empty').classList.toggle('hidden', !!filtered.length);
  $('#library-empty').textContent = libraryState.query ? '没有找到匹配的文档。' : libraryState.filter === 'recent' ? '打开文档后，会在这里保留阅读位置。' : '这个分类还没有文档，可以在文档列表中调整分类。';
  if (!documents.length) renderVacantLibrary();
  $('#document-list').innerHTML = filtered.map(doc => `<div class="library-document-row"><button class="library-document-open" data-document="${escape(doc.id)}"><span class="document-glyph" aria-hidden="true" data-format="${escape(doc.type)}">${icon(['ppt', 'pptx'].includes(doc.type) ? 'slides' : doc.type === 'pdf' ? 'pdf' : 'file')}</span><span class="library-document-copy"><span class="library-document-title">${escape(doc.title)}</span><span class="library-document-meta">${escape(documentMeta(doc) + (doc.category ? ' · ' + doc.category : ''))}</span></span></button><span class="library-document-position">${escape(readingPosition(doc))}</span><div class="document-row-actions"><button class="icon-button document-more" popovertarget="doc-menu-${escape(doc.id)}" aria-label="${escape(doc.title)} 的更多操作">${icon('more')}</button><div id="doc-menu-${escape(doc.id)}" class="document-menu" popover="auto"><button data-document="${escape(doc.id)}">${icon('open-book')}打开阅读</button><label class="menu-category">分类<select class="document-category" data-category-document="${escape(doc.id)}" aria-label="${escape(doc.title)} 的分类"><option value="">未分类</option>${names.map(name => `<option value="${escape(name)}" ${name === doc.category ? 'selected' : ''}>${escape(name)}</option>`).join('')}</select></label>${doc.type !== 'sample' ? spaceMenu(doc) : ''}${doc.type !== 'sample' ? `<button class="menu-danger" data-delete-document="${escape(doc.id)}">${icon('trash')}移除文档</button>` : ''}</div></div></div>`).join('');
  $$('.document-glyph').forEach((element, index) => { element.innerHTML = coverHtml(filtered[index]); });
  const single = filtered.length === 1 && documents.length === 1 && !libraryState.query && libraryState.filter === 'all';
  $('#library-view').classList.toggle('single-document', single);
  $('#featured-actions').replaceChildren();
  if (single) $('#featured-actions').append($('#document-list .document-row-actions'));
  $('#document-list').classList.toggle('hidden', single);
  const recent = $('#recent-reading');
  recent.hidden = !single || !records.length;
  if (!recent.hidden) recent.querySelector('div').innerHTML = records.slice(0, 3).map(recordRow).join('');
  renderFeatured(filtered);
  updateLibraryNavigation(previousCategory);
  if (focusedCategory && document.body.dataset.input === 'keyboard') $$('[data-library-filter]').find(button => button.dataset.libraryFilter === focusedCategory)?.focus({ preventScroll: true });
  updateCounts();
}

function updateLibraryNavigation(previous) {
  $$('[data-library-filter]').forEach(button => { const selected = view === 'library' && button.dataset.libraryFilter === libraryState.filter; button.classList.toggle('active', selected); if (selected) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current'); });
  const group = $('#category-list'), selected = group.querySelector('.active');
  if (!selected?.offsetWidth) return;
  let indicator = group.querySelector('.category-indicator');
  if (!indicator) { indicator = document.createElement('span'); indicator.className = 'category-indicator'; indicator.setAttribute('aria-hidden', 'true'); group.append(indicator); }
  Object.assign(indicator.style, { left: selected.offsetLeft + 'px', top: selected.offsetTop + selected.offsetHeight - 2 + 'px', width: selected.offsetWidth + 'px' });
  const after = selected.getBoundingClientRect();
  if (previous?.width && previous.left !== after.left) move(indicator, [{ transform: `translateX(${previous.left - after.left}px) scaleX(${previous.width / after.width})` }, { transform: 'none' }], 200);
}
function persistLibrary() { try { localStorage.setItem(spaceKey('library'), JSON.stringify(libraryState)); } catch { /* Search remains available. */ } }
function readingPositionSnapshot() {
  if (readingTools?.focus?.position) return structuredClone(readingTools.focus.position);
  const scroll = $('#reading-scroll'), top = scroll.getBoundingClientRect().top;
  const selector = isPresentation() ? '.ppt-slide' : pdfMode === 'original' ? '.pdf-page' : '#document-content [data-block], #document-content .pdf-page, #document-content .flow-art, #document-content .flow-page-source';
  const elements = $$(selector).filter(el => el.getClientRects().length); let anchor = elements[0];
  for (const element of elements) { if (element.getBoundingClientRect().top <= top + 48) anchor = element; else break; }
  if (active?.type === 'pdf' && pdfMode === 'original' && currentPdfLayout().mode === 'double' && anchor) {
    const page = spreadReadingPage(Number(anchor.dataset.page), visiblePdfPage, active.pages);
    anchor = elements.find(element => Number(element.dataset.page) === page) || anchor;
  }
  const page = anchor?.dataset.page || (active?.type === 'pdf' ? anchor?.closest('[data-page]')?.dataset.page : null);
  const saved = { scrollTop: scroll.scrollTop, scrollLeft: scroll.scrollLeft };
  if (!anchor || scroll.scrollTop <= 0) return saved;
  const rect = anchor.getBoundingClientRect();
  const position = { offset: top - rect.top };
  if (page) position.page = Number(page);
  if (anchor.dataset.block) {
    position.blockId = anchor.dataset.block;
    if (rect.top <= top && rect.bottom > top) {
      const sentence = [...anchor.querySelectorAll('[data-sentence]')].find(el => el.getBoundingClientRect().bottom > top);
      if (sentence) {
        position.sentenceId = sentence.dataset.sentence;
        position.sentenceOffset = top - sentence.getBoundingClientRect().top;
      }
    }
  }
  if (anchor.classList.contains('flow-art')) position.figurePart = Number(anchor.dataset.part);
  if (rect.height && anchor.matches('.pdf-page,.flow-art')) position.offsetRatio = position.offset / rect.height;
  return { ...saved, position };
}
function restoreReadingPosition(saved) {
  if (!saved || view !== 'reader') return;
  restoringPosition = true;
  const block = saved.position?.blockId && !isPresentation() && pdfMode !== 'original' && $$('[data-block]').find(el => el.dataset.block === saved.position.blockId);
  const figure = Number.isInteger(saved.position?.figurePart) && $(`#document-content .flow-art[data-page="${Number(saved.position.page)}"][data-part="${saved.position.figurePart}"]`);
  const sentence = block && saved.position.sentenceId && [...block.querySelectorAll('[data-sentence]')].find(el => el.dataset.sentence === saved.position.sentenceId);
  const sheet = Number.isFinite(saved.position?.offsetRatio) && $(`#document-content .pdf-page[data-page="${Number(saved.position.page)}"]`);
  const element = sentence || block || figure || sheet || (saved.position?.page ? $(`#document-content [data-page="${Number(saved.position.page)}"]`) : null);
  const scroll = $('#reading-scroll');
  let offset = saved.position?.offset || 0;
  if (sentence && Number.isFinite(saved.position.sentenceOffset)) offset = saved.position.sentenceOffset;
  else if (element?.matches('.pdf-page,.flow-art') && Number.isFinite(saved.position?.offsetRatio)) offset = saved.position.offsetRatio * element.getBoundingClientRect().height;
  scroll.scrollTop = element ? scroll.scrollTop + element.getBoundingClientRect().top - scroll.getBoundingClientRect().top + offset : saved.scrollTop || 0;
  scroll.scrollLeft = saved.scrollLeft || 0; updateProgress();
  requestAnimationFrame(() => { restoringPosition = false; });
}
function rememberReader(persist = true) {
  if (!active || readerDocumentId !== active.id || view !== 'reader' || restoringPosition || pdfPaneMotion) return;
  const position = readingPositionSnapshot(), selected = selection ? { ...selection } : null;
  if (selected) delete selected.image;
  const max = $('#reading-scroll').scrollHeight - $('#reading-scroll').clientHeight;
  active.readingState = { id: active.id, lastOpenedAt: active.lastOpenedAt, ...position, progress: max > 0 ? Math.max(0, Math.min(1, position.scrollTop / max)) : 1, selected, quotes: readingTools?.snapshot() || [], recordId: currentRecord?.id, pdfMode, pdfZoom, pdfPageLayout, pdfSpreadFit, originalPages: [...originalPages], slideMode, slideZoom, selectMode, pressMode: space === 'press' ? pressMode : undefined, focused: workspaceLayout?.getState().focused || false, draft: $('#question').value };
  readerSessions.set(active.id, { selection, currentRecord, history: [...history], panel, previewExpanded, assistantScroll: $('#assistant-body').scrollTop });
  if (persist) storage('readingStates', 'put', active.readingState).catch(() => toast('阅读位置未能保存，请检查浏览器存储空间。'));
}
function navigateView(next) {
  if (next === 'desk' && !spaces[space].desk) return;
  if (next === view) return;
  if (next === 'desk' || view === 'desk') $('#record-search').value = '';
  if (view === 'library') { libraryState.scrollTop = $('#library-view').scrollTop; persistLibrary(); }
  const returning = next === 'library' && view === 'reader';
  const transfer = returning ? captureTransfer($('#document-content .document-header') || $('#document-content h1')) : () => {};
  rememberReader();
  view = next; updateView();
  if (next === 'library') { renderLibrary(); requestAnimationFrame(() => { $('#library-view').scrollTop = libraryState.scrollTop; }); }
  if (returning) transfer($('#resume-thumbnail .document-cover'));
  else revealSurface($(next === 'library' ? '#library-view' : next === 'reader' ? '#reader-view' : '#collection-view'));
}

function annotateTerms(text) {
  if (active?.type !== 'sample') return escape(text);
  const terms = glossary.map(g => g.term).filter(t => t.length > 5).sort((a, b) => b.length - a.length);
  const pattern = new RegExp('\\b(' + terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b', 'gi');
  let last = 0;
  let output = '';
  for (const match of text.matchAll(pattern)) {
    output += escape(text.slice(last, match.index)) + `<span class="term-inline" data-term="${escape(match[0])}" role="button" tabindex="0" aria-label="解释 ${escape(match[0])}">${escape(match[0])}</span>`;
    last = match.index + match[0].length;
  }
  return output + escape(text.slice(last));
}

function updateChapterMarker() {
  const headings = $('#document-content').getElementsByClassName('document-section');
  if (!headings.length || $('#text-chapters').childElementCount !== headings.length) return;
  const top = $('#reading-scroll').getBoundingClientRect().top + 60;
  let lo = 0, hi = headings.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (headings[mid].getBoundingClientRect().top <= top) lo = mid + 1; else hi = mid;
  }
  const index = Math.max(0, lo - 1);
  const link = $('#text-chapters').children[index];
  if (link.getAttribute('aria-current') === 'location') return;
  $('#text-chapters [aria-current]')?.removeAttribute('aria-current');
  link.setAttribute('aria-current', 'location');
  $('#compact-chapters').value = String(index);
}

function gotoTextChapter(index) {
  $('#document-content').getElementsByClassName('document-section')[index]?.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
}

$('#compact-chapters').addEventListener('change', e => gotoTextChapter(e.target.value));

const hanCharacter = /\p{Script=Han}/u;

function chapterLabel(name) {
  const numbered = /^(\d{2})(\s+)(.+)$/u.exec(name);
  if (!numbered) return escape(name);
  return `<span class="chapter-number">${numbered[1]}</span>${numbered[2]}<span>${escape(numbered[3])}</span>`;
}

function titleMarkup(title) {
  const parts = /^(.{2,16})：(.{5,})$/u.exec(title);
  return parts && hanCharacter.test(title)
    ? escape(parts[1]) + '<span class="title-divider">：</span><span class="title-subtitle">' + escape(parts[2]) + '</span>'
    : escape(title);
}

function readingTitle(doc) {
  if (doc.id === sampleDocument.id) return '<h1>Understanding <em>Attention</em></h1>';
  if (!hanCharacter.test(doc.title)) return `<h1>${escape(doc.title)}</h1>`;
  return `<h1 data-script="han">${titleMarkup(doc.title)}</h1>`;
}

// PDF source marks are part of the document, independent of editable reading marks.
function markedPdfText(text, start, markup) {
  const marks = markup.filter(m => m.end > start && m.start < start + text.length);
  if (!marks.length) return escape(text);
  const stops = new Set([0, text.length]);
  for (const m of marks) {
    stops.add(Math.max(m.start - start, 0));
    stops.add(Math.min(m.end - start, text.length));
  }
  let html = '', from = 0;
  for (const to of [...stops].sort((a,b) => a - b)) {
    if (!to) continue;
    let part = escape(text.slice(from, to));
    for (const m of marks) {
      if (m.end <= from + start || m.start >= to + start) continue;
      const kind = m.kind === 'underline' ? 'underline' : 'highlight';
      const color = /^#[a-f0-9]{6}$/i.test(m.color) ? ` style="--source-color:${m.color}"` : '';
      part = `<span class="pdf-source-${kind}"${color}>${part}</span>`;
    }
    html += part; from = to;
  }
  return html;
}

function rereadMode() {
  return space === 'press' && pdfMode === 'reflow' && !isPresentation() ? pressMode : 'normal';
}

function syncReread() {
  const control = $('#press-reread');
  control.hidden = space !== 'press' || pdfMode !== 'reflow' || isPresentation();
  control.value = pressMode;
  $('#document-content').dataset.reread = rereadMode();
}

$('#press-reread').addEventListener('change', event => {
  const position = readingPositionSnapshot(), doc = active;
  closeTermPeek();
  pressMode = event.target.value;
  syncReread();
  textHighlights.paint();
  fillVocabularyGlosses();
  requestAnimationFrame(() => {
    if (view !== 'reader' || active !== doc) return;
    restoreReadingPosition(position);
    requestAnimationFrame(() => { if (active === doc) rememberReader(); });
  });
});

function updatePressStats() {
  const root = $('#press-stats');
  if (!root || space !== 'press') return;
  const stats = readingStats(active.blocks, pressIndex, vocabulary);
  root.hidden = !stats.total;
  if (!stats.total) return;
  const percent = (100 * stats.covered / stats.distinct).toFixed(1);
  root.innerHTML = `<button type="button" data-action="press-stats" aria-expanded="false" aria-controls="press-coverage">${stats.total.toLocaleString('en')} 词 · 命中词库 ${stats.matches} 项</button>`;
  let detail = $('#press-coverage');
  if (!detail) {
    detail = document.createElement('div');
    detail.id = 'press-coverage';
    detail.hidden = true;
    root.parentElement.append(detail);
  }
  root.firstChild.setAttribute('aria-expanded', String(!detail.hidden));
  detail.innerHTML = `<strong>平均每句 ${stats.average} 词${stats.long ? `　·　25 词及以上的句子占 ${Math.round(100 * stats.long / stats.count)}%` : ''}　·　词库覆盖 ${percent}%</strong>
    <span>合并词形后，本文 ${stats.distinct} 个不同单词中有 ${stats.covered} 个已收藏。搭配单独计入命中项，覆盖率仅反映收藏记录。</span>`;
}

// The hint is CSS-generated so copy, selection, quote anchors and AI prompts
// always see the source text, even with interlinear glosses enabled.
function sentenceHtml(text, start, block) {
  const slice = (a,b) => active.type === 'pdf' && start >= 0 && block.markup?.length
    ? markedPdfText(text.slice(a,b), start + a, block.markup) : annotateTerms(text.slice(a,b));
  if (space !== 'press' || !vocabulary.entries.size) return slice(0);
  let html = '', cursor = 0;
  for (const hit of vocabularyHits(text, pressIndex, vocabulary)) {
    const source = { docId:active.id, blockId:block.id, offset:start + hit.start };
    const hint = readingHint(text, hit, source, pressIndex) || glossCache.get(hit.key) || '';
    html += slice(cursor, hit.start) + `<span class="press-hit" data-key="${escape(hit.key)}" data-gloss="${escape(hint)}">${slice(hit.start, hit.end)}</span>`;
    cursor = hit.end;
  }
  return html + slice(cursor);
}

async function fillVocabularyGlosses() {
  if (rereadMode() !== 'assist') return;
  const pending = new Map(), doc = active, snapshot = vocabulary;
  for (const node of $$('#document-content .press-hit[data-gloss=""]')) {
    const key = node.dataset.key;
    if (!pending.has(key)) pending.set(key, []);
    pending.get(key).push(node);
  }
  // Group lookups by shard. Importing highlights alone never loads the dictionary.
  for (const key of [...pending.keys()].sort()) {
    if (active !== doc || vocabulary !== snapshot || rereadMode() !== 'assist') return;
    if (!glossCache.has(key)) {
      try { glossCache.set(key, shortGloss((await readingLookup(key, pressIndex))?.value)); }
      catch { continue; }
    }
    for (const node of pending.get(key)) if (node.isConnected) node.dataset.gloss = glossCache.get(key);
  }
}

function refreshVocabulary() {
  if (space !== 'press') return;
  vocabulary = vocabularyFor(extracts, pressIndex);
  if (!active || active.id !== readerDocumentId || pdfMode !== 'reflow' || isPresentation()) return;
  const blocks = new Map(active.blocks.map(block => [block.id, block]));
  const position = view === 'reader' && readingPositionSnapshot();
  for (const node of $$('#document-content .document-paragraph[data-block]')) {
    const block = blocks.get(node.dataset.block);
    if (!block) continue;
    const html = readingSentences(block);
    if (html !== node.innerHTML) node.innerHTML = html;
  }
  updatePressStats();
  fillVocabularyGlosses();
  textHighlights.schedule();
  if (position) restoreReadingPosition(position);
}

function readingSentences(block) {
  const segments = sentenceSegments(block);
  let end = 0;
  return segments.map(({ id, text }, i) => {
    const start = block.text.indexOf(text, end);
    let gap = i ? ' ' : '';
    if (i && start === end && /[。！？；][”’」』]?$/.test(segments[i - 1].text) && /^[“‘「『（\p{Script=Han}]/u.test(text)) {
      gap = '<span class="sentence-join"> </span>';
    }
    if (start >= 0) end = start + text.length;
    const html = sentenceHtml(text, start, block);
    return gap + `<span data-sentence="${escape(id)}">${html}</span>`;
  }).join('');
}

function readingBlockHtml(block, role = '') {
  const tag = role === 'title' ? 'h2' : role === 'heading' ? 'h3' : 'p';
  const han = hanCharacter.test(block.text);
  const longTitle = role === 'title' && block.text.length > (han ? 22 : 48);
  const prose = active.type === 'txt' && /^[“「『\p{Script=Han}]/u.test(block.text) && block.text.length > 42 &&
    !/^第[一二三四五六七八九十百零〇\d]+[章节部篇]/u.test(block.text) && /[。！？][”’」』]?$/.test(block.text);
  const classes = ['document-paragraph', longTitle && 'long-title', prose && 'prose-indent'].filter(Boolean).join(' ');
  const pageAttribute = block.page ? ` data-page="${Number(block.page)}"` : '';
  return block.unreadable ? `<p class="pdf-warning"${pageAttribute}>${escape(block.text)}</p>` : `<section class="reading-block${role ? ` flow-${role}` : ''}"${pageAttribute}><div class="block-tools"><button type="button" data-reading-action="focus" data-block-id="${escape(block.id)}" aria-label="聚焦 ${escape(block.section)} 的段落" title="聚焦段落">${icon('focus')}</button><button type="button" data-reading-action="quote" data-block-id="${escape(block.id)}" aria-label="引用 ${escape(block.section)} 的段落" title="加入引用">${icon('copy')}</button></div><${tag} class="${classes}"${han ? ' data-script="han"' : ''} data-block="${escape(block.id)}" data-section="${escape(block.section)}">${readingSentences(block)}</${tag}></section>`;
}

function articleHtml(size, page, blockMap) {
  const link = `<div class="flow-page-source" data-page="${page}"><span>第 ${page} 页</span><button type="button" data-keep-page="${page}" title="只保留这一页的原始排版">本页保留原版</button><button type="button" data-original-page="${page}">查看原页 ↗</button></div>`;
  const getBlock = i => blockMap.get(`pdf-article-${page}-${i}`);
  return link + size.parts.map((part, i) => {
    const block = getBlock(i);
    if (part.kind === 'rule') return '<hr class="flow-rule">';
    if (part.kind === 'caption' && size.parts[i - 1]?.kind === 'figure') return '';
    if (part.kind !== 'figure') return block ? readingBlockHtml(block, part.kind) : '';
    const [x, y, right, bottom] = part.box, width = right - x, height = bottom - y;
    const label = block ? `<details class="flow-legend"><summary>图中文字</summary>${readingBlockHtml(block, 'caption')}</details>` : '';
    const caption = size.parts[i + 1]?.kind === 'caption' && getBlock(i + 1) ? readingBlockHtml(getBlock(i + 1), 'caption') : '';
    const legend = label || caption ? `<figcaption>${label}${caption}</figcaption>` : '';
    return `<figure class="flow-figure"><div class="flow-art" data-page="${page}" data-part="${i}" role="img" aria-label="第 ${page} 页原图" style="aspect-ratio:${width}/${height};max-width:${Math.ceil(width * 1.8)}px"></div>${legend}</figure>`;
  }).join('');
}

function renderText() {
  if (space === 'press') vocabulary = vocabularyFor(extracts, pressIndex);
  let lastSection = null;
  let body = '';
  const sections = [];
  const preservedPages = new Set(), blockMap = new Map();
  const transcripts = new Map();
  if (active.type === 'pdf') for (const block of active.blocks) {
    blockMap.set(block.id, block);
    if (!block.unreadable && (originalPages.has(block.page) || active.pageSizes?.[block.page - 1]?.reflow === 'original')) {
      if (!transcripts.has(block.page)) transcripts.set(block.page, []);
      transcripts.get(block.page).push(block);
    }
  }
  for (const block of active.blocks) {
    const size = active.type === 'pdf' && active.pageSizes?.[block.page - 1];
    if (size?.reflow === 'article' && !originalPages.has(block.page)) {
      if (!preservedPages.has(block.page)) {
        preservedPages.add(block.page);
        body += articleHtml(size, block.page, blockMap);
      }
      continue;
    }
    if (size?.reflow === 'original' || size && originalPages.has(block.page)) {
      if (!preservedPages.has(block.page)) {
        preservedPages.add(block.page);
        const page = Number(block.page);
        const text = transcripts.get(page);
        const transcript = text ? `<details class="flow-legend"><summary>选取本页文字</summary>${text.map(b => readingBlockHtml(b)).join('')}</details>` : '';
        const restore = size.reflow === 'article' ? `<button type="button" data-keep-page="${page}">恢复本页流式</button>` : '';
        body += `<figure class="reflow-sheet"><figcaption data-page="${page}"><span>第 ${page} 页 · 原页排版</span>${restore}<button type="button" data-original-page="${page}">查看原页 <span aria-hidden="true">↗</span></button></figcaption><div class="pdf-page" data-page="${page}" style="aspect-ratio:${Number(size.width)} / ${Number(size.height)}"><div class="pdf-placeholder">第 ${page} 页</div></div>${transcript}</figure>`;
      }
      continue;
    }
    if (block.section !== lastSection) {
      sections.push(block.section);
      if (!(block.section === '正文' && !block.heading && ['txt', 'md'].includes(active.type))) {
        body += `<h2 class="document-section">${chapterLabel(block.section)}</h2>`;
      }
      lastSection = block.section;
    }
    if (block.heading) continue;
    body += readingBlockHtml(block);
  }
  const hasChapters = sections.length > 1 && active.type !== 'pdf';
  $('.folio-outline').hidden = !hasChapters;
  $('#compact-chapters').hidden = !hasChapters;
  $('#text-chapters').innerHTML = hasChapters ? sections.map((name,i) => `<button type="button" data-text-chapter="${i}">${chapterLabel(name)}</button>`).join('') : '';
  $('#compact-chapters').innerHTML = hasChapters ? sections.map((name,i) => `<option value="${i}">${escape(name)}</option>`).join('') : '';
  const chars = active.blocks.reduce((n, b) => n + b.text.length, 0);
  const minutes = Math.max(1, Math.ceil(chars / 950));
  $('#document-content').className = 'document-content';
  $('#document-content').innerHTML = `<div class="document-kicker"><span class="doc-type-pill">${active.type === 'sample' ? '教学示例' : escape(active.type.toUpperCase())}</span><span>在原文里理解与提问</span></div>${readingTitle(active)}${active.subtitle ? `<p class="document-subtitle">${escape(active.subtitle)}</p>` : ''}<div class="document-byline"><span>${icon('file')}${escape(active.author || (active.type === 'docx' ? 'Word 正文 · 流式阅读' : '本地文档'))}</span><span>${icon('clock')}约 ${minutes} 分钟</span>${space === 'press' ? '<span id="press-stats"></span>' : ''}${active.pages ? `<span>${active.pages} 页</span>` : ''}</div><div class="reading-hint">${icon('sparkles')}点击词语查看解释，或选中一句话对原文提问。</div>${body}`;
  updatePressStats();
  fillVocabularyGlosses();
  updateChapterMarker();
  $('#document-content').dataset.format = active.type;
  // Keep a long filename out of the way when the first page has its own title.
  const opening = active.type === 'pdf' && !originalPages.has(1) && active.pageSizes?.[0]?.parts;
  $('#document-content').classList.toggle('has-page-title', !!opening &&
    ['title', 'heading'].includes(opening.find(p => !['print', 'folio', 'caption', 'rule'].includes(p.kind))?.kind));
}

async function renderReflow() {
  if (active.type !== 'pdf' || !active.blob) { renderText(); return; }
  const doc = active, generation = renderingGeneration;
  const current = () => generation === renderingGeneration && doc === active && pdfMode === 'reflow';
  const content = $('#document-content');
  content.className = 'document-content';
  content.textContent = '正在打开 PDF…';
  const inspected = doc.pageSizes?.length === doc.pages && doc.pageSizes.every(size => size?.flowVersion === PDF_FLOW_VERSION);
  if (inspected && !originalPages.size && doc.pageSizes.every(size => size.reflow === 'article' && !size.parts.some(p => p.kind === 'figure'))) {
    renderText(); return;
  }
  const pdf = await loadPdf(doc.blob);
  if (!current()) { await pdf.destroy(); return; }
  livePdf = pdf;
  if (!inspected) {
    const sizes = [], migratedBlocks = [];
    const byPage = new Map();
    for (const block of doc.blocks) {
      if (!byPage.has(block.page)) byPage.set(block.page, []);
      byPage.get(block.page).push(block);
    }
    for (let number = 1; number <= pdf.numPages; number++) {
      if (!current()) return;
      let size = doc.pageSizes?.[number - 1];
      if (size?.flowVersion !== PDF_FLOW_VERSION) {
        content.textContent = `正在识别图文排版 · ${number} / ${pdf.numPages}`;
        const page = await pdf.getPage(number);
        size = await pdfReflowSize(page);
        if (!current()) return;
        page.cleanup();
      }
      sizes.push(size);
      migratedBlocks.push(...(size.reflow === 'article' ? articleBlocks(size, number) : byPage.get(number) || []));
    }
    if (!current()) return;
    doc.pageSizes = sizes;
    doc.blocks = migratedBlocks;
    // Read and update in one transaction so a concurrent edit or removal is respected.
    const store = db.transaction('documents', 'readwrite').objectStore('documents');
    const read = store.get(doc.id);
    read.onsuccess = () => { if (read.result) store.put({ ...read.result, pageSizes: sizes, blocks: migratedBlocks }); };
  }
  renderText();
  if (content.querySelector('.reflow-sheet, .flow-art')) observePdfPages(pdf, generation, true);
}

async function togglePageLayout(page) {
  if (active?.type !== 'pdf' || pdfMode !== 'reflow' || active.pageSizes[page - 1]?.reflow !== 'article') return;
  readingTools?.restoreFocus();
  closeTermPeek();
  const doc = active, generation = renderingGeneration;
  if (!livePdf) {
    const pdf = await loadPdf(doc.blob);
    if (doc !== active || generation !== renderingGeneration || livePdf) { await pdf.destroy(); return; }
    livePdf = pdf;
  }
  if (originalPages.has(page)) originalPages.delete(page); else originalPages.add(page);
  selectionRange = null;
  globalThis.CSS?.highlights?.delete('read-selection');
  $('#selection-tools').classList.add('hidden');
  reflowResizeObserver?.disconnect();
  clearTimeout(reflowResizeTimer);
  renderText();
  readingTools?.renderQuotes();
  renderAssistant();
  observePdfPages(livePdf, ++renderingGeneration, true);
  await jumpToPdfPage(page);
  $(`[data-keep-page="${page}"]`)?.focus({ preventScroll: true });
  rememberReader();
}

async function teardownPdf() {
  pdfPaneMotion = null;
  renderingGeneration++;
  pageObserver?.disconnect();
  pageObserver = null;
  reflowResizeObserver?.disconnect(); reflowResizeObserver = null; clearTimeout(reflowResizeTimer);
  const oldPdf = livePdf;
  livePdf = null;
  if (oldPdf) await oldPdf.destroy();
}

function currentPdfLayout() {
  return pageLayout({ requested: pdfPageLayout, original: active?.type === 'pdf' && pdfMode === 'original',
    outlineOpen: $('#reader-workspace').dataset.outlineOpen === 'true',
    assistantOpen: workspaceLayout ? !workspaceLayout.getState().focused : false,
    comparing: $('#reader-view').dataset.compare === 'true' });
}

function revealPdfPageHorizontally(target) {
  const scroll = $('#reading-scroll'), bounds = scroll.getBoundingClientRect(), rect = target.getBoundingClientRect();
  if (rect.width <= bounds.width - 32 && (rect.left < bounds.left + 12 || rect.right > bounds.right - 12)) {
    scroll.scrollLeft += rect.left < bounds.left + 12 ? rect.left - bounds.left - 12 : rect.right - bounds.right + 12;
  } else if (rect.right <= bounds.left + 32 || rect.left >= bounds.right - 32) scroll.scrollLeft += rect.left - bounds.left - 12;
}

function syncPdfPageLayout(position = null) {
  const state = currentPdfLayout(), content = $('#document-content');
  $('.app-shell').dataset.immersive = String(state.available && view === 'reader');
  $('#pdf-page-layout').classList.toggle('hidden', !state.available);
  $('#pdf-spread-fit').classList.toggle('hidden', state.mode !== 'double');
  $('#pdf-spread-fit').value = pdfSpreadFit;
  if (state.available && $('#pdf-page-layout').parentElement !== $('.reader-controls')) $('.reader-controls').append($('#pdf-page-layout'));
  if ($('#pdf-spread-fit').parentElement !== $('#reader-more-menu')) $('#reader-more-menu').append($('#pdf-spread-fit'));
  setPressed('button[data-page-layout]', button => button.dataset.pageLayout === state.mode);
  if (!content.classList.contains('pdf-pages')) return;
  const changed = content.dataset.pageLayout !== state.mode;
  const saved = position || (changed && readerDocumentId === active?.id ? readingPositionSnapshot() : null);
  content.dataset.pageLayout = state.mode;
  $('#pdf-spread-note').textContent = state.mode === 'double' ? '双页等大，保留原排版，等比例适配可用空间' : '';
  if (changed && livePdf && readerDocumentId === active?.id && view === 'reader') { void refreshPdfSurface(saved).catch(error => toast(error.message)); return; }
  if (saved && view === 'reader') {
    restoreReadingPosition(saved);
    const target = content.querySelector(`.pdf-page[data-page="${Number(saved.position?.page) || visiblePdfPage}"]`);
    if (target) revealPdfPageHorizontally(target);
    requestAnimationFrame(() => rememberReader());
  }
}

function changePdfPageLayout(mode) {
  if (!['single', 'double'].includes(mode) || !currentPdfLayout().available) return;
  readingTools?.restoreFocus(); closeTermPeek();
  const position = readingPositionSnapshot();
  pdfPageLayout = mode; pdfZoom = 1;
  $('#font-value').textContent = '100%';
  syncPdfPageLayout(position);
  requestAnimationFrame(() => rememberReader());
}

async function refreshPdfSurface(position) {
  const id = active?.id;
  const movement = pendingReadingMovement || captureReadingMotion($$('.pdf-page[data-rendered]'));
  pendingReadingMovement = null;
  renderingGeneration++; pageObserver?.disconnect(); pageObserver = null;
  const generation = renderingGeneration;
  await renderOriginalPdf({ reuse: true });
  if (generation === renderingGeneration && view === 'reader' && active?.id === id && pdfMode === 'original') {
    if (position) restoreReadingPosition(position);
    const pair = currentPdfLayout().mode === 'double' ? spreadPages(visiblePdfPage, active.pages) : [visiblePdfPage];
    await Promise.all(pair.map(page => { const element = $(`.pdf-page[data-page="${page}"]`); return element ? renderPdfPage(element) : null; }));
    if (generation !== renderingGeneration) return;
    finishReadingMotion(movement);
    requestAnimationFrame(() => rememberReader());
  }
}

$('#pdf-spread-fit').addEventListener('change', async event => {
  const position = readingPositionSnapshot();
  pdfSpreadFit = event.target.value === 'page' ? 'page' : 'width'; pdfZoom = 1;
  $('#font-value').textContent = '100%';
  try { await refreshPdfSurface(position); } catch (error) { toast(error.message); }
});

async function renderOriginalPdf({ reuse = false } = {}) {
  pdfPaneMotion = null;
  const generation = renderingGeneration;
  $('#document-content').className = 'pdf-pages';
  $('#document-content').innerHTML = '<div class="pdf-placeholder">正在打开原版 PDF…</div>';
  const docId = active.id;
  const reused = !!(reuse && livePdf);
  const loaded = reused ? livePdf : await loadPdf(active.blob);
  if (docId !== active.id || pdfMode !== 'original' || generation !== renderingGeneration) { if (!reused) await loaded.destroy(); return; }
  livePdf = loaded;
  const first = await loaded.getPage(1);
  if (generation !== renderingGeneration) return;
  const firstViewport = first.getViewport({ scale: 1 });
  const readingStyle = getComputedStyle($('#reading-scroll'));
  const available = Math.max(200, $('#reading-scroll').clientWidth - parseFloat(readingStyle.paddingLeft) - parseFloat(readingStyle.paddingRight));
  const preferred = parseFloat(getComputedStyle($('#reader-view')).getPropertyValue('--reading-page-width')) || 850;
  renderedPageWidth = preferred;
  const double = currentPdfLayout().mode === 'double';
  const availableHeight = $('#reading-scroll').clientHeight - parseFloat(readingStyle.paddingTop) - parseFloat(readingStyle.paddingBottom);
  const sheet = facingPageGeometry({ width: available, height: availableHeight, aspect: firstViewport.height / firstViewport.width, fit: pdfSpreadFit });
  const width = (double ? sheet.width : Math.min(preferred, available)) * pdfZoom;
  $('#document-content').dataset.pageLayout = double ? 'double' : 'single';
  $('#document-content').style.setProperty('--pdf-page-width', width + 'px');
  $('#document-content').innerHTML = Array.from({ length: loaded.numPages }, (_, i) => {
    const size = active.pageSizes?.[i] || firstViewport;
    const aspect = double ? sheet.height / sheet.width : size.height / size.width;
    return `<div class="pdf-page" data-page="${i + 1}"${double ? ' data-sheet="true"' : ''} style="width:var(--pdf-page-width);height:calc(var(--pdf-page-width) * ${aspect})"><span class="pdf-page-label">${i + 1} / ${loaded.numPages}</span><div class="pdf-placeholder">第 ${i + 1} 页</div></div>`;
  }).join('');
  syncPdfPageLayout();
  observePdfPages(loaded, generation);
}

function observePdfPages(loaded = livePdf, generation = renderingGeneration, reflow = false) {
  pageObserver?.disconnect();
  const visible = new Set(), queued = new Set(); let rendering = 0;
  const widthChanged = element => reflow && element.clientWidth > 0 && element.dataset.rendered && Math.abs(element.clientWidth - pdfRenderSizes.get(element).width) > 1;
  const drain = () => {
    if (generation !== renderingGeneration || view !== 'reader') return;
    while (rendering < 2 && queued.size) {
      const element = queued.values().next().value; queued.delete(element);
      if (!visible.has(element) || !element.clientWidth || element.dataset.rendering || (element.dataset.rendered && !widthChanged(element))) continue;
      rendering++;
      renderPdfPage(element, loaded, generation, !!element.dataset.rendered).then(() => {
        if (visible.has(element) && widthChanged(element)) queued.add(element);
      }).catch(error => {
        if (generation === renderingGeneration) toast('PDF 页面渲染失败：' + error.message);
      }).finally(() => { rendering--; drain(); });
    }
  };
  pageObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) { visible.add(entry.target); queued.add(entry.target); }
      else { visible.delete(entry.target); queued.delete(entry.target); }
    }
    drain();
  }, { root: $('#reading-scroll'), rootMargin: '700px 0px' });
  $$('#document-content .pdf-page, #document-content .flow-art').forEach(page => pageObserver.observe(page));
  if (reflow) {
    reflowResizeObserver = new ResizeObserver(() => {
      clearTimeout(reflowResizeTimer);
      reflowResizeTimer = setTimeout(() => { for (const page of visible) queued.add(page); drain(); }, 100);
    });
    reflowResizeObserver.observe($('#document-content'));
  }
}

const pdfRenderSizes = new WeakMap();
const joinedPdfSpans = new WeakSet();
let pdfPaneMotion = null;
function markPdfRendered(element, total) {
  element.dataset.rendered = 'true';
  // Keep a bounded number of canvases instead of accumulating the whole textbook.
  const rendered = $$('#document-content .pdf-page[data-rendered], #document-content .flow-art[data-rendered]');
  if (rendered.length > 8) {
    const bounds = $('#reading-scroll').getBoundingClientRect(), center = bounds.top;
    rendered.sort((a, b) => Math.abs(b.getBoundingClientRect().top - center) - Math.abs(a.getBoundingClientRect().top - center));
    for (const old of rendered.slice(0, rendered.length - 8)) {
      if (old === element || old.dataset.rendering) continue;
      const rect = old.getBoundingClientRect();
      if (rect.bottom >= bounds.top - 700 && rect.top <= bounds.bottom + 700) continue;
      const canvas = old.querySelector('canvas'); if (canvas) { canvas.width = 0; canvas.height = 0; }
      old.innerHTML = old.classList.contains('flow-art') ? '' : `<span class="pdf-page-label">${old.dataset.page} / ${total}</span><div class="pdf-placeholder">第 ${old.dataset.page} 页</div>`;
      delete old.dataset.rendered;
    }
  }
}

// Only blend monochrome paper/ink. Photographs and coloured diagrams keep
// their original colours, including in dark mode.
function isMonochromePaper(canvas) {
  const sample = document.createElement('canvas');
  sample.width = sample.height = 160;
  const ctx = sample.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, 0, 0, sample.width, sample.height);
  const data = ctx.getImageData(0, 0, sample.width, sample.height).data;
  let white = 0, midtone = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (Math.max(r,g,b) - Math.min(r,g,b) > 12) return false;
    if (r > 244) white++;
    else if (r > 48) midtone++;
  }
  return white > sample.width * sample.height * .75 && midtone < sample.width * sample.height * .08;
}

async function renderPdfPage(element, pdf = livePdf, generation = renderingGeneration, redraw = false) {
  if (!pdf || (element.dataset.rendered && !redraw) || element.dataset.rendering) return;
  element.dataset.rendering = 'true';
  let pendingCanvas, pendingLayer, committed = false;
  try {
    const page = await pdf.getPage(Number(element.dataset.page));
    if (generation !== renderingGeneration) return;
    const natural = page.getViewport({ scale: 1 });
    if (element.classList.contains('flow-art')) {
      const { box } = active.pageSizes[page.pageNumber - 1].parts[Number(element.dataset.part)];
      const [x, y, right, bottom] = box, w = right - x, h = bottom - y;
      const width = element.clientWidth;
      if (!width) return;
      const scale = Math.min(width / w * Math.min(devicePixelRatio || 1, 2), 4096 / Math.max(w, h), Math.sqrt(5000000 / (w * h)));
      const canvas = pendingCanvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * scale)); canvas.height = Math.max(1, Math.round(h * scale));
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: page.getViewport({ scale }), transform: [1, 0, 0, 1, -x * scale, -y * scale] }).promise;
      if (generation !== renderingGeneration) return;
      element.replaceChildren(canvas); committed = true;
      pdfRenderSizes.set(element, { width });
      markPdfRendered(element, pdf.numPages);
      return;
    }
    const uniform = element.dataset.sheet === 'true';
    const bounds = element.getBoundingClientRect();
    const inside = uniform ? fitPageInside(natural, bounds) : null;
    const scale = inside ? inside.scale : element.clientWidth / natural.width;
    const viewport = page.getViewport({ scale });
    if (!uniform && !element.closest('.reflow-sheet')) element.style.height = `calc(var(--pdf-page-width) * ${natural.height / natural.width})`;
    element.style.setProperty('--scale-factor', viewport.scale);
    element.style.setProperty('--total-scale-factor', viewport.scale);
    const canvas = document.createElement('canvas');
    pendingCanvas = canvas;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(viewport.width * ratio);
    canvas.height = Math.floor(viewport.height * ratio);
    const layer = document.createElement('div');
    pendingLayer = layer;
    layer.className = 'textLayer';
    for (const surface of [canvas, layer]) Object.assign(surface.style, { inset: 'auto', left: (inside?.left || 0) + 'px', top: (inside?.top || 0) + 'px', width: viewport.width + 'px', height: viewport.height + 'px' });
    const number = document.createElement('span');
    number.className = 'pdf-page-label';
    number.textContent = `${element.dataset.page} / ${pdf.numPages}`;
    canvas.style.visibility = layer.style.visibility = 'hidden';
    element.append(canvas, layer);
    await page.render({ canvasContext: canvas.getContext('2d'), viewport, transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0] }).promise;
    if (generation !== renderingGeneration) return;
    const library = await pdfLibrary();
    const textContent = await page.getTextContent();
    const textLayer = new library.TextLayer({ textContentSource: textContent, container: layer, viewport });
    await textLayer.render();
    if (element.closest('.reflow-sheet') && !originalPages.has(page.pageNumber)) {
      element.classList.toggle('pdf-paper-ink', isMonochromePaper(canvas));
    }
    const runs = textContent.items.filter(item => typeof item.str === 'string');
    for (let i = 1; i < textLayer.textDivs.length; i++) {
      if (joinedPdfWord(runs[i - 1], runs[i])) joinedPdfSpans.add(textLayer.textDivs[i]);
    }
    if (generation !== renderingGeneration) return;
    canvas.style.visibility = layer.style.visibility = '';
    element.replaceChildren(canvas, layer, number);
    committed = true;
    pdfRenderSizes.set(element, { natural, width: viewport.width, height: viewport.height });
    if (selection?.page === Number(element.dataset.page) && globalThis.Highlight && CSS.highlights) {
      const spans = Array.from(layer.querySelectorAll('span'));
      const text = spans.map(span => span.textContent).join('');
      const at = text.toLowerCase().indexOf(selection.text.toLowerCase());
      if (at >= 0) { selectionRange = rangeForOffsets(layer, at, at + selection.text.length); if (selectionRange) CSS.highlights.set('read-selection', new Highlight(selectionRange)); }
    }
    markPdfRendered(element, pdf.numPages);
  } finally {
    if (!committed) { if (pendingCanvas) { pendingCanvas.width = pendingCanvas.height = 0; pendingCanvas.remove(); } pendingLayer?.remove(); }
    delete element.dataset.rendering;
  }
}

// Keep the existing page/text DOM while a pane moves; only rescale the visible surfaces.
function resizePdfDuringPane(position, geometry) {
  if (view !== 'reader' || active?.type !== 'pdf' || pdfMode !== 'original' || !livePdf) return;
  if (!pdfPaneMotion) {
    const scroll = $('#reading-scroll'), style = getComputedStyle(scroll);
    const source = active.pageSizes?.[0] || { width: 612, height: 792 };
    const surfaces = $$('.pdf-page[data-rendered]').flatMap(element => {
      const base = pdfRenderSizes.get(element);
      return base ? [{ base, layers: [...element.querySelectorAll('canvas, .textLayer')] }] : [];
    });
    pdfPaneMotion = { scroll, content: $('#document-content'),
      top: scroll.getBoundingClientRect().top,
      padding: parseFloat(style.paddingLeft) + parseFloat(style.paddingRight),
      height: scroll.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom),
      double: currentPdfLayout().mode === 'double', aspect: source.height / source.width, surfaces,
      anchor: position?.position?.page ? $(`.pdf-page[data-page="${Number(position.position.page)}"]`) : null };
    pendingReadingMovement = null; renderingGeneration++; pageObserver?.disconnect(); pageObserver = null;
  }
  const { scroll, content, padding, height, double, aspect, surfaces, anchor, top } = pdfPaneMotion;
  const available = Math.max(160, (geometry?.readingWidth ?? scroll.clientWidth) - padding);
  const preferred = geometry?.pageWidth ?? (parseFloat(getComputedStyle($('#reader-view')).getPropertyValue('--reading-page-width')) || 850);
  const sheet = facingPageGeometry({ width: available, height, aspect, fit: pdfSpreadFit });
  const width = (double ? sheet.width : Math.min(preferred, available)) * pdfZoom;
  content.style.setProperty('--pdf-page-width', width + 'px');
  for (const { base, layers } of surfaces) {
    const fit = double ? fitPageInside(base.natural, { width, height: sheet.height * pdfZoom }) : { width, left: 0, top: 0 };
    for (const surface of layers) Object.assign(surface.style, { left: fit.left + 'px', top: fit.top + 'px', transformOrigin: 'top left', transform: `translateZ(0) scale(${fit.width / base.width})` });
  }
  // One layout read anchors the page; progress, TOC and storage update only after settling.
  if (position) {
    const rect = anchor?.getBoundingClientRect();
    const offset = Number.isFinite(position.position?.offsetRatio) ? position.position.offsetRatio * (rect?.height || 0) : position.position?.offset || 0;
    scroll.scrollTop = rect ? scroll.scrollTop + rect.top - top + offset : position.scrollTop || 0;
    scroll.scrollLeft = position.scrollLeft || 0;
  }
}

async function settlePdfPane(position) {
  pdfPaneMotion = null;
  if (!livePdf || view !== 'reader' || pdfMode !== 'original') return;
  const generation = ++renderingGeneration, bounds = $('#reading-scroll').getBoundingClientRect();
  const visible = $$('.pdf-page').filter(element => { const rect = element.getBoundingClientRect(); return rect.bottom > bounds.top && rect.top < bounds.bottom; });
  await Promise.all(visible.map(element => renderPdfPage(element, livePdf, generation, true)));
  if (generation !== renderingGeneration) return;
  observePdfPages(livePdf, generation);
  if (position) restoreReadingPosition(position);
  requestAnimationFrame(() => rememberReader());
}

function stopRequest() {
  if (liveTurn) retainLiveTurn('stopped');
  if (requestPending && pendingQuestion && !$('#question').value.trim()) $('#question').value = pendingQuestion;
  pendingQuestion = '';
  requestGeneration++;
  requestController?.abort();
  requestController = null;
  requestPending = false;
  updateComposer();
}

function clearSelection() {
  closeTermPeek();
  slideReader.cancelInteraction();
  selection = null; selectionRange = null; history = [];
  previewExpanded = false;
  failedRequest = null;
  $('#question-status').textContent = '';
  $('#selection-tools').classList.add('hidden');
  globalThis.CSS?.highlights?.delete('read-selection');
  slideReader.clearSelection();
  updateComposer();
}

async function openDocument(id, restorePosition = true, source = null) {
  if (!documents.some(doc => doc.id === id) || switching) return;
  const transfer = view === 'library' ? captureTransfer(source || $('#resume-thumbnail .document-cover')) : () => {};
  featuredDocumentId = id;
  if (view === 'library') { libraryState.scrollTop = $('#library-view').scrollTop; persistLibrary(); }
  if (id === readerDocumentId && restorePosition) {
    view = 'reader'; workspaceLayout?.setState({ focused: true }); updateView(); active.lastOpenedAt = Date.now();
    requestAnimationFrame(() => { restoreReadingPosition(active.readingState); rememberReader(); });
    $('#reader-view .reader-controls button')?.focus({ preventScroll: true });
    transfer($('#document-content .pdf-page, #document-content .slide-canvas') || $('#document-content'));
    return;
  }
  $('.folio-outline').hidden = true;
  $('#compact-chapters').hidden = true;
  searchRecord = null;
  $('#margin-query').value = '';
  $('#margin-search-status').textContent = '';
  reflowJump = null;
  const generation = ++openGeneration;
  const previousDocument = active?.id;
  rememberReader();
  clearTimeout(scrollTimer);
  stopRequest(); clearSelection(); currentRecord = null; panel = 'explain';
  readingTools?.reset();
  readerDocumentId = null;
  await teardownPdf();
  if (generation !== openGeneration) return;
  slideReader.destroy();
  active = documents.find(d => d.id === id) || documents[0];
  originalPages = new Set(active.readingState?.originalPages || []);
  const saved = restorePosition ? active.readingState : null;
  const session = restorePosition ? readerSessions.get(active.id) : null;
  pdfMode = active.type === 'pdf' && (saved?.pdfMode === 'original' || (!saved?.pdfMode && active.scanned)) ? 'original' : 'reflow'; pdfZoom = Math.max(.6, Math.min(1.6, saved?.pdfZoom || 1));
  pdfPageLayout = saved?.pdfPageLayout === 'double' ? 'double' : 'single';
  pdfSpreadFit = saved?.pdfSpreadFit === 'page' ? 'page' : 'width';
  slideMode = saved?.slideMode === 'text' ? 'text' : 'region'; slideZoom = Math.max(.6, Math.min(1.6, saved?.slideZoom || 1));
  selectMode = saved?.selectMode === 'sentence' ? 'sentence' : 'word';
  pressMode = space === 'press' && ['words','clean','assist'].includes(saved?.pressMode) ? saved.pressMode : 'normal';
  syncReread();
  active.lastOpenedAt = Date.now();
  view = 'reader';
  outlineSidebar?.show();
  updateView(); workspaceLayout?.setState({ focused: true }); renderLibrary();
  if (isPresentation()) {
    $('#slide-number').innerHTML = active.slides.map(slide => `<option value="${slide.page}">${slide.page} / ${active.pages}</option>`).join('');
    slideReader.render(active, slideMode, slideZoom);
  } else if (pdfMode === 'original') await renderOriginalPdf(); else await renderReflow();
  if (generation !== openGeneration) return;
  readerDocumentId = active.id;
  readingTools?.reset(saved || {});
  currentRecord = session?.currentRecord || records.find(record => record.id === saved?.recordId && record.docId === active.id) || null;
  selection = resolvePdfSelection(active, session?.selection || (currentRecord ? structuredClone(currentRecord.selected) : saved?.selected || null));
  history = session?.history || conversationHistory(currentRecord, records);
  panel = session?.panel || 'explain';
  if (currentRecord?.result.localKind === 'search') {
    searchRecord = currentRecord; panel = 'search'; $('#margin-query').value = currentRecord.question;
  }
  previewExpanded = session?.previewExpanded || false;
  $('#question').value = saved?.draft || ''; sizeQuestion();
  renderAssistant();
  if (isPresentation() && selection?.region) {
    slideReader.showSelection(selection);
    if (selection.includeImage && !selection.image) { const canvas = $(`.ppt-slide[data-page="${Number(selection.page)}"] .slide-canvas`); if (canvas) await slideReader.selectRegion(canvas, selection.region, true); }
  } else if (selection?.blockId && pdfMode === 'reflow') {
    const paragraph = $$('[data-block]').find(el => el.dataset.block === selection.blockId);
    const at = paragraph?.textContent.indexOf(selection.text) ?? -1;
    if (at >= 0) { selectionRange = rangeForOffsets(paragraph, at, at + selection.text.length); if (selectionRange && globalThis.Highlight && CSS.highlights) CSS.highlights.set('read-selection', new Highlight(selectionRange)); }
  }
  if (generation !== openGeneration) return;
  $('#pdf-mode').classList.toggle('hidden', active.type !== 'pdf');
  $('#pdf-navigation').classList.toggle('hidden', active.type !== 'pdf');
  $('#pdf-page-number').max = active.pages || 1;
  $('#pdf-page-total').textContent = '/ ' + (active.pages || 1);
  syncPdfPageLayout();
  setPressed('[data-pdf-mode]', b => b.dataset.pdfMode === pdfMode);
  $('#ppt-mode').classList.toggle('hidden', !isPresentation());
  $('#slide-navigation').classList.toggle('hidden', !isPresentation());
  $('[data-select-mode]').closest('.reading-mode').classList.toggle('hidden', isPresentation());
  setPressed('[data-slide-mode]', b => b.dataset.slideMode === slideMode);
  setPressed('[data-select-mode]', b => b.dataset.selectMode === selectMode);
  $('#slide-hint').textContent = '拖动框选图片或文字，再向右侧助手提问';
  $('#font-value').textContent = isPresentation() ? Math.round(slideZoom * 100) + '%' : pdfMode === 'original' ? Math.round(pdfZoom * 100) + '%' : fontSize + ' px';
  $('#source-format').textContent = active.type === 'sample' ? '原创教学示例' : active.type.toUpperCase() + (isPresentation() ? ' · ' + (active.renderer || '原版') : ' · 原文');
  $('#breadcrumb-title').textContent = active.title;
  $('#doc-meta').textContent = isPresentation() ? `${active.pages} 张幻灯片 · ${active.renderer || '演示文稿'} 原版` : active.type === 'sample' ? '原创教学示例 · 可点击标记术语' : active.type === 'pdf' ? `${active.pages} 页 PDF · 本地解析` : active.type === 'docx' ? 'Word 正文 · 本地解析' : '文本 · 本地保存';
  try { localStorage.setItem(spaceKey('active'), active.id); } catch { /* Nonessential preference. */ }
  requestAnimationFrame(() => { if (generation !== openGeneration) return; restoreReadingPosition(saved || { scrollTop: restorePosition ? active.scrollTop || 0 : 0 }); $('#assistant-body').scrollTop = session?.assistantScroll || 0; requestAnimationFrame(() => rememberReader()); });
  if (previousDocument && previousDocument !== active.id) revealSurface($('#document-content'));
  transfer($('#document-content .pdf-page, #document-content .slide-canvas') || $('#document-content'));
}

const compactHeader = matchMedia('(max-width:900px)');
function placeDocumentSwitch() {
  const picker = $('#document-switch');
  if (compactHeader.matches && view === 'reader') $('.rail-theme').before(picker);
  else $('.breadcrumb').append(picker);
}
compactHeader.addEventListener('change', placeDocumentSwitch);

function updateView() {
  placeDocumentSwitch();
  workspaceLayout?.cancelPromotion();
  closeTermPeek();
  $('.app-shell').dataset.view = view;
  $('#focus-toggle').classList.toggle('hidden', view !== 'reader');
  $('.reader-back').classList.toggle('hidden', view !== 'reader');
  $('#library-view').classList.toggle('hidden', view !== 'library');
  $('#reader-view').classList.toggle('hidden', view !== 'reader');
  $('#reader-workspace').classList.toggle('hidden', view !== 'reader');
  $('#collection-view').classList.toggle('hidden', !['notes', 'terms', 'desk'].includes(view));
  $$('[data-view]').forEach(b => {
    const current = b.dataset.view === view || (view === 'reader' && b.closest('.folio-rail') && b.dataset.view === 'library');
    b.classList.toggle('active', current);
    if (current) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  updateLibraryNavigation(); workspaceLayout?.refresh();
  $('#view-label').textContent = view === 'desk' ? spaces[space].desk : view === 'library' ? '文档库' : view === 'reader' ? '' : view === 'notes' ? '阅读记录' : '我的术语本';
  $('#breadcrumb-title').textContent = view === 'reader' ? active?.title || '' : '我的阅读空间';
  document.title = `${view === 'reader' ? active?.title || '阅读' : $('#view-label').textContent} · ${spaces[space].name} · Clever Read`;
  if (view !== 'reader') { $('#selection-tools').classList.add('hidden'); if (view !== 'library') renderCollection(); }
}

function quoteHtml(selected, compact = false) {
  if (!selected) return '';
  const image = selected.image && /^data:image\/(jpeg|png);base64,/.test(selected.image) ? escape(selected.image) : '';
  const page = selected.quotes?.length ? `原文 · ${selected.quotes.length} 段引用` : selected.page ? '第 ' + selected.page + (selected.sourceType === 'slide' ? ' 张' : ' 页') : '原文';
  return `<section class="selected-quote${compact ? ' compact-quote' : ''}"><details class="selection-preview"${previewExpanded ? ' open' : ''}><summary>${image ? `<img class="selection-thumb" src="${image}" alt="选区缩略图">` : `<span class="selection-thumb text-thumb">${icon('note')}</span>`}<span class="selection-summary"><strong>${page} · ${selected.includeImage ? '图片与文字' : '文字选区'}</strong><span>${escape(selected.hasText === false ? '框选的图片区域' : selected.text.slice(0, 75))}</span><small>点击查看选区</small></span>${icon('chevron')}</summary><div class="selection-detail">${image ? `<img class="region-preview" src="${image}" alt="框选区域截图">` : ''}<div class="selected-text">${escape(selected.text)}</div><p class="region-caption">${selected.includeImage ? '提问时发送这张截图及选区文字' : '提问时仅发送选区文字'}</p></div></details><button class="selection-cancel icon-button" data-action="dismiss-selection" aria-label="取消选区" title="取消选区（Esc）">${icon('close')}</button></section>`;
}

function renderAssistant() {
  renderAssistantContent();
  if (view === 'reader' && !workspaceLayout?.getState().focused && !$('.assistant-panel').classList.contains('assistant-morphing')) revealSurface($('#assistant-body'), 3, 180);
}

function renderAssistantContent() {
  setPressed('[data-panel]', b => b.dataset.panel === panel);
  updateComposer();
  const target = $('#assistant-body');
  target.setAttribute('aria-live', requestPending ? 'off' : 'polite');
  target.setAttribute('aria-busy', 'false');
  const aside = $('.assistant-panel');
  aside.dataset.kind = panel;
  $('#margin-search').hidden = panel !== 'search';
  $('#margin-label').textContent = panel === 'search' ? '检索本文' : '页边批注';
  $('[data-note-number]')?.removeAttribute('data-note-number');
  if (panel === 'search') {
    if (searchRecord) renderMatches(searchRecord);
    else target.replaceChildren();
    return;
  }
  if (panel === 'history') {
    const docRecords = records.filter(r => r.docId === active?.id);
    target.innerHTML = docRecords.length ? docRecords.map(recordRow).join('') : '<div class="empty-collection"><p>本篇还没有阅读记录。<br>选中一段原文，开始第一个问题。</p></div>';
    return;
  }
  if (requestPending) {
    target.setAttribute('aria-busy', 'true');
    renderLiveTurn();
    return;
  }
  if (failedRequest && failedRequest.docId === active?.id) {
    if (currentRecord) renderAnswer(currentRecord); else target.innerHTML = quoteHtml(selection);
    target.insertAdjacentHTML('beforeend', `<div class="error-state" role="alert"><h2>暂时无法完成解读</h2>${escape(failedRequest.message)}<br><button data-action="retry-answer">重试</button><button data-action="models">检查模型连接</button></div>`);
    return;
  }
  if (currentRecord) { renderAnswer(currentRecord); return; }
  const connected = modelReady();
  if (selection) {
    if (!connected) {
      target.innerHTML = quoteHtml(selection) + '<h2 class="answer-title">检索本篇原文</h2><p class="answer-summary">在下方输入关键词，查看包含它的段落。</p><div class="answer-actions"><button data-action="explain">' + icon('open-book') + '查看选区释义与出处</button></div>';
      return;
    }
    const visionNote = selection.image && selection.includeImage && !settings.vision ? `<div class="vision-notice">图片提问需要支持图片输入的模型。${selection.hasText ? '<button data-action="text-only">仅用选区文字提问</button>' : ''}<button data-action="settings">选择视觉模型</button></div>` : '';
    target.innerHTML = quoteHtml(selection) + visionNote + '<h2 class="answer-title">针对选区提问</h2><p class="answer-summary">在下方输入问题，也可以直接解释选区或拆解逻辑。</p><div class="answer-actions"><button data-action="explain">' + icon('sparkles') + '解释选区</button><button data-action="logic">' + icon('layers') + '拆解逻辑</button></div>';
    return;
  }
  const sample = active?.type === 'sample';
  const examples = sample ? `<div class="suggestion-heading">从这篇示例开始</div><button class="suggestion" data-demo="term">${icon('sparkles')}<div><strong>理解一个概念</strong><small>“self-attention” 是什么意思？</small></div>${icon('arrow-right')}</button>` : '';
  const sentence = sample && connected ? `<button class="suggestion" data-demo="sentence">${icon('layers')}<div><strong>读懂一句话</strong><small>定位疑问，再拆解逻辑</small></div>${icon('arrow-right')}</button>` : '';
  target.innerHTML = `<div class="assistant-welcome"><div class="welcome-hero"><div class="welcome-symbol">${icon('open-book')}</div><h2>${connected ? '选中原文，开始提问。' : '查找原文段落'}</h2></div><p>${connected ? '点击术语或选中一句话，结合上下文提问。' : '在下方输入关键词，或点击文中带点线的术语查看释义。'}</p>${examples}${sentence}</div>`;
}

function alignMargin() {
  const aside = $('.assistant-panel');
  if (aside.dataset.kind !== 'note' || view !== 'reader' || !matchMedia('(min-width:901px)').matches) return;
  const anchor = $('[data-note-number]');
  const top = anchor ? anchor.getBoundingClientRect().top - $('#reader-view').getBoundingClientRect().top : 28;
  aside.style.setProperty('--note-offset', Math.max(14, Math.min(top, $('#reader-view').clientHeight - 345)) + 'px');
}

function openMarginSearch(trigger) {
  if (requestPending) { toast('请先完成或停止当前解读。'); return; }
  readingTools?.closeComparison();
  panel = 'search'; workspaceLayout.revealAssistant(trigger); renderAssistant(); $('#margin-query').focus({ preventScroll: true });
}

function renderMatches(record) {
  const q = record.question || record.result.title;
  const items = record.contexts;
  const total = record.result.totalMatches ?? items.length;
  $('#assistant-body').innerHTML = `<h2 class="answer-title search-title">${escape(q)}</h2><p class="match-count">找到 ${total} 个段落${total > items.length ? '，显示前 ' + items.length + ' 个' : ''}</p><div class="margin-matches">${items.map(block => {
    const offset = block.text.toLocaleLowerCase().indexOf(q.toLocaleLowerCase());
    const sample = offset < 0 ? escape(block.text.slice(0,140)) : (offset > 45 ? '…' : '') + escape(block.text.slice(Math.max(0,offset-45),offset)) + '<mark>' + escape(block.text.slice(offset,offset+q.length)) + '</mark>' + escape(block.text.slice(offset+q.length,offset+q.length+80));
    return `<button class="source-link" data-source="${escape(block.id)}" data-source-record="${escape(record.id)}"><small>${escape([sourceLocation(record,block), block.section].filter(Boolean).join(' · '))}</small><span>${sample}</span></button>`;
  }).join('')}</div>`;
}

async function searchDocument(query) {
  if (!active || requestPending || !query.trim()) return;
  const doc = active;
  const { contexts, totalMatches } = searchTextBlocks(doc.blocks, query);
  panel = 'search'; $('#margin-query').value = query; workspaceLayout.revealAssistant();
  if (!totalMatches) {
    searchRecord = null; renderAssistant(); $('#margin-search-status').textContent = '本文未找到匹配文字，可换一个关键词。'; return;
  }
  $('#margin-search-status').textContent = '';
  const first = contexts[0], selected = { text: query, blockId:first.id, page:first.page };
  const result = { mode:'local', localKind:'search', title:query, summary:first.text, context:'', logic:[], limitations:'', sources:contexts.map(b=>b.id), totalMatches };
  const record = { id:crypto.randomUUID(), docId:doc.id, docTitle:doc.title, selected, question:query, action:'ask', contexts, result, createdAt:Date.now(), starred:false, parentId:null };
  const pending = storage('records','put',record);
  records.unshift(record); searchRecord = record; updateCounts(); renderAssistant(); $('#assistant-body').scrollTop = 0;
  try { await pending; } catch {
    removeRow(shelfFor(record.docId).records, record.id);
    updateCounts(); toast('本机存储未能保存这条检索记录。');
  }
}

$('#margin-search').addEventListener('submit', event => { event.preventDefault(); void searchDocument($('#margin-query').value.trim()); });

function renderAnswer(record) {
  const r = record.result;
  if (r.localKind === 'search') {
    renderMatches(record);
    return;
  }
  const dictionaryResult = r.localKind === 'dictionary' || !r.localKind && record.action === 'explain' && !!findTerm(record.selected.text);
  const sources = record.contexts.filter(c => r.sources.includes(c.id));
  if (dictionaryResult && r.mode === 'local' && !record.status) {
    const anchor = record.contexts.find(block => block.id === record.selected.blockId);
    const location = sourceLocation(record, anchor);
    const [word, gloss] = r.title.split(' · ');
    $('.assistant-panel').dataset.kind = expandNoteForm ? 'note-compose' : 'note';
    $('#margin-label').textContent = [location, '页边批注'].filter(Boolean).join(' · ');
    const block = anchor && record.docId === active.id ? $('#document-content').querySelector('[data-block="' + CSS.escape(anchor.id) + '"]') : null;
    if (block) block.closest('.reading-block').dataset.noteNumber = String(active.blocks.findIndex(b => b.id === anchor.id) + 1);
    const jump = anchor ? `<button data-source="${escape(anchor.id)}" data-source-record="${escape(record.id)}">${icon('link')}核对${escape(location)}</button>` : '';
    $('#assistant-body').innerHTML = `<div class="folio-definition"><h2 class="answer-title">${escape(word)}</h2><p class="folio-gloss">${escape(gloss || '')}</p><p class="folio-copy">${escape(r.summary)}</p><details><summary>${escape(['内置词典',anchor?.section].filter(Boolean).join(' · '))} · 来源</summary>${r.context ? `<p>${escape(r.context)}</p>` : ''}<p>${escape(r.limitations || '')}</p>${sources.map(c => `<button data-source="${escape(c.id)}" data-source-record="${escape(record.id)}">核对${escape(sourceLocation(record,c))}</button>`).join(' ')}</details><div class="folio-actions">${jump}<button data-action="note-star" aria-pressed="${!!record.starred}">${icon(record.starred ? 'check' : 'bookmark')}${record.starred ? '已存术语本' : '存入术语本'}</button><button class="note-compose-link" data-action="${modelReady() ? 'note-compose' : 'search-document'}">${modelReady() ? '针对选区提问' : '检索本文'} ↗</button></div></div>`;
    alignMargin();
    return;
  }
  const previousTurns = conversationTurns(record, records).slice(0, -1);
  const sourceLinks = (items, sourceRecord) => `<div class="source-links">${items.map((c, i) => `<button class="source-link" data-source="${escape(c.id)}" data-source-record="${escape(sourceRecord.id)}" title="${escape(c.text)}">${i + 1} · ${escape(c.page ? '第 ' + c.page + (sourceRecord.selected.sourceType === 'slide' ? ' 张' : ' 页') : c.section || '原文')}${icon('arrow-right')}</button>`).join('')}</div>`;
  const thread = previousTurns.length ? `<details class="answer-thread"><summary>前文 · ${previousTurns.length} 轮问答${icon('chevron')}</summary><div class="thread-turns">${previousTurns.map(turn => `<details class="thread-turn"><summary>${escape(turnQuestion(turn))}${icon('chevron')}</summary><div class="prose">${renderExplanation(turn.result.summary)}</div>${sourceLinks(turn.contexts.filter(c => turn.result.sources.includes(c.id)), turn)}</details>`).join('')}</div></details>` : '';
  const question = record.question ? `<p class="answer-question">${escape(record.question)}</p>` : '';
  const detail = (title, content, open = false) => `<details class="answer-detail"${open ? ' open' : ''}><summary>${title}${icon('chevron')}</summary>${content}</details>`;
  const background = r.background ? detail('知识补充', `<div class="answer-mode">通用背景知识</div><div class="answer-context prose">${renderExplanation(r.background)}</div>`) : '';
  $('#assistant-body').innerHTML = `${quoteHtml(record.selected, dictionaryResult && r.mode === 'local')}${thread}
    <div class="answer-heading"><h2 class="answer-title">${escape(r.title)}</h2><span class="answer-mode">${record.status === 'stopped' ? '已停止 · 部分回答' : record.status === 'failed' ? '生成中断 · 部分回答' : r.mode === 'model' ? (r.briefOnly ? '语境短释义' : '模型解读 · ' + escape(record.depth)) + (r.cached ? ' · 本机缓存' : '') : dictionaryResult ? '内置词典 · 未调用模型' : '原文对照 · 未调用模型'}</span></div>
    ${question}<div class="answer-summary prose">${renderExplanation(r.summary)}</div>
    ${r.context ? r.context.length <= 140 ? `<section class="answer-context-inline"><h3>本文语境</h3><div class="prose">${renderExplanation(r.context)}</div></section>` : detail('本文语境', `<div class="answer-context prose">${renderExplanation(r.context)}</div>`) : ''}${background}
    ${r.logic.length ? detail('逻辑拆解', `<ol class="answer-logic">${r.logic.map(item => `<li class="prose">${renderExplanation(item)}</li>`).join('')}</ol>`, record.action === 'logic') : ''}
    ${sources.length ? `<details class="answer-sources" ${r.localKind === 'search' ? 'open' : ''}><summary>核对原文 · ${sources.length} 处</summary>${sourceLinks(sources, record)}</details>` : ''}
    ${r.limitations ? detail('解读说明', `<p class="answer-limits">${escape(r.limitations)}</p>`) : ''}${record.status ? `<div class="answer-actions"><button data-action="regenerate-answer">重新生成这条回答</button></div>` : ''}
    `;
}

function closeTermPeek(keepRequest = false, restoreFocus = false, animate = true) {
  const trigger = termPeek?.trigger;
  if (animate && !$('#term-peek').classList.contains('hidden')) leaveSurface($('#term-peek'), { axis: 'y', distance: 3 });
  if (keepRequest !== true) termPeek?.controller?.abort();
  termPeek = null; termPeekRange = null;
  $('#term-peek').classList.add('hidden');
  globalThis.CSS?.highlights?.delete('read-peek');
  if (restoreFocus) trigger?.focus({ preventScroll: true });
}
function positionTermPeek() {
  if (!termPeekRange || view !== 'reader') return closeTermPeek();
  const rect = termPeekRange.getBoundingClientRect(), peek = $('#term-peek');
  const reading = $('#reading-scroll').getBoundingClientRect();
  if (!rect.width || rect.bottom < reading.top || rect.top > reading.bottom) return closeTermPeek();
  peek.style.maxHeight = '';
  const left = Math.max(reading.left + 8, Math.min(rect.left, reading.right - peek.offsetWidth - 8));
  const belowSpace = Math.min(reading.bottom, innerHeight - 12) - rect.bottom - 18;
  const aboveSpace = rect.top - Math.max(reading.top, 12) - 18;
  const below = belowSpace >= peek.offsetHeight || belowSpace >= aboveSpace;
  peek.style.maxHeight = Math.max(120, below ? belowSpace : aboveSpace) + 'px';
  const top = below ? rect.bottom + 10 : rect.top - peek.offsetHeight - 10;
  peek.style.left = Math.max(12, Math.min(left, innerWidth - peek.offsetWidth - 12)) + 'px'; peek.style.top = Math.min(top, innerHeight - peek.offsetHeight - 12) + 'px';
  peek.style.transformOrigin = `${Math.max(10, Math.min(peek.offsetWidth - 10, rect.left - parseFloat(peek.style.left) + Math.min(rect.width / 2, 24)))}px ${below ? '0' : '100%'} `;
}
async function lookupPress(state) {
  const text = state.selected.text;
  state.word = isWord(text);
  state.reading = true;
  state.contexts = [pressContext(active, state.selected)];
  renderTermPeek();
  try {
    state.entry = await readingLookup(text, pressIndex);
    if (state !== termPeek) return;
    if (!state.entry && !state.word && /[a-z]/i.test(text)) {
      state.translation = await offlineTranslation(text);
    }
  } catch (error) {
    state.offlineError = state.word ? '本机词典暂不可用。' : text.length > 650 ? error.message : '本机翻译暂不可用，可手动查看 AI 译文。';
  } finally {
    state.reading = false;
    if (state === termPeek) renderTermPeek();
  }
}

function markedSentence(sentence, word, offset) {
  const at = Number.isInteger(offset) && offset >= 0 && sentence.startsWith(word, offset) ? offset : sentence.indexOf(word);
  return at < 0 ? escape(sentence) : escape(sentence.slice(0,at)) + '<mark>' + escape(word) + '</mark>' + escape(sentence.slice(at+word.length));
}

function priorContexts(selected, open) {
  const rows = vocabulary.entries.get(headword(selected.text, pressIndex)) || [];
  const prior = encounters(rows, active.id, selected);
  if (!prior.length) return '';
  return `<details class="press-encounters" ${open ? 'open' : ''}>
    <summary>曾在 ${new Set(prior.map(i => i.docId)).size} 篇文章中收藏 · ${prior.length} 处</summary>
    <div>${prior.map(item => {
      const source = [item.docTitle, item.location].filter(Boolean).join(' · ');
      return `<article>${documents.some(d => d.id === item.docId)
        ? `<button data-desk-action="source" data-item="${escape(item.id)}" title="回到原文">${escape(source)} ↗</button>`
        : `<small>${escape(source)} · 原文已移除</small>`}
        <p class="desk-context" lang="en">${markedSentence(item.context, item.text, item.contextOffset)}</p>
        ${item.notes.press ? `<small>${escape(briefExplanation(item.notes.press, 70))}</small>` : ''}</article>`;
    }).join('')}</div></details>`;
}

function renderPressPeek(state) {
  const peek = $('#term-peek'), { selected, result, entry, translation, error, pending, reading } = state;
  const term = selected.text, passage = state.contexts[0];
  const label = state.word || entry ? '本机词典' : '本机译文';
  const rows = state.showFull && entry?.full || entry?.rows;
  const local = entry ? `<dl>${rows.map(row => `<div><dt>${escape(row.pos)}</dt><dd>${escape(row.meaning)}</dd></div>`).join('')}</dl>` :
    `<p class="press-translation">${escape(translation || (reading ? state.word ? '查词中…' : '正在本机翻译…' : state.offlineError || '词典未收录，可用 AI 结合原文判断。'))}</p>`;
  const scope = passage.count === 1 ? '所在句' : `共 ${passage.count} 句`;
  const canExpand = result && !pending && !passage.wide && pressContext(active, selected, true).text !== passage.text;
  const showPreview = peek.querySelector('.press-scope[open]') && peek.dataset.text === term;
  const prior = priorContexts(selected, peek.querySelector('.press-encounters[open]') && peek.dataset.text === term);
  const other = state.other?.selected.text;
  const alternate = other ? `<button type="button" class="term-peek-label" data-action="press-alternative" title="${escape(other)}">${state.word ? '查搭配' : '只查 ' + escape(briefExplanation(other, 14))}</button>` : '';
  const focus = peek.contains(document.activeElement) ? document.activeElement.dataset.action : '';
  const busy = pending || reading;
  const enabled = term.length <= 1200;
  const ai = pending || result || error ? `<div class="press-sense"><small>${result?.cached ? 'AI · 本机缓存' : 'AI 语境释义'}</small><div class="term-peek-copy">${escape(error || result?.brief || result?.summary || '正在结合原文判断…')}</div></div>` : '';
  peek.dataset.text = term;
  peek.innerHTML = `<div class="term-peek-heading">
    <strong lang="en" class="${state.word ? '' : 'press-phrase'}">${escape(briefExplanation(term, 65))}${entry?.lemma ? ` <span class="press-lemma" title="原形">← ${escape(entry.lemma)}</span>` : ''}</strong>
    ${alternate}${entry?.full ? `<button class="term-peek-label" data-action="more-senses" aria-expanded="${!!state.showFull}">${state.showFull ? '简明释义' : '更多释义'}</button>` : alternate ? '' : `<span class="term-peek-label">${label}</span>`}<button class="icon-button" data-action="close-peek" aria-label="关闭词义与译文">${icon('close')}</button></div>
    ${local}${ai}${prior}
    ${enabled ? `<details class="press-scope" ${showPreview ? 'open' : ''}><summary>AI 范围　${scope} · ${passage.text.length} 字符</summary>
      <p lang="en">${markedSentence(passage.text, term, passage.focus)}</p></details>` : '<small>选区较长，请选取其中一句查看语境释义。</small>'}
    <div class="term-peek-actions">
      ${!result && enabled ? `<button data-action="press-ai" ${busy ? 'disabled' : ''}>${error ? '重试' : state.word || entry ? 'AI 语境释义' : 'AI 语境翻译'}</button>` : ''}
      ${canExpand ? '<button data-action="press-ai" data-wide="yes">扩大语境</button>' : ''}
      ${enabled ? `<button data-action="ask-focus" ${busy ? 'disabled' : ''}>追问</button>` : ''}
      <button data-action="extract" ${busy ? 'disabled' : ''}>${icon('bookmark')}加入词库</button>
      ${state.range ? '<button data-action="peek-tools">标注</button>' : ''}
    </div>`;
  for (const detail of peek.querySelectorAll('details')) detail.addEventListener('toggle', () => { if (termPeek === state) positionTermPeek(); });
  peek.setAttribute('aria-busy', String(busy));
  peek.classList.remove('hidden');
  positionTermPeek();
  if (focus) peek.querySelector(`[data-action="${focus}"]`)?.focus({ preventScroll:true });
}

function renderTermPeek() {
  if (!termPeekRange || !termPeek || view !== 'reader') return;
  if (space === 'press') return renderPressPeek(termPeek);
  const peek = $('#term-peek'), entering = peek.classList.contains('hidden');
  const { selected, result, pending, error } = termPeek;
  const focusedAction = peek.contains(document.activeElement) ? document.activeElement.dataset.action : '';
  const unknown = result?.mode === 'local' && result.localKind === 'context';
  const label = pending ? '生成中…' : error ? '未完成' : result?.cached ? '本机缓存' : result?.mode === 'model' ? '语境释义' : unknown ? '未收录' : '内置词典';
  const copy = result?.brief || result?.summary;
  peek.innerHTML = `<div class="term-peek-heading"><strong>${escape(briefExplanation(selected.text, 90))}</strong><span class="term-peek-label">${label}</span>${result?.cached ? `<button class="icon-button" data-action="retry-peek" aria-label="重新生成短释义" title="重新生成短释义">${icon('refresh')}</button>` : ''}<button class="icon-button" data-action="close-peek" aria-label="关闭选区解释">${icon('close')}</button></div><div class="term-peek-copy">${escape(error || (copy ? briefExplanation(copy) : pending ? '正在结合语境解读…' : ''))}</div><div class="term-peek-actions">${error ? '<button data-action="retry-peek">重试</button><button data-action="models">模型连接</button>' : unknown ? '<button data-action="models">连接模型解释' + icon('arrow-right') + '</button><button data-action="peek-detail">查看原文</button>' : '<button data-action="peek-detail">继续解读' + icon('arrow-right') + '</button><button data-action="ask-focus">' + (modelReady() ? '追问' : '检索原文') + '</button>'}${active.type === 'pdf' ? '<button data-action="peek-tools">选区工具</button>' : ''}</div>`;
  if (spaces[space].add) $('.term-peek-actions').insertAdjacentHTML('afterbegin', `<button data-action="extract">${spaces[space].add}</button>`);
  if (hanCharacter.test(selected.text)) $('.term-peek-heading strong').dataset.script = 'han';
  peek.setAttribute('aria-busy', String(pending));
  peek.classList.remove('hidden'); positionTermPeek();
  if (entering) move(peek, [{ opacity: 0, transform: 'translateY(4px) scale(.97)' }, { opacity: 1, transform: 'none' }], 200);
  if (focusedAction) peek.querySelector(`[data-action="${focusedAction}"]`)?.focus({ preventScroll: true });
}

function timeLabel(timestamp) { return new Date(timestamp).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Shanghai' }); }

function sourceLocation(record, block) {
  if (!block) return '';
  const doc = documents.find(d => d.id === record.docId);
  if (block.page) return '第 ' + block.page + (doc?.slides || record.selected?.sourceType === 'slide' ? ' 张' : ' 页');
  const index = doc?.blocks.findIndex(b => b.id === block.id) ?? -1;
  return index >= 0 ? '第 ' + (index + 1) + ' 段' : block.section || '原文';
}

function recordRow(record) {
  const search = record.result.localKind === 'search';
  const block = search ? record.contexts[0] : record.contexts.find(b => b.id === record.selected.blockId);
  const type = search ? '本文检索 · ' + (record.result.totalMatches ?? record.contexts.length) + ' 个段落' : record.result.mode === 'model' ? '模型问答' : record.result.localKind === 'dictionary' ? '词典释义' : '原文对照';
  return `<button type="button" class="folio-row" data-record="${escape(record.id)}"><span><strong>${escape(recordTitle(record))}</strong><small>${escape([type,record.docTitle,sourceLocation(record,block)].filter(Boolean).join(' · '))}</small></span>${icon('arrow-right')}</button>`;
}

function bookOptions(selected) {
  return books.map(b => `<option value="${escape(b.id)}" ${b.id === selected ? 'selected' : ''}>${escape(b.name)}</option>`).join('');
}
const bookTitle = id => books.find(book => book.id === id)?.name || defaultBook.name;
function chooseBook(id) {
  activeBook = id; deskScope = ''; reviewFilter = false; $('#record-search').value = '';
  renderDesk();
}
function newBook(value) {
  return { id: crypto.randomUUID(), name: checkBookName(books, value), createdAt: Date.now() };
}

// Catalog changes and their entries are committed together. A deleted book's
// entries (including those temporarily in another space) return to the inbox.
function writeBook(book, items, remove = false) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['wordBooks', 'extracts'], 'readwrite');
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error('词库保存失败。'));
    if (remove) tx.objectStore('wordBooks').delete(book.id);
    else tx.objectStore('wordBooks').put(book);
    for (const entry of items) tx.objectStore('extracts').put(entry);
  });
}

async function manageBook(action) {
  const current = books.find(book => book.id === activeBook);
  if (action !== 'new-book' && (!current || current === defaultBook)) return;
  if (action === 'remove-book') {
    if (!await confirmRemoval(`移除「${current.name}」？`, '词条、原句和标注都会移至默认词库。', '移除词库')) return;
    const items = Object.values(library.shelves).flatMap(s => s.extracts).filter(i => bookId(i) === current.id);
    await writeBook(current, items.map(i => ({ ...i, bookId: defaultBook.id })), true);
    items.forEach(i => { i.bookId = defaultBook.id; });
    removeRow(books, current.id); chooseBook(defaultBook.id); return;
  }
  editingBook = action === 'rename-book' ? current.id : '';
  $('#book-error').textContent = '';
  $('#book-title').textContent = editingBook ? '重命名词库' : '新建词库';
  $('#book-name').value = editingBook ? current.name : '';
  openDialog($('#book-dialog')); $('#book-name').focus();
}

$('#book-form').addEventListener('submit', async event => {
  event.preventDefault();
  const submit = $('#book-form [type=submit]');
  if (submit.disabled) return;
  submit.disabled = true;
  try {
    const name = checkBookName(books, $('#book-name').value, editingBook);
    const old = books.find(b => b.id === editingBook);
    const book = old ? { ...old, name } : newBook(name);
    await storage('wordBooks', 'put', book);
    if (old) old.name = name; else books.push(book);
    await closeDialog($('#book-dialog')); chooseBook(book.id);
  } catch (error) { $('#book-error').textContent = error.message; }
  finally { submit.disabled = false; }
});
$('#word-book').addEventListener('change', () => {
  const create = $('#word-book').value === 'new';
  $('#new-book-name').hidden = !create;
  if (create) $('#new-book-name').focus();
});

function beginExtract(item) {
  if (!spaces[space].add) return;
  if (!item) {
    const selected = termPeek?.selected || selection;
    if (!selected || !active) return toast('先选中一段原文。');
    const result = termPeek ? termPeek.result : currentRecord && sameTarget(currentRecord.selected,selected) ? currentRecord.result : null;
    const definition = space === 'press' && result && (result.mode === 'model' || result.localKind === 'dictionary')
      ? result.brief || result.summary : termPeek?.translation || termPeek?.entry?.value || '';
    const range = termPeek?.range || selectionRange;
    const block = range?.startContainer.parentElement?.closest('[data-block]');
    let offset;
    if (block && block.dataset.block === selected.blockId) {
      const prefix = document.createRange();
      prefix.selectNodeContents(block); prefix.setEnd(range.startContainer, range.startOffset);
      offset = prefix.toString().length;
    }
    const chapter = selected.page && active.type === 'pdf'
      ? outlineSidebar.entries().findLast(entry => entry.page <= selected.page)?.title : '';
    item = makeExtract(active, { ...selected, offset: selected.offset ?? offset, chapter }, space, definition);
    if (!item) return toast('请选择可提取的文字。');
    const saved = extracts.find(row => extractKey(row) === extractKey(item));
    if (space === 'press') {
      item.bookId = activeBook || defaultBook.id;
      item.anchors = textHighlights.capture(range);
      item.dictionary = termPeek?.entry?.value || '';
    }
    if (saved) {
      if (space === 'press' && definition && (!saved.notes.press || saved.notes.press === saved.dictionary)) {
        item = { ...saved, dictionary: item.dictionary || saved.dictionary, anchors: saved.anchors || item.anchors, notes: { ...saved.notes, press: definition } };
      } else item = saved;
    }
  }
  pendingExtract = item;
  closeTermPeek();
  $('#selection-tools').classList.add('hidden');
  $('#extract-title').textContent = space === 'press' ? (extracts.some(i => i.id === item.id) ? '编辑词条' : '加入词库') : spaces[space].desk;
  $('#word-book-fields').hidden = space !== 'press';
  if (space === 'press') {
    $('#word-sentence').innerHTML = markedSentence(item.context, item.text, item.contextOffset);
    $('#word-sentence').hidden = item.context === item.text;
    $('#word-book').innerHTML = bookOptions(bookId(item)) + '<option value="new">＋ 新建词库…</option>';
    $('#new-book-name').value = ''; $('#new-book-name').hidden = true;
  }
  $('#extract-text').textContent = item.text;
  $('#extract-source').textContent = [item.docTitle, item.location].filter(Boolean).join(' · ');
  $('#extract-label').textContent = space === 'press' ? '释义与笔记' : spaces[space].field;
  $('#extract-note').placeholder = spaces[space].placeholder;
  $('#extract-note').value = item.notes[space] || '';
  openDialog($('#extract-dialog'));
  $(space === 'press' ? '#word-book' : '#extract-note').focus();
}

$('#extract-form').addEventListener('submit', async event => {
  event.preventDefault();
  const submit = event.submitter || $('#extract-form [type="submit"]');
  if (!pendingExtract || submit.disabled) return;
  submit.disabled = true;
  const item = { ...pendingExtract, notes: { ...pendingExtract.notes, [space]: $('#extract-note').value.trim() } };
  try {
    if (space === 'press') {
      const selected = $('#word-book').value;
      const book = selected === 'new' ? newBook($('#new-book-name').value) : null;
      item.bookId = book?.id || selected;
      if (book) { await writeBook(book, [item]); books.push(book); }
      else await storage('extracts','put',item);
      if (activeBook || book) activeBook = item.bookId;
      textHighlights.schedule();
    } else await storage('extracts','put',item);
    const rows = shelfFor(item.docId).extracts;
    const index = rows.findIndex(saved => saved.id === item.id);
    if (index < 0) rows.unshift(item); else rows[index] = item;
    if (rows === extracts) refreshVocabulary();
    updateCounts();
    if (view === 'desk') renderDesk();
    await closeDialog($('#extract-dialog'));
    toast(`已保存到「${space === 'press' ? bookTitle(item.bookId) : spaces[space].desk}」。`);
  } catch (error) { $('#extract-source').textContent = error.message || '保存失败，请检查浏览器存储空间。'; }
  finally { submit.disabled = false; }
});

$('#desk-tools').addEventListener('change', event => {
  if (event.target.id === 'book-filter') {
    chooseBook(event.target.value); $('#book-filter').focus({ preventScroll: true }); return;
  }
  if (event.target.id !== 'desk-filter') return;
  deskScope = event.target.value;
  renderDesk();
  $('#desk-filter')?.focus({ preventScroll: true });
});

function deskItems(pendingOnly = reviewFilter) {
  const needle = $('#record-search').value.trim().toLowerCase();
  return extracts.filter(item => (space !== 'press' || !activeBook || bookId(item) === activeBook) && (!deskScope || item.docId === deskScope) && (!pendingOnly || !item.mastered) &&
    [item.docTitle, item.text, item.context, item.location, space === 'press' ? headword(entryTerm(item, pressIndex), pressIndex) : '', ...Object.values(item.notes)].join(' ').toLowerCase().includes(needle));
}

function renderDesk() {
  const groups = new Map(extracts.filter(item => space !== 'press' || !activeBook || bookId(item) === activeBook).map(item => [item.docId, item.docTitle]));
  if (!groups.has(deskScope)) deskScope = '';
  const config = spaces[space], matches = deskItems(false), review = space === 'press';
  const pending = matches.filter(item => !item.mastered);
  const items = reviewFilter ? pending : matches;
  const filter = groups.size < 2 ? '' : `<select id="desk-filter" aria-label="筛选文档">
    <option value="">全部文档</option>
    ${Array.from(groups, ([key, title]) => `<option value="${escape(key)}" ${key === deskScope ? 'selected' : ''}>${escape(title)}</option>`).join('')}
    </select>`;
  $('#collection-title').textContent = config.desk;
  $('#collection-description').textContent = config.guide;
  const annotated = space === 'press' && documents.some(doc => doc.blocks.some(b => b.markup?.some(m => m.kind === 'highlight')));
  const catalog = review ? `<div class="book-bar"><select id="book-filter" aria-label="选择词库"><option value="">全部词库</option>${bookOptions(activeBook)}</select>
    <button data-desk-action="new-book">＋ 新建词库</button>${activeBook && activeBook !== defaultBook.id ? '<button data-desk-action="rename-book">重命名</button><button data-desk-action="remove-book">移除词库</button>' : ''}
    ${annotated ? '<button data-desk-action="collect">收录 PDF 高亮</button>' : ''}</div>` : '';
  const views = review ? `<div class="desk-views" role="group" aria-label="词库视图">
    <button data-desk-action="words" aria-pressed="${deskView === 'words'}">单词视图</button>
    <button data-desk-action="contexts" aria-pressed="${deskView === 'contexts'}">语境视图</button></div>` : '';
  $('#desk-tools').innerHTML = `${catalog}${views}${filter}<span>共 ${matches.length} 条</span>${review ? `<button data-desk-action="pending" aria-pressed="${reviewFilter}">待复习 ${pending.length}</button>` : ''}`;
  const renderItem = item => {
    const source = [item.docTitle, item.location].filter(Boolean).join(' · ');
    const action = (key,label) => `<button data-desk-action="${key}" data-item="${escape(item.id)}">${label}</button>`;
    const note = Object.entries(item.notes).filter(([key,value]) => value && Object.hasOwn(spaces,key))
      .map(([key,value]) => `<p class="desk-note"><small>${key === 'press' ? value === item.dictionary ? '词典义' : '释义与笔记' : spaces[key].field || '附注'}</small>${escape(value)}</p>`).join('');
    const context = item.context !== item.text ? `<p class="desk-context" lang="en">${markedSentence(item.context, item.text, item.contextOffset)}</p>` : '';
    return `<article class="desk-item"><header>${review ? escape(bookTitle(bookId(item))) + '　·　' : ''}${escape(source)}${review && item.mastered ? '<span>已掌握</span>' : ''}</header>
      <h2>${escape(item.text)}</h2>
      ${review ? `${context}<details><summary>查看释义</summary>${note || `<p class="desk-note" data-lookup="${escape(item.id)}">正在查词…</p>`}${action('master',item.mastered ? '再复习' : '已掌握')}</details>` : note}
      <footer>${documents.some(d => d.id === item.docId) ? action('source','回到原文') : '<span>原文已移除</span>'}
      ${action('edit','编辑')}${action('copy',review ? '复制' : '复制引文')}${action('remove','移除')}</footer></article>`;
  };
  const html = !review ? items.map(renderItem).join('') : groupedEntries(items, deskView, pressIndex, documents).map(group => {
    const rows = group.rows.map(renderItem).join('');
    if (deskView === 'contexts') return `<section class="press-article"><h2>${escape(group.title)} <small>${group.rows.length} 处</small></h2>${rows}</section>`;
    const gloss = group.rows.find(item => item.notes.press)?.notes.press;
    return `<details class="press-family"><summary><span lang="en">${escape(group.title)}</span>
      <small>${escape(group.forms.join(' · '))}</small><span>${escape(shortGloss(gloss))}</span>
      <small>${group.rows.length} 处</small></summary>${rows}</details>`;
  }).join('');
  $('#records-list').innerHTML = html || `<div class="empty-collection"><p>${$('#record-search').value ? '没有匹配的内容。' : reviewFilter ? '暂无待复习的词条。' : review ? '这个词库还没有词条。' : '这里还没有证据摘录。'}</p><button class="quiet-button" data-view="library">返回文档库</button></div>`;
}

// Existing entries and PDF highlights may have no gloss. Look up only what the reader opens.
$('#records-list').addEventListener('toggle', async event => {
  if (space !== 'press' || view !== 'desk' || !event.target.open || event.target.matches('.press-family')) return;
  const note = event.target.querySelector('[data-lookup]');
  if (!note) return;
  const item = extracts.find(i => i.id === note.dataset.lookup);
  if (!item) return;
  const entry = await readingLookup(entryTerm(item, pressIndex), pressIndex).catch(() => null);
  note.textContent = entry?.value || '可编辑词条补充释义。';
  if (entry) delete note.dataset.lookup;
}, true);

async function collectHighlights() {
  const keys = new Set(extracts.map(extractKey)), additions = [];
  for (const doc of documents) for (const block of doc.blocks) {
    for (const mark of block.markup || []) {
      if (mark.kind !== 'highlight') continue;
      const term = highlightedTerm(block.text, mark.start, mark.end, pressIndex);
      const original = { docId:doc.id, blockId:block.id, page:block.page, text:block.text.slice(mark.start, mark.end), offset:mark.start };
      if (keys.has(extractKey(original))) continue;
      const item = makeExtract(doc, { blockId:block.id, page:block.page, ...term }, space, '', block);
      if (!item || keys.has(extractKey(item))) continue;
      keys.add(extractKey(item)); additions.push(item);
    }
  }
  if (!additions.length) return toast('当前空间可提取的 PDF 高亮均已收录。');
  const target = activeBook || defaultBook.id;
  if (!await confirmRemoval('收录 PDF 高亮？', `把外刊精读中已识别的 ${additions.length} 处新高亮连同原句存入「${bookTitle(target)}」。保留原有标注，不调用模型。`, '收录')) return;
  const rows = extracts;
  for (const item of additions) item.bookId = target;
  await new Promise((resolve, reject) => {
    const tx = db.transaction('extracts', 'readwrite');
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error('词卡未能保存。'));
    for (const item of additions) tx.objectStore('extracts').add(item);
  });
  rows.unshift(...additions);
  if (rows !== extracts) return;
  reviewFilter = false; deskScope = ''; $('#record-search').value = '';
  refreshVocabulary(); updateCounts(); renderDesk(); toast(`已收录 ${additions.length} 个词条。`);
}

async function handleDesk(button) {
  const action = button.dataset.deskAction;
  if (space === 'press' && ['words','contexts'].includes(action)) {
    deskView = action;
    renderDesk();
    $('#desk-tools .desk-views [aria-pressed="true"]').focus({ preventScroll:true });
    return;
  }
  if (space === 'press' && ['new-book','rename-book','remove-book'].includes(action)) return manageBook(action);
  if (action === 'pending') { reviewFilter = !reviewFilter; renderDesk(); $('#desk-tools [data-desk-action=pending]')?.focus(); return; }
  if (action === 'collect' && space === 'press') return collectHighlights();
  const item = extracts.find(row => row.id === button.dataset.item);
  if (!item) return;
  if (action === 'edit') return beginExtract(item);
  if (action === 'copy') {
    await navigator.clipboard.writeText(item.text + '\n——' + [item.docTitle,item.location].filter(Boolean).join(' · '));
    return toast('已复制原文和出处。');
  }
  if (action === 'source') {
    closeTermPeek();
    await openDocument(item.docId);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (view !== 'reader' || active?.id !== item.docId) return;
    readingTools.restoreFocus();
    const selected = resolvePdfSelection(active, item);
    await jumpToSource(selected.blockId, { docId:item.docId, selected, extract: true, contexts:[{ id:selected.blockId, text:item.text, page:item.page }] }, false);
    return;
  }
  const rows = extracts;
  if (action === 'master') {
    const changed = { ...item, mastered: !item.mastered };
    await storage('extracts','put',changed);
    rows[rows.indexOf(item)] = changed;
  } else if (action === 'remove') {
    if (!await confirmRemoval('移除这条摘录？','仅移除此条摘录和附注，原文和高亮会保留。')) return;
    await storage('extracts','delete',item.id);
    removeRow(rows,item.id);
    textHighlights.schedule();
  }
  if (rows === extracts) { refreshVocabulary(); updateCounts(); renderDesk(); }
}

function exportDesk() {
  const items = deskItems();
  if (!items.length) return toast('没有可导出的内容。');
  const url = URL.createObjectURL(new Blob([extractMarkdown(items, space)], { type:'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = `CleverRead-${spaces[space].desk}.md`;
  link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showArchivedRecord(record) {
  const dialog = document.createElement('dialog');
  dialog.className = 'modal confirm-content';
  dialog.innerHTML = `<h2>${escape(record.docTitle)}</h2><p>原文已移除</p><pre></pre><form method="dialog"><button class="button primary">关闭</button></form>`;
  dialog.querySelector('pre').textContent = exportMarkdown([record], []);
  dialog.addEventListener('close', () => dialog.remove(), { once:true });
  document.body.append(dialog); openDialog(dialog);
}

function renderCollection() {
  $('#desk-tools').hidden = view !== 'desk';
  $('#collection-view .eyebrow').textContent = spaces[space].name;
  $('#record-search').placeholder = view !== 'desk' ? '搜索术语、问题或文档' : space === 'press' ? '搜索单词、原句或释义' : '搜索摘录、笔记或文档';
  $('#record-search').setAttribute('aria-label', $('#record-search').placeholder);
  if (view === 'desk') return renderDesk();
  $('#collection-title').textContent = view === 'terms' ? '我的术语本' : '阅读记录';
  $('#collection-description').textContent = view === 'terms' ? '记住概念，也保留它出现的语境。' : '保存的疑问与解读，随时回到原文。';
  const query = $('#record-search').value.toLowerCase().trim();
  const filtered = records.filter(r => (view !== 'terms' || r.starred) && `${r.result.title} ${r.result.summary} ${r.selected.text} ${r.question} ${r.docTitle}`.toLowerCase().includes(query));
  $('#records-list').innerHTML = filtered.length ? filtered.map(r => `<article class="record-card">${recordRow(r)}<button class="icon-button" data-delete-record="${escape(r.id)}" aria-label="删除这条记录">${icon('trash')}</button></article>`).join('') : `<div class="empty-collection">${icon(view === 'terms' ? 'bookmark' : 'note')}<p>${query ? '没有找到匹配的记录。' : view === 'terms' ? '术语本还空着。<br>在解读中点击“加入术语本”，保存值得记住的概念。' : '还没有阅读记录。<br>打开文档，选中内容，开始提问。'}</p></div>`;
}

function setSelection(value, range, inline = false) {
  workspaceLayout?.cancelPromotion();
  closeTermPeek();
  const text = normalizeText(value.text);
  if (space === 'press' && range && value.blockId) {
    const block = range.startContainer.parentElement?.closest('[data-block]');
    if (block?.dataset.block === value.blockId) {
      const prefix = document.createRange();
      prefix.selectNodeContents(block); prefix.setEnd(range.startContainer, range.startOffset);
      const raw = prefix.toString() + range.toString().match(/^\s*/)[0];
      value = { ...value, offset: normalizeText(raw).length + (/\s$/.test(raw) && raw.trim() ? 1 : 0) };
    }
  }
  if (!text) return false;
  if (text.length > 8000) { toast('选区过长，请选择不超过 8000 字的一段内容。'); return false; }
  if (inline) {
    const node = range?.commonAncestorContainer;
    const trigger = (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest('[data-term]');
    termPeek = { docId: active.id, selected: { ...value, text }, range: range?.cloneRange() || null, trigger, pending: false, result: null, error: '', controller: null };
    if (range && globalThis.Highlight && CSS.highlights) CSS.highlights.set('read-peek', new Highlight(range));
    return true;
  }
  const changed = !sameTarget(selection, { ...value, text });
  if (changed) { stopRequest(); history = []; currentRecord = null; previewExpanded = false; failedRequest = null; $('#question-status').textContent = ''; }
  selection = { ...value, text };
  selectionRange = range?.cloneRange() || null;
  panel = 'explain';
  if (selectionRange && globalThis.Highlight && CSS.highlights) CSS.highlights.set('read-selection', new Highlight(selectionRange));
  renderAssistant();
  rememberReader();
  return true;
}

function blockForNode(node) {
  const element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
  const p = element?.closest('[data-block]');
  if (p) return { block: active.blocks.find(b => b.id === p.dataset.block), element: p };
  const pdf = element?.closest('.pdf-page');
  if (pdf) {
    const page = Number(pdf.dataset.page);
    const selectedText = window.getSelection()?.toString().trim() || element.textContent.trim();
    const block = active.blocks.find(b => b.page === page && !b.unreadable && b.text.toLowerCase().includes(normalizeText(selectedText).toLowerCase())) || active.blocks.find(b => b.page === page && !b.unreadable);
    return block ? { block, element: pdf } : null;
  }
  return null;
}

function showSelectionTools(range) {
  if (!range) return;
  textHighlights?.updateButton(selectionRange);
  const rects = Array.from(range.getClientRects());
  const rect = rects.at(-1) || range.getBoundingClientRect();
  const toolbar = $('#selection-tools');
  toolbar.classList.remove('hidden');
  const x = Math.min(window.innerWidth - toolbar.offsetWidth - 8, Math.max(8, rect.left));
  const y = rect.bottom + toolbar.offsetHeight + 12 > window.innerHeight ? Math.max(8, rect.top - toolbar.offsetHeight - 10) : rect.bottom + 10;
  toolbar.style.left = x + 'px'; toolbar.style.top = y + 'px';
}

function rangeForOffsets(element, start, end) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let count = 0, begun = false, node;
  while ((node = walker.nextNode())) {
    const length = node.textContent.length;
    if (!begun && start <= count + length) { range.setStart(node, Math.max(0, start - count)); begun = true; }
    if (begun && end <= count + length) { range.setEnd(node, Math.max(0, end - count)); return range; }
    count += length;
  }
  return null;
}

function caretAt(x, y) {
  if (document.caretRangeFromPoint) return document.caretRangeFromPoint(x, y);
  const position = document.caretPositionFromPoint?.(x, y);
  if (!position) return null;
  const range = document.createRange(); range.setStart(position.offsetNode, position.offset); range.collapse(true); return range;
}

function showNativeSelection(event) {
  const native = window.getSelection();
  const content = $('#document-content');
  if (!native?.rangeCount || !native.toString().trim() || !content.contains(native.anchorNode) || !content.contains(native.focusNode)) return;
  const range = native.getRangeAt(0);
  const start = blockForNode(range.startContainer), end = blockForNode(range.endContainer);
  if (!start?.block) return;
  const inline = (space === 'press' || active.type === 'pdf') && settings.clickAssist;
  if (!setSelection({ text: native.toString(), blockId: start.block.id, endBlockId: end?.block?.id, page: start.block.page }, range, inline)) return;
  if (inline) showInlineExplanation(range, event);
  else showSelectionTools(range);
}

function showInlineExplanation(range, event) {
  $('#selection-tools').classList.add('hidden');
  const anchor = range.cloneRange();
  termPeekRange = { getBoundingClientRect: () => {
    const lines = Array.from(anchor.getClientRects()).filter(rect => rect.width && rect.height);
    const hit = lines.find(rect => event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom);
    const viewport = $('#reading-scroll').getBoundingClientRect();
    return hit || lines.find(rect => rect.bottom > viewport.top && rect.top < viewport.bottom) || anchor.getBoundingClientRect();
  } };
  void askTermPeek();
}

$('#document-content').addEventListener('pointerup', event => {
  if (event.button === 0) showNativeSelection(event);
});
document.addEventListener('keyup', event => {
  if (event.key === 'Shift' && view === 'reader' && (space === 'press' || active?.type === 'pdf')) showNativeSelection(event);
});

$('#document-content').addEventListener('keydown', event => {
  const term = event.target.closest('[data-term]');
  if (!term || !settings.clickAssist || !['Enter', ' '].includes(event.key)) return;
  event.preventDefault();
  const found = blockForNode(term); if (!found) return;
  const range = document.createRange(); range.selectNodeContents(term);
  if (!setSelection({ text: term.textContent, blockId: found.block.id, page: found.block.page }, range, true)) return;
  termPeekRange = range;
  ask('explain', '', 'peek');
  $('#term-peek [data-action="close-peek"]')?.focus({ preventScroll: true });
});

function pdfWordAcrossRuns(element, offset) {
  let first = element;
  while (joinedPdfSpans.has(first) && first.previousElementSibling?.tagName === 'SPAN') first = first.previousElementSibling;
  if (first === element && !joinedPdfSpans.has(element.nextElementSibling)) return null;
  let text = '', point = offset;
  const runs = [];
  for (let span = first; span; span = span.nextElementSibling) {
    if (span !== first && !joinedPdfSpans.has(span)) break;
    if (span === element) point += text.length;
    runs.push({ span, start: text.length });
    text += span.textContent;
  }
  const word = selectionAt(text, point, 'word');
  if (!word) return null;
  const start = runs.findLast(run => run.start <= word.start);
  const end = runs.findLast(run => run.start < word.end);
  const range = document.createRange();
  range.setStart(start.span.firstChild, word.start - start.start);
  range.setEnd(end.span.firstChild, word.end - end.start);
  return { text: word.text, range };
}

$('#document-content').addEventListener('click', async event => {
  if (!settings.clickAssist || event.detail > 1 || window.getSelection()?.toString().trim()) return;
  if (!event.target.closest('.document-paragraph, .textLayer span')) return;
  const caret = caretAt(event.clientX, event.clientY);
  if (!caret || !$('#document-content').contains(caret.startContainer)) return;
  const found = blockForNode(caret.startContainer);
  if (!found) return;
  const nodeElement = caret.startContainer.parentElement;
  const element = found.element.classList.contains('pdf-page') ? nodeElement.closest('.textLayer span') : found.element;
  if (!element) return;
  const prefix = document.createRange(); prefix.selectNodeContents(element);
  try { prefix.setEnd(caret.startContainer, caret.startOffset); } catch { return; }
  const offset = prefix.toString().length;
  let part = selectionAt(element.textContent, offset, selectMode);
  if (space !== 'press' && selectMode === 'word' && !found.element.classList.contains('pdf-page')) {
    const inline = event.target.closest('[data-term]');
    if (inline) {
      const pre = document.createRange(); pre.selectNodeContents(element); pre.setEndBefore(inline);
      part = { text: inline.textContent, start: pre.toString().length, end: pre.toString().length + inline.textContent.length };
    } else {
      for (const term of glossary.filter(g => g.term.length > 5).sort((a, b) => b.term.length - a.term.length)) {
        const lower = element.textContent.toLowerCase();
        const at = lower.lastIndexOf(term.term, offset);
        if (at >= 0 && offset < at + term.term.length) { part = { text: element.textContent.slice(at, at + term.term.length), start: at, end: at + term.term.length }; break; }
      }
    }
  }
  if (!part?.text) return;
  const joined = selectMode === 'word' && element.closest('.textLayer') ? pdfWordAcrossRuns(element, offset) : null;
  const range = joined?.range || rangeForOffsets(element, part.start, part.end);
  const inline = space === 'press' || selectMode === 'word' || active.type === 'pdf';
  const selected = { text: joined?.text || part.text, blockId: found.block.id, page: found.block.page };
  if (space === 'press' && selectMode === 'word' && range && !joined) {
    const phrase = phraseAt(element.textContent, part.start, pressIndex, vocabulary);
    const expanded = phrase && rangeForOffsets(element, phrase.start, phrase.end);
    if (expanded && setSelection({ ...selected, text:phrase.text }, expanded, true)) {
      termPeek.other = { selected, range };
      return showInlineExplanation(expanded, event);
    }
  }
  if (!setSelection(selected, range, inline)) return;
  if (inline && range) showInlineExplanation(range, event);
  else showSelectionTools(range);
});

function modelReady() {
  if (!settings.enabled) return false;
  if (!settings.endpoint || !settings.model) return false;
  try { return !!apiKey || !!profiles.find(profile => profile.id === settings.profileId)?.hasKey || ['localhost', '127.0.0.1', '[::1]'].includes(new URL(settings.endpoint).hostname); } catch { return false; }
}

function updateModelStatus() {
  const label = !settings.enabled ? '内置词典' : modelReady() ? profiles.find(profile => profile.id === settings.profileId)?.name || settings.model : '待补充模型设置';
  $('#model-status').innerHTML = icon('message') + `<span class="status-label">${escape(label)}</span>`;
  $('#model-status').dataset.state = modelReady() ? 'ready' : 'local';
  outlineSidebar?.render();
  $('#model-status').title = !settings.enabled ? '内置词典与原文对照 · 未调用模型，点击选择连接' : (settings.model || '点击设置') + ' · ' + (settings.vision ? '支持图片与文字' : '仅文字');
}

const modelIdentity = () => [settings.endpoint, settings.model, settings.profileId];

async function loadCachedExplanation(key) {
  const memory = answerCache.get(key);
  if (memory) return { ...memory, cached: true };
  try {
    const entry = await storage('explanations', 'get', key);
    if (entry?.result && Date.now() - entry.createdAt < 30 * 86400_000) { answerCache.set(key, entry.result); return { ...entry.result, cached: true }; }
  } catch { /* Cache failure must never prevent a model request. */ }
  return null;
}

async function saveCachedExplanation(key, result, docId, kind) {
  answerCache.set(key, result);
  if (answerCache.size > 80) answerCache.delete(answerCache.keys().next().value);
  try {
    await storage('explanations', 'put', { id: key, docId, kind, result, createdAt: Date.now() });
    if (++cacheWrites % 20 === 1) {
      const entries = await storage('explanations', 'getAll');
      const expired = entries.sort((a, b) => b.createdAt - a.createdAt).slice(800);
      if (expired.length) { const tx = db.transaction('explanations', 'readwrite'); for (const item of expired) tx.objectStore('explanations').delete(item.id); }
    }
  } catch { /* The received answer remains usable without persistent cache. */ }
}

async function briefFor(doc, selected, contexts, controller, force, onPartial) {
  if (!modelReady()) return localExplanation(doc, selected, 'explain', contexts);
  const connection = { profileId: settings.profileId || undefined, endpoint: settings.endpoint, model: settings.model, apiKey };
  const key = await explanationKey({ kind: space === 'press' ? 'press-v1' : 'brief', doc, selected, contexts, model: [connection.endpoint, connection.model, connection.profileId || ''], depth: 'brief' });
  const cached = force ? null : await loadCachedExplanation(key);
  controller.signal.throwIfAborted();
  if (cached) return cached;
  const requestSelection = { ...selected }; delete requestSelection.image;
  const response = await fetch('/api/answer', { method: 'POST', signal: controller.signal, headers: apiHeaders(), body: JSON.stringify({ ...connection, press: space === 'press', brief: true, stream: true, action: 'explain', selected: requestSelection, documentTitle: doc.title, contexts }) });
  let raw = '';
  const result = await readAnswerStream(response, delta => { raw += delta; onPartial(partialAnswer(raw)); });
  controller.signal.throwIfAborted();
  await saveCachedExplanation(key, result, doc.id, 'brief');
  return result;
}

async function explanationFor(doc, selected, action, question, contexts, requestHistory, controller, force = false, onDelta = null) {
  const requestSelection = { ...selected }; delete requestSelection.image;
  const press = space === 'press' && !selected.includeImage && !selected.quotes?.length && action !== 'logic';
  const cacheKey = JSON.stringify([press, doc.id, requestSelection, action, question, contexts, settings.depth, settings.enabled, settings.endpoint, settings.model, settings.profileId, settings.vision, requestHistory]);
  const persistentKey = modelReady() ? await explanationKey({ kind: (press ? 'press-full:' : 'full:') + action + ':' + question, doc, selected, contexts, model: modelIdentity(), depth: settings.depth, history: requestHistory }) : null;
  let result = force ? null : persistentKey ? await loadCachedExplanation(persistentKey) : answerCache.get(cacheKey);
  controller.signal.throwIfAborted();
  if (!result) {
    if (modelReady()) {
      const response = await fetch('/api/answer', { method: 'POST', signal: controller.signal, headers: apiHeaders(), body: JSON.stringify({ profileId: settings.profileId || undefined, endpoint: settings.endpoint, model: settings.model, apiKey, vision: settings.vision, press, stream: !!onDelta, image: selected.includeImage ? selected.image : undefined, action, question, depth: settings.depth, selected: requestSelection, documentTitle: doc.title, contexts, history: requestHistory }) });
      if (onDelta) result = await readAnswerStream(response, onDelta);
      else { const data = await response.json(); if (!response.ok) throw new Error(data.error || '模型请求失败。'); result = data.result; }
    } else result = localExplanation(doc, selected, action, contexts);
    controller.signal.throwIfAborted();
    answerCache.set(cacheKey, result);
    if (answerCache.size > 80) answerCache.delete(answerCache.keys().next().value);
    if (persistentKey) await saveCachedExplanation(persistentKey, result, doc.id, 'full');
  }
  return result;
}

async function finishPromotedPeek(state) {
  if (state.panelGeneration !== requestGeneration || active.id !== state.docId) return;
  requestPending = false; requestController = null;
  $('#question-status').textContent = '';
  if (state.error) {
    failedRequest = { action: 'explain', question: '', surface: 'panel', docId: state.docId, message: state.error };
    renderAssistant(); return;
  }
  const record = { id: crypto.randomUUID(), parentId: null, docId: state.docId, docTitle: active.title, selected: state.selected, question: '', action: 'explain', contexts: state.contexts, result: state.result, depth: state.depth, createdAt: Date.now(), starred: false };
  try {
    await storage('records', 'put', record);
    shelfFor(record.docId).records.unshift(record); updateCounts();
    if (state.panelGeneration !== requestGeneration || active.id !== state.docId) return;
    currentRecord = record;
    history = conversationHistory(record, records);
    renderAssistant(); $('#assistant-body').scrollTop = 0; rememberReader();
    if (state.result.briefOnly && !state.focusQuestion && space !== 'press') await ask('explain');
  } catch { if (state.panelGeneration === requestGeneration) { failedRequest = { action: 'explain', question: '', surface: 'panel', docId: state.docId, message: '无法保存阅读记录，请检查本机存储空间后重试。' }; renderAssistant(); } }
}

async function askTermPeek(force = false, useAI = false, wide = false) {
  const state = termPeek;
  if (!state) return;
  if (space === 'press') {
    if (!useAI) return lookupPress(state);
    if (state.pending) return;
    if (!modelReady()) { showSettings('models'); return; }
    state.selected.wide = wide;
  }
  state.controller?.abort();
  const controller = new AbortController(); state.controller = controller;
  state.pending = true; state.error = ''; state.result = null; state.depth = settings.depth;
  state.contexts = space === 'press' ? [pressContext(active, state.selected, wide)] : retrieveContext(active, state.selected, '', 4);
  renderTermPeek();
  try {
    if (settings.enabled && !modelReady()) throw new Error('请在模型连接中补充模型信息或密钥。');
    state.result = await briefFor(active, state.selected, state.contexts, controller, force, result => {
      if (controller.signal.aborted) return;
      state.result = result;
      if (termPeek === state && !state.promoted) { $('#term-peek .term-peek-copy').textContent = result.brief || result.summary || '正在结合语境解读…'; positionTermPeek(); }
    });
  } catch (error) {
    if (controller.signal.aborted) return;
    state.error = error.message;
  }
  if (controller.signal.aborted) return;
  state.pending = false;
  if (state.promoted) await finishPromotedPeek(state);
  else if (termPeek === state) renderTermPeek();
}

async function promoteTermPeek(focusQuestion = false) {
  const state = termPeek;
  if (!state || active.id !== state.docId) return;
  if (space === 'press' && !modelReady()) { showSettings('models'); return; }
  expandNoteForm = focusQuestion;
  const origin = { rect: $('#term-peek').getBoundingClientRect(), content: $('#term-peek').cloneNode(true), trigger: state.trigger };
  closeTermPeek(true, false, false);
  stopRequest();
  setSelection(state.selected, state.range);
  if (focusQuestion && !modelReady()) {
    state.controller?.abort(); panel = 'search';
    workspaceLayout.promoteAssistant(origin); renderAssistant(); $('#margin-query').focus({ preventScroll:true });
    return;
  }
  if (space === 'press' && !state.result) {
    workspaceLayout?.promoteAssistant(origin, { focusQuestion: true }); renderAssistant();
    $('#question').focus({ preventScroll: true }); return;
  }
  state.promoted = true; state.focusQuestion = focusQuestion; state.panelGeneration = requestGeneration;
  workspaceLayout?.promoteAssistant(origin, { focusQuestion });
  if (state.pending) {
    requestPending = true; requestController = state.controller;
    renderAssistant();
  } else await finishPromotedPeek(state);
}

function renderLiveTurn() {
  const turn = liveTurn;
  const previous = turn?.previous;
  const target = $('#assistant-body');
  target.setAttribute('aria-live', 'off');
  const prior = previous ? `<details class="answer-thread" open><summary>上一轮 · ${escape(turnQuestion(previous))}${icon('chevron')}</summary><div class="prose">${renderExplanation(previous.result.summary)}</div></details>` : '';
  target.innerHTML = prior + `<section class="live-answer"><p class="pending-question">${escape(turn?.record.question || (turn?.record.action === 'logic' ? '拆解选区逻辑' : '解释当前选区'))}</p><div class="stream-state" role="status">${turn?.raw ? '正在生成' : '正在连接模型…'}</div><h2 class="answer-title live-title"></h2><div class="live-summary"></div><div class="live-context"></div><button type="button" class="quiet-button" data-action="cancel-request">停止生成</button></section>`;
  if (turn?.raw) updateLiveTurn();
}

function updateLiveTurn() {
  if (!liveTurn || panel !== 'explain') return;
  const target = $('#assistant-body');
  if (!target.querySelector('.live-answer')) renderLiveTurn();
  const partial = partialAnswer(liveTurn.raw);
  target.querySelector('.live-title').textContent = partial.title;
  target.querySelector('.live-summary').textContent = partial.summary || partial.brief;
  target.querySelector('.live-context').textContent = partial.context;
  const status = partial.summary ? '正在生成' : '正在整理语境…';
  if (target.querySelector('.stream-state').textContent !== status) target.querySelector('.stream-state').textContent = status;
  if (followAnswer) target.scrollTop = target.scrollHeight;
}

function retainLiveTurn(status, error = '') {
  const turn = liveTurn; if (!turn) return;
  liveTurn = null;
  const result = partialAnswer(turn.raw);
  result.summary ||= '尚未收到回答正文。';
  const record = { ...turn.record, status, result: { ...result, limitations: error || '回答已停止，内容可能尚不完整。' } };
  currentRecord = record; records.unshift(record); updateCounts();
  storage('records', 'put', record).catch(() => toast('部分回答未能保存，请检查本机存储空间。'));
  rememberReader();
}

async function ask(action, question = '', surface = 'panel', force = false) {
  if (surface === 'peek') return askTermPeek();
  readingTools?.closeComparison();
  if (surface !== 'peek') { closeTermPeek(); workspaceLayout?.revealAssistant(); }
  previewExpanded = false;
  if (action === 'ask' && (!modelReady() || (force && currentRecord?.result.localKind === 'search'))) {
    await searchDocument(question);
    if (searchRecord && $('#question').value.trim() === question) $('#question').value = '';
    return;
  }
  if (!selection && !readingTools?.quotes.length) { toast('请先点击词语或选中一段原文。'); return; }
  if (settings.enabled && !modelReady()) { toast('请在设置中补充模型信息或密钥。'); showSettings('models'); return; }
  const candidate = force && currentRecord ? structuredClone(currentRecord.selected) : structuredClone(readingTools?.combined() || selection);
  if (candidate.includeImage && (!modelReady() || !settings.vision)) { toast('图片提问需要连接支持图片输入的模型；也可仅使用选区文字。'); renderAssistant(); return; }
  if (candidate.includeImage && !candidate.image) {
    const imageQuote = candidate.quotes?.find(q => q.includeImage) || candidate;
    const image = $(`.ppt-slide[data-page="${Number(imageQuote.page)}"] .slide-image`);
    if (!image || !imageQuote.region) { toast('截图无法恢复，请重新框选。'); return; }
    candidate.image = await cropRegion(image, imageQuote.region);
  }
  stopRequest();
  const generation = requestGeneration;
  requestPending = true;
  pendingQuestion = action === 'ask' ? question : '';
  failedRequest = null;
  $('#question-status').textContent = '正在生成…';
  const selected = candidate;
  const doc = active;
  const press = space === 'press' && !selected.includeImage && !selected.quotes?.length && action !== 'logic';
  const contexts = press ? [pressContext(doc, selected, selected.wide)] : quotedContexts(doc, selected, question);
  panel = 'explain';
  setPressed('[data-panel]', b => b.dataset.panel === panel);
  $('#selection-tools').classList.add('hidden');
  updateComposer();
  $('#assistant-body').setAttribute('aria-busy', 'true');
  const previous = currentRecord?.docId === doc.id && sameTarget(currentRecord.selected, selected) ? currentRecord : null;
  const parentId = force ? previous?.parentId || null : previous?.id || null;
  liveTurn = { raw: '', previous, record: { id: crypto.randomUUID(), parentId, replacesId: force ? previous?.id : undefined, docId: doc.id, docTitle: doc.title, selected, question, action, contexts, depth: settings.depth, createdAt: Date.now(), starred: false } };
  followAnswer = true; renderLiveTurn();
  if (pendingQuestion) {
    questionTransfer(pendingQuestion, $('#question-form'), $('.pending-question'));
    if ($('#question').value.trim() === question) $('#question').value = '';
    updateComposer();
  }
  const parent = records.find(record => record.id === parentId);
  const requestHistory = action !== 'ask' ? [] :
    press ? pressHistory(conversationTurns(parent, records)) : conversationHistory(parent, records);
  try {
    requestController = new AbortController();
    const result = await explanationFor(doc, selected, action, question, contexts, requestHistory, requestController, force, delta => {
      if (generation !== requestGeneration || !liveTurn) return;
      liveTurn.raw += delta;
      if (!streamPaint) streamPaint = requestAnimationFrame(() => { streamPaint = 0; updateLiveTurn(); });
    });
    if (generation !== requestGeneration || active.id !== doc.id) return;
    const record = { ...liveTurn.record, result };
    liveTurn = null;
    await storage('records', 'put', record);
    shelfFor(record.docId).records.unshift(record);
    if (generation !== requestGeneration || active.id !== doc.id) { updateCounts(); return; }
    currentRecord = record;
    requestPending = false;
    pendingQuestion = '';
    history = conversationHistory(record, records);
    const previousScroll = $('#assistant-body').scrollTop;
    updateCounts(); renderAssistant();
    $('#assistant-body').scrollTop = followAnswer ? $('#assistant-body').scrollHeight : previousScroll;
    sizeQuestion();
    if (view === 'reader') rememberReader();
    else if (active.readingState) { const selectedState = { ...selected }; delete selectedState.image; active.readingState = { ...active.readingState, recordId: record.id, selected: selectedState, draft: $('#question').value }; await storage('readingStates', 'put', active.readingState); const session = readerSessions.get(active.id); if (session) Object.assign(session, { currentRecord: record, history: [...history] }); }
  } catch (error) {
    if (generation !== requestGeneration || error.name === 'AbortError') return;
    retainLiveTurn('failed', error.message);
    failedRequest = { action, question, surface, docId: doc.id, message: error.message };
    if (pendingQuestion && !$('#question').value.trim()) $('#question').value = pendingQuestion;
    pendingQuestion = '';
    $('#question-status').textContent = '生成失败，问题已保留。';
    if (currentRecord) renderAnswer(currentRecord);
    $('#assistant-body').insertAdjacentHTML('beforeend', `<div class="error-state" role="alert">${escape(error.message)}<br><button data-action="retry-answer">重试</button><button data-action="models">检查模型连接</button></div>`);
  } finally {
    if (generation === requestGeneration) { requestController = null; requestPending = false; if (!failedRequest) $('#question-status').textContent = ''; updateComposer(); $('#assistant-body').setAttribute('aria-busy', 'false'); }
  }
}

async function showRecord(id) {
  const record = records.find(r => r.id === id);
  if (!record) return;
  if (!documents.length) return showArchivedRecord(record);
  if (documents.some(d => d.id === record.docId) && record.docId !== readerDocumentId) await openDocument(record.docId);
  else if (!readerDocumentId) await openDocument(active?.id || documents[0].id);
  view = 'reader'; updateView();
  workspaceLayout?.revealAssistant();
  stopRequest();
  selection = structuredClone(record.selected); currentRecord = record; expandNoteForm = false;
  panel = record.result.localKind === 'search' ? 'search' : 'explain';
  $('#margin-search-status').textContent = '';
  if (panel === 'search') { searchRecord = record; $('#margin-query').value = record.question; }
  history = [];
  history = conversationHistory(record, records);
  if (!documents.some(d => d.id === record.docId)) {
    selection = null;
    toast('原文已移除，保留的解读和摘录仍可查看。');
  }
  renderAssistant();
  if (isPresentation() && selection?.region) { slideReader.jump(selection.page, scrollBehavior()); slideReader.showSelection(selection); }
  rememberReader();
}

async function locateSelection() {
  if (!selection || !active) return;
  const contexts = retrieveContext(active, selection);
  const source = contexts.find(c => c.id === selection.blockId) || contexts.find(c => c.page === selection.page) || contexts[0];
  if (source) await jumpToSource(source.id, { docId: active.id, selected: selection, contexts });
}

function highlightSource(element, needle, offset) {
  if (!element || !needle || !globalThis.Highlight || !CSS.highlights) return null;
  const text = element.textContent;
  const exact = Number.isInteger(offset) && offset >= 0 && text.startsWith(needle, offset);
  const at = exact ? offset : text.indexOf(needle);
  if (at < 0 || (!exact && text.indexOf(needle, at + 1) >= 0)) return null;
  const range = rangeForOffsets(element, at, at + needle.length);
  if (!range) return null;
  const highlight = new Highlight(range);
  CSS.highlights.set('source-link', highlight);
  setTimeout(() => { if (CSS.highlights.get('source-link') === highlight) CSS.highlights.delete('source-link'); }, 3500);
  return range;
}

async function jumpToSource(id, record = currentRecord, returning = true) {
  const source = record?.contexts.find(c => c.id === id);
  if (!source) return;
  if (!documents.some(d => d.id === record.docId)) { toast('原文已移除，无法跳转。'); return; }
  if (active.id !== record.docId) { await openDocument(record.docId, false); selection = record.selected; currentRecord = record; renderAssistant(); }
  if (returning) return readingTools.navigateSource(source, () => jumpToSource(id, record, false));
  if (isPresentation() && source.page) { slideReader.jump(source.page, scrollBehavior()); if (record.selected.page === source.page) slideReader.showSelection(record.selected); return; }
  if (source.page && (pdfMode === 'original' || $(`.reflow-sheet .pdf-page[data-page="${Number(source.page)}"]`))) {
    const page = document.querySelector(`.pdf-page[data-page="${source.page}"]`);
    if (!page) { toast('原文页面不存在，请重新导入文档。'); return; }
    page.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
    await renderPdfPage(page);
    const layer = page.querySelector('.textLayer');
    if (!highlightSource(layer, source.text)) {
      page.classList.add('source-flash'); setTimeout(() => page.classList.remove('source-flash'), 3000);
      toast('已定位到原文页面，当前排版无法精确对应句子。');
    }
    return;
  }
  const elements = $$('#document-content [data-block]');
  const element = elements.find(el => el.dataset.block === id) || (source.page && (elements.find(el =>
    Number(el.closest('[data-page]')?.dataset.page) === source.page && el.textContent.includes(record.selected?.text || source.text)
  ) || $(`#document-content [data-page="${Number(source.page)}"]`)));
  if (element?.closest('details')) element.closest('details').open = true;
  if (element) {
    if (record.extract) {
      const range = highlightSource(element, source.text, record.selected.offset);
      const scroll = $('#reading-scroll');
      const rect = range?.getBoundingClientRect() || element.getBoundingClientRect();
      const margin = Math.max(20, (scroll.clientHeight - rect.height) / 2);
      scroll.scrollTop += rect.top - scroll.getBoundingClientRect().top - margin;
      if (source.page && pdfMode === 'reflow') reflowJump = { page: source.page, top: scroll.scrollTop };
      updateProgress();
      if (range) return;
    }
    element.scrollIntoView({ behavior: scrollBehavior(), block: 'center' }); element.classList.add('source-flash');
    setTimeout(() => element.classList.remove('source-flash'), 3000);
  }
}

function renderProfiles() {
  const radio = (id, checked, name, description, extra = '') => `<label><input type="radio" name="active-connection" value="${escape(id)}" ${checked ? 'checked' : ''}><span class="profile-copy"><span><strong>${escape(name)}</strong>${extra}</span>${description}</span></label>`;
  $('#model-profiles').innerHTML = '<legend class="sr-only">当前解读连接</legend>' + profiles.map(profile => `<article class="model-profile ${profile.id === settings.profileId && settings.enabled ? 'current' : ''}">${radio(profile.id, profile.id === settings.profileId && settings.enabled, profile.name, `<small>${escape(profile.model)}</small><small>${escape(profile.endpoint)}</small><small class="profile-key-status">${profile.hasKey ? '密钥已加密保存' : '未保存密钥'}</small>`, `<span class="profile-capability">${profile.vision ? '图文' : '文字'}</span>`)}<div class="profile-actions"><button type="button" data-edit-profile="${escape(profile.id)}" aria-label="编辑 ${escape(profile.name)}">编辑</button><button type="button" data-remove-profile="${escape(profile.id)}" aria-label="移除 ${escape(profile.name)}">移除</button></div></article>`).join('') + (!settings.profileId && settings.enabled && settings.model ? `<article class="model-profile">${radio('session', true, settings.model + ' · 本次会话', `<small>${escape(settings.endpoint)}</small><small>密钥未保存，关闭页面后失效。</small>`)}</article>` : '') + `<article class="model-profile">${radio('local', !settings.enabled, '内置词典 / 原文对照', '<small>内置术语与相关原文 · 未调用模型</small>')}</article>`;
  $('#vault-error').textContent = vaultError;
  $('#vault-error').classList.toggle('hidden', !vaultError);
  $('#vault-protection').textContent = vaultState.protection === 'windows-dpapi' ? 'API Key 使用本机 Windows 账户加密保存，重启后仍可使用。' : 'API Key 加密保存在本机，重启后仍可使用。';
}

$('#model-profiles').addEventListener('change', async event => {
  if (event.target.name !== 'active-connection') return;
  const id = event.target.value, submit = $('#settings-form button[type="submit"]');
  submit.disabled = true;
  $('#model-profiles').querySelectorAll('input').forEach(input => input.disabled = true);
  try {
    if (id === 'local') { stopRequest(); settings.enabled = false; }
    else if (id !== 'session') {
      await vaultRequest('/api/vault/activate', { method: 'POST', body: JSON.stringify({ id }) });
      stopRequest(); applyProfile(profiles.find(profile => profile.id === vaultState.activeId));
    }
    persistPreferences(); answerCache.clear(); updateModelStatus(); renderAssistant();
    toast(id === 'local' ? '已切换为内置词典与原文对照。' : '已切换模型连接。');
  } catch (error) {
    $('#settings-error').textContent = error.message; $('#settings-error').classList.remove('hidden');
  } finally {
    renderProfiles(); submit.disabled = false;
    Array.from($('#model-profiles').querySelectorAll('input')).find(input => input.checked)?.focus({ preventScroll: true });
  }
});

function setSettingsPane(next, focus = false) {
  settingsPane = next;
  $('#settings-dialog').dataset.pane = next;
  $('#reading-settings').classList.toggle('hidden', next !== 'reading');
  $('#model-settings').classList.toggle('hidden', next !== 'models');
  $('#model-editor').classList.toggle('hidden', next !== 'editor');
  setPressed('.settings-navigation [data-settings-pane]', b => b.dataset.settingsPane === (next === 'editor' ? 'models' : next));
  $('#key-help').classList.toggle('hidden', next === 'reading');
  $('#settings-error').classList.add('hidden');
  $('#settings-form button[type="submit"]').textContent = next === 'editor' ? '保存并使用' : next === 'models' ? '完成' : '保存设置';
  $('#settings-save-note').textContent = next === 'editor' ? '密钥留空可保留已保存密钥' : next === 'models' ? '切换模型后即时生效' : '外观可预览，保存后保留';
  // A hidden URL field must not validate an abandoned editor draft.
  $('#model-editor').querySelectorAll('input').forEach(input => input.disabled = next !== 'editor');
  $('.settings-body').scrollTop = 0;
  if ($('#settings-dialog').open) revealSurface($('.settings-body'), 4, 180);
  if (focus) (next === 'editor' ? $('#profile-name') : $('[data-action="new-profile"]')).focus({ preventScroll: true });
}

function fillModelDraft(profile = null) {
  editingProfileId = profile?.id || '';
  $('#profile-name').value = profile?.name || '';
  $('#endpoint').value = profile?.endpoint || '';
  $('#model').value = profile?.model || '';
  $('#model-vision').checked = profile?.vision ?? false;
  $('#api-key').value = '';
  $('#api-key').placeholder = profile?.hasKey ? '已保存；留空保留原密钥' : '输入对应模型服务的 API Key';
  $('#save-profile').checked = true;
  $('#model-editor-title').textContent = profile ? '编辑模型' : '新增模型';
  setSettingsPane('editor', true);
}

function showSettings(pane = 'reading') {
  closeTermPeek();
  $('#resume-on-launch').checked = settings.resumeOnLaunch;
  $('#reading-font').value = String(fontSize);
  $('#reading-leading').value = String(settings.lineHeight);
  $$('input[name="reading-theme"]').forEach(input => input.checked = input.value === settings.theme);
  $$('input[name="reading-style"]').forEach(input => input.checked = input.value === settings.style);
  $('#reading-motion').checked = settings.motion;
  $('#click-assist').checked = settings.clickAssist;
  $('#api-key').value = '';
  renderProfiles();
  setSettingsPane(pane);
  openDialog($('#settings-dialog'));
  moveStyleFrame();
}
$('#settings-dialog').addEventListener('close', () => { $('#api-key').value = ''; applyTheme(); });
$('#settings-dialog').addEventListener('cancel', event => { event.preventDefault(); closeDialog($('#settings-dialog')); });
function previewAppearance() {
  applyTheme($('input[name="reading-theme"]:checked')?.value || settings.theme, $('input[name="reading-style"]:checked')?.value || settings.style, $('#reading-motion').checked);
}
$$('input[name="reading-theme"]').forEach(input => input.addEventListener('change', previewAppearance));
$('.style-choices').addEventListener('change', event => {
  if (!event.target.matches('input[name="reading-style"]:checked')) return;
  previewAppearance(); moveStyleFrame();
});
$('#reading-motion').addEventListener('change', previewAppearance);
new ResizeObserver(moveStyleFrame).observe($('.style-choices'));

$('#settings-form').addEventListener('submit', async event => {
  event.preventDefault();
  const submit = $('#settings-form button[type="submit"]');
  if (submit.disabled) return;
  submit.disabled = true;
  try {
    if (settingsPane !== 'editor') {
      if (settingsPane === 'reading') {
        const position = view === 'reader' ? readingPositionSnapshot() : null;
        fontSize = Number($('#reading-font').value);
        settings = { ...settings, fontSize, lineHeight: Number($('#reading-leading').value), clickAssist: $('#click-assist').checked, resumeOnLaunch: $('#resume-on-launch').checked, ...appearancePreferences({ style: $('input[name="reading-style"]:checked')?.value, theme: $('input[name="reading-theme"]:checked')?.value, motion: $('#reading-motion').checked }) };
        applyTheme();
        document.documentElement.style.setProperty('--body-size', fontSize + 'px');
        document.documentElement.style.setProperty('--body-leading', String(settings.lineHeight));
        if (!isPresentation() && pdfMode !== 'original') $('#font-value').textContent = fontSize + ' px';
        if (position) requestAnimationFrame(() => { restoreReadingPosition(position); requestAnimationFrame(() => rememberReader()); });
        persistPreferences();
      }
      await closeDialog($('#settings-dialog')); if (settingsPane === 'reading') toast('外观与阅读偏好已保存。');
      return;
    }
    let endpoint = normalizeEndpoint($('#endpoint').value.trim());
    const enteredModel = $('#model').value.trim();
    const model = normalizeModelName(enteredModel, endpoint);
    const key = $('#api-key').value.trim(), vision = $('#model-vision').checked;
    const save = $('#save-profile').checked;
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(endpoint).hostname);
    if (!model) throw new Error('请填写模型 ID。');
    if (!local && !key && !(save && profiles.find(profile => profile.id === editingProfileId)?.hasKey)) throw new Error('请填写 API Key。');
    stopRequest();
    if (save) {
      await vaultRequest('/api/vault', { method: 'POST', body: JSON.stringify({ id: editingProfileId || undefined, name: $('#profile-name').value.trim() || model, endpoint, model, apiKey: key, vision }) });
      applyProfile(profiles.find(profile => profile.id === vaultState.activeId));
    } else { apiKey = key; settings = { ...settings, enabled: true, endpoint, model, profileId: '', vision }; }
    persistPreferences(); updateModelStatus(); answerCache.clear();
    $('#api-key').value = '';
    renderProfiles(); setSettingsPane('models'); renderAssistant();
    toast(model !== enteredModel ? `已保存并使用。模型 ID 已转换为 ${model}。` : save ? '模型已保存并启用。' : '已启用，仅用于本次会话。');
  } catch (error) {
    const message = $('#settings-error'); message.textContent = error.message;
    message.classList.remove('hidden'); message.focus(); message.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  } finally { submit.disabled = false; }
});

function importProgress(text, page, total) {
  $('#import-progress-label').textContent = text;
  $('#import-progress').classList.remove('hidden');
  const meter = $('#import-meter');
  meter.classList.toggle('hidden', !importController);
  if (total) meter.value = page / total * 100; else meter.removeAttribute('value');
}

async function saveDocument(doc) {
  if (libraryState.filter.startsWith('category:')) doc.category = libraryState.filter.slice(9);
  await storeMembership(doc, space, true);
  library.index.set(doc.id, space);
  documents.unshift(doc);
  closeDialog($('#import-dialog'));
  await openDocument(doc.id, false);
  toast(`文档已加入「${spaces[space].name}」。`);
}

async function choosePdfOutline(file) {
  const dialog = $('#outline-import-dialog');
  $('#outline-choice-file').textContent = file.name;
  $('#outline-choice-model').textContent = modelReady() ? `使用当前模型：${settings.model}。生成期间可以继续阅读。` : '尚未连接模型：选择生成后会保留入口，连接模型后再点击生成。';
  dialog.returnValue = '';
  return new Promise(resolve => {
    const choose = event => { const button = event.target.closest('[data-outline-choice]'); if (button) closeDialog(dialog, button.dataset.outlineChoice); };
    dialog.addEventListener('click', choose);
    dialog.addEventListener('close', () => { dialog.removeEventListener('click', choose); resolve(dialog.returnValue); }, { once: true });
    openDialog(dialog);
  });
}

async function handleFile(file) {
  if (!file || importing) return;
  importing = true; $('#file-input').disabled = true;
  try {
    const extension = file.name.split('.').at(-1).toLowerCase();
    validateImportFile(file, extension);
    if (extension === 'doc') throw new Error('旧版 .doc 暂不支持，请在文档编辑器中另存为 .docx。');
    if (!['pdf', 'docx', 'ppt', 'pptx', 'txt', 'md'].includes(extension)) throw new Error('请导入 PDF、Word (.docx)、PPT (.ppt / .pptx)、TXT 或 Markdown。');
    importController = new AbortController();
    $('#cancel-import').classList.remove('hidden'); $('#cancel-import').disabled = false;
    importProgress('正在检查文档…');
    const capacity = await navigator.storage?.estimate?.().catch(() => null);
    if (capacity?.quota && capacity.quota - capacity.usage < file.size * 1.2 + 8_000_000) throw new Error('浏览器可用存储空间不足，请先移除不需要的本地文档。');
    const checksum = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())), b => b.toString(16).padStart(2, '0')).join('');
    importController.signal.throwIfAborted();
    const duplicate = documents.find(d => d.checksum === checksum);
    if (duplicate) { closeDialog($('#import-dialog')); await openDocument(duplicate.id); toast('这份文档已在文档库中。'); return; }
    let generateOutline = false;
    if (extension === 'pdf') {
      const choice = await choosePdfOutline(file);
      if (!['yes', 'no'].includes(choice)) throw new DOMException('已取消', 'AbortError');
      generateOutline = choice === 'yes';
    }
    importController.signal.throwIfAborted();
    importProgress('正在读取文件…');
    let parsed;
    if (extension === 'pdf') parsed = await importPdf(file, importProgress, { signal: importController.signal });
    else if (extension === 'docx') parsed = await importDocx(file, importProgress);
    else if (['ppt', 'pptx'].includes(extension)) {
      $('#cancel-import').classList.remove('hidden'); $('#cancel-import').disabled = false;
      importProgress('正在打开演示文件…');
      const response = await fetch('/api/presentations/import?extension=' + extension + '&progress=1', { method: 'POST', signal: importController.signal, headers: { ...apiHeaders(), 'Content-Type': 'application/octet-stream' }, body: file });
      const value = await readPresentationStream(response, ({ page, total, renderer }) => importProgress(!total ? `${renderer} · 正在转换幻灯片…` : page === total ? `${total} 张已读取，正在整理文档…` : `${renderer} · 已读取 ${page} / ${total} 张幻灯片`, page, total));
      importController.signal.throwIfAborted();
      parsed = { ...(value.format === 'pdf' ? await importPresentationPdf(value, importProgress, { signal: importController.signal }) : value), blob: file };
      importController.signal.throwIfAborted();
      $('#cancel-import').classList.add('hidden');
      importProgress('正在保存文档…', parsed.pages, parsed.pages);
    }
    else {
      const text = await file.text();
      if (text.includes('\u0000')) throw new Error('文本文件的编码不支持，请另存为 UTF-8。');
      if (text.length > 300000) throw new Error('初版文本上限为 30 万字符，请拆分后导入。');
      parsed = { blocks: splitParagraphs(text), pages: null };
      if (!parsed.blocks.length) throw new Error('文件没有可阅读的内容。');
    }
    importController.signal.throwIfAborted();
    importProgress('正在保存文档…');
    const doc = { id: crypto.randomUUID(), title: file.name.replace(/\.[^.]+$/, ''), type: extension, author: extension === 'docx' ? 'Word 正文 · 本地解析' : ['ppt', 'pptx'].includes(extension) ? `${parsed.renderer || '演示软件'} · 本机读取` : '本地文档', createdAt: Date.now(), checksum, outlineRequested: generateOutline, ...parsed };
    await saveDocument(doc);
    if (generateOutline) { if (!outlineSidebar.open) outlineSidebar.setOpen(true); void outlineSidebar.generate(doc).catch(error => toast(error.message)); }
  } catch (error) { importProgress(error.name === 'AbortError' ? '已取消导入，可以重新选择文件。' : error.name === 'QuotaExceededError' ? '本机文档存储空间不足，请清理后重新导入。' : error.message.includes('Invalid') ? '文档损坏或格式不支持，请检查文件。' : error.message); }
  finally { importing = false; importController = null; $('#cancel-import').classList.add('hidden'); $('#import-meter').classList.add('hidden'); $('#file-input').disabled = false; $('#file-input').value = ''; }
}

$('#cancel-import').addEventListener('click', () => { $('#cancel-import').disabled = true; importProgress('正在取消导入…'); importController?.abort(); });

$('#file-input').addEventListener('change', event => handleFile(event.target.files[0]));
const dropZone = $('#drop-zone');
dropZone.addEventListener('dragover', event => { event.preventDefault(); dropZone.classList.add('dragging'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragging'));
dropZone.addEventListener('drop', event => { event.preventDefault(); dropZone.classList.remove('dragging'); handleFile(event.dataTransfer.files[0]); });

$('#text-import').addEventListener('submit', async event => {
  event.preventDefault();
  if (importing) return toast('正在解析文档，请稍候。');
  const text = $('#text-content').value.trim();
  const title = $('#text-title').value.trim();
  if (!text || !title) return;
  try {
    await saveDocument({ id: crypto.randomUUID(), title, type: 'txt', author: '粘贴文本', createdAt: Date.now(), blocks: splitParagraphs(text) });
    $('#text-import').reset();
  } catch { importProgress('保存失败，请检查浏览器的存储空间。'); }
});

$('#question-form').addEventListener('submit', event => { event.preventDefault(); if (requestPending) { closeTermPeek(); stopRequest(); renderAssistant(); $('#question-status').textContent = '已停止生成，问题仍保留。'; rememberReader(); return; } if ($('#question-form button').disabled) return; const q = $('#question').value.trim(); if (q) ask('ask', q); else toast('请输入想问的问题。'); });
$('#depth').addEventListener('change', () => { settings.depth = $('#depth').value; persistPreferences(); });
$('#question').addEventListener('keydown', event => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); $('#question-form').requestSubmit(); } });
$('#question').addEventListener('input', updateComposer);
$('#assistant-body').addEventListener('scroll', () => { const el = $('#assistant-body'); followAnswer = el.scrollHeight - el.scrollTop - el.clientHeight < 70; }, { passive: true });
$('#question').addEventListener('focus', sizeQuestion);
$('#question-form').addEventListener('focusout', () => {
  if (document.body.dataset.input === 'pointer') composerBlurPending = true;
  else queueMicrotask(() => { if (!$('#question-form').contains(document.activeElement)) sizeQuestion(); });
});
// A pointer click must finish before collapsing a surface can move its target.
document.addEventListener('click', () => {
  if (!composerBlurPending) return;
  composerBlurPending = false;
  if (!$('#question-form').contains(document.activeElement)) sizeQuestion();
});
$('#question').addEventListener('input', () => { clearTimeout(scrollTimer); scrollTimer = setTimeout(() => rememberReader(), 500); });
$('#library-search').addEventListener('input', event => { libraryState.query = event.target.value; libraryState.scrollTop = 0; renderLibrary(); persistLibrary(); });
$('#library-view').addEventListener('scroll', () => { if (view === 'library') { libraryState.scrollTop = $('#library-view').scrollTop; persistLibrary(); } }, { passive: true });
$('#library-view').addEventListener('change', async event => {
  const id = event.target.dataset.categoryDocument, doc = documents.find(doc => doc.id === id);
  if (!doc) return;
  const previous = doc.category; doc.category = categoryName(event.target.value);
  try { const stored = { ...doc }; delete stored.readingState; delete stored.lastOpenedAt; await storage('documents', 'put', stored); renderLibrary(); $$('[popovertarget]').find(el => el.getAttribute('popovertarget') === 'doc-menu-' + id)?.focus({ preventScroll: true }); }
  catch { doc.category = previous; event.target.value = previous || ''; toast('分类未能保存，请检查浏览器存储空间。'); }
});
$('#category-form').addEventListener('submit', event => {
  event.preventDefault(); const name = categoryName($('#category-name').value), names = categoryNames(documents, libraryState.categories);
  if (!name || name === '未分类' || names.includes(name)) { $('#category-error').textContent = !name ? '请输入分类名称。' : '这个分类已经存在。'; $('#category-error').classList.remove('hidden'); return; }
  libraryState.categories.push(name); persistLibrary(); renderLibrary(); closeDialog($('#category-dialog')); toast('分类已创建，可在文档列表中选择。');
});
$('#record-search').addEventListener('input', renderCollection);
$('#document-switch').addEventListener('change', event => openDocument(event.target.value).catch(error => toast(error.message)));
$('#slide-number').addEventListener('change', event => slideReader.jump(event.target.value, scrollBehavior()));
$('#import-dialog').addEventListener('cancel', event => { if (importing) { event.preventDefault(); toast('正在解析文档，请稍候。'); } });
$('#selection-tools').addEventListener('pointerdown', event => event.preventDefault());

function updateProgress() {
  if (isPresentation()) slideReader.updatePage();
  const el = $('#reading-scroll');
  const max = el.scrollHeight - el.clientHeight;
  const progress = Math.max(0, Math.min(1, max <= 1 ? 1 : el.scrollTop / max));
  $('#reading-progress').textContent = `阅读进度 ${Math.round(progress * 100)}%`;
  $('#progress-fill').style.transform = `scaleX(${progress})`;
  if (active?.type === 'pdf') {
    const pages = $$('#document-content ' + (pdfMode === 'original' ? '.pdf-page' : '[data-page]:not(details .reading-block)'));
    const top = el.getBoundingClientRect().top + 48;
    let lo = 0, hi = pages.length - 1;
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (pages[mid].getBoundingClientRect().top <= top) lo = mid; else hi = mid - 1; }
    if (reflowJump && (pdfMode !== 'reflow' || Math.abs(el.scrollTop - reflowJump.top) > 1)) reflowJump = null;
    visiblePdfPage = reflowJump?.page || Number(pages[lo]?.dataset.page) || 1;
    if (pdfMode === 'original' && currentPdfLayout().mode === 'double') {
      const rowPage = visiblePdfPage, bounds = el.getBoundingClientRect();
      const visible = spreadPages(rowPage, active.pages).filter(page => {
        const rect = pages[page - 1]?.getBoundingClientRect();
        return rect && rect.right > bounds.left + 40 && rect.left < bounds.right - 40;
      });
      const previous = Number($('#pdf-page-number').value) || rowPage;
      visiblePdfPage = spreadReadingPage(rowPage, previous, active.pages, visible);
    }
    if (document.activeElement !== $('#pdf-page-number')) $('#pdf-page-number').value = visiblePdfPage;
    const double = currentPdfLayout().mode === 'double';
    $('#pdf-previous').disabled = double ? spreadStart(visiblePdfPage) === 1 : visiblePdfPage <= 1;
    $('#pdf-next').disabled = double ? spreadStart(visiblePdfPage) + 2 > active.pages : visiblePdfPage >= active.pages;
    outlineSidebar?.updatePage(visiblePdfPage);
  }
}

async function jumpToPdfPage(page) {
  if (active?.type !== 'pdf' || !Number.isInteger(page) || page < 1 || page > active.pages) return;
  readingTools?.restoreFocus(); closeTermPeek();
  const target = $(`#document-content ${pdfMode === 'original' ? '.pdf-page' : '[data-page]'}[data-page="${page}"]`);
  if (!target) return;
  const scroll = $('#reading-scroll');
  scroll.scrollTo({ top: scroll.scrollTop + target.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 12, behavior: 'auto' });
  reflowJump = pdfMode === 'reflow' ? { page, top: scroll.scrollTop } : null;
  visiblePdfPage = page; $('#pdf-page-number').value = page;
  if (pdfMode === 'original') revealPdfPageHorizontally(target);
  updateProgress();
  if (target.classList.contains('pdf-page')) await renderPdfPage(target);
  updateProgress(); rememberReader();
}
$('#pdf-navigation').addEventListener('submit', event => { event.preventDefault(); void jumpToPdfPage(Number($('#pdf-page-number').value)).catch(error => toast(error.message)); });
$('#pdf-previous').addEventListener('click', () => void jumpToPdfPage(adjacentPdfPage(visiblePdfPage, active.pages, -1, currentPdfLayout().mode)).catch(error => toast(error.message)));
$('#pdf-next').addEventListener('click', () => void jumpToPdfPage(adjacentPdfPage(visiblePdfPage, active.pages, 1, currentPdfLayout().mode)).catch(error => toast(error.message)));
let scrollTimer;
$('#reading-scroll').addEventListener('scroll', () => {
  closeTermPeek();
  if (view !== 'reader' || restoringPosition || pdfPaneMotion) return;
  updateChapterMarker(); alignMargin();
  updateProgress(); $('#selection-tools').classList.add('hidden'); clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => rememberReader(), 350);
}, { passive: true });

async function confirmRemoval(title, message, confirmText = '移除') {
  const dialog = document.createElement('dialog');
  dialog.className = 'modal confirm-content';
  dialog.innerHTML = `<h2>${escape(title)}</h2><p>${escape(message)}</p><div class="modal-actions"><button class="button secondary" value="cancel">取消</button><button class="button primary" value="remove">移除</button></div>`;
  dialog.querySelector('[value="remove"]').textContent = confirmText;
  document.body.append(dialog); openDialog(dialog);
  return new Promise(resolve => {
    dialog.addEventListener('click', e => { const button = e.target.closest('button'); if (button) closeDialog(dialog, button.value); });
    dialog.addEventListener('close', () => { const ok = dialog.returnValue === 'remove'; dialog.remove(); resolve(ok); }, { once: true });
  });
}

async function changePdfMode(mode, page = visiblePdfPage) {
  readingTools?.restoreFocus();
  if (active.type !== 'pdf' || mode === pdfMode) return;
  stopRequest(); clearSelection(); currentRecord = null;
  pdfMode = mode;
  syncReread();
  const teardown = teardownPdf(), generation = renderingGeneration;
  await teardown;
  if (generation !== renderingGeneration) return;
  syncPdfPageLayout();
  setPressed('[data-pdf-mode]', b => b.dataset.pdfMode === mode);
  $('#font-value').textContent = mode === 'original' ? Math.round(pdfZoom * 100) + '%' : fontSize + ' px';
  renderAssistant();
  if (mode === 'original') await renderOriginalPdf(); else await renderReflow();
  if (generation !== renderingGeneration) return;
  await jumpToPdfPage(page); updateProgress();
  revealSurface($('#document-content'));
}

document.addEventListener('pointerdown', event => {
  if (termPeekRange && !event.target.closest('#term-peek, #document-content')) closeTermPeek();
}, { passive: true });
document.addEventListener('toggle', event => {
  if (!event.target.matches('.document-menu') || event.newState !== 'open') return;
  const menu = event.target, trigger = $$('[popovertarget]').find(button => button.getAttribute('popovertarget') === menu.id);
  if (!trigger) return;
  const rect = trigger.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, rect.right - menu.offsetWidth)) + 'px';
  menu.style.top = (rect.bottom + menu.offsetHeight + 8 > innerHeight ? rect.top - menu.offsetHeight - 6 : rect.bottom + 6) + 'px';
  revealSurface(menu, 4, 180);
}, true);
document.addEventListener('beforetoggle', event => {
  if (event.target.matches('.document-menu') && event.oldState === 'open' && event.newState === 'closed') leaveSurface(event.target, { axis: 'y', distance: 4 });
}, true);
document.addEventListener('cancel', event => {
  if (event.target.tagName !== 'DIALOG' || event.defaultPrevented) return;
  event.preventDefault();
  if (event.target.id === 'import-dialog' && importing) { toast('正在解析文档，请稍候。'); return; }
  closeDialog(event.target);
});
document.addEventListener('click', async event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.closest('.document-menu')) button.closest('.document-menu').hidePopover();
  try {
    if (button.dataset.close) { if (importing && button.dataset.close === 'import-dialog') return toast('正在解析文档，请稍候。'); await closeDialog($('#' + button.dataset.close)); return; }
    if (button.dataset.space) return await switchSpace(button.dataset.space);
    if (button.dataset.action === 'press-stats') {
      const detail = $('#press-coverage');
      detail.hidden = !detail.hidden;
      button.setAttribute('aria-expanded', String(!detail.hidden));
      return;
    }
    if (button.dataset.deskAction) return await handleDesk(button);
    if (button.dataset.action === 'press-alternative' && termPeek?.other) {
      const { other, selected, range } = termPeek;
      if (setSelection(other.selected, other.range, true)) {
        termPeek.other = { selected, range };
        showInlineExplanation(other.range, event);
        $('#term-peek [data-action="press-alternative"]')?.focus({ preventScroll:true });
      }
      return;
    }
    if (button.dataset.action === 'more-senses' && termPeek) { termPeek.showFull = !termPeek.showFull; return renderTermPeek(); }
    if (button.dataset.action === 'press-ai' && space === 'press') return await askTermPeek(false, true, button.dataset.wide === 'yes');
    if (button.dataset.action === 'extract') return beginExtract();
    if (button.dataset.action === 'export' && view === 'desk') return exportDesk();
    if (button.dataset.libraryFilter) { navigateView('library'); libraryState.filter = button.dataset.libraryFilter; libraryState.scrollTop = 0; $('#library-view').scrollTop = 0; renderLibrary(); persistLibrary(); return; }
    if (button.hasAttribute('data-text-chapter')) { gotoTextChapter(button.dataset.textChapter); return; }
    if (button.dataset.view) { navigateView(button.dataset.view); return; }
    if (button.dataset.document) { await openDocument(button.dataset.document, true, button.querySelector('.document-cover') || $('#resume-thumbnail .document-cover')); return; }
    if (button.dataset.panel) { if (button.dataset.panel === 'explain' && currentRecord?.result.localKind === 'search') currentRecord = null; const changed = panel !== button.dataset.panel; panel = button.dataset.panel; renderAssistant(); if (changed) revealSurface($('#assistant-body'), 3); return; }
    if (button.dataset.selectMode) { selectMode = button.dataset.selectMode; setPressed('[data-select-mode]', b => b === button); return; }
    if (button.dataset.originalPage) { await changePdfMode('original', Number(button.dataset.originalPage)); return; }
    if (button.dataset.keepPage) { await togglePageLayout(Number(button.dataset.keepPage)); return; }
    if (button.dataset.pdfMode) { await changePdfMode(button.dataset.pdfMode); return; }
    if (button.dataset.pageLayout) { changePdfPageLayout(button.dataset.pageLayout); return; }
    if (button.dataset.slideMode) { slideMode = button.dataset.slideMode; slideReader.setMode(slideMode); setPressed('[data-slide-mode]', b => b === button); $('#slide-hint').textContent = slideMode === 'region' ? '拖动框选图片或文字，再向右侧提问' : '点击幻灯片上的文字区域，再向右侧提问'; return; }
    if (button.dataset.settingsPane) { setSettingsPane(button.dataset.settingsPane); return; }
    if (button.dataset.editProfile) { fillModelDraft(profiles.find(profile => profile.id === button.dataset.editProfile)); return; }
    if (button.dataset.removeProfile) {
      const profile = profiles.find(profile => profile.id === button.dataset.removeProfile);
      if (await confirmRemoval('移除这个模型配置？', `“${profile.name}”及其 API Key 将从本机模型库移除。`)) {
        await vaultRequest('/api/vault', { method: 'DELETE', body: JSON.stringify({ id: profile.id }) });
        if (settings.profileId === profile.id) { stopRequest(); apiKey = ''; settings = { ...settings, profileId: '', enabled: false, endpoint: '', model: '', vision: false }; persistPreferences(); answerCache.clear(); updateModelStatus(); renderAssistant(); }
        renderProfiles();
      } return;
    }
    if (button.dataset.importTab) {
      if (importing) return toast('正在解析文档，请稍候。');
      const file = button.dataset.importTab === 'file';
      $('#file-import').classList.toggle('hidden', !file); $('#text-import').classList.toggle('hidden', file);
      setPressed('[data-import-tab]', b => b === button); return;
    }
    if (button.dataset.record) { await showRecord(button.dataset.record); return; }
    if (button.dataset.source) { await jumpToSource(button.dataset.source, records.find(r => r.id === button.dataset.sourceRecord) || (panel === 'search' ? searchRecord : currentRecord)); return; }
    if (button.dataset.followup) { await ask('ask', button.dataset.followup); return; }
    if (button.dataset.deleteDocument) {
      const doc = documents.find(d => d.id === button.dataset.deleteDocument);
      if (await confirmRemoval('移除这份文档？', `“${doc.title}”将从此浏览器移除。阅读记录、摘录和卡片会保留，但无法再跳转原文。`)) {
        outlineSidebar?.remove(doc);
        await storage('documents', 'delete', doc.id); removeRow(documents, doc.id);
        await storage('outlines', 'delete', doc.id);
        await storage('highlights', 'delete', doc.id); textHighlights.remove(doc.id);
        await storage('readingStates', 'delete', doc.id); readerSessions.delete(doc.id);
        if (active?.id === doc.id) { stopRequest(); clearSelection(); await teardownPdf(); slideReader.destroy(); readerDocumentId = null; currentRecord = null; active = documents[0]; navigateView('library'); }
        renderLibrary();
      }
      return;
    }
    if (button.dataset.deleteRecord) {
      if (await confirmRemoval('移除这条阅读记录？', '移除后，该记录也会从术语本中消失。可先导出备份。')) {
        await storage('records', 'delete', button.dataset.deleteRecord); removeRow(records, button.dataset.deleteRecord);
        if (currentRecord?.id === button.dataset.deleteRecord) currentRecord = null;
        if (searchRecord?.id === button.dataset.deleteRecord) searchRecord = null;
        updateCounts(); renderCollection();
      }
      return;
    }
    if (button.dataset.demo) {
      const block = active.blocks.find(b => b.id === (button.dataset.demo === 'term' ? 's-3' : 's-7'));
      const text = button.dataset.demo === 'term' ? 'self-attention' : 'They should not automatically be interpreted as a causal explanation of the final prediction.';
      const element = document.querySelector(`[data-block="${block.id}"]`);
      const at = element.textContent.toLowerCase().indexOf(text.toLowerCase());
      setSelection({ text, blockId: block.id, page: null }, rangeForOffsets(element, at, at + text.length));
      element.scrollIntoView({ behavior: scrollBehavior(), block: 'center' });
      if (button.dataset.demo === 'term') await ask('explain'); else $('#question').focus();
      return;
    }
    const action = button.dataset.action;
    const displayedRecord = panel === 'search' ? searchRecord : currentRecord;
    if (action === 'theme-toggle') {
      settings.theme = settings.theme === 'graphite' ? 'gray' : 'graphite'; applyTheme(); persistPreferences(); return;
    }
    if (action === 'search-document') { openMarginSearch(button); return; }
    if (action === 'note-compose') { panel = 'explain'; expandNoteForm = true; renderAssistant(); $('#question').focus({ preventScroll:true }); return; }
    if (action === 'feature-previous' || action === 'feature-next') {
      const filtered = filterDocuments(documents, libraryState.filter, libraryState.query);
      if (!filtered.length) return;
      const direction = action === 'feature-next' ? 1 : -1;
      const index = Math.max(0, filtered.findIndex(doc => doc.id === featuredDocumentId));
      featuredDocumentId = filtered[(index + direction + filtered.length) % filtered.length].id;
      renderFeatured(filtered, direction);
    }
    else if (action === 'import') {
      $('#import-dialog .eyebrow').textContent = `添加到 · ${spaces[space].name}`;
      $('#import-progress').classList.add('hidden'); openDialog($('#import-dialog'));
    }
    else if (action === 'settings') showSettings(button.closest('.assistant-panel') ? 'models' : 'reading');
    else if (action === 'models') showSettings('models');
    else if (action === 'locate-selection') await locateSelection();
    else if (action === 'widen-assistant') workspaceLayout?.widen();
    else if (action === 'retry-answer' && failedRequest?.docId === active?.id) { const failed = failedRequest; await ask(failed.action, failed.question, failed.surface); }
    else if (action === 'new-category') { $('#category-form').reset(); $('#category-error').classList.add('hidden'); openDialog($('#category-dialog')); }
    else if (action === 'new-profile') fillModelDraft();
    else if (action === 'profile-back') { $('#api-key').value = ''; setSettingsPane('models', true); }
    else if (action === 'close-peek') closeTermPeek(false, document.body.dataset.input === 'keyboard');
    else if (action === 'collapse-assistant') workspaceLayout?.hideAssistant();
    else if (action === 'finish-assistant-transition') workspaceLayout?.finishPromotion();
    else if (action === 'focus-assistant-question') workspaceLayout?.finishPromotion(true);
    else if (action === 'peek-tools' && termPeek?.range) {
      const { selected, range } = termPeek;
      if (setSelection(selected, range)) showSelectionTools(range);
    }
    else if (action === 'peek-detail') await promoteTermPeek();
    else if (action === 'retry-peek') await askTermPeek(true);
    else if (action === 'regenerate-answer' && displayedRecord) {
      if (displayedRecord.result.localKind === 'search') await searchDocument(displayedRecord.question);
      else await ask(displayedRecord.action, displayedRecord.question, 'panel', true);
    }
    else if (action === 'text-only' && selection?.hasText) { setSelection({ ...selection, includeImage: false }); renderAssistant(); toast('接下来的提问只发送选区文字。'); }
    else if (action === 'slide-previous' || action === 'slide-next') slideReader.jump(slideReader.current + (action === 'slide-next' ? 1 : -1), scrollBehavior());
    else if (action === 'explain' && space === 'press' && button.closest('#selection-tools') && selectionRange) {
      const range = selectionRange;
      if (setSelection(selection, range, true)) showInlineExplanation(range, event);
    }
    else if (action === 'explain' || action === 'logic') await ask(action);
    else if (action === 'highlight') {
      await textHighlights.toggle(selectionRange);
      window.getSelection()?.removeAllRanges();
      globalThis.CSS?.highlights?.delete('read-selection');
      showSelectionTools(selectionRange);
    }
    else if (action === 'ask-focus') { if (termPeek) await promoteTermPeek(true); else { workspaceLayout?.revealAssistant(); $('#question').focus({ preventScroll: true }); } $('#selection-tools').classList.add('hidden'); }
    else if (action === 'dismiss-selection') { stopRequest(); clearSelection(); currentRecord = null; window.getSelection()?.removeAllRanges(); renderAssistant(); rememberReader(); }
    else if (action === 'clear-answer') { stopRequest(); clearSelection(); currentRecord = null; window.getSelection()?.removeAllRanges(); renderAssistant(); rememberReader(); }
    else if (action === 'cancel-request') { closeTermPeek(); stopRequest(); renderAssistant(); $('#question-status').textContent = '已停止生成，问题仍保留。'; rememberReader(); }
    else if ((action === 'star-current' || action === 'note-star') && displayedRecord) {
      displayedRecord.starred = !displayedRecord.starred; await storage('records', 'put', displayedRecord);
      updateCounts(); renderAssistant(); if (action === 'note-star') $('[data-action="note-star"]')?.focus({ preventScroll:true }); toast(displayedRecord.starred ? '已加入术语本。' : '已从术语本移除。');
    }
    else if (action === 'copy-answer' && displayedRecord) { await navigator.clipboard.writeText(exportMarkdown([displayedRecord], documents)); toast('解读与原文依据已复制。'); }
    else if (action === 'export') {
      const subset = view === 'terms' ? records.filter(r => r.starred) : records;
      if (!subset.length) return toast('还没有可导出的记录。');
      const url = URL.createObjectURL(new Blob([exportMarkdown(subset, documents)], { type: 'text/markdown;charset=utf-8' }));
      const link = document.createElement('a'); link.href = url; link.download = view === 'terms' ? 'CleverRead-术语本.md' : 'CleverRead-阅读记录.md'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    else if (action === 'font-up' || action === 'font-down') {
      readingTools?.restoreFocus();
      const direction = action === 'font-up' ? 1 : -1;
      if (isPresentation()) {
        const page = slideReader.current; slideZoom = Math.max(.6, Math.min(1.6, slideZoom + direction * .1));
        $('#font-value').textContent = Math.round(slideZoom * 100) + '%'; slideReader.render(active, slideMode, slideZoom); slideReader.jump(page); if (selection?.region) slideReader.showSelection(selection);
      } else if (pdfMode === 'original') {
        await teardownPdf(); pdfZoom = Math.max(.6, Math.min(1.6, pdfZoom + direction * .1));
        $('#font-value').textContent = Math.round(pdfZoom * 100) + '%'; await renderOriginalPdf();
      } else {
        fontSize = Math.max(15, Math.min(26, fontSize + direction)); settings.fontSize = fontSize; persistPreferences();
        document.documentElement.style.setProperty('--body-size', fontSize + 'px'); $('#font-value').textContent = fontSize + ' px';
      }
    }
  } catch (error) { toast(error.message || '操作失败，请重试。'); }
});

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (view !== 'reader' || document.querySelector('.document-menu:popover-open')) return;
  if (termPeekRange) { event.preventDefault(); closeTermPeek(false, true); return; }
  if (!workspaceLayout?.getState().focused) { event.preventDefault(); workspaceLayout.hideAssistant(); return; }
  if (slideReader.cancelInteraction()) { event.preventDefault(); return; }
  if (selection) { event.preventDefault(); stopRequest(); clearSelection(); currentRecord = null; window.getSelection()?.removeAllRanges(); renderAssistant(); }
});
$('#assistant-body').addEventListener('toggle', event => { if (event.target.matches('.selection-preview')) previewExpanded = event.target.open; }, true);
window.addEventListener('scroll', closeTermPeek, { passive: true });
let resizeTimer;
window.addEventListener('resize', () => {
  readingTools?.restoreFocus();
  closeTermPeek(); syncSegments(); updateLibraryNavigation(); $('#selection-tools').classList.add('hidden'); clearTimeout(resizeTimer);
  if (view !== 'reader') return;
  const documentId = active?.id, position = readingPositionSnapshot();
  resizeTimer = setTimeout(async () => {
    if (view !== 'reader' || active?.id !== documentId) return;
    try {
      if (isPresentation()) { slideReader.render(active, slideMode, slideZoom); if (selection?.region) slideReader.showSelection(selection); }
      else if (pdfMode === 'original') { if (view !== 'reader' || active?.id !== documentId) return; await refreshPdfSurface(position); }
      else return;
      if (view === 'reader' && active?.id === documentId) requestAnimationFrame(() => { restoreReadingPosition(position); requestAnimationFrame(() => rememberReader()); });
    } catch { toast('页面重绘失败，请切换阅读模式重试。'); }
  }, isPresentation() ? 200 : 300);
});

async function init() {
  $('.style-choices').insertAdjacentHTML('beforeend', Object.entries(readingStyles).map(([key, style]) =>
    `<label class="style-choice"><input type="radio" name="reading-style" value="${key}"><span class="style-preview preview-${key}" aria-hidden="true"><b>Aa.</b><i></i><em>01 — READ</em></span><strong>${style.name}</strong><small>${style.description}</small></label>`).join(''));
  fetch('/api/capabilities').then(response => response.json()).then(({ platform, presentations }) => {
    const support = $('#presentation-support');
    if (platform === 'darwin') support.textContent = presentations.available ? 'PDF 最大 200 MB、2000 页，PPT 最多 300 张。支持在 Mac 上直接导入 PPT / PPTX；旧版 Word .doc 请先另存为 .docx。' : 'PDF 最大 200 MB、2000 页。PPT 导入需要本机安装 Chrome、Chromium 或 Edge；也可先将课件导出为 PDF。';
  }).catch(() => {});
  applyTheme();
  hydrateIcons();
  textHighlights = new TextHighlights({ root: $('#document-content'), button: $('#selection-highlight'), getDocument: () => active,
    showMarks: () => rereadMode() === 'normal',
    getWordMarks: () => space === 'press' && rereadMode() !== 'clean' ? extracts.filter(i => i.docId === active?.id && i.anchors?.length)
      .map(i => ({ word: true, anchors: i.anchors })) : [],
    colorButton: $('#highlight-color-toggle'), palette: $('#highlight-colors'), preferenceKey: storagePrefix + '-highlight-color',
    getRange: () => selectionRange, rangeOffsets: rangeForOffsets, save: state => storage('highlights', 'put', state), onMessage: toast,
    onChange: () => { window.getSelection()?.removeAllRanges(); globalThis.CSS?.highlights?.delete('read-selection'); showSelectionTools(selectionRange); },
    onSelect: (range, source) => {
      const block = source.blockId ? active.blocks.find(block => block.id === source.blockId) : active.blocks.find(block => block.page === source.page && !block.unreadable);
      if (block && setSelection({ text: range.toString(), blockId: block.id, page: source.page }, range)) showSelectionTools(range);
    }
  });
  workspaceLayout = initWorkspaceLayout(storagePrefix, { beforeChange: () => { if (view !== 'reader') return null; readingTools?.restoreFocus(); if (readingTools?.comparing) readingTools.closeComparison(); closeTermPeek(); $('#selection-tools').classList.add('hidden'); pendingReadingMovement = captureReadingMotion($$('.pdf-page[data-rendered]')); rememberReader(); return readingPositionSnapshot(); }, duringChange: resizePdfDuringPane, afterChange: async (position, { live = false } = {}) => {
    if (active?.readingState) { active.readingState.focused = workspaceLayout.getState().focused; storage('readingStates', 'put', active.readingState).catch(() => {}); }
    const documentId = active?.id;
    try {
      if (isPresentation() && view === 'reader') slideReader.resize();
      else if (pdfMode === 'original' && view === 'reader') { if (live) await settlePdfPane(position); else await refreshPdfSurface(position); }
      if (position && view === 'reader' && active?.id === documentId) requestAnimationFrame(() => { restoreReadingPosition(position); requestAnimationFrame(() => rememberReader()); });
    } catch { toast('页面重绘失败，请切换阅读模式重试。'); }
  } });
  readingTools = new ReadingTools({ compose: () => {
    if (!modelReady()) { openMarginSearch($('#open-quotes')); return; }
    panel = 'explain'; expandNoteForm = true; workspaceLayout.revealAssistant($('#open-quotes'));
    renderAssistant(); $('#question').focus({ preventScroll:true });
  }, getDoc: () => active, getSelection: () => selection, getRange: () => selectionRange, layout: () => workspaceLayout,
    readPosition: readingPositionSnapshot, restorePosition: restoreReadingPosition, rangeOffsets: rangeForOffsets, renderPage: renderPdfPage,
    remember: rememberReader, onQuotes: updateComposer, onError: toast,
    modelIdentity: () => JSON.stringify([settings.endpoint, settings.model, settings.profileId]),
    loadTranslation: key => new Promise((resolve, reject) => { const request = db.transaction('translations').objectStore('translations').get(key); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }),
    saveTranslation: value => storage('translations', 'put', value),
    locate: block => jumpToSource(block.id, { docId: active.id, selected: selection || {}, contexts: [block] }, false),
    requestTranslation: async (segments, target, signal) => {
      if (!modelReady()) throw new Error('请先在设置中连接模型，再翻译原文。');
      const response = await fetch('/api/translate', { method: 'POST', signal, headers: apiHeaders(), body: JSON.stringify({ profileId: settings.profileId || undefined, endpoint: settings.endpoint, model: settings.model, apiKey, segments, target, documentTitle: active.title }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || '翻译失败。'); return data.result;
    }
  });
  outlineSidebar = new OutlineSidebar({
    getDocument: () => active,
    getConnection: () => modelReady() ? { profileId: settings.profileId || undefined, endpoint: settings.endpoint, model: settings.model, apiKey } : null,
    save: state => storage('outlines', 'put', state),
    request: async (input, signal) => {
      const response = await fetch('/api/outline', { method: 'POST', signal, headers: apiHeaders(), body: JSON.stringify(input) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || '目录生成失败。'); return data;
    },
    onNavigate: page => void jumpToPdfPage(page).catch(error => toast(error.message)),
    readPosition: readingPositionSnapshot,
    onModels: () => showSettings('models'), onError: message => toast(String(message)),
    onLayout: (position, { outlineOpen }) => {
      $('#reader-workspace').dataset.outlineOpen = String(outlineOpen);
      workspaceLayout?.refresh();
      if (view === 'reader' && active?.type === 'pdf' && pdfMode === 'original' && livePdf) void refreshPdfSurface(position).catch(error => toast(error.message));
      else { window.dispatchEvent(new Event('resize')); requestAnimationFrame(() => restoreReadingPosition(position)); }
    }
  });
  const pdfLayoutObserver = new MutationObserver(() => syncPdfPageLayout());
  for (const element of [$('.app-shell'), $('#reader-workspace'), $('#reader-view')]) {
    pdfLayoutObserver.observe(element, { attributes: true, attributeFilter: ['data-focus', 'data-outline-open', 'data-compare'] });
  }
  new ResizeObserver(() => { if (isPresentation() && view === 'reader') slideReader.resize(); }).observe($('#reading-scroll'));
  const segmentObserver = new ResizeObserver(entries => entries.forEach(entry => syncSegment(entry.target)));
  $$('[data-segmented]').forEach(group => segmentObserver.observe(group));
  syncSegments();
  fontSize = Math.max(15, Math.min(26, settings.fontSize || 18));
  settings.lineHeight = [1.6, 1.85, 2].includes(Number(settings.lineHeight)) ? Number(settings.lineHeight) : 1.85;
  $('#reading-font').innerHTML = Array.from({ length: 12 }, (_, i) => `<option value="${i + 15}">${i + 15} px</option>`).join('');
  document.documentElement.style.setProperty('--body-size', fontSize + 'px');
  document.documentElement.style.setProperty('--body-leading', String(settings.lineHeight));
  $('#depth').value = ['入门', '专业', '深入'].includes(settings.depth) ? settings.depth : '入门';
  $('#click-assist').checked = settings.clickAssist;
  await loadVault();
  updateModelStatus();
  try {
    await openStorage();
    let id;
    try { id = localStorage.getItem(spaceKey('active')); } catch { /* Nonessential preference. */ }
    active = documents.find(doc => doc.id === id) || documents[0];
    // Bring the last document from the previous reader into the new library.
    if (active && active.id === id && !active.readingState) {
      active.lastOpenedAt = active.createdAt || Date.now();
      active.readingState = { id, lastOpenedAt: active.lastOpenedAt, scrollTop: active.scrollTop || 0, scrollLeft: 0 };
      await storage('readingStates', 'put', active.readingState);
    }
    $('#library-search').value = libraryState.query;
    if (reflowPreview) {
      const previewId = 'river-atlas-preview';
      if (!documents.some(doc => doc.id === previewId)) {
        const response = await fetch('/previews/river-atlas.pdf');
        if (!response.ok) throw new Error('图文样本未能打开。');
        const parsed = await importPdf(await response.blob(), () => {});
        const preview = { id: previewId, title: '河流图志', subtitle: 'Reading a River', type: 'pdf', createdAt: Date.now(), ...parsed };
        await storage('documents', 'put', preview); documents.unshift(preview);
      }
      await openDocument(previewId, false);
      requestAnimationFrame(() => { void jumpToPdfPage(2).catch(error => toast(error.message)); });
    }
    else if (settings.resumeOnLaunch && id && documents.some(doc => doc.id === id)) await openDocument(id);
    else { updateView(); renderLibrary(); $('#library-view').scrollTop = libraryState.scrollTop; }
  } catch (error) {
    $('#library-empty').classList.add('hidden');
    $('#library-count').textContent = '本机文档库暂不可用';
    $('#document-list').innerHTML = `<div class="error-state">无法打开本地存储。${escape(error.message)}</div>`;
  }
}

init();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') rememberReader(); });
window.addEventListener('pagehide', () => rememberReader());
