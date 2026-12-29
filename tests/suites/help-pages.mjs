// Help pages in the menu show the home page text.

import { createHash } from 'node:crypto';

export default async ({ base, cmd, ev, g, ok, sleep, nat, natv }) => {


 ok('home page: all 7 sections start closed, with only their headings showing',await g(`(()=>{const d=[...document.querySelectorAll('#home details.how')];return d.length===7&&d.every(x=>!x.open&&x.querySelector('summary h2').checkVisibility()&&x.offsetHeight<80)})()`));
 await ev(`S('[data-help=how] summary').click()`);ok('tapping a heading opens just that one',await g(`[...document.querySelectorAll('#home details.how')].filter(x=>x.open).map(x=>x.dataset.help).join()==='how'&&S('.steps').checkVisibility()`));
 await ev(`S('[data-help=how] summary').click()`);ok('tapping again closes it',await g(`!S('[data-help=how]').open`));
 await ev(`document.querySelectorAll('#home details.how').forEach(d=>d.open=true)`);
 ok('on home page: 6 groups',await g(`[...document.querySelectorAll('#tips-content .tip')].filter(e=>e.offsetParent).length===6`));
 await ev(`S('#tips-content').scrollIntoView({block:'start'});window.scrollBy(0,-130)`);

 // Checked word for word against the sources. If you change a quote on purpose, check it again, then update this.
 const quotes=await g(`[...document.querySelectorAll('#home .quote')].map(q=>[q.querySelector('blockquote').textContent,q.querySelector('a').getAttribute('href')])`);
 ok('Qur’an and hadith quotes and links unchanged since they were checked',quotes.length===11&&createHash('sha256').update(JSON.stringify(quotes)).digest('hex')==='152d58b2a1c58c486a4a112a7dc05c6b5ba168c761ca9b6c445adac0919cc61b');
 await ev(`S('#btn-new').click()`);await nat('Kept');await ev(`byText('Debts').click()`);
 const lab=['Recommendations','How it works','What do I need?','Your privacy','File storage','Qur’an and hadith','Share Amanah'], key=['tips','how','devices','privacy','storage','sources','share'];
 ok('7 help pages in menu',JSON.stringify(await g(`[...document.querySelectorAll('.nav-help .nav-label')].map(e=>e.textContent)`))===JSON.stringify(lab));
 for(let i=0;i<7;i++){await ev(`document.querySelectorAll('.nav-help')[${i}].click()`);await sleep(80);
  ok(lab[i]+': same text as home, one active, no repeated ids',await g(`(()=>{const n=t=>t.replace(/\\s+/g,'');const sec=S('[data-help=${key[i]}]').cloneNode(true);sec.querySelector('summary').remove();const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return n(S('.help-page').textContent)===n(sec.textContent)&&n(sec.textContent).length>80&&S('.help-page').innerText.length>80&&!S('.help-page summary')&&document.querySelectorAll('.nav-item.active').length===1&&S('.nav-item.active').textContent.includes(${JSON.stringify(lab[i])})&&new Set(ids).size===ids.length})()`)); }
 await ev(`window.cp=null;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{cp=t}}});S('.help-page .copy-link').click()`);await sleep(80);ok('copy link works on the menu page',await g(`cp==='${base}'&&S('.help-page .share-link').value===cp`));
 await ev(`S('.pager .btn').click()`);ok('back returns to the section you were in',await g(`S('#panel h1').textContent.includes('Debts')&&!state.help`));
 await ev(`byText('About me').click()`);ok('answers untouched',await natv()==='Kept');
 await ev(`document.querySelectorAll('.nav-help')[3].click();S('#btn-close').click();byText('Continue').click()`);ok('reopening starts on a section',await g(`!state.help&&!!S('#panel .field')`));
 await ev(`document.querySelectorAll('.nav-help')[2].click()`);await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:800,deviceScaleFactor:1,mobile:true});await sleep(200);ok('phone: no sideways overflow',await g(`document.documentElement.scrollWidth<=390`));
};
