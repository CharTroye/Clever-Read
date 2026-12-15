// Appearance preferences stay separate from model connections and document data.
// Retain the stored "swiss" key for the original green edition.
export const readingStyles = {
  swiss: { name: '墨绿渐变', description: '深苔绿书脊 · 暖白纸面', theme: 'gray' },
  editorial: { name: '编辑档案', description: '藏蓝书脊 · 米色纸面', theme: 'gray' },
  classic: { name: '经典石墨', description: '石墨侧栏 · 简洁圆角', theme: 'graphite' },
  paper: { name: '纸本', description: '栗棕书脊 · 柔和纸色', theme: 'gray' }
};
export const styleThemes = Object.fromEntries(Object.entries(readingStyles).map(([id, style]) => [id, style.theme]));

export function appearancePreferences(saved = {}, { existing = false, systemTheme = 'gray' } = {}) {
  const style = Object.hasOwn(styleThemes, saved.style) ? saved.style : existing ? 'classic' : 'swiss';
  const theme = ['gray', 'graphite'].includes(saved.theme) ? saved.theme : existing ? systemTheme : styleThemes[style];
  return { style, theme, motion: saved.motion !== false };
}

// Stable, local cover art; never uploads documents or replaces their real pages.
export function documentCover(doc) {
  const title = String(doc.title || '未命名文档');
  let hash = 0;
  for (const char of String(doc.id || title)) hash = (Math.imul(hash, 31) + char.codePointAt(0)) >>> 0;
  return { variant: hash % 3, title, format: doc.type === 'sample' ? 'READING SAMPLE' : String(doc.type || 'TEXT').toUpperCase() };
}
