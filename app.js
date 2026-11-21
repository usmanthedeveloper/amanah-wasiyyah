/*
 * Amanah — final wishes, kept private.
 *
 * Everything runs in the browser. There is no backend, no storage, no network.
 * Data lives only in memory (the `state` object) until the user downloads it
 * as an encrypted file. Closing the tab discards it.
 *
 * File format (JSON):
 *   { app, version, notice, kdf: {name, hash, iterations, salt}, cipher: {name, iv}, data }
 * Encryption: PBKDF2-SHA256 (600k iterations) -> AES-256-GCM, via the Web Crypto API.
 */
'use strict';

/* ------------------------------------------------------------------ *
 * Schema: every section of the form is described here.
 * ------------------------------------------------------------------ */

const ROLES = ['Call first', 'Executor', 'Imam / masjid', 'Family', 'Friend', 'Work / colleague', 'Solicitor', 'Inform only', 'Do NOT contact'];

const SCHEMA = [
  {
    id: 'me', title: 'About me', icon: '👤',
    intro: 'Basic details your family and the authorities will need.',
    fields: [
      { k: 'fullName', label: 'Full name (as on official documents)' },
      { k: 'otherNames', label: 'Other names / kunya' },
      { k: 'dob', label: 'Date of birth', type: 'date' },
      { k: 'nationality', label: 'Nationality' },
      { k: 'idDocs', label: 'Where are my passport, ID and birth certificate?', type: 'textarea' },
      { k: 'address', label: 'Home address', type: 'textarea' },
      { k: 'maritalStatus', label: 'Marital status', type: 'select', options: ['', 'Single', 'Married', 'Divorced', 'Widowed'] },
      { k: 'nextOfKin', label: 'Next of kin' },
      { k: 'medical', label: 'Medical notes (GP, conditions, organ donation wishes)', type: 'textarea' },
    ],
  },
  {
    id: 'contacts', title: 'People to inform', icon: '📞', repeat: true, itemName: 'person',
    intro: 'Who should be told, and in what order. Use “Do NOT contact” for anyone who should not be informed.',
    fields: [
      { k: 'name', label: 'Name' },
      { k: 'relationship', label: 'Relationship' },
      { k: 'role', label: 'Role', type: 'select', options: ['', ...ROLES] },
      { k: 'phone', label: 'Phone', type: 'tel' },
      { k: 'email', label: 'Email', type: 'email' },
      { k: 'address', label: 'Address', type: 'textarea', rows: 2 },
      { k: 'notes', label: 'Notes', type: 'textarea', rows: 2 },
    ],
  },
  {
    id: 'janazah', title: 'Janazah wishes', icon: '🕌',
    intro: 'Your wishes for ghusl, the janazah prayer and burial.',
    fields: [
      { k: 'ghusl', label: 'Who should perform ghusl?' },
      { k: 'masjid', label: 'Masjid for the janazah prayer' },
      { k: 'imam', label: 'Preferred imam' },
      { k: 'burialPlace', label: 'Burial place / cemetery / plot' },
      { k: 'repatriation', label: 'Repatriation', type: 'select', options: ['', 'Bury where I die (quickly)', 'Repatriate to my home country', 'Family to decide'] },
      { k: 'repatriationDetails', label: 'Repatriation details (country, town, contacts)', type: 'textarea', rows: 2 },
      { k: 'funeralProvider', label: 'Funeral service / burial insurance (name & policy no.)' },
      { k: 'wishes', label: 'Other wishes', type: 'textarea' },
      { k: 'avoid', label: 'Things I do NOT want done (customs, gatherings, expenses)', type: 'textarea' },
    ],
  },
  {
    id: 'obligations', title: 'Religious obligations', icon: '🤲',
    intro: 'Obligations to Allah that may need to be fulfilled or compensated from my estate.',
    fields: [
      { k: 'zakat', label: 'Unpaid zakat (amount / years)', type: 'textarea', rows: 2 },
      { k: 'fasts', label: 'Missed fasts (fidya / kaffarah due)', type: 'textarea', rows: 2 },
      { k: 'prayers', label: 'Missed prayers (fidya, according to my madhhab)', type: 'textarea', rows: 2 },
      { k: 'hajj', label: 'Hajj', type: 'select', options: ['', 'Performed', 'Not performed – please arrange Hajj badal', 'Not obligatory on me'] },
      { k: 'vows', label: 'Unfulfilled vows (nadhr) or kaffarah', type: 'textarea', rows: 2 },
      { k: 'madhhab', label: 'My madhhab / scholar to consult' },
    ],
  },
  {
    id: 'debts', title: 'Debts', icon: '⚖️', repeat: true, itemName: 'debt',
    intro: 'Debts must be paid from the estate before any bequest or inheritance. Include unpaid mahr and money others owe you.',
    fields: [
      { k: 'direction', label: 'Type', type: 'select', options: ['', 'I owe', 'Owed to me', 'Unpaid mahr'] },
      { k: 'person', label: 'Person / organisation' },
      { k: 'amount', label: 'Amount' },
      { k: 'contact', label: 'Their contact details' },
      { k: 'evidence', label: 'Proof / agreement (where to find it)' },
      { k: 'notes', label: 'Notes', type: 'textarea', rows: 2 },
    ],
  },
  {
    id: 'wasiyyah', title: 'Wasiyyah (bequests)', icon: '📜', repeat: true, itemName: 'bequest',
    intro: 'A bequest may be up to one third (1/3) of the estate after debts and funeral costs, and should not go to someone who already inherits a fixed share, unless the other heirs agree. The rest is divided by Islamic inheritance (fara’id).',
    fields: [
      { k: 'beneficiary', label: 'Beneficiary (person or charity)' },
      { k: 'isHeir', label: 'Is this person an heir?', type: 'select', options: ['', 'No', 'Yes', 'Not sure'] },
      { k: 'percent', label: 'Share of estate (%)', type: 'number' },
      { k: 'amount', label: 'Or a fixed amount / item' },
      { k: 'purpose', label: 'Purpose / notes', type: 'textarea', rows: 2 },
    ],
    check: checkWasiyyah,
  },
  {
    id: 'assets', title: 'Where the money is', icon: '🏦', repeat: true, itemName: 'asset',
    intro: 'Bank accounts, savings, pensions, insurance, property, investments, gold, crypto, business interests. Say where the paperwork is.',
    fields: [
      { k: 'type', label: 'Type', type: 'select', options: ['', 'Bank account', 'Savings', 'Pension', 'Life / takaful insurance', 'Property', 'Investments / shares', 'Gold / jewellery', 'Cash', 'Crypto', 'Business', 'Vehicle', 'Other'] },
      { k: 'institution', label: 'Bank / provider / location' },
      { k: 'reference', label: 'Account / policy number (last 4 digits is enough)' },
      { k: 'value', label: 'Approximate value' },
      { k: 'documents', label: 'Where the documents are' },
      { k: 'notes', label: 'Notes (joint owner, beneficiary nominated, etc.)', type: 'textarea', rows: 2 },
    ],
  },
  {
    id: 'digital', title: 'Digital life', icon: '💻', repeat: true, itemName: 'account',
    intro: 'Phone, email, social media and online accounts. Think carefully before writing full passwords here.',
    fields: [
      { k: 'service', label: 'Service (e.g. Gmail, iPhone, Facebook)' },
      { k: 'username', label: 'Username / email' },
      { k: 'action', label: 'What should happen', type: 'select', options: ['', 'Close / delete', 'Memorialise', 'Keep for family', 'Download photos then close', 'Hand to executor'] },
      { k: 'access', label: 'How to access (password manager, recovery codes location)', type: 'textarea', rows: 2 },
    ],
  },
  {
    id: 'documents', title: 'Will & key people', icon: '🗂️',
    intro: 'Where your formal will is kept and who is responsible for carrying out your wishes.',
    fields: [
      { k: 'hasWill', label: 'Do you have a signed will?', type: 'select', options: ['', 'Yes – Islamic will', 'Yes – standard will', 'No'] },
      { k: 'willLocation', label: 'Where is the original will kept?' },
      { k: 'executor', label: 'Executor(s) – name and contact', type: 'textarea', rows: 2 },
      { k: 'solicitor', label: 'Solicitor – name and contact', type: 'textarea', rows: 2 },
      { k: 'guardians', label: 'Guardians for my children', type: 'textarea', rows: 2 },
      { k: 'keys', label: 'Keys, safe, safety deposit box', type: 'textarea', rows: 2 },
      { k: 'other', label: 'Other important documents', type: 'textarea' },
    ],
  },
  {
    id: 'messages', title: 'Personal messages', icon: '💌', repeat: true, itemName: 'message',
    intro: 'Words for the people you love: advice, du’a, forgiveness, thanks.',
    fields: [
      { k: 'to', label: 'To' },
      { k: 'message', label: 'Message', type: 'textarea', rows: 6 },
    ],
  },
  {
    id: 'other', title: 'Other', icon: '📝', repeat: true, itemName: 'item',
    intro: 'Anything that doesn’t fit in the other sections. Give it a title, then write whatever you need: pets, a storage unit, a family recipe, a lent item, who should get your books.',
    fields: [
      { k: 'title', label: 'Title (what is this about?)' },
      { k: 'value', label: 'Details', type: item => (item.kind === 'short' ? 'text' : 'textarea'), rows: 5 },
    ],
    addButtons: [
      { kind: 'short', label: '+ Add short answer', hint: 'one line' },
      { kind: 'long', label: '+ Add longer text', hint: 'a paragraph or more' },
    ],
  },
];

