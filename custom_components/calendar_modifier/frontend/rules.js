import {matchPreset, normalize} from './presets.js';

export function toHex(rgb) {
  if (!Array.isArray(rgb) || rgb.length !== 3 || !rgb.every(n => Number.isInteger(n) && n >= 0 && n <= 255)) return null;
  return '#' + rgb.map(n => n.toString(16).padStart(2,'0')).join('').toUpperCase();
}
export function contrast(hex) {
  const channels = hex.match(/\w\w/g).map(c => parseInt(c,16)/255)
    .map(c => c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4);
  return channels[0]*0.2126 + channels[1]*0.7152 + channels[2]*0.0722 > 0.179 ? '#000000' : '#FFFFFF';
}
export function matchesCustom(title, rule) {
  const pattern = String(rule.pattern || '');
  if (!pattern || pattern.length > 160) return false;
  if (rule.match_mode === 'exact') return normalize(title) === normalize(pattern);
  if (rule.match_mode === 'regex') {
    if (/[(){}]|\\[1-9]/.test(pattern) || (pattern.match(/(?<!\\)[*+?]/g)||[]).length > 2) return false;
    try { return new RegExp(pattern,'iu').test(title.slice(0,256)); } catch { return false; }
  }
  return normalize(title).includes(normalize(pattern)) && !!normalize(pattern);
}
export function resolvePresentation(event, rules, locale) {
  const entity = event.extendedProps?.calendar;
  const title = String(event.title ?? '');
  if (!entity || !title) return null;
  // Backend returns priority order; custom rules win ties against presets.
  const sorted = [...rules].sort((a,b) => (b.priority||0)-(a.priority||0)
    || Number(b.preset==='custom')-Number(a.preset==='custom'));
  for (const rule of sorted) {
    if (rule.enabled === false || !rule.entities?.includes(entity)) continue;
    const matched = rule.preset === 'custom'
      ? (matchesCustom(title,rule) ? {label:rule.replacement || title,icon:null,color:null} : null)
      : matchPreset(rule.preset,title,rule.language==='auto' || !rule.language ? locale : rule.language);
    if (!matched) continue;
    const icon = rule.icon || matched.icon;
    const color = toHex(rule.color) || matched.color;
    return {
      label: rule.translate === false ? title : (rule.replacement || matched.label || title),
      icon: rule.show_icon === false || !/^mdi:[a-z0-9-]+$/.test(icon||'') ? null : icon,
      color: rule.color_mode === 'none' ? null : color,
      mode: rule.color_mode || 'background',
    };
  }
  return null;
}
