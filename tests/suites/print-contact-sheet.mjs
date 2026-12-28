// The contact sheet.

export default async ({ until, ev, g, ok, sleep }) => {


 await ev(`window.print=()=>{};S('#btn-new').click()`);
 const vc=(n,t)=>`BEGIN:VCARD\r\nVERSION:3.0\r\nFN:${n}\r\nTEL:${t}\r\nEND:VCARD`;
 const people=[{name:'Zara First',phone:'+44 7700 900101, 0113 1',role:'Call first'},{name:'Avoid Me',phone:'07700 900999',role:'Do NOT contact'},{name:'Mail Only',email:'m@example.com'},{name:'Name Only'},{name:'A Very Long Name That Goes On And On For Several Lines In A Small Card',phone:'+44 7700 900104'}];
 await ev(`state.data=normaliseData({me:{fullName:'Test Person'},contacts:${JSON.stringify(people)}});renderPanel();S('#btn-print').click()`);
 const ck=i=>ev(`S('${i}').click()`), hid=i=>g(`S('${i}').hidden`), pr=async()=>{await ev(`S('#print-view').replaceChildren();S('#dlg-print [value=print]').click()`);await until(`S('#print-view').children.length>0`)};
 ok('sheet recommended and on by default, for people to inform',!await hid('#print-sheet-area')&&await g(`S('#print-sheet').checked&&!S('#sheet-options').hidden&&S('#sheet-people').checked&&!S('#sheet-only').checked&&S('#print-sheet-area .tag').textContent==='Recommended'`));
 ok('no contacts file: no scope choice',await hid('#sheet-scopes')&&!await hid('#sheet-options')&&/4 contacts, about 1 page\./.test(await g(`S('#sheet-size').textContent`)));
 await pr();const names=()=>g(`[...document.querySelectorAll('.pv-card strong')].map(e=>e.textContent)`);
 let n=await names();ok('people: own order, avoid left out',n.length===4&&n[0]==='Zara First'&&!n.includes('Avoid Me'));
 ok('code only where useful; first number shown',await g(`document.querySelectorAll('.pv-card svg').length===3&&S('.pv-card span').textContent==='+44 7700 900101'`));
 ok('wishes still printed',await g(`S('#print-view').textContent.includes('Final wishes of')`));
 const many=[vc('Zara First','07700900101'),vc('AVOID ME','1'),vc('Other Name','+447700900999')];for(let i=0;i<40;i++)many.push(vc('Contact '+String(i).padStart(2,'0'),'+44 7700 901'+String(i).padStart(3,'0')));
 await ev(`state.data.contactsFile={fileName:'a.vcf',count:43,keptAt:'',vcf:${JSON.stringify(many.join('\r\n'))}};S('#btn-print').click()`);await ck('input[name=sheet-scope][value=all]');await ck('#sheet-only');
 ok('only: other options hidden',await hid('#print-qr-area')&&await hid('#print-all-area')&&/44 contacts, about 3 pages/.test(await g(`S('#sheet-size').textContent`)));
 await pr();n=await names();ok('everyone: A-Z, no duplicate, avoid excluded by name and number',n.length===44&&n[0].startsWith('A Very')&&n.at(-1)==='Zara First'&&!n.some(x=>/avoid|Other Name/i.test(x)));
 ok('only: no wishes in it',await g(`!S('#print-view').textContent.includes('Final wishes')&&!S('#print-view').textContent.includes('Test Person')`));
 const t=await ev(`const big=Array.from({length:500},(_,i)=>({name:'Person Number '+i,phone:'+44 7700 9'+String(i).padStart(5,'0'),email:'person'+i+'@example.com'}));const t=performance.now();contactSheet(big);return performance.now()-t`);
 
 await ev(`S('#btn-print').click()`);ok('options reset next time',await g(`S('#print-sheet').checked&&S('#sheet-people').checked&&!S('#sheet-only').checked`)&&!await hid('#print-qr-area'));
 await ev(`S('#dlg-print').close();state.data.contacts=[];S('#btn-print').click()`);ok('only a contacts file: never on by default',await g(`!S('#print-sheet').checked&&S('#sheet-people').disabled&&!S('#print-sheet-area').hidden`));
 await ck('#print-sheet');await pr();ok('then prints everyone if ticked',(await names()).length===43);
 await ev(`delete state.data.contactsFile;S('#btn-print').click()`);ok('no contacts at all: not offered',await hid('#print-sheet-area'));await pr();ok('and prints normally',await g(`!S('.pv-sheet')&&S('#print-view').textContent.includes('Final wishes')`));
};
