// What the Clear draft window says in each situation.

export default async ({ cmd, ev, g, ok, until, sleep, nat, save }) => {




 const box=async()=>{await ev(`S('#btn-wipe').click()`);const t=await g(`S('#dlg-wipe').innerText`);return t}, cancel=()=>ev(`S('#dlg-wipe [data-close]').click()`);
 ok('the word wipe is gone from the page',await g(`!/\\bwip(e|ed|ing)\\b/i.test(document.documentElement.textContent)`));
 await ev(`S('#btn-new').click()`);ok('empty draft',(await box()).includes('This draft is empty'));await cancel();
 await nat('A');let t=await box();ok('never saved: may be only copy',t.includes('may be your only copy')&&t.includes('Your saved files are not deleted'));await cancel();
 await save('w.html');ok('saved: safe to clear',(await box()).includes('also in your saved file'));await cancel();
 await nat('B');ok('newer changes: warns about those only',(await box()).includes('latest changes are NOT in your saved file'));await cancel();
 await ev(`S('#btn-close').click()`);ok('home button renamed',await g(`!!byText('Clear this draft')`));
 await ev(`byText('Clear this draft').click();S('#dlg-wipe [value=wipe]').click()`);await until(`localStorage.length===0&&!!S('.toast:last-of-type')`);ok('clears the draft and says files are safe',await g(`localStorage.length===0&&S('.toast:last-of-type').textContent.includes('saved files are not affected')`));
 await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:800,deviceScaleFactor:1,mobile:true});await ev(`S('#btn-new').click()`);await sleep(150);ok('phone: buttons fit',await g(`document.documentElement.scrollWidth<=390&&S('#btn-wipe').offsetHeight===S('#btn-save').offsetHeight`));
};
