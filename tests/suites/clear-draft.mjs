// Close file: what the window says in each situation, and that nothing is left behind.

export default async ({ cmd, ev, g, ok, until, sleep, nat, save }) => {




 const box=async()=>{await ev(`S('#btn-wipe').click()`);const t=await g(`S('#dlg-wipe').innerText`);return t}, cancel=()=>ev(`S('#dlg-wipe [data-close]').click()`);
 ok('the word wipe is gone from the page',await g(`!/\\bwip(e|ed|ing)\\b/i.test(document.documentElement.textContent)`));
 await ev(`S('#btn-new').click()`);ok('empty draft',(await box()).includes('nothing written here yet'));await cancel();
 await nat('A');let t=await box();ok('never saved: may be only copy',t.includes('may be your only copy')&&t.includes('Your saved files are not deleted'));await cancel();
 await save('w.html');ok('saved: safe to clear',(await box()).includes('Everything is saved in your file')&&await g(`S('#wipe-save').hidden&&S('#wipe-go').textContent==='Close file'`));await cancel();
 await nat('B');ok('newer changes: warns about those only',(await box()).includes('latest changes are NOT in your saved file')&&await g(`!S('#wipe-save').hidden&&S('#wipe-go').textContent==='Close without saving'`));await cancel();
 await ev(`S('#btn-close').click()`);ok('offered on the home page too',await g(`!!byText('Close file')`));
 await ev(`byText('Close file').click();S('#dlg-wipe [value=wipe]').click()`);await until(`localStorage.length===0&&!!S('.toast:last-of-type')`);ok('closing leaves nothing in the browser and says how to carry on',await g(`localStorage.length===0&&S('.toast:last-of-type').textContent.includes('open your saved file')&&!document.body.innerText.includes('Welcome back')`));
 await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:800,deviceScaleFactor:1,mobile:true});await ev(`S('#btn-new').click()`);await sleep(150);ok('phone: buttons fit',await g(`document.documentElement.scrollWidth<=390&&S('#btn-wipe').offsetHeight===S('#btn-save').offsetHeight`));
 // Save, then close: saved first, then removed. Cancelling the save keeps everything.
 await nat('C');await ev(`S('#btn-wipe').click();S('#wipe-save').click()`);await until(`S('#dlg-save').open`);await ev(`S('#dlg-save').close()`);await sleep(150);
 ok('save cancelled: nothing is lost',await g(`!!state.data&&state.data.me.nationality==='C'&&state.dirty&&!S('#editor').hidden`));
 await ev(`S('#btn-wipe').click();S('#wipe-save').click()`);await until(`S('#dlg-save').open`);
 await ev(`window.lastBlob=null;S('input[name=protect][value=plain]').click();S('#btn-do-save').click()`);await until(`localStorage.length===0&&!S('#home').hidden`);
 ok('save, then close: file saved, browser empty',await g(`!!lastBlob&&state.data===null`));
};
