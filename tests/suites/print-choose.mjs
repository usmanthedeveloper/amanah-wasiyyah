// Printing everything, or only chosen sections.

export default async ({ until, ev, g, ok }) => {
  await ev(`window.print=()=>{};S('#btn-new').click();
    state.data=normaliseData({me:{fullName:'Test Person',nationality:'British'},contacts:[{name:'Zara',phone:'07700 900101'}],
      debts:[{who:'SECRETBANK',amount:'100'}],messages:[{to:'Ali',message:'Salam'}]});
    S('#panel').replaceChildren()`);
  const show = () => ev(`S('#print-view').replaceChildren();S('#btn-print').click()`);
  const tick = s => ev(`S('${s}').click()`);
  const print = async () => { await tick('#dlg-print [value=print]'); await until(`S('#print-view').children.length>0`); };
  const heads = () => g(`[...document.querySelectorAll('#print-view h2')].map(e=>e.textContent).join()`);
  const text = () => g(`S('#print-view').textContent`);
  const all = 'First steps for my family,About me,People to inform,Debts,Personal messages';

  await show();
  ok('everything is the default', await g(`S('input[name=print-what]:checked').value==='all'&&S('#what-options').hidden`));
  await tick('#print-sheet'); await print();
  ok('everything: all sections, no partial-copy note', await heads() === all && !(await text()).includes('not the full'));

  await show(); await tick('#print-some');
  ok('choose: lists what is filled in, all ticked', await g(`[...document.querySelectorAll('#what-list [name=what]')].map(b=>b.value+b.checked).join()`) === 'stepstrue,metrue,contactstrue,debtstrue,messagestrue');
  await tick('#what-list [value=debts]');
  ok('a section left out cannot be given its own page', await g(`S('[name=own][value=debts]').disabled&&!S('[name=own][value=me]').disabled`));
  await tick('#print-sheet'); await print();
  ok('debts left out completely, and the copy says it is partial', await heads() === all.replace('Debts,', '') && !(await text()).includes('SECRETBANK') && (await text()).includes('not the full document'));

  await show(); await tick('#print-some'); await tick('#what-list [value=contacts]');
  ok('leaving out people also turns off their contact sheet', await g(`!S('#print-sheet').checked&&S('#print-qr-area').hidden`));
  await print();
  ok('so nobody on the list is printed', !(await text()).includes('Zara') && !(await text()).includes('07700'));

  await show(); await tick('#print-some'); await tick('#what-toggle');
  ok('nothing ticked: cannot continue', await g(`S('#print-go').disabled`));
  await tick('#what-list [value=debts]'); await tick('[name=own][value=debts]');
  ok('one ticked: can continue', !await g(`S('#print-go').disabled`));
  await print();
  ok('debts only, on the first page', await heads() === 'Debts' && await g(`!S('#print-view .pv-new-page')`));

  await ev(`state.data.contactsFile={fileName:'a.vcf',count:1,keptAt:'',vcf:'BEGIN:VCARD\\nFN:Kept\\nTEL:1\\nEND:VCARD'}`);
  await show(); await tick('#print-some'); await tick('#what-list [value=contacts]'); await print();
  ok('leaving out people leaves out the contacts file note', !(await heads()).includes('Contacts file'));
  await show(); await tick('#print-sheet'); await print();
  ok('back to everything next time', await heads() === all + ',Contacts file');
};