/* ------------------------------------------------------------------ *
 * State (memory only)
 * ------------------------------------------------------------------ */

const state = {
  data: null,      // the user's information
  current: 'me',   // active section id
  dirty: false,    // unsaved changes
  pendingFile: null,
};

function emptyData() {
  const d = {};
  for (const s of SCHEMA) d[s.id] = s.repeat ? [] : {};
  return d;
}

function normaliseData(raw) {
  const d = emptyData();
  if (!raw || typeof raw !== 'object') return d;
  for (const s of SCHEMA) {
    const v = raw[s.id];
    if (s.repeat) d[s.id] = Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];
    else d[s.id] = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  }
  return d;
}

/* ------------------------------------------------------------------ *
 * Tiny DOM helper. Always uses textContent, never innerHTML, so user
 * input can never be interpreted as HTML/script.
 * ------------------------------------------------------------------ */

function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

const $ = id => document.getElementById(id);

/* ------------------------------------------------------------------ *
 * Browser draft (auto-save)
 *
 * Every change is kept in this browser's localStorage, on this device only.
 * It is never sent anywhere. It stays until the user wipes it or clears
 * their browser data.
 * ------------------------------------------------------------------ */

const DRAFT_KEY = 'amanah.draft.v1';
let draftTimer = null;

function storage() {
  try { return window.localStorage; } catch { return null; }
}

function saveDraftNow() {
  clearTimeout(draftTimer);
  draftTimer = null;
  if (!state.data) return;
  try {
    storage()?.setItem(DRAFT_KEY, JSON.stringify({
      updatedAt: new Date().toISOString(),
      current: state.current,
      dirty: state.dirty,
      data: state.data,
    }));
  } catch (e) {
    console.warn('Draft could not be kept in this browser', e);
  }
}

