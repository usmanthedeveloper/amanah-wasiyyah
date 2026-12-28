// Saving, version history, opening files and clearing the draft.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export default async ({ base, cmd, ev, g, until, ok, sleep, nav, nat, natv, H, save, open, rd, dialogs }) => {

 await ev(`S('#btn-new').click();setv(fld('Full name (as on official documents)'),'Test Person')`);await nat('SECRETONE');
 ok('5 characters refused',(await ev(`S('#btn-save').click();S('#save-pass').value=S('#save-pass2').value='abc12';S('#btn-do-save').click();const t=S('#save-error').textContent;S('#dlg-save [data-close]').click();return t`)).includes('at least 6'));
 ok('first save: 6 chars ok, no history option',await save('v1.html')===false&&await H()===0);
 await save('v1b.html');ok('unchanged save adds no version',await H()===0);
 await nat('Two');await ev(`byText('Debts').click();S('.btn.add').click();setv(fld('Person / organisation'),'Ali')`);
 ok('second save offers and keeps history',await save('v2.html')&&await H()===1);
 ok('encrypted file leaks no text',!/SECRETONE|Test Person/.test(rd('v2.html')));
 await nav(base);await ev(`byText('Continue').click()`);ok('history survives reload',await H()===1);
 await open('v2.html');ok('history opens from file',await H()===1);
 await ev(`S('#btn-history').click()`);const t=await g(`S('#history-body').innerText`);ok('list text',/Debts: 1 added/.test(t)&&/Nationality changed/.test(t)&&/\(current\)/.test(t));
 await ev(`[...document.querySelectorAll('.version')].at(-1).querySelector('button').click()`);ok('view old version',(await g(`S('#history-body').innerText`)).includes('SECRETONE'));
 await ev(`byText('Restore this version').click();byText('About me').click()`);ok('restore',await natv()==='SECRETONE'&&await g('state.data.debts.length===0&&state.dirty'));
 await save('v3.html');ok('replaced version is kept',await H()===2&&await g('state.history[1].data.debts.length')===1);
 await nat('Three');const n=dialogs.length;await ev(`S('#btn-history').click();byText('Restore').click()`);ok('asks before losing edits, returns to last save',dialogs.length===n+1&&await natv()==='SECRETONE');
 await nat('Clean');await save('nohist.html',null,false);ok('save without history',!rd('nohist.html').includes('SECRETONE')&&await H()===3);
 await nat('Clean2');await save('plain.html',null);ok('plain file has history',rd('plain.html').includes('SECRETONE'));
 await nat('Clean3');await ev(`S('#btn-history').click();S('#history-clear').click();S('#dlg-history').close()`);await save('cleared.html',null);
 ok('deleting versions removes old text',!/SECRETONE|Clean2/.test(rd('cleared.html'))&&await H()===0);
 for(let i=0;i<13;i++){await nat('n'+i);await save('many.html',null)}ok('capped at 10',await H()===10);
 await ev(`state.data.contactsFile={fileName:'a.vcf',count:1,keptAt:'',vcf:'BIGVCF'};markDirty()`);await nat('z');await save('vc.html',null);await nat('zz');await save('vc.html',null);
 ok('contacts file stored once',rd('vc.html').split('BIGVCF').length===2);
 await ev(`S('#btn-history').click();byText('Restore').click()`);ok('contacts file kept on restore',await g(`state.data.contactsFile.vcf==='BIGVCF'&&fld('Nationality').value==='z'`));
 ok('print view',await ev(`buildPrintView();const t=S('#print-view').textContent;S('#print-view').replaceChildren();return t.includes('Final wishes of Test Person')&&t.includes('Nationality')&&t.includes('contacts file with 1')`));
 fs.writeFileSync('old.amanah',rd('nohist.html').match(/id="amanah-data">(.*?)<\/script>/s)[1]);await open('old.amanah',null);ok('file with no history opens',await H()===0&&await natv()==='Clean');
 await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:800,deviceScaleFactor:1,mobile:true});
 await ev(`S('#btn-wipe').click();S('#dlg-wipe [value=wipe]').click()`);await sleep(200);ok('wipe clears everything',await g(`localStorage.length===0&&state.saved===null&&state.history.length===0`));
 await nav(pathToFileURL(path.resolve('v2.html')).href);await ev(`S('#reader-pass').value='abc123';S('#reader-go').click()`);await until(`!S('#reader-view').hidden`);const r=await g(`S('#reader-view').innerText`);
 ok('family reader: latest only, with note',/see the earlier version, choose Edit/.test(r)&&!/SECRETONE/.test(r)&&/Ali/.test(r));
 await nav(pathToFileURL(path.resolve('plain.html')).href);ok('reader, unprotected file',(await g(`S('#reader-view').innerText`)).includes('Clean2'));
};
