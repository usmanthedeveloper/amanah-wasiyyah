// Page numbers, and sections on their own pages.

export default async ({ cmd, until, ev, g, ok }) => {
  await ev(`window.print=()=>{};S('#btn-new').click();
    state.data=normaliseData({me:{fullName:'Test Person'},contacts:[{name:'Zara',phone:'07700 900101'}],
      debts:[{who:'Bank',amount:'100'}],messages:[{to:'Ali',message:'Salam'}]});renderPanel()`);
  const show = () => ev(`S('#print-view').replaceChildren();S('#btn-print').click()`);
  const tick = s => ev(`S('${s}').click()`);
  const print = async () => { await ev(`S('#dlg-print [value=print]').click()`); await until(`S('#print-view').children.length>0`); };
  const breaks = () => g(`[...document.querySelectorAll('#print-view .pv-new-page')].map(e=>e.textContent).join()`);
  const pages = async () => {
    const { data } = await cmd('Page.printToPDF', { preferCSSPageSize: true });
    return Buffer.from(data, 'base64').toString('latin1').match(/\/Type\s*\/Page\b/g).length;
  };

  await show();
  ok('own pages: offered, off by default', await g(`!S('#print-own-area').hidden&&!S('#print-own').checked&&S('#own-options').hidden`));
  await tick('#print-own');
  ok('lists only the sections with something in them, all ticked', await g(`[...document.querySelectorAll('#own-list input')].map(b=>b.value+b.checked).join()`) === 'metrue,contactstrue,debtstrue,messagestrue');
  await tick('#own-toggle');
  ok('untick all, then tick all', await g(`!S('#own-list input:checked')&&S('#own-toggle').textContent==='Tick all'`));
  await tick('#print-sheet');
  await tick('#own-list [value=debts]');
  await print();
  ok('one section: it and the one after start new pages', await breaks() === 'Debts,Personal messages');
  ok('and that makes 3 pages', await pages() === 3);

  await show(); await tick('#print-sheet'); await tick('#print-own'); await print();
  ok('every section: a page each, after the first steps', await breaks() === 'About me,People to inform,Debts,Personal messages' && await pages() === 5);

  await show(); await tick('#print-sheet'); await print();
  ok('off again next time: nothing is split', await breaks() === '' && await pages() <= 2);

  await show(); await tick('#sheet-only');
  ok('contacts only: not offered', await g(`S('#print-own-area').hidden`));
  await ev(`S('#dlg-print').close()`);

  ok('page numbers are in the site styles and in saved files', await g(`/@bottom-right\\s*{[^}]*counter\\(page\\)[^}]*counter\\(pages\\)/.test(appStyles())`));
};