function saveDraft() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(saveDraftNow, 300);
}

function loadDraft() {
  try {
    const raw = storage()?.getItem(DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    return d && typeof d === 'object' && d.data ? d : null;
  } catch {
    return null;
  }
}

function wipeDraft() {
  clearTimeout(draftTimer);
  draftTimer = null;
  try { storage()?.removeItem(DRAFT_KEY); } catch { /* nothing to do */ }
}

function restoreDraft(d) {
  state.data = normaliseData(d.data);
  state.current = SCHEMA.some(s => s.id === d.current) ? d.current : 'me';
  state.dirty = !!d.dirty;
}

/** Ask before replacing a draft that has changes not yet saved to a file. */
function okToReplaceDraft() {
  const d = loadDraft();
  if (!d || !d.dirty) return true;
  return confirm('Your draft in this browser has changes that are not saved to a file yet. They will be replaced. Continue?');
}

function renderResume() {
  const box = $('resume');
  const d = loadDraft();
  $('btn-new').classList.toggle('primary', !d); // with a draft, "Continue" is the main action
  if (!d) { box.hidden = true; box.replaceChildren(); return; }
  const name = d.data?.me?.fullName;
  const when = d.updatedAt ? new Date(d.updatedAt).toLocaleString() : '';
  box.replaceChildren(
    h('div', { class: 'resume-text' },
      h('strong', {}, name ? `Welcome back. Your draft for ${name} is saved in this browser.` : 'You have a draft saved in this browser.'),
      h('small', {}, (when ? `Last edited ${when}. ` : '') +
        (d.dirty ? 'Some changes are not saved to a file yet.' : 'Everything is also saved in a file.')),
    ),
    h('div', { class: 'resume-actions' },
      h('button', { type: 'button', class: 'btn primary', onclick: () => { restoreDraft(d); showEditor(); } }, 'Continue'),
      h('button', { type: 'button', class: 'btn danger', onclick: openWipeDialog }, 'Wipe from this browser'),
    ),
  );
  box.hidden = false;
}

/* ------------------------------------------------------------------ *
 * Rendering
 * ------------------------------------------------------------------ */

function showHome() {
  $('home').hidden = false;
  $('editor').hidden = true;
  $('actions').hidden = true;
  renderResume();
}

function showEditor() {
  $('home').hidden = true;
  $('editor').hidden = false;
  $('actions').hidden = false;
  renderNav();
  renderPanel();
}

function sectionCount(s) {
  const v = state.data[s.id];
  if (s.repeat) return v.length;
  return Object.values(v).filter(x => String(x || '').trim()).length;
}

function renderNav() {
  const nav = $('section-nav');
  nav.replaceChildren(...SCHEMA.map(s => {
    const n = sectionCount(s);
    return h('button', {
      type: 'button',
      class: 'nav-item' + (s.id === state.current ? ' active' : ''),
      'aria-current': s.id === state.current ? 'page' : null,
      onclick: () => go(s.id),
    },
      h('span', { class: 'nav-icon', 'aria-hidden': 'true' }, s.icon),
      h('span', { class: 'nav-label' }, s.title),
      n ? h('span', { class: 'nav-count' }, n) : null,
    );
  }));
  $('dirty-note').hidden = !state.dirty;
}

function renderField(f, obj, onChange) {
  const id = 'f-' + Math.random().toString(36).slice(2);
  const val = obj[f.k] ?? '';
  const type = typeof f.type === 'function' ? f.type(obj) : f.type;
  let input;
  const update = e => { obj[f.k] = e.target.value; onChange(); };
  if (type === 'textarea') {
    input = h('textarea', { id, rows: f.rows || 4, oninput: update });
    input.value = val;
  } else if (type === 'select') {
    input = h('select', { id, onchange: update },
      f.options.map(o => h('option', { value: o }, o || '— choose —')));
    input.value = val;
  } else {
    input = h('input', {
      id, type: type || 'text', value: val, oninput: update,
      autocomplete: 'off',
      ...(type === 'number' ? { min: 0, max: 100, step: 'any', inputmode: 'decimal' } : {}),
    });
  }
  return h('div', { class: 'field' + (type === 'textarea' || typeof f.type === 'function' ? ' wide' : '') },
    h('label', { for: id }, f.label), input);
}

function renderPanel() {
  const s = SCHEMA.find(x => x.id === state.current);
  const panel = $('panel');
  const checkBox = h('div', { class: 'check', role: 'status' });

  const changed = () => {
    markDirty();
    if (s.check) s.check(state.data[s.id], checkBox);
  };

  const body = [];
  if (s.id === 'contacts') body.push(contactsToolbar());
  if (s.repeat) {
    const list = state.data[s.id];
    list.forEach((item, i) => {
      const titleOf = () => item[s.fields[0].k] || `${cap(s.itemName)} ${i + 1}`;
      const legend = h('legend', {}, titleOf());
      body.push(h('fieldset', { class: 'card' },
        legend,
        h('div', { class: 'grid' }, s.fields.map(f => renderField(f, item, () => {
          changed();
          if (f === s.fields[0]) legend.textContent = titleOf();
        }))),
        h('div', { class: 'card-actions' },
          s.addButtons ? h('button', {
            type: 'button', class: 'btn small ghost',
            onclick: () => { item.kind = item.kind === 'short' ? 'long' : 'short'; markDirty(); renderPanel(); },
          }, item.kind === 'short' ? '↕ Make it a bigger box' : '↕ Make it one line') : null,
          i > 0 ? h('button', { type: 'button', class: 'btn small ghost', onclick: () => { move(list, i, -1); } }, '↑ Move up') : null,
          h('button', {
            type: 'button', class: 'btn small danger',
            onclick: () => {
              if (confirm(`Remove this ${s.itemName}?`)) { list.splice(i, 1); markDirty(); renderPanel(); renderNav(); }
            },
          }, 'Remove'),
        ),
      ));
    });
    const addItem = extra => { list.push({ ...extra }); markDirty(); renderPanel(); renderNav(); focusLastCard(); };
    if (s.addButtons) {
      body.push(h('div', { class: 'add-row' }, s.addButtons.map(b =>
        h('button', { type: 'button', class: 'btn add', onclick: () => addItem({ kind: b.kind }) },
          b.label, h('small', {}, b.hint)))));
    } else {
      body.push(h('button', { type: 'button', class: 'btn add', onclick: () => addItem() }, `+ Add ${s.itemName}`));
    }
  } else {
    body.push(h('div', { class: 'card' }, h('div', { class: 'grid' },
      s.fields.map(f => renderField(f, state.data[s.id], changed)))));
  }

  const idx = SCHEMA.indexOf(s);
  const prev = SCHEMA[idx - 1], next = SCHEMA[idx + 1];
  panel.replaceChildren(
    h('h1', {}, h('span', { 'aria-hidden': 'true' }, s.icon + ' '), s.title),
    h('p', { class: 'intro' }, s.intro),
    checkBox,
    ...body,
    h('div', { class: 'pager' },
      prev ? h('button', { type: 'button', class: 'btn ghost', onclick: () => go(prev.id) }, '← ' + prev.title) : h('span'),
      next ? h('button', { type: 'button', class: 'btn', onclick: () => go(next.id) }, next.title + ' →')
           : h('button', { type: 'button', class: 'btn primary', onclick: openSaveDialog }, 'Save file'),
    ),
  );
  if (s.check) s.check(state.data[s.id], checkBox);
}

function go(id) { state.current = id; renderNav(); renderPanel(); saveDraft(); window.scrollTo(0, 0); }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function move(list, i, d) { [list[i + d], list[i]] = [list[i], list[i + d]]; markDirty(); renderPanel(); }
function focusLastCard() {
  const cards = $('panel').querySelectorAll('fieldset.card');
  const last = cards[cards.length - 1];
  if (last) { last.scrollIntoView({ behavior: 'smooth', block: 'start' }); last.querySelector('input,select,textarea')?.focus({ preventScroll: true }); }
}

function markDirty() {
  if (!state.dirty) { state.dirty = true; $('dirty-note').hidden = false; }
  saveDraft();
}

function checkWasiyyah(list, box) {
  const msgs = [];
  const total = list.reduce((sum, b) => sum + (parseFloat(b.percent) || 0), 0);
  if (total > 100 / 3 + 0.001) msgs.push(`Your bequests add up to ${round(total)}% of the estate. A wasiyyah is limited to one third (33.3%) unless the heirs agree to more.`);
  else if (total > 0) msgs.push(`Bequests total ${round(total)}% of the estate (limit 33.3%).`);
  if (list.some(b => b.isHeir === 'Yes')) msgs.push('One or more bequests go to an heir. A bequest to an heir generally needs the consent of the other heirs. Please check with a scholar.');
  box.replaceChildren(...msgs.map(m => h('p', {}, m)));
  box.className = 'check' + (msgs.length ? (total > 100 / 3 + 0.001 || list.some(b => b.isHeir === 'Yes') ? ' warn' : ' ok') : '');
}
function round(n) { return Math.round(n * 10) / 10; }

/* ------------------------------------------------------------------ *
 * Importing contacts (all on-device; nothing is uploaded)
 *   1. Contact Picker API (Chrome on Android): user picks specific contacts.
 *   2. vCard (.vcf) file: exported from iPhone, Android or Google Contacts.
 * ------------------------------------------------------------------ */

function contactPickerSupported() {
  return 'contacts' in navigator && 'ContactsManager' in window && typeof navigator.contacts.select === 'function';
}

function contactsToolbar() {
  return h('div', { class: 'import-bar' },
    h('div', { class: 'import-buttons' },
      contactPickerSupported()
        ? h('button', { type: 'button', class: 'btn', onclick: pickFromPhone }, '📱 Pick from my phone contacts')
        : null,
      h('button', { type: 'button', class: 'btn', onclick: () => $('vcf-input').click() }, '📇 Import from contacts file & choose who to add'),
    ),
    h('p', { class: 'import-note' },
      '✅ You choose. After you pick a contacts file (.vcf), you will see everyone in it and can tick only the people you want. ',
      h('strong', {}, 'Nobody is added until you confirm.')),
    h('details', { class: 'import-help' },
      h('summary', {}, 'How do I get a contacts file?'),
      h('ul', {},
        h('li', {}, h('strong', {}, 'iPhone: '), 'open Contacts, touch and hold a contact (or select several in a list), choose “Share” or “Export”, then “Save to Files”.'),
        h('li', {}, h('strong', {}, 'Android: '), 'open Contacts → Settings (or Fix & manage) → Export to file. This creates a .vcf file.'),
        h('li', {}, h('strong', {}, 'Google Contacts (computer): '), 'contacts.google.com → Export → vCard.'),
      ),
      h('p', { class: 'muted' }, 'The file is read inside your browser only. You choose which people to add, and nothing is uploaded.'),
    ),
  );
}

async function pickFromPhone() {
  try {
    const available = await navigator.contacts.getProperties();
    const props = ['name', 'tel', 'email', 'address'].filter(p => available.includes(p));
    const picked = await navigator.contacts.select(props, { multiple: true });
    if (!picked || !picked.length) return;
    addContacts(picked.map(c => ({
      name: (c.name || [])[0] || '',
      phone: (c.tel || []).join(', '),
      email: (c.email || []).join(', '),
      address: (c.address || []).map(formatPickerAddress).filter(Boolean).join('\n'),
    })));
  } catch (ex) {
    console.error(ex);
    toast('Your phone contacts could not be opened. Try importing a contacts file instead.');
  }
}

function formatPickerAddress(a) {
  if (!a) return '';
  return [...(a.addressLine || []), a.city, a.region, a.postalCode, a.country]
    .map(x => String(x || '').trim()).filter(Boolean).join(', ');
}

/** Add people to "People to inform", skipping anyone already listed. */
function addContacts(people) {
  const list = state.data.contacts;
  const key = p => (String(p.name || '').trim().toLowerCase()) + '|' + String(p.phone || '').replace(/\D/g, '').slice(-9);
  const existing = new Set(list.map(key));
  let added = 0, skipped = 0;
  for (const p of people) {
    if (!p.name && !p.phone && !p.email) continue;
    if (existing.has(key(p))) { skipped++; continue; }
    existing.add(key(p));
    list.push({ name: p.name || '', phone: p.phone || '', email: p.email || '', address: p.address || '' });
    added++;
  }
  markDirty();
  renderPanel();
  renderNav();
  toast(added
    ? `Added ${added} ${added === 1 ? 'person' : 'people'}${skipped ? ` (${skipped} already listed)` : ''}. Now set a relationship and role for each.`
    : 'Those people are already in your list.');
}

/* ---- vCard parsing ---- */

function decodeQuotedPrintable(s, charset) {
  const bytes = [];
  const str = s.replace(/=\r?\n/g, '');
  for (let i = 0; i < str.length; i++) {
    if (str[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(str.substr(i + 1, 2))) { bytes.push(parseInt(str.substr(i + 1, 2), 16)); i += 2; }
    else bytes.push(str.charCodeAt(i) & 0xff);
  }
  try { return new TextDecoder(charset || 'utf-8').decode(new Uint8Array(bytes)); }
  catch { return new TextDecoder().decode(new Uint8Array(bytes)); }
}

function vcfUnescape(s) {
  return s.replace(/\\n/gi, '\n').replace(/\\([,;:\\])/g, '$1');
}

/** Split on a separator that is not escaped with a backslash. */
function vcfSplit(s, sep) {
  const out = []; let cur = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && i + 1 < s.length) { cur += s[i] + s[i + 1]; i++; }
    else if (s[i] === sep) { out.push(cur); cur = ''; }
    else cur += s[i];
  }
  out.push(cur);
  return out;
}

