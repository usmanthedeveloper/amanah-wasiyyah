// Highlighting what changed between versions.

export default async ({ cmd, ev, g, ok, sleep, save }) => {


 const load=async(old,now)=>ev(`if(S('#dlg-history').open){await new Promise(r=>{S('#dlg-history').addEventListener('close',r,{once:true});S('#dlg-history').close()})}state.data=normaliseData(${JSON.stringify(now)});state.saved=null;state.history=[normaliseVersion({savedAt:'2026-12-01T10:00:00Z',data:${JSON.stringify(old)}})];openHistoryDialog();byText('View').click()`);
 const marks=()=>g(`[...document.querySelectorAll('.version-view .diff')].map(e=>e.innerText.replace(/\\s+/g,' '))`), body=()=>g(`S('#history-body').innerText`);
 await ev(`S('#btn-new').click()`);
 const me={fullName:'Test Person',nationality:'British',address:'1 Old Street'};
 const debts=[{direction:'I owe',person:'Ali',amount:'100'},{direction:'Owed to me',person:'Sara',amount:'50'},{person:'Gone Ltd',amount:'7'}];
 await load({me,debts},{me:{...me,address:'2 New Road',dob:'1990-01-01'},debts:[{direction:'Owed to me',person:'Sara',amount:'50'},{direction:'I owe',person:'Ali',amount:'250'},{person:'Brand New',amount:'9'}],messages:[{to:'Mum',message:'x'}]});
 let m=await marks();
 ok('changed answer marked with old value',m.some(x=>/Home address/.test(x)&&/1 Old Street/.test(x)));
 ok('answer empty back then is marked',m.some(x=>/Date of birth/.test(x)&&/Empty in this version/.test(x)));
 ok('unchanged answers not marked',!m.some(x=>/British|Sara|Test Person/.test(x))&&/British/.test(await body())&&/Sara/.test(await body()));
 ok('edited debt: only the amount marked',m.some(x=>/^Amount/.test(x)&&/100/.test(x))&&!m.some(x=>/Ali/.test(x)));
 ok('removed entry marked',m.some(x=>/Not in your document now/.test(x)&&/Gone Ltd/.test(x)));
 ok('added entries noted, incl. section absent then',m.filter(x=>/1 entry in your document now is not/.test(x)).length===2);
 
 await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]});
 await load({me,debts},{me,debts});ok('identical: says so, no marks',(await marks()).length===0&&/same as your document now/.test(await body()));
 await load({me,debts},{me,debts:[...debts].reverse()});ok('order only: says so, no marks',(await marks()).length===0&&/different order/.test(await body()));
 await load({other:[{title:'<b>x</b>',value:'a'}]},{other:[{title:'<b>x</b>',value:'b'}]});ok('user text stays text',/<b>x<\/b>/.test(await body())&&(await marks()).length===1);

 await ev(`await new Promise(r=>{S('#dlg-history').addEventListener('close',r,{once:true});S('#dlg-history').close()});const V=(t,d)=>normaliseVersion({savedAt:t,data:d});
 state.history=[V('2026-10-01T10:00:00Z',{me:{nationality:'One',address:'Same St'},debts:[{person:'Ali',amount:'1'}]}),V('2026-11-01T10:00:00Z',{me:{nationality:'Two',address:'Same St'},assets:[{institution:'Bank'}]})];
 state.saved=V('2026-12-01T10:00:00Z',{me:{nationality:'Three',address:'Moved'},assets:[{institution:'Bank'}]});state.data=normaliseData(JSON.parse(JSON.stringify(state.saved.data)));openHistoryDialog()`);
 const view=i=>ev(`showHistoryList();document.querySelectorAll('.version')[${i}].querySelector('button').click()`), pressed=()=>g(`S('.compare [aria-pressed=true]')?.textContent??null`);
 await view(1);m=await marks();ok('switch starts on now',await pressed()==='Your document now'&&m.length===2&&m.some(x=>/Same St/.test(x)));
 await ev(`byText('The version before it').click()`);m=await marks();await cmd('Emulation.setEmulatedMedia',{features:[]});
 ok('compared with version before',await pressed()==='The version before it'&&m.length===3&&m.some(x=>/Changed in this version Two/.test(x))&&m.some(x=>/Added in this version.*Bank/.test(x))&&m.some(x=>/1 entry was removed/.test(x)));
 await view(2);ok('earliest version: no switch, compares with now',await pressed()===null&&(await marks()).some(x=>/Different now/.test(x)));
 await view(0);m=await marks();ok('current version: shows its own changes, no Restore',await pressed()===null&&m.length===2&&m.every(x=>/Changed in this version/.test(x))&&!/Restore/.test(await body()));
 await ev(`state.data.me.nationality='Unsaved'`);await view(1);m=await marks();ok('with unsaved edits, last save compares with now',await pressed()==='Your document now'&&m.length===1&&/Three/.test(m[0]));

 const debtsN=Array.from({length:25},(_,i)=>({person:'P'+i,amount:String(i)}));await load({me,debts:debtsN},{me});
 const vis=q=>g(`(()=>{const e=S('${q}');if(!e||e.hidden)return false;const r=e.getBoundingClientRect(),d=S('#dlg-history').getBoundingClientRect();return r.top>=d.top&&r.bottom<=d.bottom&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()`);
 const T='.dlg-top-actions [data-close]';
 ok('top buttons visible at start, dialog really scrolls',await vis('#history-back-top')&&await vis(T)&&await g(`S('#dlg-history').scrollHeight>S('#dlg-history').clientHeight+500`));
 await ev(`S('#dlg-history').scrollTop=900`);await sleep(150);ok('still visible after scrolling',await vis('#history-back-top')&&await vis(T));
 await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:800,deviceScaleFactor:1,mobile:true});await sleep(200);ok('also on phone size',await vis('#history-back-top')&&await vis(T));
 await ev(`S('#history-back-top').click()`);ok('back works; hidden on the list',await g(`S('#history-back-top').hidden&&!!S('.versions')&&S('#dlg-history').open`));
 await ev(`S('${T}').click()`);ok('close works',await g(`!S('#dlg-history').open`));
};
