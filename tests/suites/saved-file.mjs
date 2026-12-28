// Opening, editing and saving a real saved file from disk, with the security rules on.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const options = { securityRules: true };

export default async ({ base, cmd, ev, g, until, ok, sleep, nav, nat, natv, save, open, rd, dialogs }) => {




 const F=f=>pathToFileURL(path.resolve(f)).href, tx=q=>g(`S('${q}').innerText`), vis=q=>g(`!!S('${q}')&&S('${q}').offsetParent!==null`);
 await cmd('Page.addScriptToEvaluateOnNewDocument',{source:'window.__store=[];'});
 const PLAIN={app:'Amanah',version:1,encrypted:false,savedAt:'2026-12-01T10:00:00Z',data:{me:{fullName:'Test Person',nationality:'A</script><b>x</b>'},contacts:[{name:'Ali',phone:'07700 900111'}]}};
 await ev(`S('#btn-new').click();setv(fld('Full name (as on official documents)'),'Test Person')`);await nat('A</script><b>x');await save('g1.html');
 const src=rd('g1.html');
 ok('protected file leaks nothing, no localhost',!/Test Person|<b>x/.test(src)&&!src.includes(base));
 await nav(F('g1.html'));ok('opens asking for passphrase, app hidden',await vis('#reader-pass')&&!await vis('#app')&&!await vis('#file-plain'));
 await ev(`S('#reader-pass').value='wrong1';S('#reader-go').click()`);await until(`S('#reader-msg').textContent`);ok('wrong passphrase refused',(await tx('#reader-msg')).includes('not correct'));
 const unlock=async()=>{await ev(`S('#reader-pass').value='abc123';S('#reader-go').click()`);await until(`!S('#reader-view').hidden`)};
 await unlock();ok('reads from disk, text stays text',(await tx('#reader-view')).includes('A</script><b>x')&&!await vis('#file-intro'));
 await ev(`byText('Edit').click()`);ok('edits from disk; site-only buttons gone',await natv()==='A</script><b>x'&&!await vis('#btn-wipe')&&!await vis('#btn-open-top')&&await vis('#btn-save'));
 await nat('Second');await ev(`S('#btn-close').click()`);ok('reading view keeps and flags unsaved edit',(await tx('#reader-view')).includes('Second')&&(await tx('#reader-view')).includes('not saved to the file yet'));
 await ev(`byText('Edit').click()`);
 await ev(`S('#btn-save').click()`);ok('same passphrase offered',await g(`S('input[name=protect]:checked').value==='same'`));await ev(`window.lastBlob=null;S('#btn-do-save').click()`);await until(`!S('#dlg-save').open`);fs.writeFileSync('g2.html',await g('lastBlob.text()'));
 ok('nothing left in the browser',await g(`(()=>{try{return localStorage.getItem('amanah.draft.v1')===null}catch(e){return true}})()`));
 await ev(`S('#btn-close').click();byText('Lock').click()`);ok('lock hides everything',await vis('#reader-pass')&&!await vis('#app')&&!(await g(`document.body.innerText`)).includes('Second'));
 await unlock();ok('unlocking again shows the saved edit',(await tx('#reader-view')).includes('Second'));
 await nav(F('g2.html'));await unlock();ok('file saved by a file opens',(await tx('#reader-view')).includes('Second'));
 await ev(`byText('Edit').click();S('#btn-history').click()`);ok('history works inside the file',await g(`document.querySelectorAll('.version').length===2`));await ev(`S('#dlg-history').close()`);
 await nat('Third');await ev(`S('#btn-save').click();window.lastBlob=null;S('#btn-do-save').click()`);await until(`!S('#dlg-save').open`);fs.writeFileSync('g3.html',await g('lastBlob.text()'));
 const code=f=>rd(f).match(/<script>([\s\S]*)<\/script>/)[1], css=f=>rd(f).match(/<style id="amanah-style">([\s\S]*?)<\/style>/)[1];
 ok('app copy identical through generations',code('g1.html')===code('g2.html')&&code('g2.html')===code('g3.html')&&css('g1.html')===css('g3.html')&&Math.abs(rd('g3.html').length-src.length)<4000);
 await nav(F('g3.html'));await unlock();ok('third generation opens',(await tx('#reader-view')).includes('Third'));
 await ev(`window.print=()=>{window.pr=S('#print-view').innerHTML.length};byText('Print / PDF').click();S('#dlg-print [value=print]').click()`);await sleep(250);ok('prints from the file',await g('window.pr>300'));
 // the website still opens it
 await nav(base);await ev(`const dt=new DataTransfer();dt.items.add(new File([${JSON.stringify(rd('g3.html'))}],'g3.amanah.html'));S('#file-input').files=dt.files;S('#file-input').dispatchEvent(new Event('change'))`);
 dialogs.length=0;await until(`S('#dlg-open').open`);await ev(`S('#open-pass').value='abc123';S('#btn-do-open').click()`);await until(`!S('#dlg-open').open`);await sleep(100);ok('website opens and edits it too',await natv()==='Third');
 await save('p1.html',null);ok('unprotected: contents readable without scripts, safely',/<dd>Third<\/dd>/.test(rd('p1.html')));
 await nav(F('p1.html'));ok('unprotected opens straight to the content',await vis('#reader-view')&&(await tx('#reader-view')).includes('Third')&&!await vis('#file-plain'));
 await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:800,deviceScaleFactor:1,mobile:true});await nav(F('g3.html'));await unlock();ok('phone size: no sideways overflow',await g(`document.documentElement.scrollWidth<=390`));
};