function parseVCards(text) {
  // Unfold: a line starting with space/tab continues the previous one.
  // vCard 2.1 quoted-printable values continue when a line ends with "=".
  const raw = text.replace(/\r\n?/g, '\n').split('\n');
  const lines = [];
  for (const line of raw) {
    if (/^[ \t]/.test(line) && lines.length) lines[lines.length - 1] += line.slice(1);
    else if (lines.length && /ENCODING=QUOTED-PRINTABLE/i.test(lines[lines.length - 1]) && lines[lines.length - 1].endsWith('=')) lines[lines.length - 1] = lines[lines.length - 1].slice(0, -1) + line;
    else lines.push(line);
  }

  const cards = [];
  let cur = null;
  for (const line of lines) {
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const left = line.slice(0, colon);
    let value = line.slice(colon + 1);
    const [nameWithGroup, ...params] = left.split(';');
    const prop = nameWithGroup.split('.').pop().toUpperCase();
    if (prop === 'BEGIN' && /vcard/i.test(value)) { cur = { fn: '', n: '', tel: [], email: [], adr: [] }; continue; }
    if (prop === 'END' && /vcard/i.test(value)) { if (cur) cards.push(cur); cur = null; continue; }
    if (!cur) continue;
    const paramStr = params.join(';');
    if (/ENCODING=QUOTED-PRINTABLE/i.test(paramStr)) {
      const cs = (paramStr.match(/CHARSET=([^;:]+)/i) || [])[1];
      value = decodeQuotedPrintable(value, cs);
    }
    switch (prop) {
      case 'FN': cur.fn = vcfUnescape(value).trim(); break;
      case 'N': {
        const [family, given, middle, prefix, suffix] = vcfSplit(value, ';').map(vcfUnescape);
        cur.n = [prefix, given, middle, family, suffix].map(x => (x || '').trim()).filter(Boolean).join(' ');
        break;
      }
      case 'TEL': if (value.trim()) cur.tel.push(vcfUnescape(value).replace(/^tel:/i, '').trim()); break;
      case 'EMAIL': if (value.trim()) cur.email.push(vcfUnescape(value).trim()); break;
      case 'ADR': {
        const parts = vcfSplit(value, ';').map(x => vcfUnescape(x).replace(/\n/g, ', ').trim()).filter(Boolean);
        if (parts.length) cur.adr.push(parts.join(', '));
        break;
      }
    }
  }
  return cards
    .map(c => ({
      name: c.fn || c.n,
      phone: [...new Set(c.tel)].join(', '),
      email: [...new Set(c.email)].join(', '),
      address: c.adr.join('\n'),
    }))
    .filter(c => c.name || c.phone || c.email);
}

