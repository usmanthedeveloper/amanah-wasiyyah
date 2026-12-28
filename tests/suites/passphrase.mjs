// Keeping, changing and dropping the passphrase when saving again.
import fs from 'node:fs';

export default async ({ base, ev, g, until, ok, nav, nat, natv, save, open, rd }) => {


 const dlg=()=>ev(`S('#btn-save').click();return {mode:S('input[name=protect]:checked').value,same:!S('#choice-same').hidden,again:!S('#pass-again').hidden,area:!S('#pass-area').hidden,warn:!S('#plain-warning').hidden,title:S('#encrypt-title').textContent}`);
 const go=async f=>{await ev(`window.lastBlob=null;S('#btn-do-save').click()`);await until(`!S('#dlg-save').open`);fs.writeFileSync(f,await g('lastBlob.text()'))};
 const pick=m=>ev(`S('input[value=${m}]').click()`), cancel=()=>ev(`S('#dlg-save [data-close]').click()`);
 await ev(`S('#btn-new').click()`);await nat('A');let d=await dlg();ok('new document: asks for passphrase',d.mode==='encrypt'&&!d.same&&!d.again&&d.title.includes('Protect'));await cancel();
 await save('p1.html','first-pass');d=await dlg();ok('after saving: same preselected',d.mode==='same'&&d.same&&!d.area&&!d.warn);await cancel();
 await nav(base);await open('p1.html','first-pass');await nat('B');d=await dlg();ok('opened protected: same preselected, no fields',d.mode==='same'&&!d.area);
 await go('p2.html');ok('no plaintext',JSON.parse(rd('p2.html').match(/id="amanah-data">(.*?)<\/script>/s)[1]).encrypted===true);
 await open('p2.html','first-pass');ok('same passphrase opens new file',await natv()==='B');
 ok('passphrase not in browser storage',await g(`!JSON.stringify(localStorage).includes('first-pass')`));
 await dlg();await pick('plain');ok('switch to unprotected warns',await g(`!S('#plain-warning').hidden&&S('#pass-area').hidden`));await go('q.html');ok('unprotected copy readable',JSON.parse(rd('q.html').match(/id="amanah-data">(.*?)<\/script>/s)[1]).encrypted===false);
 d=await dlg();ok('next save is protected again',d.mode==='same');
 await pick('encrypt');await ev(`S('#btn-do-save').click()`);ok('different passphrase is validated',await g(`S('#dlg-save').open&&S('#save-error').textContent.includes('at least 6')`));
 await ev(`S('#save-pass').value=S('#save-pass2').value='second-pass'`);await go('p3.html');await open('p3.html','second-pass');ok('changed passphrase works',await natv()==='B');
 await ev(`await openFile(new File([${JSON.stringify(rd('p3.html'))}],'f'));S('#open-pass').value='first-pass';S('#btn-do-open').click()`);await until(`S('#open-error').textContent`);ok('old passphrase no longer opens it',await g(`S('#open-error').textContent.includes('not correct')&&state.passphrase==='second-pass'`));await ev(`S('#dlg-open').close()`);
 await nav(base);await ev(`byText('Continue').click()`);d=await dlg();ok('after reload: asks again and explains',d.mode==='encrypt'&&!d.same&&d.again);await cancel();
 await open('q.html',null);d=await dlg();ok('opened unprotected: starts on Don\'t protect',d.mode==='plain'&&!d.same&&d.warn);await cancel();
 await open('p3.html','second-pass');await ev(`S('#btn-close').click()`);ok('Home forgets passphrase',await g('state.passphrase===null'));
 await ev(`S('#btn-new').click()`);d=await dlg();ok('new document does not inherit protection',d.mode==='encrypt'&&!d.same&&!d.again);
};
