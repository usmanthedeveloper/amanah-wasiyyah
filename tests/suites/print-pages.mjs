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
  ok('own pages: offered, off by default', await g(`!S('#print-what-area').hidden&&!S('[name=own]:checked')&&S('#what-options').hidden`));
  await tick('#print-some');
  await tick('#own-toggle');
  ok('one button gives every section its own page', await g(`!S('[name=own]:not(:checked)')`));
  await tick('#own-toggle');
  ok('and takes them all off again', await g(`!S('[name=own]:checked')`));
  await tick('#print-sheet');
  await tick('[name=own][value=debts]');
  await print();
  ok('one section: it and the one after start new pages', await breaks() === 'Debts,Personal messages');
  ok('and that makes 3 pages', await pages() === 3);

  await show(); await tick('#print-sheet'); await tick('#print-some'); await tick('#own-toggle'); await print();
  ok('every section: a page each, after the first steps', await breaks() === 'About me,People to inform,Debts,Personal messages' && await pages() === 5);

  await show(); await tick('#print-sheet'); await print();
  ok('off again next time: nothing is split', await breaks() === '' && await pages() <= 2);

  await show(); await tick('#sheet-only');
  ok('contacts only: not offered', await g(`S('#print-what-area').hidden`));
  await ev(`S('#dlg-print').close()`);

  ok('page numbers are in the site styles and in saved files', await g(`/@bottom-right\\s*{[^}]*counter\\(page\\)[^}]*counter\\(pages\\)/.test(appStyles())`));
};