/* ---- choose which imported contacts to add ---- */

let importCandidates = [];

async function onVcfPicked(e) {
  const files = [...e.target.files];
  e.target.value = '';
  if (!files.length) return;
  let people = [];
  for (const f of files) {
    if (f.size > 25 * 1024 * 1024) { alert(`“${f.name}” is too large.`); continue; }
    people = people.concat(parseVCards(await f.text()));
  }
  if (!people.length) { alert('No contacts were found in that file. Please choose a .vcf (vCard) file.'); return; }
  people.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  importCandidates = people.map(p => ({ ...p, checked: people.length <= 5 }));
  $('contacts-search').value = '';
  renderContactChoices();
  $('dlg-contacts').showModal();
  $('contacts-search').focus();
}

function renderContactChoices() {
  const q = $('contacts-search').value.trim().toLowerCase();
  const shown = importCandidates.filter(p => !q || [p.name, p.phone, p.email].join(' ').toLowerCase().includes(q));
  $('contacts-list').replaceChildren(...(shown.length ? shown.map(p =>
    h('label', { class: 'contact-row' },
      h('input', { type: 'checkbox', checked: p.checked, onchange: ev => { p.checked = ev.target.checked; updateContactCount(); } }),
      h('span', {},
        h('strong', {}, p.name || '(no name)'),
        h('small', {}, [p.phone, p.email].filter(Boolean).join(' · ') || 'No phone or email'),
      ),
    )) : [h('p', { class: 'muted' }, 'No contacts match your search.')]));
  $('contacts-list').shownItems = shown;
  updateContactCount();
}

