import {presetColors} from './presets.js';
import {resolvePresentation,toHex,contrast} from './rules.js';

const installed = new WeakMap();
const STYLE_ID = 'calendar-modifier-styles';

function findPanel(root) {
  const panel = root.querySelector('ha-panel-calendar');
  if (panel) return panel;
  for (const element of root.querySelectorAll('*')) {
    if (element.shadowRoot) {
      const match = findPanel(element.shadowRoot);
      if (match) return match;
    }
  }
  return null;
}

function buildStyles(rules) {
  const colors = new Set([...presetColors,...rules.map(rule => toHex(rule.color)).filter(Boolean)]);
  const css = [...colors].map(color => {
    const marker = `.cm-event[data-cm-background="${color}"]`;
    const ink = contrast(color);
    return `
      .ha-fc-row-event:has(${marker}), .fc-daygrid-block-event:has(${marker}),
      .fc-timegrid-event:has(${marker}), .ha-fc-list-event:has(${marker}),
      .fc-list-event:has(${marker}) {
        --fc-event-color: ${color} !important;
        --fc-event-contrast-color: ${ink} !important;
        background-color: ${color} !important;
        border-color: ${color} !important;
        color: ${ink} !important;
      }
      .fc-list-event:has(${marker}) td, .fc-event:has(${marker}) .fc-event-main {
        color: ${ink} !important;
      }
      .ha-fc-dot-event:has(${marker}), .fc-daygrid-dot-event:has(${marker}) {
        --fc-event-color: ${color} !important;
      }
      .fc-daygrid-dot-event:has(${marker}) .fc-daygrid-event-dot,
      .fc-list-event:has(${marker}) .fc-list-event-dot {border-color: ${color} !important;}
    `;
  }).join('\n');
  return css + `
    .cm-event { display:inline-flex; align-items:center; gap:4px; min-width:0;
      max-width:100%; vertical-align:middle; }
    .cm-event ha-icon { --mdc-icon-size:15px; flex:none; }
    .cm-event-label { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  `;
}

function makeHook(original, rules, locale) {
  return (info, createElement) => {
    const display = resolvePresentation(info.event,rules,locale);
    if (!display) return typeof original==='function' ? original(info,createElement) : original ?? true;
    const container = document.createElement('span');
    container.className = 'cm-event';
    if (display.mode === 'background' && display.color) container.dataset.cmBackground = display.color;
    if (display.mode === 'text' && display.color) container.style.color = display.color;
    if (display.icon) {
      const icon = document.createElement('ha-icon');
      icon.setAttribute('icon',display.icon);
      icon.setAttribute('aria-hidden','true');
      if (display.mode === 'icon' && display.color) icon.style.color = display.color;
      container.append(icon);
    }
    const label = document.createElement('span');
    label.className = 'cm-event-label';
    label.textContent = display.label;
    container.title = display.label;
    container.append(label);
    const domNodes = [];
    if (info.timeText) {
      const time = document.createElement('span');
      time.className = info.timeClass || 'fc-event-time';
      time.textContent = info.timeText;
      domNodes.push(time);
    }
    domNodes.push(container);
    return {domNodes};
  };
}

function install(panel, rules, root) {
  const element = panel.shadowRoot?.querySelector('ha-full-calendar');
  const api = element?.calendar ?? element?._calendar;
  if (!element?.shadowRoot || typeof api?.getOption!=='function' || typeof api?.setOption!=='function') return;
  const previous = installed.get(element);
  const current = api.getOption('eventContent');
  if (!rules.length) {
    if (previous && current === previous.hook) api.setOption('eventContent',previous.original);
    element.shadowRoot.querySelector('#'+STYLE_ID)?.remove();
    installed.delete(element);
    return;
  }
  const locale = element._i18n?.language ?? element.hass?.locale?.language ??
    panel.hass?.locale?.language ?? root?.hass?.locale?.language ??
    root?.hass?.language ?? document.documentElement.lang ?? 'en';
  const signature = JSON.stringify([locale,rules]);
  if (previous?.signature === signature && current === previous.hook) return;
  const original = previous && current===previous.hook ? previous.original : current;
  let style = element.shadowRoot.querySelector('#'+STYLE_ID);
  if (!style) {
    style = document.createElement('style');
    style.id = STYLE_ID;
    element.shadowRoot.append(style);
  }
  style.textContent = buildStyles(rules);
  const hook = makeHook(original,rules,locale);
  api.setOption('eventContent',hook);
  installed.set(element,{signature,original,hook});
}

let rules = [];
let lastRequest = 0;
let pending = false;
let wasCalendar = false;
async function refreshRules(root) {
  if (pending) return;
  pending = true;
  lastRequest = Date.now();
  try {
    let result;
    if (typeof root?.hass?.callWS === 'function') {
      result = await root.hass.callWS({type:'calendar_modifier/rules'});
    } else {
      const connection = await window.hassConnection;
      if (!connection?.conn) throw new Error('Not connected');
      result = await connection.conn.sendMessagePromise({type:'calendar_modifier/rules'});
    }
    rules = Array.isArray(result) ? result : [];
  } catch {
    // Fail closed on logout, API errors or a removed integration.
    rules = [];
  } finally { pending = false; }
}

let busy = false;
async function tick() {
  if (!/^\/calendar(?:\/|$)/u.test(location.pathname)) {
    wasCalendar = false;
    return;
  }
  if (busy) return;
  busy = true;
  try {
    const root = document.querySelector('home-assistant');
    if (!wasCalendar || Date.now()-lastRequest > 5000) await refreshRules(root);
    wasCalendar = true;
    const panel = findPanel(document);
    if (panel) install(panel,rules,root);
  } catch(error) {
    console.warn('Calendar Modifier: calendar rendering is unavailable',error);
  } finally { busy = false; }
}

// Idempotent global installation. No event edits, network to third parties,
// or polling of the backend on unrelated dashboard pages.
if (typeof window !== 'undefined' && !window[Symbol.for('calendar_modifier.loaded')]) {
  window[Symbol.for('calendar_modifier.loaded')] = true;
  void tick();
  window.setInterval(() => void tick(),750);
}

export {buildStyles,makeHook,install};
