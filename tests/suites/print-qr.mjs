// QR codes beside people, and the printed contacts list.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export default async ({ until, root, ev, g, ok, sleep }) => {


 await ev(`window.print=()=>{};S('#btn-new').click()`);
 // plain matrices of many lengths, covering every version
 const texts=[];for(let n=1;n<=412;n+=(n<30?3:9))texts.push(('Aé٣z'+n+'-').repeat(80).slice(0,n));texts.push('x'.repeat(412));for(let i=0;i<texts.length;i++)while(Buffer.byteLength(texts[i])>412)texts[i]=texts[i].slice(0,-1);
 const ms=await g(`${JSON.stringify(texts)}.map(t=>{const m=qrMatrix(t);return m&&m.map(r=>r.map(Number).join(''))})`);
 if(process.env.QR_OUT)fs.writeFileSync(process.env.QR_OUT,JSON.stringify({texts,ms}));
 // Fingerprint of 54 codes (every size) that a separate QR reader decoded correctly. To change the
 // encoder, set QR_OUT to a file name, check those codes with a real reader, then update it.
 ok('QR codes unchanged since they were verified',createHash('sha256').update(JSON.stringify(ms)).digest('hex')==='79b10940c196018016075086178d8ffedd4f3effdbfd95a3fe82c7d79056c44b');
 ok('too long returns nothing',await g(`qrMatrix('x'.repeat(413))===null`));
 const vcf=fs.readFileSync(path.join(root, 'samples/sample-contacts.vcf'), 'utf8');
 await ev(`state.data=normaliseData({me:{fullName:'Test Person'},contacts:[
  {name:'Aisha Rahman',relationship:'Sister',role:'Call first',phone:'+44 7700 900111, 0113 496 0000',email:'aisha@example.com',notes:'PRIVATE NOTE'},
  {name:'محمد أحمد; Jr, \\\\x',phone:'+44 7700 900222'},{name:'Avoid Me',role:'Do NOT contact',phone:'07700 900999'},{name:'No Details',notes:'n'},
  {name:'Long '+'N'.repeat(300),phone:Array(20).fill('+44 7700 900333').join(', '),email:'long@example.com'}]});renderPanel();S('#btn-print').click()`);
 ok('no contacts file: codes-beside option offered, off',await g(`!S('#print-qr-area').hidden&&!S('#print-qr').checked&&S('#print-all-area').hidden`));await ev(`S('#dlg-print').close()`);
 await ev(`const cs=parseVCards(${JSON.stringify(vcf)});window.nAll=cs.length;state.data.contactsFile={fileName:'a.vcf',count:cs.length,keptAt:'',vcf:cs.map(c=>c.raw).join('\\r\\n')};S('#btn-print').click()`);
 ok('contacts file: list option offered, not ticked',await g(`!S('#print-all-area').hidden&&!S('#print-all').checked`));
 const pr=async()=>{await ev(`S('#print-view').replaceChildren();S('#dlg-print [value=print]').click()`);await until(`S('#print-view').children.length>0`)};
 await ev(`S('#print-sheet').click();S('#print-qr').click();S('#print-all').click()`);await pr();
 ok('QR only for contactable people',await g(`document.querySelectorAll('#print-view svg').length`)===3);
 ok('all contacts listed',await g(`document.querySelectorAll('.pv-contacts tbody tr').length===nAll&&nAll===8`));
 await ev(`S('#btn-print').click();S('#print-sheet').click()`);await pr();ok('both off: no codes, no list',await g(`!S('#print-view svg')&&!S('.pv-contacts')&&S('#print-view').textContent.includes('Final wishes of Test Person')`));
 await ev(`S('#print-view').replaceChildren();S('#btn-print').click();S('#dlg-print').close()`);await sleep(150);ok('dismissing does not print',await g(`!S('#print-view').children.length`));
 ok('scanned contacts are saved as "Amanah-" and the name, with no spaces around the dash',await g(`contactQr({name:'Aisha Rahman',phone:'07700 900111'}).outerHTML===qrSvg(['BEGIN:VCARD','VERSION:3.0','N:;Amanah-Aisha Rahman;;;','FN:Amanah-Aisha Rahman','TEL:07700 900111','END:VCARD'].join('\\r\\n')).outerHTML`));
};