function updateContactCount() {
  const n = importCandidates.filter(p => p.checked).length;
  $('contacts-summary').textContent = `Found ${importCandidates.length} ${importCandidates.length === 1 ? 'contact' : 'contacts'}. Tick only the people you want to add. Nobody is added until you click “Add”.`;
  $('contacts-add').textContent = n ? `Add ${n} ${n === 1 ? 'person' : 'people'}` : 'Add selected';
  $('contacts-add').disabled = !n;
}

/* ------------------------------------------------------------------ *
 * Crypto (Web Crypto API)
 * ------------------------------------------------------------------ */

const KDF_ITERATIONS = 600000;
const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromB64(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function deriveKey(passphrase, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function encryptData(data, passphrase) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, KDF_ITERATIONS);
  const payload = { savedAt: new Date().toISOString(), data };
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(payload))));
  return {
    app: 'Amanah',
    version: 1,
    encrypted: true,
    notice: 'This file is protected with a passphrase. Open it with the Amanah website and the passphrase given to you by its owner.',
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: KDF_ITERATIONS, salt: toB64(salt) },
    cipher: { name: 'AES-GCM', iv: toB64(iv) },
    data: toB64(ct),
  };
}

function plainFile(data) {
  return {
    app: 'Amanah',
    version: 1,
    encrypted: false,
    notice: 'This file is NOT protected. Open it with the Amanah website to read it in a friendly layout.',
    savedAt: new Date().toISOString(),
    data,
  };
}

function isEncrypted(file) { return file.encrypted !== false; }

async function decryptFile(file, passphrase) {
  if (!file || file.app !== 'Amanah' || !file.kdf || !file.cipher || !file.data) throw new Error('format');
  const key = await deriveKey(passphrase, fromB64(file.kdf.salt), file.kdf.iterations);
  let pt;
  try {
    pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(file.cipher.iv) }, key, fromB64(file.data));
  } catch {
    throw new Error('passphrase');
  }
  return JSON.parse(dec.decode(pt));
}

/* ------------------------------------------------------------------ *
 * Save
 * ------------------------------------------------------------------ */

function saveMode() { return document.querySelector('input[name="protect"]:checked').value; }

function updateSaveMode() {
  const enc = saveMode() === 'encrypt';
  $('pass-area').hidden = !enc;
  $('plain-warning').hidden = enc;
  $('save-error').textContent = '';
}

function openSaveDialog() {
  updateSaveMode();
  $('save-pass').value = '';
  $('save-pass2').value = '';
  $('save-error').textContent = '';
  $('save-pass').type = 'password';
  $('save-pass2').type = 'password';
  $('btn-toggle-pass').textContent = 'Show';
  updateStrength();
  $('dlg-save').showModal();
  if (saveMode() === 'encrypt') $('save-pass').focus();
}

function updateStrength() {
  const p = $('save-pass').value;
  const el = $('strength');
  let label = '', cls = '';
  if (!p) { label = 'At least 12 characters. A few random words works well.'; }
  else if (p.length < 12) { label = 'Too short'; cls = 'bad'; }
  else if (p.length < 16 || new Set(p).size < 8) { label = 'OK, but longer is safer'; cls = 'ok'; }
  else { label = 'Strong'; cls = 'good'; }
  el.textContent = label;
  el.className = 'strength ' + cls;
}

function generatePassphrase() {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'; // no ambiguous chars (l, 1, o, 0, i)
  const groups = [];
  for (let g = 0; g < 5; g++) {
    let s = '';
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    for (const b of bytes) {
      if (b < 248) s += alphabet[b % 31]; // 248 = 31*8, avoids modulo bias
      if (s.length === 4) break;
    }
    groups.push(s.padEnd(4, alphabet[0]));
  }
  return groups.join('-');
}

