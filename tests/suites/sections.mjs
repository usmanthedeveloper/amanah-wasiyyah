// Newer sections, older files and files from a future version.
import fs from 'node:fs';

export default async ({ base, cmd, ev, g, ok, nav, save, open }) => {



 await ev(`S('#btn-new').click()`);const titles=await g(`SCHEMA.map(s=>s.title)`);
 ok('15 sections, unique ids and field names',titles.length===15&&await g(`new Set(SCHEMA.map(s=>s.id)).size===15&&SCHEMA.every(s=>new Set(s.fields.map(f=>f.k)).size===s.fields.length)`));
 const add=async(t,l,v)=>{await ev(`byText('${t}').click();if(S('.btn.add'))S('.btn.add').click();setv(fld('${l}'),'${v}')`)};
 await add('My family and heirs','Name','FamX');await add('If I am seriously ill','Who should speak for me? (name and phone)','IllX');await add('Held for others','What is it?','HeldX');await add('Workplace','Employer or business name','WorkX');
 await save('n1.html');await ev(`S('#btn-close').click()`);await open('n1.html');
 ok('new sections survive save and reopen',await g(`state.data.family[0].name==='FamX'&&state.data.illness.speaker==='IllX'&&state.data.held[0].what==='HeldX'&&state.data.work[0].employer==='WorkX'`));
 await ev(`buildPrintView()`);const pt=await g(`S('#print-view').textContent`);ok('they print; no newer-version warning',['FamX','IllX','HeldX','WorkX'].every(x=>pt.includes(x))&&!pt.includes('newer version'));
 await ev(`setv(document.querySelector('#panel input'),'Z');byText('Workplace').click();setv(fld('Employer or business name'),'Work2')`);ok('changes described in history',await g(`changedSinceSave().includes('Workplace: 1 changed')`));
 // a file from before today's sections, and one from a future version
 const mk=(f,d,h)=>fs.writeFileSync(f,JSON.stringify({app:'Amanah',version:1,encrypted:false,savedAt:'2026-12-01T10:00:00Z',data:d,...(h?{history:h}:{})}));
 mk('oldv.amanah',{me:{fullName:'Old One'},debts:[{person:'Ali'}]});await open('oldv.amanah',null);ok('older file opens with new sections empty',await g(`state.data.debts[0].person==='Ali'&&state.data.family.length===0&&Object.keys(state.data.illness).length===0`));
 mk('future.amanah',{me:{fullName:'Future',newField:'keepme'},pets2040:[{name:'FUTUREPET'}]},[{savedAt:'2026-11-01T10:00:00Z',data:{me:{},pets2040:[{name:'OLDPET'}]}}]);await open('future.amanah',null);
 await ev(`buildPrintView()`);ok('newer file: says something cannot be shown',(await g(`S('#print-view').textContent`)).includes('newer version of Amanah'));
 await ev(`setv(fld('Nationality'),'Edit')`);await save('fut2.html');await open('fut2.html');ok('newer sections and fields survive edit, save, reopen, in history too',await g(`state.data.pets2040[0].name==='FUTUREPET'&&state.data.me.newField==='keepme'&&state.data.me.nationality==='Edit'&&state.history[0].data.pets2040[0].name==='OLDPET'`));
 await nav(base);await ev(`byText('Continue').click()`);ok('and in the browser draft',await g(`state.data.pets2040[0].name==='FUTUREPET'`));
  // Short pages on a tall phone: the heading must sit right under the menu on every page.
  await cmd('Emulation.setDeviceMetricsOverride', { width: 430, height: 932, deviceScaleFactor: 1, mobile: true });
  await ev(`state.data=null;S('#btn-close').click();S('#btn-new').click()`);
  const gaps = await g(`[...document.querySelectorAll('.nav-item')].map((_,i)=>{document.querySelectorAll('.nav-item')[i].click();window.scrollTo(0,0);return Math.round(S('#panel h1').getBoundingClientRect().top-S('#section-nav').getBoundingClientRect().bottom)})`);
  ok('phone: no gap above the heading on any page', gaps.length === 22 && gaps.every(x => x > 0 && x < 45));
};
