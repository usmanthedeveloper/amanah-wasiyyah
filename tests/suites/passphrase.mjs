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
 // A suggested passphrase has to be typed again, so nobody saves one they never wrote down.
 await ev(`S('#btn-save').click();S('input[name=protect][value=encrypt]').click();S('#save-pass2').value='left over';S('#btn-generate').click()`);
 ok('suggest fills only the first box, where it can be read',await g(`S('#save-pass').value.length>=12&&S('#save-pass').type==='text'&&S('#save-pass2').value===''&&/type it again/.test(S('#save-error').textContent)`));
 await ev(`window.lastBlob=null;S('#btn-do-save').click()`);await until(`/match|same/i.test(S('#save-error').textContent)`);
 ok('cannot save until it is typed again',await g(`!lastBlob&&S('#dlg-save').open&&S('#save-error').textContent!==''`));
 await ev(`S('#save-pass2').value=S('#save-pass').value;S('#btn-do-save').click()`);await until(`!S('#dlg-save').open`);
 ok('then it saves',await g(`!!lastBlob`));
 // The two boxes are compared while typing.
 await ev(`S('#btn-save').click();S('input[name=protect][value=encrypt]').click()`);
 const say=()=>g(`S('#pass-match').textContent`), type=(id,v)=>ev(`setv(S('${id}'),'${v}')`);
 await type('#save-pass','green-river');ok('nothing said before the second box is used',await say()==='');
 for(const n of [1,2,3,4,5])await type('#save-pass2','green'.slice(0,n));ok('right so far: not called wrong yet',await say()==='');
 await type('#save-pass2','greet');ok('wrong letter: says so at once',(await say()).includes('do not match'));
 await type('#save-pass2','green-river');ok('finished and right: says they match',(await say()).includes('✓'));
 await type('#save-pass2','');await type('#save-pass2','green');ok('part of it pasted: says so without leaving the box',(await say()).includes('do not match'));
 await type('#save-pass2','green-river');ok('all of it pasted: says they match',(await say()).includes('✓'));
 await type('#save-pass2','green-riv');await ev(`S('#save-pass2').dispatchEvent(new Event('change'))`);ok('left the box too early: says so',(await say()).includes('do not match'));
 await type('#save-pass2','green-river');await type('#save-pass','green-river2');ok('first box changed afterwards: says so',(await say()).includes('do not match'));
 await ev(`S('#btn-generate').click()`);ok('suggesting again clears it',await say()==='');
 await ev(`S('#dlg-save').close();S('#btn-save').click()`);ok('fresh next time',await say()==='');await ev(`S('#dlg-save').close()`);
};