async function doSave(e) {
  e.preventDefault();
  const encrypt = saveMode() === 'encrypt';
  const p1 = $('save-pass').value, p2 = $('save-pass2').value;
  const err = $('save-error');
  if (encrypt && p1.length < 12) { err.textContent = 'Please use at least 12 characters.'; return; }
  if (encrypt && p1 !== p2) { err.textContent = 'The two passphrases do not match.'; return; }
  const btn = $('btn-do-save');
  btn.disabled = true; btn.textContent = encrypt ? 'Encrypting…' : 'Saving…';
  try {
    const file = encrypt ? await encryptData(state.data, p1) : plainFile(state.data);
    const blob = new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' });
    const name = (state.data.me.fullName || 'my').trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'my';
    const date = new Date().toISOString().slice(0, 10);
    const a = h('a', { href: URL.createObjectURL(blob), download: `${name}-amanah-${date}.amanah` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    state.dirty = false;
    saveDraftNow();
    if (!$('editor').hidden) renderNav();
    const wipeAfter = state.wipeAfterSave;
    $('dlg-save').close();
    if (wipeAfter) { doWipe(); return; }
    $('save-pass').value = $('save-pass2').value = '';
    toast(encrypt
      ? 'Protected file downloaded. Now store it somewhere safe, such as Google Drive or Dropbox.'
      : 'File downloaded (not protected). Store it somewhere only trusted people can see.');
  } catch (ex) {
    console.error(ex);
    err.textContent = 'Something went wrong while saving. Please try again.';
  } finally {
    btn.disabled = false; btn.textContent = 'Save file';
  }
}

/* ------------------------------------------------------------------ *
 * Open
 * ------------------------------------------------------------------ */

function onFilePicked(e) {
  const f = e.target.files[0];
  e.target.value = '';
  if (f) openFile(f);
}

/** Load a .amanah file (from the picker or drag-and-drop) for editing. */
async function openFile(f) {
  if (f.size > 20 * 1024 * 1024) { alert('That file is too large to be an Amanah file.'); return; }
  let parsed;
  try { parsed = JSON.parse(await f.text()); } catch { parsed = null; }
  if (!parsed || parsed.app !== 'Amanah') { alert('“' + f.name + '” does not look like an Amanah file.'); return; }
  // Ask only after a file is chosen, so the browser never blocks the file picker.
  if (state.data) saveDraftNow();
  if (!okToReplaceDraft()) return;
  if (!isEncrypted(parsed)) { loadPayload(parsed); return; }
  state.pendingFile = parsed;
  $('open-filename').textContent = f.name;
  $('open-pass').value = '';
  $('open-error').textContent = '';
  $('dlg-open').showModal();
  $('open-pass').focus();
}

async function doOpen(e) {
  e.preventDefault();
  const btn = $('btn-do-open');
  btn.disabled = true; btn.textContent = 'Unlocking…';
  try {
    const payload = await decryptFile(state.pendingFile, $('open-pass').value);
    state.pendingFile = null;
    $('open-pass').value = '';
    $('dlg-open').close();
    loadPayload(payload);
  } catch (ex) {
    $('open-error').textContent = ex.message === 'passphrase'
      ? 'That passphrase is not correct.'
      : 'This file could not be read.';
  } finally {
    btn.disabled = false; btn.textContent = 'Unlock';
  }
}

function loadPayload(payload) {
  state.data = normaliseData(payload.data);
  state.current = 'me';
  state.dirty = false;
  saveDraftNow();
  showEditor();
  if (payload.savedAt) toast('Opened. Last saved ' + new Date(payload.savedAt).toLocaleString() + '.');
}

/* ------------------------------------------------------------------ *
 * Print / PDF
 * ------------------------------------------------------------------ */

const FIRST_STEPS = [
  'Say “Inna lillahi wa inna ilayhi raji‘un” and make du’a for the deceased.',
  'Gently close the eyes and mouth, straighten the limbs, and cover the body.',
  'Contact the people marked “Call first” and the imam / masjid listed below.',
  'Obtain the medical certificate and register the death as required locally.',
  'Arrange ghusl, kafan and the janazah prayer, and bury as soon as is reasonably possible.',
  'From the estate, pay funeral costs and then all debts before anything else.',
  'Carry out the wasiyyah (up to one third), then divide the rest according to fara’id.',
];

function buildPrintView() {
  const d = state.data;
  const pv = $('print-view');
  const has = v => String(v ?? '').trim() !== '';

  const parts = [
    h('h1', {}, 'Final wishes of ' + (d.me.fullName || '—')),
    h('p', { class: 'pv-meta' }, 'Printed ' + new Date().toLocaleDateString() + ' · This copy is not encrypted. Keep it safe.'),
    h('h2', {}, 'First steps for my family'),
    h('ol', {}, FIRST_STEPS.map(s => h('li', {}, s))),
  ];

  for (const s of SCHEMA) {
    const v = d[s.id];
    if (s.repeat) {
      const items = v.filter(item => s.fields.some(f => has(item[f.k])));
      if (!items.length) continue;
      parts.push(h('h2', {}, s.id === 'other' ? 'Other information' : s.title));
      if (s.id === 'other') {
        items.forEach(item => parts.push(h('div', { class: 'pv-item' },
          has(item.title) ? h('h3', {}, item.title) : null,
          has(item.value) ? h('p', { class: 'pv-text' }, item.value) : null)));
        continue;
      }
      items.forEach(item => parts.push(h('div', { class: 'pv-item' },
        h('dl', {}, s.fields.filter(f => has(item[f.k])).map(f => [h('dt', {}, f.label), h('dd', {}, item[f.k])])))));
    } else {
      const fields = s.fields.filter(f => has(v[f.k]));
      if (!fields.length) continue;
      parts.push(h('h2', {}, s.title));
      parts.push(h('dl', {}, fields.map(f => [h('dt', {}, f.label), h('dd', {}, v[f.k])])));
    }
  }
  parts.push(h('p', { class: 'pv-meta' }, 'This document records personal wishes. It is not in itself a legally valid will.'));
  pv.replaceChildren(...parts);
}

/* ------------------------------------------------------------------ *
 * Misc UI
 * ------------------------------------------------------------------ */

function toast(msg) {
  const t = h('div', { class: 'toast', role: 'status' }, msg);
  document.body.append(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 5000);
}

/** Back to the home page. The draft stays in this browser. */
function closeDocument() {
  saveDraftNow();
  state.data = null;
  state.dirty = false;
  $('panel').replaceChildren();
  $('print-view').replaceChildren();
  showHome();
}

function openWipeDialog() {
  // Make sure the latest draft is loaded so "Save file, then wipe" has data to save.
  if (!state.data) {
    const d = loadDraft();
    if (d) restoreDraft(d);
  } else {
    saveDraftNow();
  }
  const dirty = state.dirty;
  $('wipe-status').textContent = dirty
    ? 'Some of your changes are NOT saved to a file yet. If you wipe now, they will be gone for good.'
    : 'Everything is already saved in a file, so wiping is safe as long as you still have that file.';
  $('wipe-status').parentElement.className = 'check ' + (dirty ? 'warn' : 'ok');
  $('dlg-wipe').showModal();
}

function doWipe() {
  wipeDraft();
  state.data = null;
  state.dirty = false;
  state.wipeAfterSave = false;
  $('panel').replaceChildren();
  $('print-view').replaceChildren();
  showHome();
  toast('Wiped. Nothing is left in this browser.');
}

/* ------------------------------------------------------------------ *
 * Wire up
 * ------------------------------------------------------------------ */

$('btn-new').addEventListener('click', () => {
  if (!okToReplaceDraft()) return;
  state.data = emptyData();
  state.current = 'me';
  state.dirty = false;
  saveDraftNow();
  showEditor();
});
$('btn-open').addEventListener('click', () => $('file-input').click());
$('btn-open-top').addEventListener('click', () => $('file-input').click());

// Drag and drop a file anywhere on the page to open it.
window.addEventListener('dragover', e => {
  if (![...e.dataTransfer.types].includes('Files')) return;
  e.preventDefault();
  document.body.classList.add('dropping');
});
window.addEventListener('dragleave', e => {
  if (!e.relatedTarget) document.body.classList.remove('dropping');
});
window.addEventListener('drop', e => {
  e.preventDefault();
  document.body.classList.remove('dropping');
  const f = e.dataTransfer.files[0];
  if (f) openFile(f);
});
$('btn-wipe').addEventListener('click', openWipeDialog);
$('vcf-input').addEventListener('change', onVcfPicked);
$('contacts-search').addEventListener('input', renderContactChoices);
$('contacts-search').addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
$('contacts-all').addEventListener('click', () => { ($('contacts-list').shownItems || []).forEach(p => { p.checked = true; }); renderContactChoices(); });
$('contacts-none').addEventListener('click', () => { importCandidates.forEach(p => { p.checked = false; }); renderContactChoices(); });
$('form-contacts').addEventListener('submit', e => {
  e.preventDefault();
  const chosen = importCandidates.filter(p => p.checked);
  $('dlg-contacts').close();
  importCandidates = [];
  if (chosen.length) addContacts(chosen);
});
$('dlg-contacts').addEventListener('close', () => { importCandidates = []; $('contacts-list').replaceChildren(); });
$('dlg-wipe').addEventListener('close', () => {
  const v = $('dlg-wipe').returnValue;
  $('dlg-wipe').returnValue = '';
  if (v === 'wipe') doWipe();
  else if (v === 'save-then-wipe') { state.wipeAfterSave = true; openSaveDialog(); }
  else if ($('editor').hidden) { state.data = null; state.dirty = false; } // cancelled from home
});
$('dlg-save').addEventListener('close', () => {
  if (state.wipeAfterSave) {        // save was cancelled
    state.wipeAfterSave = false;
    if ($('editor').hidden) { state.data = null; state.dirty = false; }
  }
});
window.addEventListener('pagehide', saveDraftNow);
$('file-input').addEventListener('change', onFilePicked);
$('btn-save').addEventListener('click', openSaveDialog);
$('btn-close').addEventListener('click', closeDocument);
$('btn-print').addEventListener('click', () => $('dlg-print').showModal());
$('dlg-print').addEventListener('close', () => {
  if ($('dlg-print').returnValue === 'print') { buildPrintView(); setTimeout(() => window.print(), 50); }
});
window.addEventListener('afterprint', () => $('print-view').replaceChildren());

$('form-save').addEventListener('submit', doSave);
$('form-open').addEventListener('submit', doOpen);
document.querySelectorAll('[data-close]').forEach(b =>
  b.addEventListener('click', () => b.closest('dialog').close()));
$('save-pass').addEventListener('input', updateStrength);
document.querySelectorAll('input[name="protect"]').forEach(r => r.addEventListener('change', updateSaveMode));
$('btn-toggle-pass').addEventListener('click', () => {
  const show = $('save-pass').type === 'password';
  $('save-pass').type = $('save-pass2').type = show ? 'text' : 'password';
  $('btn-toggle-pass').textContent = show ? 'Hide' : 'Show';
});
$('btn-generate').addEventListener('click', () => {
  const p = generatePassphrase();
  $('save-pass').value = $('save-pass2').value = p;
  $('save-pass').type = $('save-pass2').type = 'text';
  $('btn-toggle-pass').textContent = 'Hide';
  updateStrength();
  $('save-error').textContent = 'Write this passphrase down now and keep it safe.';
});

renderResume();

if (!window.crypto?.subtle) {
  document.querySelector('.assurance').textContent =
    '⚠️ This browser cannot encrypt securely. Please open this page over https:// in an up-to-date browser.';
  $('btn-new').disabled = $('btn-open').disabled = $('btn-open-top').disabled = true;
}
