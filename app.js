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

/*
 * The whole app is one function so that a saved file can contain a copy of it
 * (amanahApp.toString()). It runs in two places:
 *   - on the website, and
 *   - inside a saved .amanah.html file, where EMBEDDED holds that file's data.
 */
function amanahApp() {
'use strict';

const EMBEDDED = document.getElementById('amanah-data');
// The page as written, before anything changes it: this goes into saved files.
const APP_MARKUP = [...document.querySelectorAll('#app, #print-view, body > dialog, #vcf-input')].map(el => el.outerHTML).join('\n');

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
    id: 'family', title: 'My family and heirs', icon: '👪', repeat: true, itemName: 'relative',
    intro: 'Your husband or wife, children, parents, brothers and sisters, including anyone you are not in touch with. Whoever works out the inheritance (fara’id) will need this. It does not decide the shares: ask a scholar for that.',
    fields: [
      { k: 'name', label: 'Name' },
      { k: 'relation', label: 'Relation to me', type: 'select', options: ['', 'Husband', 'Wife', 'Son', 'Daughter', 'Father', 'Mother', 'Brother', 'Sister', 'Half-brother', 'Half-sister', 'Grandson', 'Granddaughter', 'Grandfather', 'Grandmother', 'Other'] },
      { k: 'living', label: 'Still living?', type: 'select', options: ['', 'Yes', 'No', 'Not sure'] },
      { k: 'dob', label: 'Date of birth', type: 'date' },
      { k: 'contact', label: 'Phone or address' },
      { k: 'notes', label: 'Notes (under 18, needs care, adopted or step-family, where the certificates are)', type: 'textarea', rows: 2 },
    ],
  },
  {
    id: 'illness', title: 'If I am seriously ill', icon: '🏥',
    intro: 'For a time when you are alive but cannot speak for yourself. This is not a legal document. In many countries these decisions need their own signed papers, so say below where yours are kept.',
    fields: [
      { k: 'speaker', label: 'Who should speak for me? (name and phone)' },
      { k: 'backup', label: 'And if they cannot be reached?' },
      { k: 'papers', label: 'Power of attorney, living will or similar: do I have one, and where is it?', type: 'textarea', rows: 2 },
      { k: 'treatment', label: 'My wishes about treatment', type: 'textarea' },
      { k: 'scholar', label: 'Scholar or imam to consult about difficult decisions' },
      { k: 'care', label: 'Where and by whom I would like to be cared for', type: 'textarea', rows: 2 },
      { k: 'comfort', label: 'What would comfort me (Qur’an, visitors, food, prayer)', type: 'textarea', rows: 2 },
      { k: 'dependants', label: 'Who depends on me and needs looking after meanwhile?', type: 'textarea', rows: 2 },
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
    id: 'held', title: 'Held for others', icon: '📦', repeat: true, itemName: 'item',
    intro: 'Things in your care that belong to someone else: money, jewellery, documents, keys, borrowed items, masjid or charity funds. They are not part of your estate and should go back to their owners.',
    fields: [
      { k: 'what', label: 'What is it?' },
      { k: 'owner', label: 'Who does it belong to?' },
      { k: 'contact', label: 'Their contact details' },
      { k: 'where', label: 'Where is it kept?' },
      { k: 'notes', label: 'Notes (amount, proof, when to return it)', type: 'textarea', rows: 2 },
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
    id: 'work', title: 'Workplace', icon: '💼', repeat: true, itemName: 'workplace',
    intro: 'Your employer, or your own business. Families often miss money owed by an employer, such as unpaid wages, a pension or a death-in-service payment.',
    fields: [
      { k: 'employer', label: 'Employer or business name' },
      { k: 'role', label: 'My job or role' },
      { k: 'contact', label: 'Who to tell (manager or HR: name, phone, email)' },
      { k: 'reference', label: 'Employee or payroll number' },
      { k: 'benefits', label: 'Money or benefits to ask about (wages, pension, death in service, insurance)', type: 'textarea', rows: 2 },
      { k: 'returns', label: 'Things to give back (laptop, phone, keys, pass, car)', type: 'textarea', rows: 2 },
      { k: 'handover', label: 'If it is my business: who takes over, and what must be done first', type: 'textarea' },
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
  help: null,      // help page shown instead of the section, if any
  dirty: false,    // unsaved changes
  pendingFile: null,
  protect: null,   // how the file was last protected: 'encrypt', 'plain' or null (never saved)
  passphrase: null, // of the open file. Memory only: never written to the draft
  fileHandle: null, // the file on disk that Save updates, where the browser allows it. Memory only
  fileHash: null,  // its contents when last read or written, to notice changes made elsewhere
  saved: null,     // last saved version (see Version history)
  history: [],     // versions before that one
  zone: '',        // time zone for showing last updated and last saved times, such as 'Asia/Karachi'. Empty means this device's own
  dates: {},       // when each section was last changed, in UTC: { debts: '2026-01-31T…' }
};

function emptyData() {
  const d = {};
  for (const s of SCHEMA) d[s.id] = s.repeat ? [] : {};
  return d;
}

function unknownSections(data) {
  return Object.keys(data).filter(k => k !== 'contactsFile' && k !== '__proto__' && !SCHEMA.some(s => s.id === k));
}

function normaliseData(raw) {
  const d = emptyData();
  if (!raw || typeof raw !== 'object') return d;
  for (const s of SCHEMA) {
    const v = raw[s.id];
    if (s.repeat) d[s.id] = Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];
    else d[s.id] = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  }
  // Sections added by a newer version of the app: this one cannot show them, but must never lose them.
  for (const k of unknownSections(raw)) d[k] = raw[k];
  // Optional: a contacts file (vCard) kept inside the document.
  const cf = raw.contactsFile;
  if (cf && typeof cf === 'object' && typeof cf.vcf === 'string' && cf.vcf.length) {
    d.contactsFile = {
      fileName: String(cf.fileName || 'contacts.vcf'),
      count: Number(cf.count) || 0,
      keptAt: String(cf.keptAt || ''),
      vcf: cf.vcf,
    };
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
 * It is never sent anywhere. It stays until the user clears it or clears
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
  if (!state.data || EMBEDDED) return; // inside a saved file nothing is left in the browser
  try {
    const store = storage();
    if (!store) throw new Error('storage unavailable');
    store.setItem(DRAFT_KEY, JSON.stringify({
      updatedAt: new Date().toISOString(),
      current: state.current,
      dirty: state.dirty,
      data: state.data,
      protect: state.protect,
      saved: state.saved,
      history: state.history,
      dates: state.dates,
      zone: state.zone,
    }));
    setDraftError(false);
  } catch (e) {
    console.warn('Draft could not be kept in this browser', e);
    setDraftError(true);
  }
}

/** Never fail silently: tell the user when auto-save cannot keep their work. */
function setDraftError(failed) {
  const el = $('draft-warning');
  if (failed && !state.draftError) {
    toast('⚠️ Your browser could not keep your latest changes (its storage may be full, or it is in private mode). Please use “Save file” so you don’t lose your work.');
  }
  state.draftError = failed;
  if (el) el.hidden = !failed;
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
  setHistory(d.saved, d.history, d.dates);
  state.zone = knownZone(d.zone);
  setProtection(d.protect === 'plain' || d.protect === 'encrypt' ? d.protect : null, null);
  setFile(null);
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
  const when = d.updatedAt ? showTime(d.updatedAt, {}, knownZone(d.zone)) : '';
  box.replaceChildren(
    h('div', { class: 'resume-text' },
      h('strong', {}, name ? `Welcome back. Your draft for ${name} is saved in this browser.` : 'You have a draft saved in this browser.'),
      h('small', {}, (when ? `Last edited ${when}. ` : '') +
        (d.dirty ? 'Some changes are not saved to a file yet.' : 'Everything is also saved in a file.')),
    ),
    h('div', { class: 'resume-actions' },
      h('button', { type: 'button', class: 'btn primary', onclick: () => { restoreDraft(d); showEditor(); } }, 'Continue'),
      h('button', { type: 'button', class: 'btn danger', onclick: openWipeDialog }, 'Close file'),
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
  $('zone-row').hidden = true;
  renderResume();
}

function showEditor() {
  $('reader-view').hidden = true;
  state.help = null;
  centredTab = null; // a hidden row forgets how far it was scrolled
  $('home').hidden = true;
  $('editor').hidden = false;
  $('actions').hidden = false;
  renderZone();
  renderNav();
  renderPanel();
}

/** Whether anything has been written in a list entry ("kind" is only the size of its box). */
function hasText(item) {
  return Object.entries(item).some(([k, v]) => k !== 'kind' && String(v || '').trim());
}

function sectionCount(s) {
  const v = state.data[s.id];
  if (s.repeat) return v.filter(hasText).length;
  return Object.values(v).filter(x => String(x || '').trim()).length;
}

/** A soft tick beside a section with something in it. It means "something is here", never "finished". */
function navTick(s) {
  const n = sectionCount(s);
  if (!n) return null;
  return h('span', { class: 'nav-count', role: 'img', 'aria-label': s.repeat ? `, ${n} added` : ', something added' }, s.repeat ? `✓ ${n}` : '✓');
}

/** Note that a section has just changed, and show it in the menu and on the page. */
function touch(id) {
  state.dates[id] = new Date().toISOString();
  markDirty();
  showProgress(id);
}

function showProgress(id) {
  const s = SCHEMA.find(x => x.id === id);
  const tab = $('section-nav').querySelector(`[data-section="${id}"]`);
  if (tab) {
    tab.querySelector('.nav-count')?.remove();
    tab.append(navTick(s) || '');
  }
  if (id !== state.current || state.help || !$('section-date')) return;
  const when = sectionCount(s) ? state.dates[id] : null;
  $('section-date').hidden = !when;
  $('section-date').textContent = when ? 'Last updated ' + showTime(when, { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
}

/* ---- Last updated and last saved times: always kept in UTC, and shown in the chosen time zone or else this device's own ---- */

function knownZone(zone) {
  if (!zone || typeof zone !== 'string') return '';
  try { new Intl.DateTimeFormat(undefined, { timeZone: zone }); return zone; } catch { return ''; }
}

/** A chosen zone is named beside the time, so nobody has to guess which one it is. */
function showTime(when, options = {}, zone = state.zone) {
  return new Date(when).toLocaleString(undefined, zone ? { timeZoneName: 'short', ...options, timeZone: zone } : options);
}

/** Every country and its time zones. The country names come from the browser. */
const COUNTRY_ZONES =
  'AD Europe/Andorra;AE Asia/Dubai;AF Asia/Kabul;AG America/Antigua;AI America/Anguilla;AL Europe/Tirane;AM Asia/Yerevan;AO Africa/Luanda;' +
  'AQ Antarctica/Casey Antarctica/Davis Antarctica/DumontDUrville Antarctica/Mawson Antarctica/McMurdo Antarctica/Palmer Antarctica/Rothera Antarctica/Syowa Antarctica/Troll Antarctica/Vostok;' +
  'AR America/Argentina/La_Rioja America/Argentina/Rio_Gallegos America/Argentina/Salta America/Argentina/San_Juan America/Argentina/San_Luis America/Argentina/Tucuman America/Argentina/Ushuaia America/Buenos_Aires America/Catamarca America/Cordoba America/Jujuy America/Mendoza;' +
  'AS Pacific/Pago_Pago;AT Europe/Vienna;' +
  'AU Antarctica/Macquarie Australia/Adelaide Australia/Brisbane Australia/Broken_Hill Australia/Darwin Australia/Eucla Australia/Hobart Australia/Lindeman Australia/Lord_Howe Australia/Melbourne Australia/Perth Australia/Sydney;' +
  'AW America/Aruba;AX Europe/Mariehamn;AZ Asia/Baku;BA Europe/Sarajevo;BB America/Barbados;BD Asia/Dhaka;BE Europe/Brussels;BF Africa/Ouagadougou;' +
  'BG Europe/Sofia;BH Asia/Bahrain;BI Africa/Bujumbura;BJ Africa/Porto-Novo;BL America/St_Barthelemy;BM Atlantic/Bermuda;BN Asia/Brunei;' +
  'BO America/La_Paz;BQ America/Kralendijk;' +
  'BR America/Araguaina America/Bahia America/Belem America/Boa_Vista America/Campo_Grande America/Cuiaba America/Eirunepe America/Fortaleza America/Maceio America/Manaus America/Noronha America/Porto_Velho America/Recife America/Rio_Branco America/Santarem America/Sao_Paulo;' +
  'BS America/Nassau;BT Asia/Thimphu;BW Africa/Gaborone;BY Europe/Minsk;BZ America/Belize;' +
  'CA America/Blanc-Sablon America/Cambridge_Bay America/Coral_Harbour America/Creston America/Dawson America/Dawson_Creek America/Edmonton America/Fort_Nelson America/Glace_Bay America/Goose_Bay America/Halifax America/Inuvik America/Iqaluit America/Moncton America/Rankin_Inlet America/Regina America/Resolute America/St_Johns America/Swift_Current America/Toronto America/Vancouver America/Whitehorse America/Winnipeg;' +
  'CC Indian/Cocos;CD Africa/Kinshasa Africa/Lubumbashi;CF Africa/Bangui;CG Africa/Brazzaville;CH Europe/Zurich;CI Africa/Abidjan;CK Pacific/Rarotonga;' +
  'CL America/Coyhaique America/Punta_Arenas America/Santiago Pacific/Easter;CM Africa/Douala;CN Asia/Shanghai Asia/Urumqi;CO America/Bogota;' +
  'CR America/Costa_Rica;CU America/Havana;CV Atlantic/Cape_Verde;CW America/Curacao;CX Indian/Christmas;CY Asia/Famagusta Asia/Nicosia;' +
  'CZ Europe/Prague;DE Europe/Berlin Europe/Busingen;DJ Africa/Djibouti;DK Europe/Copenhagen;DM America/Dominica;DO America/Santo_Domingo;' +
  'DZ Africa/Algiers;EC America/Guayaquil Pacific/Galapagos;EE Europe/Tallinn;EG Africa/Cairo;EH Africa/El_Aaiun;ER Africa/Asmara;' +
  'ES Africa/Ceuta Atlantic/Canary Europe/Madrid;ET Africa/Addis_Ababa;FI Europe/Helsinki;FJ Pacific/Fiji;FK Atlantic/Stanley;' +
  'FM Pacific/Kosrae Pacific/Pohnpei Pacific/Chuuk;FO Atlantic/Faroe;FR Europe/Paris;GA Africa/Libreville;GB Europe/London;GD America/Grenada;' +
  'GE Asia/Tbilisi;GF America/Cayenne;GG Europe/Guernsey;GH Africa/Accra;GI Europe/Gibraltar;' +
  'GL America/Danmarkshavn America/Godthab America/Scoresbysund America/Thule;GM Africa/Banjul;GN Africa/Conakry;GP America/Guadeloupe;' +
  'GQ Africa/Malabo;GR Europe/Athens;GS Atlantic/South_Georgia;GT America/Guatemala;GU Pacific/Guam;GW Africa/Bissau;GY America/Guyana;' +
  'HK Asia/Hong_Kong;HN America/Tegucigalpa;HR Europe/Zagreb;HT America/Port-au-Prince;HU Europe/Budapest;' +
  'ID Asia/Jakarta Asia/Jayapura Asia/Makassar Asia/Pontianak;IE Europe/Dublin;IL Asia/Jerusalem;IM Europe/Isle_of_Man;IN Asia/Kolkata;' +
  'IO Indian/Chagos;IQ Asia/Baghdad;IR Asia/Tehran;IS Atlantic/Reykjavik;IT Europe/Rome;JE Europe/Jersey;JM America/Jamaica;JO Asia/Amman;' +
  'JP Asia/Tokyo;KE Africa/Nairobi;KG Asia/Bishkek;KH Asia/Phnom_Penh;KI Pacific/Enderbury Pacific/Kiritimati Pacific/Tarawa;KM Indian/Comoro;' +
  'KN America/St_Kitts;KP Asia/Pyongyang;KR Asia/Seoul;KW Asia/Kuwait;KY America/Cayman;' +
  'KZ Asia/Almaty Asia/Aqtau Asia/Aqtobe Asia/Atyrau Asia/Oral Asia/Qostanay Asia/Qyzylorda;LA Asia/Vientiane;LB Asia/Beirut;LC America/St_Lucia;' +
  'LI Europe/Vaduz;LK Asia/Colombo;LR Africa/Monrovia;LS Africa/Maseru;LT Europe/Vilnius;LU Europe/Luxembourg;LV Europe/Riga;LY Africa/Tripoli;' +
  'MA Africa/Casablanca;MC Europe/Monaco;MD Europe/Chisinau;ME Europe/Podgorica;MF America/Marigot;MG Indian/Antananarivo;' +
  'MH Pacific/Kwajalein Pacific/Majuro;MK Europe/Skopje;ML Africa/Bamako;MM Asia/Yangon;MN Asia/Hovd Asia/Ulaanbaatar;MO Asia/Macau;MP Pacific/Saipan;' +
  'MQ America/Martinique;MR Africa/Nouakchott;MS America/Montserrat;MT Europe/Malta;MU Indian/Mauritius;MV Indian/Maldives;MW Africa/Blantyre;' +
  'MX America/Bahia_Banderas America/Cancun America/Chihuahua America/Ciudad_Juarez America/Hermosillo America/Matamoros America/Mazatlan America/Merida America/Mexico_City America/Monterrey America/Ojinaga America/Tijuana;' +
  'MY Asia/Kuala_Lumpur Asia/Kuching;MZ Africa/Maputo;NA Africa/Windhoek;NC Pacific/Noumea;NE Africa/Niamey;NF Pacific/Norfolk;NG Africa/Lagos;' +
  'NI America/Managua;NL Europe/Amsterdam;NO Europe/Oslo;NP Asia/Kathmandu;NR Pacific/Nauru;NU Pacific/Niue;NZ Pacific/Auckland Pacific/Chatham;' +
  'OM Asia/Muscat;PA America/Panama;PE America/Lima;PF Pacific/Gambier Pacific/Marquesas Pacific/Tahiti;PG Pacific/Bougainville Pacific/Port_Moresby;' +
  'PH Asia/Manila;PK Asia/Karachi;PL Europe/Warsaw;PM America/Miquelon;PN Pacific/Pitcairn;PR America/Puerto_Rico;PS Asia/Gaza Asia/Hebron;' +
  'PT Atlantic/Azores Atlantic/Madeira Europe/Lisbon;PW Pacific/Palau;PY America/Asuncion;QA Asia/Qatar;RE Indian/Reunion;RO Europe/Bucharest;' +
  'RS Europe/Belgrade;' +
  'RU Asia/Anadyr Asia/Barnaul Asia/Chita Asia/Irkutsk Asia/Kamchatka Asia/Khandyga Asia/Krasnoyarsk Asia/Magadan Asia/Novokuznetsk Asia/Novosibirsk Asia/Omsk Asia/Sakhalin Asia/Srednekolymsk Asia/Tomsk Asia/Ust-Nera Asia/Vladivostok Asia/Yakutsk Asia/Yekaterinburg Europe/Astrakhan Europe/Kaliningrad Europe/Kirov Europe/Moscow Europe/Samara Europe/Saratov Europe/Ulyanovsk Europe/Volgograd;' +
  'RW Africa/Kigali;SA Asia/Riyadh;SB Pacific/Guadalcanal;SC Indian/Mahe;SD Africa/Khartoum;SE Europe/Stockholm;SG Asia/Singapore;' +
  'SH Atlantic/St_Helena;SI Europe/Ljubljana;SJ Arctic/Longyearbyen;SK Europe/Bratislava;SL Africa/Freetown;SM Europe/San_Marino;SN Africa/Dakar;' +
  'SO Africa/Mogadishu;SR America/Paramaribo;SS Africa/Juba;ST Africa/Sao_Tome;SV America/El_Salvador;SX America/Lower_Princes;SY Asia/Damascus;' +
  'SZ Africa/Mbabane;TC America/Grand_Turk;TD Africa/Ndjamena;TF Indian/Kerguelen;TG Africa/Lome;TH Asia/Bangkok;TJ Asia/Dushanbe;TK Pacific/Fakaofo;' +
  'TL Asia/Dili;TM Asia/Ashgabat;TN Africa/Tunis;TO Pacific/Tongatapu;TR Europe/Istanbul;TT America/Port_of_Spain;TV Pacific/Funafuti;TW Asia/Taipei;' +
  'TZ Africa/Dar_es_Salaam;UA Europe/Kiev Europe/Simferopol;UG Africa/Kampala;UM Pacific/Midway Pacific/Wake;' +
  'US America/Adak America/Anchorage America/Boise America/Chicago America/Denver America/Detroit America/Indiana/Knox America/Indiana/Marengo America/Indiana/Petersburg America/Indiana/Tell_City America/Indiana/Vevay America/Indiana/Vincennes America/Indiana/Winamac America/Indianapolis America/Juneau America/Kentucky/Monticello America/Los_Angeles America/Louisville America/Menominee America/Metlakatla America/New_York America/Nome America/North_Dakota/Beulah America/North_Dakota/Center America/North_Dakota/New_Salem America/Phoenix America/Sitka America/Yakutat Pacific/Honolulu;' +
  'UY America/Montevideo;UZ Asia/Samarkand Asia/Tashkent;VA Europe/Vatican;VC America/St_Vincent;VE America/Caracas;VG America/Tortola;' +
  'VI America/St_Thomas;VN Asia/Ho_Chi_Minh;VU Pacific/Efate;WF Pacific/Wallis;WS Pacific/Apia;YE Asia/Aden;YT Indian/Mayotte;ZA Africa/Johannesburg;' +
  'ZM Africa/Lusaka;ZW Africa/Harare';

/** Other names people may type: big cities, and countries' short names. These places are listed first. */
const ZONE_WORDS = {
  'Europe/London': 'UK, Britain, England, Scotland, Wales, Northern Ireland, Birmingham, Manchester, Bradford, Leeds, Leicester, Luton, Glasgow, Edinburgh, Cardiff, Belfast, GMT, BST',
  'Asia/Karachi': 'Lahore, Islamabad, Rawalpindi, Faisalabad, Multan, Peshawar, Quetta, Sialkot, Gujranwala, Mirpur, Muzaffarabad, PKT',
  'Asia/Kolkata': 'Calcutta, Mumbai, Bombay, Delhi, New Delhi, Bangalore, Bengaluru, Hyderabad, Chennai, Madras, Ahmedabad, Surat, Lucknow, Srinagar, IST',
  'Asia/Dhaka': 'Sylhet, Chittagong, Chattogram, Khulna', 'Asia/Kabul': 'Kandahar, Herat', 'Asia/Colombo': 'Kandy',
  'Asia/Riyadh': 'KSA, Makkah, Mecca, Madinah, Medina, Jeddah, Dammam', 'Asia/Dubai': 'UAE, Emirates, Abu Dhabi, Sharjah', 'Asia/Qatar': 'Doha',
  'Asia/Kuwait': 'Kuwait City', 'Asia/Bahrain': 'Manama', 'Asia/Muscat': 'Salalah', 'Asia/Aden': 'Sanaa', 'Asia/Baghdad': 'Basra, Mosul, Najaf, Karbala, Erbil',
  'Asia/Tehran': 'Mashhad, Isfahan, Shiraz, Tabriz', 'Asia/Jerusalem': 'Al-Quds, Tel Aviv, Haifa', 'Asia/Gaza': 'Gaza City, Khan Younis', 'Asia/Hebron': 'Al-Khalil, West Bank, Ramallah, Nablus, Bethlehem',
  'Asia/Damascus': 'Aleppo, Homs', 'Asia/Beirut': 'Tripoli Lebanon, Sidon', 'Asia/Amman': 'Zarqa, Irbid', 'Europe/Istanbul': 'Turkey, Türkiye, Ankara, Izmir, Bursa, Konya, Antalya',
  'Africa/Cairo': 'Alexandria, Giza', 'Africa/Casablanca': 'Rabat, Marrakech, Marrakesh, Fes, Tangier, Agadir', 'Africa/Algiers': 'Oran, Constantine', 'Africa/Tripoli': 'Benghazi',
  'Africa/Lagos': 'Abuja, Kano, Ibadan, Kaduna', 'Africa/Nairobi': 'Mombasa', 'Africa/Mogadishu': 'Hargeisa, Somaliland, Kismayo', 'Africa/Khartoum': 'Omdurman', 'Africa/Addis_Ababa': 'Harar',
  'Africa/Johannesburg': 'Cape Town, Durban, Pretoria', 'Africa/Dar_es_Salaam': 'Zanzibar, Dodoma', 'Africa/Accra': 'Kumasi', 'Africa/Dakar': 'Touba',
  'Asia/Jakarta': 'Bandung, Surabaya, Medan, Aceh', 'Asia/Makassar': 'Bali, Denpasar, Lombok', 'Asia/Kuala_Lumpur': 'Penang, Johor Bahru, Putrajaya', 'Asia/Manila': 'Cebu, Davao, Quezon City',
  'Asia/Shanghai': 'Beijing, Guangzhou, Shenzhen', 'Asia/Ho_Chi_Minh': 'Saigon, Hanoi', 'Asia/Yangon': 'Rangoon, Burma', 'Asia/Tokyo': 'Osaka, Kyoto', 'Asia/Seoul': 'Busan', 'Asia/Almaty': 'Astana',
  'Europe/Paris': 'Marseille, Lyon, Lille, Toulouse, Strasbourg, CET', 'Europe/Berlin': 'Frankfurt, Munich, Hamburg, Cologne, Stuttgart, CET', 'Europe/Amsterdam': 'Holland, Rotterdam, The Hague, Utrecht',
  'Europe/Brussels': 'Antwerp', 'Europe/Madrid': 'Barcelona, Granada, Seville, Valencia', 'Europe/Rome': 'Milan, Naples, Turin', 'Europe/Zurich': 'Geneva, Basel, Bern', 'Europe/Stockholm': 'Gothenburg, Malmo',
  'Europe/Tirane': 'Tirana, Kosovo, Pristina, Prizren', 'Europe/Oslo': 'Bergen', 'Europe/Dublin': 'Cork, Eire', 'Europe/Moscow': 'St Petersburg, Grozny, Kazan', 'Europe/Sarajevo': 'Mostar, Srebrenica', 'Europe/Kiev': 'Kyiv, Odesa, Lviv',
  'America/New_York': 'USA, Eastern, Boston, Washington DC, Philadelphia, Atlanta, Miami, New Jersey, Virginia, Dearborn, EST, EDT', 'America/Chicago': 'USA, Central, Houston, Dallas, Austin, San Antonio, Minneapolis, Texas, CST, CDT',
  'America/Denver': 'USA, Mountain, Salt Lake City, MST, MDT', 'America/Los_Angeles': 'USA, Pacific, San Francisco, San Diego, Seattle, Las Vegas, Portland, California, PST, PDT', 'America/Phoenix': 'USA, Arizona',
  'America/Toronto': 'Ottawa, Montreal, Mississauga, Hamilton, Eastern', 'America/Vancouver': 'Victoria, Surrey, British Columbia, Pacific', 'America/Edmonton': 'Calgary, Alberta, Mountain', 'America/Winnipeg': 'Manitoba, Central',
  'America/Sao_Paulo': 'Rio de Janeiro, Brasilia', 'America/Buenos_Aires': 'Cordoba Argentina', 'America/Mexico_City': 'Guadalajara',
  'Australia/Sydney': 'Canberra, Newcastle, AEST', 'Australia/Melbourne': 'Geelong', 'Australia/Brisbane': 'Gold Coast', 'Pacific/Auckland': 'Wellington, Christchurch, Hamilton',
};
const ZONE_RENAMED = { Kiev: 'Kyiv', Godthab: 'Nuuk', DumontDUrville: 'Dumont d’Urville', Calcutta: 'Kolkata', Katmandu: 'Kathmandu', Saigon: 'Ho Chi Minh' };
const ZONES_SHOWN = 40;
let zonePlaces = null; // built the first time the list is opened

/** 'America/New_York' is New York. */
function zoneCity(zone) {
  const city = zone.split('/').pop();
  return ZONE_RENAMED[city] || city.replace(/_/g, ' ');
}

function searchable(text) {
  return ' ' + text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}+]+/gu, ' ').trim();
}

function allZonePlaces() {
  let names = null;
  try { names = new Intl.DisplayNames(undefined, { type: 'region' }); } catch { /* older browser: cities only */ }
  const places = COUNTRY_ZONES.split(';').flatMap(line => {
    const [code, ...zones] = line.split(' ');
    const country = code === 'PS' ? 'Palestine' : names?.of(code) || '';
    return zones.map(zone => ({ zone, city: zoneCity(zone), country, words: ZONE_WORDS[zone]?.split(', ') || [] }));
  }).filter(p => knownZone(p.zone));
  places.push({ zone: 'UTC', city: 'UTC', country: 'Universal time', words: ['GMT'] });
  for (const p of places) p.search = searchable([p.city, p.country, ...p.words, p.zone.replace('/', ' ')].join(' '));
  return places.sort((a, b) => (b.words.length > 0) - (a.words.length > 0) || a.city.localeCompare(b.city));
}

/** Places where every typed word begins a word in the name, best matches first. */
function findZones(typed) {
  zonePlaces ??= allZonePlaces();
  const q = searchable(typed);
  if (q === ' ') return zonePlaces;
  const rank = p => {
    const names = [p.city, p.country, ...p.words].map(searchable);
    if (names.includes(q)) return 0; // "uk" is the UK before it is Ukraine
    return names[0].startsWith(q) ? 1 : names.some(n => n.startsWith(q)) ? 2 : 3;
  };
  return zonePlaces.filter(p => q.trim().split(' ').every(w => p.search.includes(' ' + w))).map((p, i) => [rank(p), i, p])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
}

function deviceZone() {
  const own = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return 'This device’s time' + (own ? ` (${zoneCity(own)})` : '');
}

function renderZone() {
  $('zone-name').textContent = state.zone ? zoneCity(state.zone) + ' time' : deviceZone();
  $('zone-row').hidden = false;
}

function openZoneDialog() {
  $('zone-search').value = '';
  renderZoneList();
  $('dlg-zone').showModal();
  $('zone-search').focus();
}

function renderZoneList() {
  const typed = $('zone-search').value, q = searchable(typed);
  const found = findZones(typed);
  const row = (zone, title, note) => h('button', {
    type: 'button', class: 'zone-choice', 'aria-current': zone === state.zone ? 'true' : null,
    onclick: () => chooseZone(zone),
  },
    h('span', {}, h('strong', {}, title), note ? h('small', {}, note) : null),
    h('span', { class: 'zone-now' }, new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', ...(zone ? { timeZone: zone } : {}) })));
  const note = p => {
    const word = q !== ' ' && !searchable(p.city).startsWith(q) && p.words.find(w => searchable(w).startsWith(q));
    return [p.country, word ? 'also for ' + word : ''].filter(Boolean).join(' · ');
  };
  $('zone-list').replaceChildren(
    ...(q === ' ' ? [row('', deviceZone(), 'The usual choice')] : []),
    ...found.slice(0, ZONES_SHOWN).map(p => row(p.zone, p.city, note(p))));
  $('zone-list').scrollTop = 0;
  $('zone-found').textContent = !found.length ? 'Nothing found. Try the country, or a big city nearby.'
    : found.length > ZONES_SHOWN ? 'Type a city or country to find more.' : '';
}

function chooseZone(zone) {
  $('dlg-zone').close();
  if (zone === state.zone) return;
  state.zone = knownZone(zone);
  markDirty();
  renderZone();
  showProgress(state.current);
}

function renderNav() {
  const nav = $('section-nav');
  nav.replaceChildren(...SCHEMA.map(s => {
    const active = s.id === state.current && !state.help;
    return h('button', {
      type: 'button',
      class: 'nav-item' + (active ? ' active' : ''),
      'data-section': s.id,
      'aria-current': active ? 'page' : null,
      onclick: () => go(s.id),
    },
      h('span', { class: 'nav-icon', 'aria-hidden': 'true' }, s.icon),
      h('span', { class: 'nav-label' }, s.title),
      navTick(s),
    );
  }), h('div', { class: 'nav-heading' }, 'Help and advice'), ...HELP_PAGES.map(p => h('button', {
    type: 'button',
    class: 'nav-item nav-help' + (p.id === state.help ? ' active' : ''),
    'aria-current': p.id === state.help ? 'page' : null,
    onclick: () => openHelp(p.id),
  },
    h('span', { class: 'nav-icon', 'aria-hidden': 'true' }, p.icon),
    h('span', { class: 'nav-label' }, p.title))));
  showUnsaved();
  centreTab();
}

/**
 * On phones the menu is a row that scrolls sideways or, with the phone turned
 * sideways, a short list on the left. Bring the chosen tab to the middle, so the
 * ones before and after it can be seen. Only when the choice changes, so a menu
 * someone is scrolling by hand is left alone.
 */
let centredTab = null;
function centreTab() {
  const chosen = state.help || state.current;
  const row = document.querySelector('.sidebar'), tab = row.querySelector('.nav-item.active');
  const list = matchMedia('(min-width: 761px) and (max-height: 500px) and (pointer: coarse)').matches;
  // The top bar can be two lines tall here; fit the list under it so its last tabs are not cut off.
  const bar = document.querySelector('.topbar').offsetHeight;
  row.style.top = list ? bar + 'px' : '';
  row.style.maxHeight = list ? innerHeight - bar + 'px' : '';
  if (!tab || chosen === centredTab || !(list || row.scrollWidth > row.clientWidth)) return;
  const jump = centredTab === null || matchMedia('(prefers-reduced-motion: reduce)').matches;
  centredTab = chosen;
  const r = row.getBoundingClientRect(), t = tab.getBoundingClientRect();
  row.scrollTo({
    left: list ? 0 : row.scrollLeft + t.left + t.width / 2 - r.left - r.width / 2,
    top: list ? row.scrollTop + t.top + t.height / 2 - r.top - r.height / 2 : 0,
    behavior: jump ? 'auto' : 'smooth',
  });
}
// Turning the phone swaps the row and the list, so centre again.
matchMedia('(orientation: portrait)').addEventListener('change', () => {
  if ($('editor').hidden) return;
  centredTab = null;
  centreTab();
});

/** Make the save button stand out, in colour and words, while the file is behind. */
function showUnsaved() {
  $('dirty-note').hidden = !state.dirty;
  $('btn-save').classList.toggle('unsaved', state.dirty);
  $('btn-save').textContent = state.dirty && state.saved ? 'Save changes' : 'Save file';
  $('btn-save').title = state.dirty ? 'You have changes that are not in your saved file yet' : '';
}

/**
 * Help pages in the menu. Each one shows a copy of the matching home page
 * section (data-help), so the text is written once, in index.html.
 */
const HELP_PAGES = [
  { id: 'tips', icon: '💡', title: 'Recommendations' },
  { id: 'how', icon: '📖', title: 'How it works' },
  { id: 'devices', icon: '📱', title: 'What do I need?' },
  { id: 'privacy', icon: '🔒', title: 'Your privacy' },
  { id: 'storage', icon: '📁', title: 'File storage' },
  { id: 'sources', icon: '📗', title: 'Qur’an and hadith' },
  { id: 'share', icon: '💚', title: 'Share Amanah' },
].filter(p => p.id !== 'share' || siteUrl()); // a file saved without a public address has nothing to share

function openHelp(id) {
  state.help = id;
  renderNav();
  renderPanel();
  window.scrollTo(0, 0);
}

function renderHelp() {
  const page = HELP_PAGES.find(p => p.id === state.help);
  const copy = document.querySelector(`[data-help="${page.id}"]`).cloneNode(true);
  copy.querySelector('summary').remove();
  copy.querySelectorAll('[id]').forEach(el => el.removeAttribute('id')); // ids must stay unique
  wireShare(copy);
  const back = SCHEMA.find(s => s.id === state.current);
  $('panel').replaceChildren(
    h('h1', {}, h('span', { 'aria-hidden': 'true' }, page.icon + ' '), page.title),
    h('div', { class: 'card help-page' }, ...copy.childNodes),
    h('div', { class: 'pager' },
      h('button', { type: 'button', class: 'btn', onclick: () => go(back.id) }, '← Back to ' + back.title)),
  );
}

/* ---- Share the site (its address only, never the user's data) ---- */

function wireShare(root) {
  const link = root.querySelector('.share-link');
  if (!link) return;
  link.value = siteUrl();
  link.addEventListener('focus', () => link.select());
  root.querySelector('.copy-link').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(siteUrl());
      toast('Link copied. You can paste it into a message.');
    } catch {
      link.focus(); // selects it, ready to copy by hand
      toast('Your browser did not allow copying. The link is selected, so you can copy it yourself.');
    }
  });
  const share = root.querySelector('.share-site');
  share.hidden = typeof navigator.share !== 'function';
  share.addEventListener('click', () => {
    navigator.share({
      title: 'Amanah',
      text: 'Amanah helps you write down your final wishes for your family: who to call, janazah wishes, debts and where everything is. It is private and stays on your own device.',
      url: siteUrl(),
    }).catch(() => { /* closed without sharing */ });
  });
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
  if (state.help) { renderHelp(); return; }
  const s = SCHEMA.find(x => x.id === state.current);
  const panel = $('panel');
  const checkBox = h('div', { class: 'check', role: 'status' });

  const changed = () => {
    touch(s.id);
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
              if (confirm(`Remove this ${s.itemName}?`)) { list.splice(i, 1); if (hasText(item)) touch(s.id); else markDirty(); renderPanel(); renderNav(); }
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

  // Inside a saved file, on the first section only: everything works here, and the site is there if wanted.
  const site = EMBEDDED && s === SCHEMA[0] ? publicSite() : '';
  const fileNote = site ? h('p', { class: 'file-note' },
    'You can edit right here, no internet needed. For the newest version of Amanah, open this file at ',
    siteLink(site), ' instead.') : '';

  const idx = SCHEMA.indexOf(s);
  const prev = SCHEMA[idx - 1], next = SCHEMA[idx + 1];
  panel.replaceChildren(
    h('h1', {}, h('span', { 'aria-hidden': 'true' }, s.icon + ' '), s.title),
    h('p', { class: 'intro' }, s.intro),
    h('p', { class: 'section-date', id: 'section-date', hidden: true }),
    fileNote,
    checkBox,
    ...body,
    h('div', { class: 'pager' },
      prev ? h('button', { type: 'button', class: 'btn ghost', onclick: () => go(prev.id) }, '← ' + prev.title) : h('span'),
      next ? h('button', { type: 'button', class: 'btn', onclick: () => go(next.id) }, next.title + ' →')
           : h('button', { type: 'button', class: 'btn primary', onclick: openSaveDialog }, 'Save file'),
    ),
  );
  if (s.check) s.check(state.data[s.id], checkBox);
  showProgress(s.id);
}

function go(id) { state.current = id; state.help = null; renderNav(); renderPanel(); saveDraft(); window.scrollTo(0, 0); }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function move(list, i, d) { [list[i + d], list[i]] = [list[i], list[i + d]]; touch(state.current); renderPanel(); }
function focusLastCard() {
  const cards = $('panel').querySelectorAll('fieldset.card');
  const last = cards[cards.length - 1];
  if (last) { last.scrollIntoView({ behavior: 'smooth', block: 'start' }); last.querySelector('input,select,textarea')?.focus({ preventScroll: true }); }
}

function markDirty() {
  if (!state.dirty) { state.dirty = true; showUnsaved(); }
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

function keptContactsBox() {
  const cf = state.data.contactsFile;
  if (!cf) return null;
  const when = cf.keptAt ? new Date(cf.keptAt).toLocaleDateString() : '';
  return h('div', { class: 'kept-file' },
    h('div', {},
      h('strong', {}, '📇 Contacts file kept in this document'),
      h('small', {}, `${cf.fileName} · ${cf.count} ${cf.count === 1 ? 'contact' : 'contacts'}${when ? ' · added ' + when : ''}`),
      h('small', {}, 'Your family can download it and add everyone to their phone in one go.'),
    ),
    h('div', { class: 'kept-actions' },
      h('button', { type: 'button', class: 'btn small', onclick: downloadKeptContacts }, 'Download .vcf'),
      h('button', {
        type: 'button', class: 'btn small danger',
        onclick: () => {
          if (!confirm('Remove the contacts file from this document? The people listed below are not affected.')) return;
          delete state.data.contactsFile;
          markDirty(); renderPanel();
          toast('Contacts file removed from this document.');
        },
      }, 'Remove'),
    ),
  );
}

function downloadKeptContacts() {
  const cf = state.data.contactsFile;
  if (!cf) return;
  const blob = new Blob([cf.vcf], { type: 'text/vcard' });
  const a = h('a', { href: URL.createObjectURL(blob), download: cf.fileName.replace(/\.(vcf|vcard)$/i, '') + '.vcf' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

function contactsToolbar() {
  return h('div', { class: 'import-bar' },
    keptContactsBox(),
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
      phone: uniqueNumbers(c.tel || []).join(', '),
      email: uniqueEmails(c.email || []).join(', '),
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
/**
 * One person's numbers without repeats. Phones often hold the same number more
 * than once (SIM, Google, WhatsApp), written differently: "07700 900101" and
 * "+44 7700 900101". The +44 form is kept, as it works from any country. Two
 * numbers with different country codes are never treated as the same.
 */
function uniqueNumbers(list) {
  const parse = text => {
    const digits = text.replace(/\D/g, '');
    const abroad = /^\s*\(?(\+|00)/.test(text);
    return { text, abroad, digits: abroad ? digits.replace(/^00/, '') : digits };
  };
  const same = (a, b) => {
    if (!a.digits || !b.digits) return a.text === b.text;
    if (a.digits === b.digits) return true;
    if (a.abroad === b.abroad) return false;
    const [full, local] = a.abroad ? [a.digits, b.digits.replace(/^0/, '')] : [b.digits, a.digits.replace(/^0/, '')];
    const code = full.length - local.length; // what is left over must be a country code
    return local.length >= 7 && code >= 1 && code <= 3 && full.endsWith(local);
  };
  const out = [];
  for (const n of list.map(t => parse(String(t || '').trim())).filter(n => n.text)) {
    const i = out.findIndex(o => same(o, n));
    if (i < 0) out.push(n);
    else if (n.abroad && !out[i].abroad) out[i] = n;
  }
  return out.map(n => n.text);
}

function uniqueEmails(list) {
  const seen = new Set();
  return list.map(e => String(e || '').trim()).filter(e => e && !seen.has(e.toLowerCase()) && seen.add(e.toLowerCase()));
}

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
  if (added) touch('contacts'); else markDirty();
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

/** Undo vCard escaping in a single pass, so "\\n" (escaped backslash + n) stays literal. */
function vcfUnescape(s) {
  return s.replace(/\\(.)/g, (m, c) => (c === 'n' || c === 'N' ? '\n' : c));
}

/**
 * Read a contacts file as text, whatever encoding it was saved in:
 * UTF-8 (most phones), UTF-16 (some Windows exports) or Windows-1252 (older Outlook).
 */
async function readVcfText(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let enc = 'utf-8';
  if (bytes[0] === 0xFF && bytes[1] === 0xFE) enc = 'utf-16le';
  else if (bytes[0] === 0xFE && bytes[1] === 0xFF) enc = 'utf-16be';
  else if (bytes.length > 3 && bytes[0] !== 0 && bytes[1] === 0 && bytes[3] === 0) enc = 'utf-16le'; // no BOM
  else if (bytes.length > 3 && bytes[0] === 0 && bytes[1] !== 0 && bytes[2] === 0) enc = 'utf-16be';
  let text;
  if (enc === 'utf-8') {
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { text = new TextDecoder('windows-1252').decode(bytes); }
  } else {
    text = new TextDecoder(enc).decode(bytes);
  }
  return text.replace(/^﻿/, '');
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
    if (prop === 'BEGIN' && /vcard/i.test(value)) { cur = { fn: '', n: '', tel: [], email: [], adr: [], raw: [line] }; continue; }
    if (prop === 'END' && /vcard/i.test(value)) { if (cur) { cur.raw.push(line); cards.push(cur); } cur = null; continue; }
    if (!cur) continue;
    // Keep the original card text (minus photos/logos, which can be huge) so it can be stored.
    if (prop !== 'PHOTO' && prop !== 'LOGO' && prop !== 'SOUND') cur.raw.push(line);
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
      phone: uniqueNumbers(c.tel).join(', '),
      email: uniqueEmails(c.email).join(', '),
      address: c.adr.join('\n'),
      raw: c.raw.join('\r\n'),
    }))
    .filter(c => c.name || c.phone || c.email);
}

/* ---- choose which imported contacts to add ---- */

let importCandidates = [];
let importFileName = '';

function keepScope() { return document.querySelector('input[name="keep-scope"]:checked').value; }

async function onVcfPicked(e) {
  const files = [...e.target.files];
  e.target.value = '';
  if (!files.length) return;
  let people = [];
  for (const f of files) {
    if (f.size > 25 * 1024 * 1024) { alert(`“${f.name}” is too large.`); continue; }
    people = people.concat(parseVCards(await readVcfText(f)));
  }
  if (!people.length) { alert('No contacts were found in that file. Please choose a .vcf (vCard) file.'); return; }
  people.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  importCandidates = people.map(p => ({ ...p, checked: people.length <= 5 }));
  importFileName = files.length === 1 ? files[0].name : 'contacts.vcf';
  $('contacts-search').value = '';
  $('keep-vcf').checked = false;
  document.querySelector('input[name="keep-scope"][value="all"]').checked = true;
  $('keep-all-count').textContent = String(people.length);
  const existing = state.data.contactsFile;
  $('keep-replace').hidden = !existing;
  $('keep-replace').textContent = existing ? `This will replace the contacts file already kept (${existing.fileName}, ${existing.count} contacts).` : '';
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
  const keep = $('keep-vcf').checked;
  const keepAll = keep && keepScope() === 'all';
  $('keep-vcf-options').hidden = !keep;
  $('contacts-summary').textContent = `Found ${importCandidates.length} ${importCandidates.length === 1 ? 'contact' : 'contacts'}. Tick only the people you want to add. Nobody is added until you click “Add”.`;
  const btn = $('contacts-add');
  if (n) btn.textContent = `Add ${n} ${n === 1 ? 'person' : 'people'}` + (keep ? ' & keep file' : '');
  else btn.textContent = keepAll ? 'Keep contacts file only' : 'Add selected';
  btn.disabled = !n && !keepAll;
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
function toB64Url(str) {
  return toB64(enc.encode(str)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64Url(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  return dec.decode(fromB64(b64 + '='.repeat((4 - (b64.length % 4)) % 4)));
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

async function encryptData(payload, passphrase) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, KDF_ITERATIONS);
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

function plainFile(payload) {
  return {
    app: 'Amanah',
    version: 1,
    encrypted: false,
    notice: 'This file is NOT protected. Open it with the Amanah website to read it in a friendly layout.',
    ...payload,
  };
}

function isEncrypted(file) { return file.encrypted !== false; }

/* ------------------------------------------------------------------ *
 * Self-opening file (.amanah.html)
 *
 * The saved file is a web page holding the data and a copy of this app. For
 * protected files saved from the public site it also has an "Open in Amanah"
 * button, for phones that only show a preview. Its link carries the encrypted file after the "#". Browsers never
 * send the part after "#" to the server, and the site removes it on arrival.
 * ------------------------------------------------------------------ */

const LINK_PREFIX = '#open=';
const MAX_LINK_LENGTH = 1_500_000; // stay under Chrome's ~2 MB URL limit

function siteUrl() {
  if (EMBEDDED) return document.querySelector('meta[name="amanah-site"]')?.content || '';
  return location.origin + location.pathname;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function sha256Base64(text) {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return toB64(new Uint8Array(digest));
}

/** The address to print in saved files, or '' while the site only runs on this computer. */
function publicSite() {
  return siteUrl().startsWith('https://') ? siteUrl() : '';
}

function siteLink(site) {
  return h('a', { href: site, target: '_blank', rel: 'noopener noreferrer' }, new URL(site).host);
}

function appStyles() {
  const own = $('amanah-style');
  if (own) return own.textContent;
  return [...document.styleSheets].filter(s => s.ownerNode?.getAttribute('href') === 'styles.css')
    .flatMap(s => [...s.cssRules].map(r => r.cssText)).join('\n');
}

/**
 * A saved file: the data, plus this whole app, so it can be read, edited and
 * saved without the website. If scripts don't run (many phone previews), the
 * plain part of the page is shown instead.
 */
async function buildAmanahHtml(file) {
  const site = publicSite();
  const json = JSON.stringify(file);
  const protectedFile = isEncrypted(file);
  const link = protectedFile && site ? site + LINK_PREFIX + toB64Url(json) : null;
  const canLink = link && link.length <= MAX_LINK_LENGTH;
  // Safe inside <script type="application/json">: "<" can never close the tag.
  const dataBlock = json.replace(/</g, '\\u003c');
  // "<\/script" means the same in JavaScript but cannot end the tag early. Browsers turn
  // \r\n into \n inside a script before checking the CSP hash, so normalise that first.
  const code = (amanahApp.toString() + '\namanahApp();').replace(/\r\n?/g, '\n').replace(/<\/script/gi, '<\\/script');
  const codeHash = await sha256Base64(code);
  // Without a passphrase anyone can read the file anyway, so show it even where scripts don't run.
  const plainView = protectedFile ? '' : h('div', { class: 'how version-view' }, readerParts(normaliseData(file.data), file.savedAt)).outerHTML;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${codeHash}'; img-src blob: data:; form-action 'none'; base-uri 'none'">
<meta name="referrer" content="no-referrer">
<meta name="generator" content="Amanah">
<meta name="amanah-site" content="${escapeHtml(site)}">
<title>Amanah file</title>
<style id="amanah-style">${appStyles()}</style>
</head>
<body class="amanah-file">
<main class="home file-intro" id="file-intro">
  <div class="brand"><span class="logo" aria-hidden="true">☾</span> <span class="brand-name">Amanah</span></div>
  <section class="how">
    <h1>This is an Amanah file</h1>
    <p>It holds someone’s final wishes: who to inform, janazah wishes, debts, wasiyyah and where things are.</p>
    ${protectedFile
      ? '<p class="muted">🔒 It is protected with a passphrase. Ask the person who gave you this file for it. It should never be sent in the same chat as this file.</p>'
      : '<p class="muted">⚠️ This file is <strong>not</strong> protected with a passphrase. Keep it somewhere safe.</p>'}
  </section>
  <section class="how" id="reader-card" hidden>
    <h2>Open it here</h2>
    <p class="muted">Type the passphrase to read, change or print it. Nothing is sent anywhere, and this works without internet.</p>
    <form id="reader-form" autocomplete="off">
      <div class="share-row">
        <input type="password" id="reader-pass" placeholder="Passphrase" aria-label="Passphrase">
        <button class="btn primary" id="reader-go" type="submit">Open</button>
      </div>
    </form>
    <p class="error" id="reader-msg" role="alert"></p>
  </section>
  <div id="file-plain">
    ${plainView}
    <section class="how">
      <h2>${protectedFile ? 'Nowhere to type the passphrase?' : 'Want to change or print it?'}</h2>
      <p>You are probably looking at a preview, which phones often show instead of opening the file fully.</p>
      ${canLink ? `<p><a class="btn primary big" href="${escapeHtml(link)}">Open in Amanah</a></p>
      <p class="muted">This opens the Amanah website. Your file is not uploaded: it travels inside the link and stays in your browser.</p>` : ''}
      <ul class="notes">
        <li><strong>On a computer:</strong> save this file, then double-click it. It opens in your browser and needs no internet.</li>
        ${site ? `<li><strong>On a phone:</strong> save this file, go to <a href="${escapeHtml(site)}">${escapeHtml(site)}</a>, tap “Open my file to edit” and choose it.</li>` : ''}
      </ul>
    </section>
  </div>
  <p class="muted">Saved ${escapeHtml(showTime(new Date(), { timeZoneName: undefined }))}. Keep the newest copy and delete older ones.</p>
</main>
${APP_MARKUP}
<script type="application/json" id="amanah-data">${dataBlock}</script>
<script>${code}</script>
</body>
</html>
`;
}

/* ------------------------------------------------------------------ *
 * Running inside a saved file
 *
 * Opens to a reading view; "Edit" switches to the normal editor. Nothing is
 * kept in the browser here: changes live in memory until they are saved.
 * ------------------------------------------------------------------ */

let embeddedFile = null; // the newest saved contents of this file

function startFromFile() {
  try { embeddedFile = JSON.parse(EMBEDDED.textContent); } catch { return; }
  window.addEventListener('beforeunload', e => { if (state.data && state.dirty) e.preventDefault(); });
  $('btn-close').textContent = 'Reading view';
  $('btn-close').title = 'Back to the reading view. Your changes are kept.';
  if (!isEncrypted(embeddedFile)) { $('file-plain').hidden = true; loadPayload(embeddedFile, null); return; }
  if (!window.crypto?.subtle) return; // leaves the plain instructions showing
  $('file-plain').hidden = true;
  $('reader-card').hidden = false;
  $('reader-form').addEventListener('submit', async e => {
    e.preventDefault();
    const pass = $('reader-pass').value, btn = $('reader-go');
    $('reader-msg').textContent = pass ? '' : 'Please type the passphrase.';
    if (!pass) return;
    btn.disabled = true; btn.textContent = 'Unlocking…';
    try {
      loadPayload(await decryptFile(embeddedFile, pass), pass);
      $('reader-pass').value = '';
    } catch (ex) {
      $('reader-msg').textContent = ex.message === 'passphrase' ? 'That passphrase is not correct.' : 'This file could not be read.';
    } finally {
      btn.disabled = false; btn.textContent = 'Open';
    }
  });
}

function readerParts(d, savedAt) {
  return [
    h('h1', {}, 'Final wishes of ' + (d.me.fullName || '—')),
    savedAt ? h('p', { class: 'muted' }, 'Last saved ' + showTime(savedAt)) : null,
    h('h2', {}, 'First steps for the family'),
    h('ol', {}, FIRST_STEPS.map(s => h('li', {}, s))),
    ...documentParts(d),
    h('p', { class: 'muted' }, 'This document records personal wishes. It is not in itself a legally valid will.'),
  ];
}

function showReader() {
  document.body.classList.add('app-open');
  $('file-intro').hidden = $('home').hidden = $('editor').hidden = $('actions').hidden = true;
  const button = (label, onclick, cls = '') => h('button', { type: 'button', class: 'btn ' + cls, onclick }, label);
  const cf = state.data.contactsFile;
  const earlier = historyForSave().length;
  const site = publicSite();
  $('reader-view').replaceChildren(
    h('div', { class: 'reader-bar' },
      button('✏️ Edit', showEditor, state.dirty ? '' : 'primary'),
      button('🖨️ Print / PDF', openPrintDialog),
      site ? h('a', { class: 'btn', id: 'reader-new', href: site, target: '_blank', rel: 'noopener noreferrer' }, '➕ New') : null,
      cf ? button('📇 Download contacts', downloadKeptContacts) : null,
      state.dirty ? button('Save changes', openSaveDialog, 'primary unsaved') : null,
      isEncrypted(embeddedFile) ? button('Lock', lockFile, 'ghost') : null),
    site ? h('p', { class: 'muted reader-note' }, 'Want one for your own family? “New” opens ', siteLink(site), ', where you can make your own.') : '',
    state.dirty ? h('p', { class: 'check warn' }, 'You have changes that are not saved to the file yet.') : '',
    h('div', { class: 'how version-view' }, readerParts(state.data, state.saved?.savedAt)),
    earlier ? h('p', { class: 'muted' }, `This is the latest version. To see ${earlier === 1 ? 'the earlier version' : `the ${earlier} earlier versions`}, choose Edit, then History.`) : '',
  );
  $('reader-view').hidden = false;
  window.scrollTo(0, 0);
}

/** Forget everything that was unlocked and ask for the passphrase again. */
function lockFile() {
  if (state.dirty && !confirm('Your changes are not saved to the file yet. They will be lost. Continue?')) return;
  state.data = null;
  state.dirty = false;
  setHistory(null, []);
  state.zone = '';
  setProtection(null, null);
  setFile(null);
  $('reader-view').replaceChildren();
  $('panel').replaceChildren();
  $('print-view').replaceChildren();
  $('reader-view').hidden = true;
  document.body.classList.remove('app-open');
  $('file-intro').hidden = false;
  $('reader-pass').focus();
}

/** Opened via the "Open in Amanah" button: https://site/#open=<encrypted file>. */
function handleOpenLink() {
  if (!location.hash.startsWith(LINK_PREFIX)) return;
  const payload = location.hash.slice(LINK_PREFIX.length);
  // Remove the data from the address bar and this history entry straight away.
  history.replaceState(null, '', location.pathname + location.search);
  let parsed = null;
  try { parsed = JSON.parse(fromB64Url(payload)); } catch { /* handled below */ }
  if (!parsed || parsed.app !== 'Amanah' || !isEncrypted(parsed)) {
    alert('This link does not contain a valid Amanah file. Try opening the file itself with “Open my file”.');
    return;
  }
  openParsed(parsed, 'Amanah file from link');
}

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
 * Version history
 *
 * Each save keeps the previously saved version inside the new file, encrypted
 * along with everything else. Only "Save file" creates a version, and only if
 * something changed. The kept contacts file (vCard) is left out because it can
 * be large, so restoring a version keeps the current contacts file.
 *
 *   state.saved    the last saved version: { savedAt, data } or null
 *   state.history  versions before that one, oldest first
 * ------------------------------------------------------------------ */

const MAX_HISTORY = 10;

/** An independent copy of the document, so later edits cannot alter it. */
function snapshot(data) {
  const copy = JSON.parse(JSON.stringify(data));
  delete copy.contactsFile;
  return copy;
}

function normaliseVersion(v) {
  if (!v || typeof v !== 'object' || !v.data || typeof v.data !== 'object') return null;
  return { savedAt: String(v.savedAt || ''), data: snapshot(normaliseData(v.data)) };
}

function normaliseHistory(list) {
  return Array.isArray(list) ? list.map(normaliseVersion).filter(Boolean).slice(-MAX_HISTORY) : [];
}

function setHistory(saved, history, dates) {
  state.saved = normaliseVersion(saved);
  state.history = normaliseHistory(history);
  state.dates = { ...datesFromVersions([...state.history, state.saved]), ...normaliseDates(dates) };
}

function normaliseDates(dates) {
  if (!dates || typeof dates !== 'object') return {};
  return Object.fromEntries(Object.entries(dates).filter(([k, v]) => k !== '__proto__' && typeof v === 'string' && !Number.isNaN(Date.parse(v))));
}

/** Files saved before dates were kept: work out what the saved versions can tell us, and leave the rest blank. */
function datesFromVersions(versions) {
  const dates = {};
  versions.forEach((v, i) => {
    const before = versions[i - 1];
    if (!before || !v) return;
    for (const s of SCHEMA) if (sectionText(s, before.data) !== sectionText(s, v.data)) dates[s.id] = v.savedAt;
  });
  return normaliseDates(dates);
}

/** What is written in a section, for telling whether it changed. */
function sectionText(s, data) {
  const items = s.repeat ? data[s.id] : [data[s.id]];
  return JSON.stringify(items.map(item => s.fields.map(f => String(item[f.k] ?? '').trim())).filter(values => values.some(Boolean)));
}

/** Plain-language list of what differs between two versions. Empty if nothing does. */
function describeChanges(before, after) {
  const text = v => String(v ?? '').trim();
  const out = [];
  for (const s of SCHEMA) {
    if (!s.repeat) {
      const fields = s.fields.filter(f => text(before[s.id][f.k]) !== text(after[s.id][f.k]));
      if (fields.length) out.push(`${s.title}: ${fields.length <= 2 ? fields.map(f => f.label).join('; ') : fields.length + ' answers'} changed`);
      continue;
    }
    const keys = list => list
      .map(item => s.fields.map(f => text(item[f.k])))
      .filter(values => values.some(Boolean))
      .map(values => JSON.stringify(values));
    const a = keys(before[s.id]), b = keys(after[s.id]);
    const added = [...b];
    const removed = a.filter(k => {
      const i = added.indexOf(k);
      if (i < 0) return true;
      added.splice(i, 1);
      return false;
    });
    // Items have no ids: one gone and one new most likely means one was edited.
    const edited = Math.min(added.length, removed.length);
    const parts = [
      added.length > edited ? `${added.length - edited} added` : '',
      removed.length > edited ? `${removed.length - edited} removed` : '',
      edited ? `${edited} changed` : '',
    ].filter(Boolean);
    if (!parts.length && a.join() !== b.join()) parts.push('order changed');
    if (parts.length) out.push(`${s.title}: ${parts.join(', ')}`);
  }
  return out;
}

function changedSinceSave() {
  return state.saved ? describeChanges(state.saved.data, state.data) : [];
}

/** The earlier versions that belong behind the document as it is now. */
function historyForSave() {
  return (changedSinceSave().length ? [...state.history, state.saved] : state.history).slice(-MAX_HISTORY);
}

function versionDate(v) {
  return v.savedAt ? showTime(v.savedAt) : 'Unknown date';
}

function openHistoryDialog() {
  showHistoryList();
  $('dlg-history').showModal();
}

function showHistoryList() {
  const unsaved = changedSinceSave();
  const versions = state.saved ? [...state.history, state.saved] : state.history;
  const row = (title, changes, buttons) => h('li', { class: 'version' },
    h('div', { class: 'version-text' }, h('strong', {}, title), changes.map(c => h('small', {}, c))),
    buttons ? h('div', { class: 'version-actions' }, buttons) : null);

  const rows = versions.map((v, i) => {
    const isCurrent = v === state.saved && !unsaved.length;
    return row(
      versionDate(v) + (isCurrent ? ' (current)' : ''),
      i ? describeChanges(versions[i - 1].data, v.data) : ['Earliest version kept'],
      [
        h('button', { type: 'button', class: 'btn small', onclick: () => showVersion(v) }, 'View'),
        isCurrent ? null : h('button', { type: 'button', class: 'btn small', onclick: () => restoreVersion(v) }, 'Restore'),
      ]);
  }).reverse();
  if (unsaved.length) rows.unshift(row('Now (not saved to a file yet)', unsaved));

  $('history-title').textContent = 'Version history';
  $('history-body').replaceChildren(
    h('p', { class: 'muted' }, `Each time you save a file with changes, the version before it is kept inside. Up to ${MAX_HISTORY} earlier versions are kept.`),
    rows.length ? h('ul', { class: 'versions' }, rows) : h('p', {}, 'No versions yet. Your first one is created when you save a file.'),
  );
  $('history-back').hidden = $('history-back-top').hidden = true;
  $('history-clear').hidden = !historyForSave().length;
}

/**
 * Pair each entry of a version with the same entry in the one it is compared with. Entries have
 * no ids, so identical ones pair first, then the ones sharing the most answers.
 */
function pairEntries(s, entries, others) {
  const text = v => String(v ?? '').trim();
  const filled = list => list.filter(item => s.fields.some(f => text(item[f.k])));
  const shared = (a, b) => s.fields.filter(f => text(a[f.k]) && text(a[f.k]) === text(b[f.k])).length;
  const same = (a, b) => s.fields.every(f => text(a[f.k]) === text(b[f.k]));
  const pairs = filled(entries).map(item => ({ item, match: null }));
  const left = filled(others);
  const take = (p, i) => { p.match = left[i]; left.splice(i, 1); };
  for (const p of pairs) {
    const i = left.findIndex(n => same(p.item, n));
    if (i >= 0) take(p, i);
  }
  const candidates = pairs.filter(p => !p.match)
    .flatMap(p => left.map(n => ({ p, n, score: shared(p.item, n) })))
    .filter(c => c.score > 0)
    .sort((a, b) => b.score - a.score);
  for (const { p, n } of candidates) {
    const i = left.indexOf(n);
    if (!p.match && i >= 0) take(p, i);
  }
  return { pairs, added: left.length };
}

/** A version, read-only, with every answer that differs from `other` marked. */
function versionParts(data, other, words) {
  const text = v => String(v ?? '').trim();
  const tag = label => h('span', { class: 'diff-tag' }, label);
  const answers = (s, item, current) => {
    const rows = s.fields
      .map(f => ({ f, old: text(item[f.k]), differs: !!current && text(item[f.k]) !== text(current[f.k]) }))
      .filter(r => r.old || r.differs);
    return rows.length ? h('dl', {}, rows.map(r => h('div', { class: r.differs ? 'diff' : null },
      h('dt', {}, r.f.label, r.differs ? tag(words.changed) : null),
      h('dd', {}, r.old || h('em', {}, 'Empty in this version'))))) : null;
  };

  const parts = [];
  for (const s of SCHEMA) {
    const body = [];
    if (s.repeat) {
      const { pairs, added } = pairEntries(s, data[s.id], other[s.id]);
      for (const { item, match } of pairs) {
        body.push(h('div', { class: 'pv-item' + (match ? '' : ' diff') },
          match ? null : tag(words.onlyHere), answers(s, item, match)));
      }
      if (added) body.push(h('p', { class: 'diff' }, words.onlyThere(added)));
    } else {
      body.push(answers(s, data[s.id], other[s.id]));
    }
    if (body.some(Boolean)) parts.push(h('h2', {}, s.title), ...body.filter(Boolean));
  }
  return parts;
}

/** Wording for the two things a version can be compared with. */
const COMPARE = {
  now: {
    button: 'Your document now',
    same: 'This version is the same as your document now.',
    order: 'This version has the same answers as your document now, in a different order.',
    intro: 'Highlighted answers are different in your document now.',
    changed: 'Different now',
    onlyHere: 'Not in your document now',
    onlyThere: n => (n === 1 ? '1 entry in your document now is not in this version.' : `${n} entries in your document now are not in this version.`),
  },
  previous: {
    button: 'The version before it',
    same: 'This version is the same as the one before it.',
    order: 'This version has the same answers as the one before it, in a different order.',
    intro: 'Highlighted answers were changed in this version.',
    changed: 'Changed in this version',
    onlyHere: 'Added in this version',
    onlyThere: n => (n === 1 ? '1 entry was removed in this version.' : `${n} entries were removed in this version.`),
  },
};

function showVersion(v, compare) {
  const previous = v === state.saved ? state.history.at(-1) : state.history[state.history.indexOf(v) - 1];
  const isCurrent = v === state.saved && !changedSinceSave().length;
  const choices = [isCurrent ? null : 'now', previous ? 'previous' : null].filter(Boolean);
  const mode = compare || choices[0] || 'now';
  const other = mode === 'previous' ? previous.data : state.data;
  const words = COMPARE[mode];

  const parts = versionParts(v.data, other, words);
  const changes = describeChanges(v.data, other);
  const orderOnly = changes.length && changes.every(c => c.endsWith(': order changed'));
  $('history-title').textContent = 'Version from ' + versionDate(v);
  $('history-body').replaceChildren(
    choices.length > 1 ? h('div', { class: 'compare', role: 'group', 'aria-label': 'Compare with' },
      h('span', {}, 'Compare with:'),
      choices.map(c => h('button', {
        type: 'button', class: 'btn small', 'aria-pressed': String(c === mode), onclick: () => showVersion(v, c),
      }, COMPARE[c].button))) : '',
    h('p', { class: 'muted' }, !changes.length ? words.same : orderOnly ? words.order : words.intro),
    h('div', { class: 'version-view' }, parts.length ? parts : h('p', {}, 'This version is empty.')),
    isCurrent ? '' : h('button', { type: 'button', class: 'btn primary', onclick: () => restoreVersion(v) }, 'Restore this version'),
  );
  $('history-back').hidden = $('history-back-top').hidden = false;
  $('history-clear').hidden = true;
  $('dlg-history').scrollTop = 0;
}

function restoreVersion(v) {
  if (changedSinceSave().length || (!state.saved && state.dirty)) {
    if (!confirm('Your latest changes are not saved to a file yet. Restoring will replace them. Continue?')) return;
  }
  const contactsFile = state.data.contactsFile, before = state.data;
  state.data = normaliseData(snapshot(v.data));
  for (const s of SCHEMA) if (sectionText(s, before) !== sectionText(s, state.data)) state.dates[s.id] = new Date().toISOString();
  if (contactsFile) state.data.contactsFile = contactsFile;
  $('dlg-history').close();
  markDirty();
  saveDraftNow();
  renderNav();
  renderPanel();
  toast('Version restored. Use “Save file” to keep it.');
}

function clearHistory() {
  if (!confirm('Delete all earlier versions from this document? This cannot be undone. Files you have already saved are not affected.')) return;
  // The last saved version may hold something that has since been deleted, so forget that too.
  if (changedSinceSave().length) state.saved = null;
  state.history = [];
  markDirty();
  saveDraftNow();
  showHistoryList();
  toast('Earlier versions deleted. Save a new file to get a copy without them.');
}

/* ------------------------------------------------------------------ *
 * Save
 * ------------------------------------------------------------------ */

function setProtection(protect, passphrase) {
  state.protect = protect;
  state.passphrase = passphrase;
}

/** 'same' (keep the open file's passphrase), 'encrypt' (type one) or 'plain'. */
function saveMode() { return document.querySelector('input[name="protect"]:checked').value; }

function updateSaveMode() {
  const mode = saveMode();
  $('pass-area').hidden = mode !== 'encrypt';
  $('plain-warning').hidden = mode !== 'plain';
  $('save-error').textContent = '';
}

/** iPhones and iPads, whose browsers can only download. iPads describe themselves as a Mac, but have a touch screen. */
function onAppleTouch() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

function openSaveDialog() {
  // Start from how the open file is already protected, so saving again is one click.
  const known = !!state.passphrase;
  const mode = known ? 'same' : state.protect === 'plain' ? 'plain' : 'encrypt';
  document.querySelector(`input[name="protect"][value="${mode}"]`).checked = true;
  $('choice-same').hidden = !known;
  $('encrypt-title').textContent = known ? '🔑 Use a different passphrase' : '🔒 Protect with a passphrase';
  $('encrypt-tag').hidden = known;
  $('pass-again').hidden = known || state.protect !== 'encrypt';
  updateSaveMode();
  $('save-pass').value = '';
  $('save-pass2').value = '';
  $('save-error').textContent = '';
  $('save-pass').type = 'password';
  $('save-pass2').type = 'password';
  $('btn-toggle-pass').textContent = 'Show';
  updateStrength();
  updateMatch();
  $('btn-save-copy').hidden = !state.fileHandle;
  $('save-intro').textContent = state.fileHandle
    ? `This updates “${state.fileHandle.name}”. To leave it as it is, save as a new file instead.`
    : EMBEDDED && canUpdateFiles()
      ? 'Next, choose where to save. Pick this same file to replace it, or a new name to make a copy.'
    : 'You will get one .amanah.html file. It opens in any browser. Keep it somewhere safe, such as Google Drive, Dropbox or a USB stick.';
  $('save-iphone').hidden = !onAppleTouch() || canUpdateFiles();
  $('save-iphone-old').textContent = state.saved
    ? 'Move it to where you keep your main file, then delete the old one. An iPhone or iPad cannot update the old file for you.'
    : 'Move it to where you want to keep it, such as iCloud Drive or Google Drive.';
  setSaveBusy(null);
  const earlier = historyForSave().length;
  $('save-history-area').hidden = !earlier;
  $('save-history').checked = true;
  $('save-history-count').textContent = earlier === 1 ? '1 earlier version' : `${earlier} earlier versions`;
  $('dlg-save').showModal();
  if (mode === 'encrypt') $('save-pass').focus();
  else $('btn-do-save').focus();
}

function updateStrength() {
  const p = $('save-pass').value;
  const el = $('strength');
  let label = '', cls = '';
  if (!p) { label = 'At least 6 characters. A few random words works well.'; }
  else if (p.length < 6) { label = 'Too short'; cls = 'bad'; }
  else if (p.length < 12) { label = 'Weak: a short passphrase can be guessed. 12 or more characters is much safer.'; cls = 'bad'; }
  else if (p.length < 16 || new Set(p).size < 8) { label = 'OK, but longer is safer'; cls = 'ok'; }
  else { label = 'Strong'; cls = 'good'; }
  el.textContent = label;
  el.className = 'strength ' + cls;
}

/**
 * Says whether the two boxes match, while typing. A wrong letter shows at once;
 * a repeat that is right so far but unfinished is only called wrong after
 * leaving the box.
 */
function updateMatch(finished = false) {
  const p1 = $('save-pass').value, p2 = $('save-pass2').value;
  const el = $('pass-match');
  const same = p1 === p2;
  const wrong = !same && (finished || !p1.startsWith(p2));
  el.textContent = !p2 ? '' : same ? '✓ The two passphrases match' : wrong ? '✗ The two passphrases do not match' : '';
  el.className = 'strength ' + (same ? 'good' : 'bad');
  if (p2) $('save-error').textContent = ''; // an older message no longer applies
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

/* ---- Updating the opened file in place (Chrome and Edge on computers) ---- */

function canUpdateFiles() {
  return typeof window.showOpenFilePicker === 'function' && typeof window.showSaveFilePicker === 'function';
}

/** Remember which file on disk this document belongs to. Memory only. */
function setFile(handle, hash) {
  state.fileHandle = handle || null;
  state.fileHash = hash || null;
}

async function hashOfFile(handle) {
  return sha256Base64(await (await handle.getFile()).text());
}

function saveName() {
  return (state.data.me.fullName || 'my').trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'my';
}

function downloadHtml(html) {
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  const a = h('a', { href: url, download: `${saveName()}-${new Date().toISOString().slice(0, 10)}.amanah.html` });
  document.body.append(a);
  a.click();
  a.remove();
  // iPhones ask before downloading, so leave plenty of time to answer.
  setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);
}

/** Inside a saved file, the first save suggests that file's own name so it can be replaced. */
function ownFileName(copy) {
  if (!EMBEDDED || copy) return '';
  let name = '';
  try { name = decodeURIComponent(location.pathname.split('/').pop()); } catch { /* use the default */ }
  return /\.html?$/i.test(name) ? name : '';
}

/** Ask where to save. Returns null if the user cancels, or 'download' if the browser refuses to ask. */
async function pickSaveTarget(copy) {
  try {
    return await window.showSaveFilePicker({
      suggestedName: ownFileName(copy) || saveName() + (copy ? '-copy' : '') + '.amanah.html',
      types: [{ description: 'Amanah file', accept: { 'text/html': ['.html'] } }],
    });
  } catch (ex) {
    if (ex.name === 'AbortError') return null;
    console.warn('Save picker unavailable, downloading instead', ex);
    return 'download';
  }
}

/** Checks before replacing the opened file. Returns an error message, or null to go ahead. */
async function checkBeforeUpdate(handle, losesHistory) {
  if (await handle.requestPermission({ mode: 'readwrite' }) !== 'granted') {
    return 'Your browser was not allowed to change the file. Try again and allow it, or use “Save as a new file”.';
  }
  if (await hashOfFile(handle) !== state.fileHash &&
    !confirm(`“${handle.name}” has been changed since you opened it, perhaps on another device. Saving will replace those changes. Continue?`)) {
    return 'Not saved. Use “Save as a new file” to keep both.';
  }
  if (losesHistory && !confirm(`Earlier versions will be removed from “${handle.name}”. Continue?`)) return 'Not saved.';
  return null;
}

/** The new contents only replace the old ones once they are completely written. */
async function writeFile(handle, html) {
  const out = await handle.createWritable();
  try {
    await out.write(html);
  } catch (ex) {
    await out.abort().catch(() => {});
    throw ex;
  }
  await out.close();
}

function setSaveBusy(label) {
  $('btn-do-save').disabled = $('btn-save-copy').disabled = !!label;
  $('btn-do-save').textContent = label || (state.fileHandle ? 'Save' : 'Save file');
}

/**
 * copy: write a separate file and leave the document, its passphrase, its
 * history and its link to the opened file exactly as they are.
 */
async function doSave(e, copy = false) {
  e.preventDefault();
  const mode = saveMode();
  const encrypt = mode !== 'plain';
  const p1 = $('save-pass').value, p2 = $('save-pass2').value;
  const err = $('save-error');
  err.textContent = '';
  if (mode === 'encrypt' && p1.length < 6) { err.textContent = 'Please use at least 6 characters.'; return; }
  if (mode === 'encrypt' && p1 !== p2) { err.textContent = 'The two passphrases do not match.'; return; }
  setSaveBusy(encrypt ? 'Encrypting…' : 'Saving…');
  try {
    const passphrase = mode === 'same' ? state.passphrase : p1;
    const savedAt = new Date().toISOString();
    const history = historyForSave();
    const payload = { savedAt, data: state.data, dates: state.dates };
    if (state.zone) payload.zone = state.zone;
    const withHistory = $('save-history').checked;
    if (history.length && withHistory) payload.history = history;
    const file = encrypt ? await encryptData(payload, passphrase) : plainFile(payload);
    const html = await buildAmanahHtml(file);

    let target = 'download';
    if (state.fileHandle && !copy) {
      target = state.fileHandle;
      const problem = await checkBeforeUpdate(target, history.length > 0 && !withHistory);
      if (problem) { err.textContent = problem; return; }
    } else if (canUpdateFiles()) {
      target = await pickSaveTarget(copy);
      if (!target) return; // cancelled: stay in the dialog
      // Choosing the opened file itself is an update, not a copy.
      if (copy && target !== 'download' && await target.isSameEntry(state.fileHandle)) copy = false;
    }

    const updated = target !== 'download' && target === state.fileHandle;
    if (target === 'download') downloadHtml(html);
    else await writeFile(target, html);

    if (!copy) {
      state.dirty = false;
      if (EMBEDDED) embeddedFile = file;
      setHistory({ savedAt, data: state.data }, history, state.dates);
      if (encrypt) setProtection('encrypt', passphrase);
      else if (updated || !state.passphrase) setProtection('plain', null);
      // else: one unprotected download must not unprotect later saves
      if (target !== 'download') setFile(target, await hashOfFile(target));
      saveDraftNow();
      if (!$('editor').hidden) renderNav();
      if (!$('reader-view').hidden) showReader();
    }
    const wipeAfter = state.wipeAfterSave;
    $('dlg-save').close();
    if (wipeAfter) { doWipe(); return; }
    $('save-pass').value = $('save-pass2').value = '';
    if (copy) {
      toast(`Copy saved${encrypt ? '' : ' (not protected)'}. “${state.fileHandle.name}” has not been changed.`);
    } else if (target !== 'download') {
      toast(`${updated ? 'Updated' : 'Saved'} “${target.name}”${encrypt ? '' : ' (not protected)'}.`);
    } else {
      toast(encrypt
        ? (mode === 'same' ? 'File downloaded, protected with the same passphrase.' : 'Protected file downloaded.') + ' Now store it somewhere safe, such as Google Drive or Dropbox.'
        : 'File downloaded (not protected). Store it somewhere only trusted people can see.');
    }
  } catch (ex) {
    console.error(ex);
    err.textContent = state.fileHandle && !copy
      ? 'The file could not be updated. It may have been moved, deleted or be open in another program. Try “Save as a new file”.'
      : 'Something went wrong while saving. Please try again.';
  } finally {
    setSaveBusy(null);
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

/** Where the browser allows it, open in a way that lets Save update the same file. */
async function chooseFile() {
  if (!canUpdateFiles()) { $('file-input').click(); return; }
  let handle;
  try {
    [handle] = await window.showOpenFilePicker();
  } catch (ex) {
    if (ex.name !== 'AbortError') $('file-input').click();
    return;
  }
  openFile(await handle.getFile(), handle);
}

/** Load a .amanah file (from the picker or drag-and-drop) for editing. */
async function openFile(f, handle = null) {
  if (f.size > 30 * 1024 * 1024) { alert('That file is too large to be an Amanah file.'); return; }
  const text = await f.text();
  const parsed = extractAmanah(text);
  if (!parsed) { alert('“' + f.name + '” does not look like an Amanah file.'); return; }
  // Older .amanah files are plain JSON: save those as a new .amanah.html instead of updating them.
  const source = handle && /\.html?$/i.test(f.name) ? { handle, hash: await sha256Base64(text) } : null;
  openParsed(parsed, f.name, source);
}

/**
 * Accepts either format:
 *   - .amanah.html: a small web page with the data in <script type="application/json" id="amanah-data">
 *   - .amanah:      plain JSON (older files)
 */
function extractAmanah(text) {
  let json = null;
  const trimmed = text.replace(/^﻿/, '').trimStart();
  if (trimmed.startsWith('{')) {
    json = trimmed;
  } else if (/<html|<!doctype/i.test(trimmed.slice(0, 500))) {
    // DOMParser builds an inert document: nothing in it runs.
    const doc = new DOMParser().parseFromString(trimmed, 'text/html');
    json = doc.getElementById('amanah-data')?.textContent || null;
  }
  if (!json) return null;
  try {
    const parsed = JSON.parse(json);
    return parsed && parsed.app === 'Amanah' ? parsed : null;
  } catch {
    return null;
  }
}

function openParsed(parsed, label, source = null) {
  // Ask only after a file is chosen, so the browser never blocks the file picker.
  if (state.data) saveDraftNow();
  if (!okToReplaceDraft()) return;
  if (!isEncrypted(parsed)) { loadPayload(parsed, null, source); return; }
  state.pendingFile = parsed;
  state.pendingSource = source;
  $('open-filename').textContent = label;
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
    const passphrase = $('open-pass').value;
    const payload = await decryptFile(state.pendingFile, passphrase);
    state.pendingFile = null;
    $('open-pass').value = '';
    $('dlg-open').close();
    loadPayload(payload, passphrase, state.pendingSource);
  } catch (ex) {
    $('open-error').textContent = ex.message === 'passphrase'
      ? 'That passphrase is not correct.'
      : 'This file could not be read.';
  } finally {
    btn.disabled = false; btn.textContent = 'Unlock';
  }
}

/** passphrase is null for a file that was not protected. */
function loadPayload(payload, passphrase, source) {
  state.data = normaliseData(payload.data);
  setHistory({ savedAt: payload.savedAt, data: state.data }, payload.history, payload.dates);
  state.zone = knownZone(payload.zone);
  setProtection(passphrase ? 'encrypt' : 'plain', passphrase);
  setFile(source?.handle, source?.hash);
  state.current = 'me';
  state.dirty = false;
  saveDraftNow();
  if (EMBEDDED) { showReader(); return; }
  showEditor();
  if (payload.savedAt) toast('Opened. Last saved ' + showTime(payload.savedAt) + '.');
}

/* ------------------------------------------------------------------ *
 * QR codes for the printed copy
 *
 * A small QR encoder (byte mode, error correction level M, versions 1-15),
 * written here so the site needs no outside code and no network.
 * ------------------------------------------------------------------ */

// Level M, by version: error correction bytes per block, and number of blocks.
const QR_ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24];
const QR_BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10];
const QR_MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x, y) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
  (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0,
  (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
];

function qrTotalBytes(version) {
  let bits = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const n = Math.floor(version / 7) + 2;
    bits -= (25 * n - 10) * n - 55;
    if (version >= 7) bits -= 36;
  }
  return Math.floor(bits / 8);
}

/** Multiply in the field QR codes use, GF(2^8) modulo 0x11D. */
function qrMultiply(a, b) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11D);
    z ^= ((b >>> i) & 1) * a;
  }
  return z;
}

/** Reed-Solomon error correction bytes for one block. */
function qrErrorBytes(block, count) {
  const divisor = new Array(count).fill(0);
  divisor[count - 1] = 1;
  let root = 1;
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < count; j++) {
      divisor[j] = qrMultiply(divisor[j], root) ^ (j + 1 < count ? divisor[j + 1] : 0);
    }
    root = qrMultiply(root, 2);
  }
  const result = new Array(count).fill(0);
  for (const byte of block) {
    const factor = byte ^ result.shift();
    result.push(0);
    divisor.forEach((d, i) => { result[i] ^= qrMultiply(d, factor); });
  }
  return result;
}

/** Split into blocks, add error correction and interleave, as the standard requires. */
function qrCodewords(bytes, version) {
  const total = qrTotalBytes(version), blocks = QR_BLOCKS[version], ecc = QR_ECC[version];
  const capacity = total - blocks * ecc;
  const bits = [];
  const push = (value, length) => { for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
  push(4, 4); // byte mode
  push(bytes.length, version < 10 ? 8 : 16);
  bytes.forEach(b => push(b, 8));
  push(0, Math.min(4, capacity * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xEC; data.length < capacity; pad ^= 0xEC ^ 0x11) data.push(pad);

  const shortBlocks = blocks - total % blocks;
  const shortLength = Math.floor(total / blocks) - ecc;
  const dataBlocks = [];
  for (let i = 0, at = 0; i < blocks; i++) {
    const length = shortLength + (i < shortBlocks ? 0 : 1);
    dataBlocks.push(data.slice(at, at + length));
    at += length;
  }
  const errorBlocks = dataBlocks.map(b => qrErrorBytes(b, ecc));
  const out = [];
  for (let i = 0; i <= shortLength; i++) dataBlocks.forEach(b => { if (i < b.length) out.push(b[i]); });
  for (let i = 0; i < ecc; i++) errorBlocks.forEach(b => out.push(b[i]));
  return out;
}

/** How hard a pattern is to scan. The mask with the lowest score is used. */
function qrPenalty(m) {
  const size = m.length;
  let score = 0, dark = 0;
  const lines = [...m, ...m.map((_, x) => m.map(row => row[x]))];
  for (const line of lines) {
    const s = line.map(Number).join('');
    for (const run of s.match(/0{5,}|1{5,}/g) || []) score += run.length - 2;
    for (let i = 0; i + 11 <= size; i++) {
      const part = s.slice(i, i + 11);
      if (part === '10111010000' || part === '00001011101') score += 40;
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (m[y][x]) dark++;
      if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) score += 3;
    }
  }
  return score + Math.floor(Math.abs(dark / (size * size) - 0.5) * 20) * 10;
}

/** Text to a square grid of true (dark) and false, or null if it is too long. */
function qrMatrix(text) {
  const bytes = [...enc.encode(text)];
  let version = 1;
  while (version < QR_ECC.length &&
    bytes.length + (version < 10 ? 2 : 3) > qrTotalBytes(version) - QR_BLOCKS[version] * QR_ECC[version]) version++;
  if (version >= QR_ECC.length) return null;

  const size = version * 4 + 17;
  const m = Array.from({ length: size }, () => new Array(size).fill(false));
  const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y, dark) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    m[y][x] = !!dark;
    fixed[y][x] = true;
  };

  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      set(cx + dx, cy + dy, d !== 2 && d !== 4);
    }
  }
  const align = [];
  if (version > 1) {
    const n = Math.floor(version / 7) + 2;
    const step = Math.ceil((version * 4 + 4) / (n * 2 - 2)) * 2;
    for (let pos = size - 7; align.length < n - 1; pos -= step) align.unshift(pos);
    align.unshift(6);
  }
  align.forEach((cx, i) => align.forEach((cy, j) => {
    const last = align.length - 1;
    if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }));
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    const bits = version << 12 | rem;
    for (let i = 0; i < 18; i++) {
      const a = size - 11 + i % 3, b = Math.floor(i / 3), dark = (bits >>> i) & 1;
      set(a, b, dark);
      set(b, a, dark);
    }
  }
  const setFormat = mask => {
    let rem = mask; // level M is 00, so the format data is just the mask number
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = (mask << 10 | rem) ^ 0x5412;
    const bit = i => (bits >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  };
  setFormat(0); // reserves the space

  const words = qrCodewords(bytes, version);
  let at = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) {
      const y = ((right + 1) & 2) === 0 ? size - 1 - v : v;
      for (const x of [right, right - 1]) {
        if (fixed[y][x] || at >= words.length * 8) continue;
        m[y][x] = !!((words[at >>> 3] >>> (7 - (at & 7))) & 1);
        at++;
      }
    }
  }
  const flip = mask => m.forEach((row, y) => row.forEach((dark, x) => { if (!fixed[y][x] && QR_MASKS[mask](x, y)) row[x] = !dark; }));
  let best = 0, lowest = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    flip(mask); setFormat(mask);
    const score = qrPenalty(m);
    if (score < lowest) { lowest = score; best = mask; }
    flip(mask); // flipping twice restores it
  }
  flip(best); setFormat(best);
  return m;
}

function qrSvg(text) {
  const m = qrMatrix(text);
  if (!m) return null;
  const NS = 'http://www.w3.org/2000/svg';
  const edge = 4; // blank margin that scanners need
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${m.length + edge * 2} ${m.length + edge * 2}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  const path = document.createElementNS(NS, 'path');
  const runs = m.flatMap((row, y) => [...row.map(d => (d ? '1' : '0')).join('').matchAll(/1+/g)]
    .map(r => `M${r.index + edge} ${y + edge}h${r[0].length}v1h-${r[0].length}z`));
  path.setAttribute('d', runs.join(''));
  svg.append(path);
  return svg;
}

const QR_PREFIX_NOTE = ' Each person is saved with “Amanah-” before their name, for example “Amanah-Aisha”, so you can find them all together by searching for “Amanah”.';

/** The QR code that adds a person to a phone's contacts, or null if there is nothing useful to add. */
function contactQr(c) {
  if (c.role === 'Do NOT contact') return null;
  const clean = v => String(v ?? '').trim();
  const safe = v => v.replace(/([\\;,])/g, '\\$1').replace(/\s+/g, ' ');
  const phones = clean(c.phone).split(/[,;/\n]/).map(clean).filter(Boolean);
  const emails = clean(c.email).split(/[,;\s]+/).filter(Boolean);
  if (!phones.length && !emails.length) return null;
  // The prefix keeps everyone added this way together in the phone's contacts, near the top.
  // No spaces around the dash: phones split names at spaces, so “Amanah” would become the first name.
  const name = 'Amanah-' + safe([...(clean(c.name) || phones[0] || emails[0])].slice(0, 60).join('')); // a very long name would not fit
  const card = (tels, mails) => ['BEGIN:VCARD', 'VERSION:3.0', `N:;${name};;;`, `FN:${name}`,
    ...tels.map(t => 'TEL:' + safe(t)), ...mails.map(m => 'EMAIL:' + safe(m)), 'END:VCARD'].join('\r\n');
  return qrSvg(card(phones, emails)) || qrSvg(card(phones.slice(0, 1), emails.slice(0, 1)));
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

/**
 * Every filled-in section, read-only, for printing. newPage is asked once per
 * section, in order, whether that section starts on a new page. include says
 * whether a section is wanted at all.
 */
function documentParts(d, qr = false, newPage = () => false, include = () => true) {
  const has = v => String(v ?? '').trim() !== '';
  const parts = [];
  const heading = (s, title) => h('h2', { class: newPage(s.id) ? 'pv-new-page' : null }, title);

  for (const s of SCHEMA) {
    if (!include(s.id)) continue;
    const v = d[s.id];
    if (s.repeat) {
      const items = v.filter(item => s.fields.some(f => has(item[f.k])));
      if (!items.length) continue;
      parts.push(heading(s, s.id === 'other' ? 'Other information' : s.title));
      if (s.id === 'other') {
        items.forEach(item => parts.push(h('div', { class: 'pv-item' },
          has(item.title) ? h('h3', {}, item.title) : null,
          has(item.value) ? h('p', { class: 'pv-text' }, item.value) : null)));
        continue;
      }
      const codes = items.map(item => (qr && s.id === 'contacts' ? contactQr(item) : null));
      if (codes.some(Boolean)) parts.push(h('p', { class: 'pv-meta' }, 'To add someone to a phone, open its camera and point it at the square code beside their details.' + QR_PREFIX_NOTE));
      items.forEach((item, i) => parts.push(h('div', { class: 'pv-item' + (codes[i] ? ' pv-with-qr' : '') },
        codes[i],
        h('dl', {}, s.fields.filter(f => has(item[f.k])).map(f => [h('dt', {}, f.label), h('dd', {}, item[f.k])])))));
    } else {
      const fields = s.fields.filter(f => has(v[f.k]));
      if (!fields.length) continue;
      parts.push(heading(s, s.title));
      parts.push(h('dl', {}, fields.map(f => [h('dt', {}, f.label), h('dd', {}, v[f.k])])));
    }
  }
  if (unknownSections(d).length) {
    parts.push(h('p', {}, '⚠️ This file also has information added by a newer version of Amanah, which cannot be shown here. It is kept safe when you save. Open the newest version of Amanah to see it.'));
  }
  return parts;
}

function sheetScope() { return document.querySelector('input[name="sheet-scope"]:checked').value; }

/**
 * Who goes on the contact sheet. 'people' keeps the order of "People to inform";
 * 'all' adds everyone in the kept contacts file, A-Z. Anyone marked
 * "Do NOT contact" is left out, even if they are also in the contacts file.
 */
function sheetPeople(scope) {
  const listed = state.data.contacts.filter(c => [c.name, c.phone, c.email].some(v => String(v ?? '').trim()));
  const names = c => String(c.name ?? '').trim().toLowerCase();
  const numbers = c => String(c.phone ?? '').split(/[,;/\n]/).map(p => p.replace(/\D/g, '').slice(-9)).filter(p => p.length > 5);
  const wanted = listed.filter(c => c.role !== 'Do NOT contact');
  if (scope !== 'all' || !state.data.contactsFile) return wanted;

  const avoid = listed.filter(c => c.role === 'Do NOT contact');
  const avoidNames = new Set(avoid.map(names).filter(Boolean)), avoidNumbers = new Set(avoid.flatMap(numbers));
  const key = c => names(c) + '|' + (numbers(c)[0] || '');
  const seen = new Set(wanted.map(key));
  const extra = parseVCards(state.data.contactsFile.vcf).filter(c => {
    if (avoidNames.has(names(c)) || numbers(c).some(n => avoidNumbers.has(n)) || seen.has(key(c))) return false;
    seen.add(key(c));
    return true;
  });
  return [...wanted, ...extra].sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? '')));
}

/** Small cards, four to a row: name, first number (or email) and QR code. */
function contactSheet(people) {
  return h('div', { class: 'pv-sheet' }, people.map(c => {
    const phone = String(c.phone ?? '').split(/[,;/\n]/).map(p => p.trim()).find(Boolean);
    return h('div', { class: 'pv-card' },
      contactQr(c),
      h('strong', {}, c.name || '(no name)'),
      h('span', {}, phone || c.email || 'No number'));
  }));
}

/** The sections that will be printed, for choosing which get their own pages. */
function printedSections(d) {
  const ids = [];
  documentParts(d, false, id => { ids.push(id); return false; });
  return SCHEMA.filter(s => ids.includes(s.id));
}

const whatBoxes = () => [...$('what-list').querySelectorAll('input[name="what"]')];
const ownPageBoxes = () => [...$('what-list').querySelectorAll('input[name="own"]')];

/** Is this section wanted in the printed copy? "steps" is the first steps list. */
function printsSection(id) {
  return !$('print-some').checked || whatBoxes().some(b => b.value === id && b.checked);
}

/** Leaving out "People to inform" also turns off the sheet with the same people on it. */
function onWhatChanged(e) {
  if (e.target.name === 'what' && e.target.value === 'contacts' && !e.target.checked) $('print-sheet').checked = false;
  updatePrintOptions();
}

function updatePrintOptions() {
  const cf = state.data.contactsFile;
  const sheet = $('print-sheet').checked;
  const only = sheet && $('sheet-only').checked;
  $('sheet-options').hidden = !sheet;
  $('sheet-scopes').hidden = !cf;
  $('print-what-area').hidden = only || !whatBoxes().length;
  $('what-options').hidden = !$('print-some').checked;
  $('what-toggle').textContent = whatBoxes().some(b => b.checked) ? 'Leave all out' : 'Print all';
  ownPageBoxes().forEach(b => { b.disabled = !printsSection(b.value); });
  $('own-toggle').textContent = ownPageBoxes().some(b => b.checked) ? 'No own pages' : 'Give each its own page';
  const nothing = $('print-some').checked && !whatBoxes().some(b => b.checked);
  $('print-go').disabled = nothing && !sheet && !(cf && $('print-all').checked);
  $('print-qr-area').hidden = only || !printsSection('contacts') || !state.data.contacts.some(c => contactQr(c));
  $('print-all-area').hidden = only || !cf;
  if (sheet) {
    const n = sheetPeople(sheetScope()).length, pages = Math.ceil((n + 4) / 20); // the heading takes one row of the first page
    $('sheet-size').textContent = `${n} ${n === 1 ? 'contact' : 'contacts'}, about ${pages} ${pages === 1 ? 'page' : 'pages'}.`;
  }
}

function openPrintDialog() {
  const cf = state.data.contactsFile;
  const people = sheetPeople('people').length;
  // The contact sheet is the recommended default. It already has everyone's QR
  // code, so the codes beside "People to inform" start off. Printing the whole
  // contacts file is never a default: it puts other people's details on paper.
  $('print-sheet-area').hidden = !sheetPeople('all').length;
  $('print-sheet').checked = people > 0;
  $('sheet-only').checked = false;
  $('sheet-people').disabled = !people;
  document.querySelector(`input[name="sheet-scope"][value="${people ? 'people' : 'all'}"]`).checked = true;
  $('print-qr').checked = false;
  $('print-all').checked = false;
  const sections = printedSections(state.data);
  const box = (id, title) => h('div', { class: 'what-row' },
    h('label', {}, h('input', { type: 'checkbox', name: 'what', value: id, checked: true }), title),
    h('label', { class: 'own' }, h('input', { type: 'checkbox', name: 'own', value: id, 'aria-label': 'Own page: ' + title }), 'Own page'));
  $('what-list').replaceChildren(...(sections.length ? [box('steps', 'First steps for my family')] : []), ...sections.map(s => box(s.id, s.title)));
  document.querySelector('input[name="print-what"][value="all"]').checked = true;
  $('print-all-count').textContent = cf ? (cf.count === 1 ? 'the 1 contact' : `all ${cf.count} contacts`) : '';
  updatePrintOptions();
  $('dlg-print').showModal();
}

/** Everyone in the kept contacts file, as a compact A-Z table. */
function allContactsTable(cf) {
  const people = parseVCards(cf.vcf).sort((a, b) => a.name.localeCompare(b.name));
  return h('table', { class: 'pv-contacts' },
    h('thead', {}, h('tr', {}, ['Name', 'Phone', 'Email'].map(t => h('th', {}, t)))),
    h('tbody', {}, people.map(p => h('tr', {}, [p.name, p.phone, p.email].map(v => h('td', {}, v))))));
}

function buildPrintView() {
  const d = state.data;
  const sheet = $('print-sheet').checked ? contactSheet(sheetPeople(sheetScope())) : null;
  const scanHint = 'To add someone to a phone, open its camera and point it at their square code.' + QR_PREFIX_NOTE;
  if (sheet && $('sheet-only').checked) {
    $('print-view').replaceChildren(
      h('h1', {}, 'Contacts'),
      h('p', { class: 'pv-meta' }, scanHint + ' This copy is not encrypted. Keep it safe.'),
      sheet);
    return;
  }
  // A section with its own pages starts on a new page, and so does whatever follows it.
  const own = new Set($('print-some').checked ? ownPageBoxes().filter(b => b.checked).map(b => b.value) : []);
  const steps = printsSection('steps');
  let previous = steps ? 'steps' : null;
  const newPage = id => {
    const yes = previous !== null && (own.has(id) || own.has(previous)); // the first thing follows the title
    previous = id;
    return yes;
  };
  const parts = [
    h('h1', {}, 'Final wishes of ' + (d.me.fullName || '—')),
    h('p', { class: 'pv-meta' }, 'Printed ' + new Date().toLocaleDateString() + ' · This copy is not encrypted. Keep it safe.'),
    whatBoxes().some(b => !printsSection(b.value)) ? h('p', { class: 'pv-meta' }, 'This copy has only some of the sections. It is not the full document.') : '',
    ...(steps ? [h('h2', {}, 'First steps for my family'), h('ol', {}, FIRST_STEPS.map(s => h('li', {}, s)))] : []),
    ...documentParts(d, $('print-qr').checked, newPage, printsSection),
  ];
  if (d.contactsFile && (printsSection('contacts') || $('print-all').checked)) {
    const all = $('print-all').checked;
    parts.push(h('h2', { class: newPage('contactsFile') ? 'pv-new-page' : null }, all ? 'All contacts' : 'Contacts file'));
    if (all) parts.push(allContactsTable(d.contactsFile));
    parts.push(h('p', {}, `The digital Amanah file also contains a contacts file with ${d.contactsFile.count} contacts (${d.contactsFile.fileName}). Open the Amanah file on the website, go to “People to inform” and choose “Download .vcf” to add them all to a phone.`));
  }
  parts.push(h('p', { class: 'pv-meta' }, 'This document records personal wishes. It is not in itself a legally valid will.'));
  if (sheet) {
    parts.push(h('h2', { class: 'pv-new-page' }, 'Contact sheet'), h('p', { class: 'pv-meta' }, scanHint), sheet);
  }
  $('print-view').replaceChildren(...parts);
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
  if (EMBEDDED) { showReader(); return; }
  saveDraftNow();
  state.data = null;
  state.dirty = false;
  setHistory(null, []);
  state.zone = '';
  setProtection(null, null);
  setFile(null);
  $('panel').replaceChildren();
  $('print-view').replaceChildren();
  showHome();
}

function openWipeDialog() {
  // Make sure the latest draft is loaded so "Save, then close" has data to save.
  if (!state.data) {
    const d = loadDraft();
    if (d) restoreDraft(d);
  } else {
    saveDraftNow();
  }
  const dirty = state.dirty;
  const empty = !state.data || !SCHEMA.some(sectionCount);
  $('wipe-status').textContent = !dirty
    ? (empty ? 'There is nothing written here yet.' : 'Everything is saved in your file, so it is safe to close as long as you still have that file.')
    : state.protect
      ? 'Your latest changes are NOT in your saved file yet. If you close without saving, those changes will be gone for good.'
      : 'This is NOT saved to a file yet, so it may be your only copy. If you close without saving, it will be gone for good.';
  $('wipe-status').parentElement.className = 'check ' + (dirty ? 'warn' : 'ok');
  // Offer saving only when there is something to save, and name the risky choice plainly.
  $('wipe-save').hidden = !dirty;
  $('wipe-go').textContent = dirty ? 'Close without saving' : 'Close file';
  $('wipe-go').className = 'btn ' + (dirty ? 'danger' : 'primary');
  $('dlg-wipe').showModal();
}

function doWipe() {
  wipeDraft();
  state.data = null;
  state.dirty = false;
  setHistory(null, []);
  state.zone = '';
  setProtection(null, null);
  setFile(null);
  state.wipeAfterSave = false;
  $('panel').replaceChildren();
  $('print-view').replaceChildren();
  showHome();
  toast('File closed and removed from this browser. To carry on, open your saved file.');
}

/* ------------------------------------------------------------------ *
 * Wire up
 * ------------------------------------------------------------------ */

$('btn-new').addEventListener('click', () => {
  if (!okToReplaceDraft()) return;
  state.data = emptyData();
  setHistory(null, []);
  state.zone = '';
  setProtection(null, null);
  setFile(null);
  state.current = 'me';
  state.dirty = false;
  saveDraftNow();
  showEditor();
});
$('btn-open').addEventListener('click', chooseFile);
$('btn-open-top').addEventListener('click', chooseFile);

// Drag and drop a file anywhere on the page to open it.
window.addEventListener('dragover', e => {
  if (![...e.dataTransfer.types].includes('Files')) return;
  e.preventDefault();
  document.body.classList.add('dropping');
});
window.addEventListener('dragleave', e => {
  if (!e.relatedTarget) document.body.classList.remove('dropping');
});
window.addEventListener('drop', async e => {
  e.preventDefault();
  document.body.classList.remove('dropping');
  if (EMBEDDED) return; // this page is for its own file only
  const f = e.dataTransfer.files[0];
  if (!f) return;
  // The handle must be requested before the drop event ends.
  const item = [...e.dataTransfer.items].find(i => i.kind === 'file');
  const pending = canUpdateFiles() ? item?.getAsFileSystemHandle?.() : null;
  const handle = await Promise.resolve(pending).catch(() => null);
  openFile(f, handle?.kind === 'file' ? handle : null);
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
  let kept = null;
  if ($('keep-vcf').checked) {
    const cards = keepScope() === 'all' ? importCandidates : chosen;
    if (cards.length) {
      kept = {
        fileName: importFileName || 'contacts.vcf',
        count: cards.length,
        keptAt: new Date().toISOString(),
        vcf: cards.map(c => c.raw).join('\r\n') + '\r\n',
      };
      state.data.contactsFile = kept;
    }
  }
  $('dlg-contacts').close();
  importCandidates = [];
  if (chosen.length) addContacts(chosen);
  else if (kept) { markDirty(); renderPanel(); }
  if (kept) setTimeout(() => toast(`Contacts file kept in your document (${kept.count} contacts).`), chosen.length ? 5200 : 0);
});
$('keep-vcf').addEventListener('change', updateContactCount);
document.querySelectorAll('input[name="keep-scope"]').forEach(r => r.addEventListener('change', updateContactCount));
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
$('btn-zone').addEventListener('click', openZoneDialog);
$('zone-search').addEventListener('input', renderZoneList);
$('zone-search').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  if (e.target.value.trim()) $('zone-list').querySelector('button')?.click(); // the best match
});
window.addEventListener('pagehide', saveDraftNow);
$('file-input').addEventListener('change', onFilePicked);
$('btn-save').addEventListener('click', openSaveDialog);
$('btn-close').addEventListener('click', closeDocument);
$('btn-history').addEventListener('click', openHistoryDialog);
$('history-back').addEventListener('click', showHistoryList);
$('history-back-top').addEventListener('click', showHistoryList);
$('history-clear').addEventListener('click', clearHistory);
$('dlg-history').addEventListener('close', () => $('history-body').replaceChildren());
$('btn-print').addEventListener('click', openPrintDialog);
['print-sheet', 'sheet-only', 'print-all'].forEach(id => $(id).addEventListener('change', updatePrintOptions));
document.querySelectorAll('input[name="print-what"]').forEach(r => r.addEventListener('change', updatePrintOptions));
$('what-list').addEventListener('change', onWhatChanged);
$('what-toggle').addEventListener('click', () => {
  const tick = !whatBoxes().some(b => b.checked);
  whatBoxes().forEach(b => { b.checked = tick; });
  if (!tick) $('print-sheet').checked = false;
  updatePrintOptions();
});
$('own-toggle').addEventListener('click', () => {
  const tick = !ownPageBoxes().some(b => b.checked);
  ownPageBoxes().forEach(b => { b.checked = tick; });
  updatePrintOptions();
});
document.querySelectorAll('input[name="sheet-scope"]').forEach(r => r.addEventListener('change', updatePrintOptions));
$('dlg-print').addEventListener('close', () => {
  const go = $('dlg-print').returnValue === 'print';
  $('dlg-print').returnValue = ''; // so pressing Esc next time does not print
  if (go) { buildPrintView(); setTimeout(() => window.print(), 50); }
});
window.addEventListener('afterprint', () => $('print-view').replaceChildren());

$('form-save').addEventListener('submit', e => doSave(e));
$('btn-save-copy').addEventListener('click', e => doSave(e, true));
$('form-open').addEventListener('submit', doOpen);
document.querySelectorAll('[data-close]').forEach(b =>
  b.addEventListener('click', () => b.closest('dialog').close()));
$('save-pass').addEventListener('input', () => { updateStrength(); updateMatch(true); });
let repeatLength = 0;
$('save-pass2').addEventListener('focus', e => { repeatLength = e.target.value.length; });
$('save-pass2').addEventListener('input', e => {
  // Several letters at once means pasted or filled in, not typed, so it is already finished.
  // (Phone keyboards do not always say that it was a paste.)
  const added = e.target.value.length - repeatLength;
  repeatLength = e.target.value.length;
  updateMatch(added > 1 || /^insertFrom(Paste|Drop)/.test(e.inputType || ''));
});
$('save-pass2').addEventListener('change', () => updateMatch(true)); // left the box
document.querySelectorAll('input[name="protect"]').forEach(r => r.addEventListener('change', updateSaveMode));
$('btn-toggle-pass').addEventListener('click', () => {
  const show = $('save-pass').type === 'password';
  $('save-pass').type = $('save-pass2').type = show ? 'text' : 'password';
  $('btn-toggle-pass').textContent = show ? 'Hide' : 'Show';
});
$('btn-generate').addEventListener('click', () => {
  // Only the first box: typing it again shows they have seen it and written it down.
  $('save-pass').value = generatePassphrase();
  $('save-pass2').value = '';
  $('save-pass').type = $('save-pass2').type = 'text';
  $('btn-toggle-pass').textContent = 'Hide';
  updateStrength();
  updateMatch();
  $('save-error').textContent = 'Write this passphrase down now and keep it safe. Then type it again under “Repeat passphrase”.';
});

wireShare($('home'));
if (EMBEDDED) {
  startFromFile();
} else if (!window.crypto?.subtle) {
  document.querySelector('.assurance').textContent =
    '⚠️ This browser cannot encrypt securely. Please open this page over https:// in an up-to-date browser.';
  $('btn-new').disabled = $('btn-open').disabled = $('btn-open-top').disabled = true;
} else {
  renderResume();
  handleOpenLink();
  window.addEventListener('hashchange', handleOpenLink);
}

}

amanahApp();

// Source code: https://github.com/usmanthedeveloper/amanah-wasiyyah
