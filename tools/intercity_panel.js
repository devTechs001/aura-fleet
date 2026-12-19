/* Regional route layer opened within existing city 3D/map views.
 * Separate regional frame: never rebase partial corridors into local drive data.
 */
(function(){
  'use strict';
  if(document.getElementById('intercityLauncher'))return;
  const style=document.createElement('style');style.textContent=`
#intercityLauncher{position:fixed;top:16px;right:16px;z-index:45;border:1px solid #9abbab;border-radius:7px;background:#19362ef2;color:#e8f5ee;padding:10px 14px;font:12px system-ui;cursor:pointer}
#intercityDialog{position:fixed;inset:0;width:96vw;height:94dvh;max-width:none;max-height:none;padding:0;border:1px solid #7eaa95;border-radius:10px;background:#101f29;color:#edf5ee;box-shadow:0 20px 100px #0008}
#intercityDialog::backdrop{background:#06100dd9}
#intercityDialog .intercityBar{height:46px;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:5px 15px;background:#19362e;font:12px system-ui}
#intercityDialog .intercityBar a{color:#b8e7ca}#intercityClose{padding:6px 12px;margin:0;border:1px solid #8eb29d;border-radius:5px;background:#2e5142;color:white;cursor:pointer}
#intercityDialog iframe{width:100%;height:calc(100% - 46px);display:block;border:0}
#intercityLauncher:focus-visible,#intercityClose:focus-visible{outline:3px solid #e9bd7c;outline-offset:2px}
@media(max-width:650px){#intercityLauncher{top:auto;bottom:47px;right:10px;padding:8px 10px;font-size:11px}#intercityDialog{width:100vw;height:98dvh;border-radius:0}}
`;
  document.head.append(style);
  const button=document.createElement('button');button.id='intercityLauncher';button.type='button';button.textContent='Intercity routes · 3D / map';button.setAttribute('aria-haspopup','dialog');
  const dialog=document.createElement('dialog');dialog.id='intercityDialog';dialog.setAttribute('aria-label','Intercity routes · regional 3D and map');
  const bar=document.createElement('div');bar.className='intercityBar';const title=document.createElement('span');title.textContent='REGIONAL SOURCE STUDIES · NOT DRIVABLE';const full=document.createElement('a');full.textContent='Open full view ↗';full.target='_blank';full.rel='noopener';
  const close=document.createElement('button');close.id='intercityClose';close.type='button';close.textContent='Back to city ×';
  const frame=document.createElement('iframe');frame.title='Intercity route studies in 3D and 2D';
  bar.append(title,full,close);dialog.append(bar,frame);document.body.append(button,dialog);
  button.addEventListener('click',()=>{
    const city=(location.pathname.match(/\/(nairobi|nakuru|eldoret|kisumu|kakamega|mombasa|malindi)(?:-map)?(?:\/|$)/)||[])[1]||new URLSearchParams(location.search).get('city');
    const params=new URLSearchParams({view:'3d'});if(city)params.set('city',city);
    const url='/intercity?'+params;full.href=url;frame.src=url;dialog.showModal();close.focus();
  });
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{frame.src='about:blank';button.focus();});
})();
