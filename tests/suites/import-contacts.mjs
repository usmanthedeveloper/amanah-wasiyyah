// The same number held twice for one person is imported once.

export default async ({ ev, g, until, ok }) => {
  const same = async (name, list, want) => ok(name, JSON.stringify(await g(`uniqueNumbers(${JSON.stringify(list)})`)) === JSON.stringify(want));
  await same('exact repeat', ['07700 900101', '07700 900101'], ['07700 900101']);
  await same('different spacing', ['07700 900101', '07700900101', '(07700) 900-101'], ['07700 900101']);
  await same('with and without +44: keeps +44', ['07700 900101', '+447700900101'], ['+447700900101']);
  await same('0044 is the same as +44', ['+44 7700 900101', '00447700900101'], ['+44 7700 900101']);
  await same('+44 (0) stays usable', ['+44 7700 900101', '447700900101'], ['+44 7700 900101']);
  await same('US number without its code', ['(202) 555-0101', '+1 202 555 0101'], ['+1 202 555 0101']);
  await same('three-digit country code', ['0301 2345678', '+923012345678'], ['+923012345678']);
  await same('really different numbers all stay, in order', ['07700 900101', '0113 496 0000', '+44 7700 900102'], ['07700 900101', '0113 496 0000', '+44 7700 900102']);
  await same('same ending, different countries: both stay', ['+44 7700 900101', '+92 7700 900101'], ['+44 7700 900101', '+92 7700 900101']);
  await same('short codes stay', ['999', '+44 1632 960999'], ['999', '+44 1632 960999']);
  await same('blanks ignored', ['', ' ', '07700 900101'], ['07700 900101']);

  // The Android picker, replaced by a stand-in that answers as a phone would.
  await ev(`S('#btn-new').click();
    window.ContactsManager=window.ContactsManager||function(){};
    Object.defineProperty(navigator,'contacts',{configurable:true,value:{
      getProperties:async()=>['name','tel','email'],
      select:async()=>[{name:['Zara Test'],tel:['+44 7700 900101','07700900101','+447700900101','0113 496 0000'],email:['z@example.com','Z@example.com']}]}});
    byText('People to inform').click();byText('Pick from my phone').click()`);
  await until(`state.data.contacts.length>0`);
  ok('picked from the phone: each number and email once', await g(`JSON.stringify(state.data.contacts.map(c=>[c.name,c.phone,c.email]))`) === '[["Zara Test","+44 7700 900101, 0113 496 0000","z@example.com"]]');
  ok('contacts file: the same', await g(`parseVCards('BEGIN:VCARD\\nFN:A\\nTEL:07700 900101\\nTEL:+447700900101\\nEND:VCARD')[0].phone`) === '+447700900101');
};
