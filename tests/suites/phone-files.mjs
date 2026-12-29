// Browsers that cannot update files in place, such as Safari on an iPhone.

export default async ({ cmd, ev, g, until, ok, nat, natv, save }) => {
  await ev(`delete window.showOpenFilePicker;window.showOpenFilePicker=undefined;window.showSaveFilePicker=undefined;
    window.clicked=0;HTMLInputElement.prototype.click=function(){if(this.id==='file-input')window.clicked++}`);
  await ev(`S('#btn-new').click();S('#btn-open-top').click()`);
  ok('Open file uses the phone’s own chooser', await g(`window.clicked===1`));
  ok('which is not limited, so files on the phone and in cloud apps can be picked', await g(`(()=>{const i=S('#file-input');return !i.accept&&!i.hasAttribute('capture')&&!i.disabled})()`));

  // The download must survive a slow answer to "Do you want to download?"
  await nat('Saved on a phone');
  await ev(`window.later=[];const t=window.setTimeout;window.setTimeout=(f,ms,...a)=>{if(ms>=5000)later.push([String(f),ms]);return t(f,ms,...a)}`);
  await save('phone.html');
  ok('the download stays ready for minutes, not seconds', await g(`later.some(([f,ms])=>f.includes('revokeObjectURL')&&ms>=300000)`));

  // A cloud app may hand over the file with an odd name and no type.
  await nat('changed');
  await ev(`window.confirm=()=>true;const text=await lastBlob.text();const d=new DataTransfer();d.items.add(new File([text],'document',{type:''}));
    S('#file-input').files=d.files;S('#file-input').dispatchEvent(new Event('change'))`);
  await until(`S('#dlg-open').open||fld('Nationality').value==='Saved on a phone'`);
  await ev(`if(S('#dlg-open').open){S('#open-pass').value='abc123';S('#btn-do-open').click()}`);
  await until(`!S('#dlg-open').open&&fld('Nationality').value!=='changed'`);
  ok('opens even without a file name ending or type', await natv() === 'Saved on a phone');

  // The iPhone steps in the save window, and only there.
  const note = async (userAgent, maxTouchPoints) => {
    await cmd('Emulation.setUserAgentOverride', { userAgent });
    await ev(`Object.defineProperty(navigator,'maxTouchPoints',{configurable:true,value:${maxTouchPoints}});S('#btn-save').click()`);
    const shown = await g(`S('#save-iphone').hidden?'':S('#save-iphone').innerText`);
    await ev(`S('#dlg-save').close()`);
    return shown;
  };
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
  const android = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
  ok('iPhone: steps shown, with a reminder to delete the old file', /Download[\s\S]*Files[\s\S]*delete the old one/.test(await note(iphone, 5)));
  ok('iPad: shown too', (await note(mac, 5)).includes('delete the old one'));
  ok('Mac, Android: not shown', await note(mac, 0) === '' && await note(android, 5) === '');
  await ev(`state.saved=null`);
  ok('first save: no talk of an old file', !(await note(iphone, 5)).includes('old one'));
};
