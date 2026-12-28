// Saving back to the opened file. The browser windows are replaced by stand-ins.

export const options = { fakeFilePicker: true };

export default async ({ base, ev, g, until, ok, sleep, nav, nat, natv, H, save, open, dialogs }) => {



 const pick=m=>ev(`S('input[value=${m}]').click()`);
 const dlg=()=>ev(`S('#btn-save').click()`), fin=async()=>{await sleep(50);await until(`!S('#btn-do-save').disabled`)};
 const go=async(b='#btn-do-save')=>{await ev(`S('${b}').click()`);await fin()}, isOpen=()=>g(`S('#dlg-save').open`), er=()=>g(`S('#save-error').textContent`);
 const cancel=()=>ev(`S('#dlg-save [data-close]').click()`), pw=p=>ev(`S('#save-pass').value=S('#save-pass2').value='${p}'`);
 const unl=async p=>{await until(`S('#dlg-open').open`);await ev(`S('#open-pass').value='${p}';S('#btn-do-open').click()`);await until(`!S('#dlg-open').open`);await sleep(100)};
 await ev(`S('#btn-new').click();setv(fld('Full name (as on official documents)'),'Test Person')`);await nat('A');
 await dlg();ok('new doc: single Save file button',await g(`S('#btn-save-copy').hidden&&S('#btn-do-save').textContent==='Save file'`));await pw('first-pass');
 await ev(`window.nextErr='AbortError'`);await go();ok('cancelling picker keeps dialog, still unsaved',await isOpen()&&await g('state.dirty&&!state.fileHandle')&&await er()==='');
 await go();ok('new doc: picks once, undated name',!await isOpen()&&await g(`picked[1]==='test-person.amanah.html'&&!state.dirty`));
 await nat('B');await dlg();ok('dialog names file',await g(`S('#save-intro').textContent.includes('test-person.amanah.html')&&!S('#btn-save-copy').hidden&&S('#btn-do-save').textContent==='Save'`));
 await go();ok('second save updates same file, no picker',await g(`picked.length===2`)&&await g('names()')==='test-person.amanah.html');
 await nav(base);await ev(`nextName='test-person.amanah.html';S('#btn-open').click()`);await unl('first-pass');ok('reopened file has new data and history',await natv()==='B'&&await H()===1&&await g('!!state.fileHandle'));
 await nat('C');await dlg();await pick('plain');await ev(`nextName=null`);const before=await g(`txt('test-person.amanah.html')`);await go('#btn-save-copy');
 ok('copy: original untouched, doc still unsaved+protected',before===await g(`txt('test-person.amanah.html')`)&&await g(`state.dirty&&state.passphrase==='first-pass'&&state.history.length===1&&state.fileHandle.name==='test-person.amanah.html'`)&&await g(`enc1('test-person-copy.amanah.html').then(x=>x.encrypted===false&&x.data.me.nationality==='C')`));
 await dlg();await go();ok('then update original',await H()===2&&await g(`enc1('test-person.amanah.html').then(x=>x.encrypted)`));
 await nat('D');dialogs.accept=false;await dlg();await ev(`S('#save-history').click()`);const b4=await g(`txt('test-person.amanah.html')`);await go();ok('removing history asks; No leaves file alone',await isOpen()&&dialogs.at(-1).includes('Earlier versions will be removed')&&b4===await g(`txt('test-person.amanah.html')`));await cancel();
 await ev(`const w=await state.fileHandle.createWritable();await w.write('changed elsewhere');await w.close()`);await dlg();await go();ok('outside change asks; No leaves file alone',dialogs.at(-1).includes('changed since you opened')&&await g(`txt('test-person.amanah.html')`)==='changed elsewhere'&&await g('state.dirty'));
 dialogs.accept=true;await go();ok('Yes overwrites',!await isOpen()&&await g(`enc1('test-person.amanah.html').then(x=>x.encrypted)`));
 await nat('E');await ev(`state.fileHandle.requestPermission=async()=>'denied'`);await dlg();await go();ok('permission refused: message, still unsaved',(await er()).includes('not allowed')&&await g('state.dirty'));await ev('delete state.fileHandle.requestPermission');
 await ev(`await (await navigator.storage.getDirectory()).removeEntry('test-person.amanah.html')`);await go();ok('deleted file: clear message',(await er()).includes('could not be updated')&&await g('state.dirty'));
 await ev(`nextErr='SecurityError';window.lastBlob=null`);await go('#btn-save-copy');ok('picker blocked: downloads instead',await g('!!lastBlob')&&!await isOpen());
 await nav(base);await ev(`byText('Continue').click()`);ok('after reload: no file link, history kept',await g('!state.fileHandle')&&await H()===3);
 await dlg();await pick('plain');await go();ok('after reload saves via picker',await g('picked.length===1&&!!state.fileHandle'));
 await nat('F');await dlg();ok('plain file starts on Don\'t protect',await g(`S('input[name=protect]:checked').value==='plain'`));await pick('encrypt');await pw('new-pass');await go();ok('plain file becomes protected in place',await g(`enc1('test-person.amanah.html').then(x=>x.encrypted)`));
 await nat('G');await ev(`S('#btn-wipe').click();S('#dlg-wipe [value=save-then-wipe]').click()`);await until(`S('#dlg-save').open`);await go();await sleep(200);ok('save then wipe',await g(`localStorage.length===0&&!state.fileHandle&&!state.passphrase`));
 await ev(`nextName='test-person.amanah.html';S('#btn-open').click()`);await unl('new-pass');ok('wiped data is in the file',await natv()==='G');
 await ev(`S('#btn-close').click();S('#btn-new').click()`);ok('new doc never inherits the old file',await g('!state.fileHandle'));
};
