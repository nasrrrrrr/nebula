'use strict';
const el = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const screen = el('screen');
const prefix = 'nebula.online.' + (query.get('profile') || 'default') + '.';
const read = key => localStorage.getItem(prefix + key) || '';
const save = (key,value) => { localStorage.setItem(prefix + key,value); parent.postMessage({type:'online-save',key,value},'*'); };
let origin = '', current = 0, progressKey = '', serial = 0;
el('titleId').value = query.get('id') || '';
el('type').value = query.get('type') === 'tv' ? 'tv' : 'movie';
for (const key of ['langs','sub','lang','label','rate']) el(key).value = read(key) || (key==='langs' ? query.get('ds_lang') || 'en' : key==='rate' ? '1' : '');
el('next').checked = query.get('autonext') !== '0';
el('auto').checked = query.get('autoplay') === '1';
const tell = message => el('status').textContent = message;
function send(action,value) {
  if (origin && !el('controls').disabled) screen.contentWindow.postMessage({player:true,action,value},origin);
}
async function load() {
  const request = ++serial;
  const id = el('titleId').value.trim(), type = el('type').value;
  if (!/^(tt)?\d+$/.test(id)) return tell('Enter a numeric TMDB ID or an IMDb ID beginning with tt.');
  const season = el('season').value, episode = el('episode').value;
  if (type==='tv' && Boolean(season)!==Boolean(episode)) return tell('Enter both season and episode, or leave both empty.');
  const path = [type,id,...(type==='tv' && season ? [season,episode] : [])].join('/');
  const key = 'progress.'+path;
  const params = new URLSearchParams({autoplay:+el('auto').checked,autonext:+el('next').checked,ds_lang:el('langs').value,startAt:key===progressKey ? current : Number(read(key)) || 0});
  try {
    if (el('sub').value) {
      const url = new URL(el('sub').value);
      if (url.protocol!=='https:' || /^(localhost|127\.|\[::1\])/.test(url.hostname)) throw Error('Use a public HTTPS subtitle URL.');
      const check = await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(5000)}).catch(()=>null);
      if (!check?.ok) throw Error('Could not access subtitles. Check the URL and its cross-origin permissions.');
      params.set('sub_url',url.href);params.set('sub_label',el('label').value);params.set('sub_lang',el('lang').value);
    }
    tell('Checking availability?');
    const info = await (await fetch('/play/'+path+'?'+params)).json();
    if (request!==serial) return;
    if (!info.available) throw Error(info.error || 'This title is unavailable.');
    let url = new URL(info.embed_url);
    if (el('provider').value==='2Embed') {
      url = new URL(type==='tv' ? '/embedtv/'+info.imdb_id : '/embed/'+info.imdb_id,'https://www.2embed.cc');
      if (season) {url.searchParams.set('s',season);url.searchParams.set('e',episode);}
    }
    if(key!==progressKey && Number(params.get('startAt'))>0 && el('provider').value==='VidSrc'){
      if(!confirm('Resume from '+clock(Number(params.get('startAt')))+'? Choose Cancel to start over.')){url.searchParams.set('startAt','0');params.set('startAt','0');}
    }
    origin=url.origin;progressKey=key;current=Number(params.get('startAt'))||0;
    el('controls').disabled=true;screen.src=url.href;
    for(const k of ['langs','sub','lang','label']) save(k,el(k).value);
    tell([info.title,info.quality,'Press play inside the video'].filter(Boolean).join(' ? '));
  } catch(e) {if(request===serial)tell(e.message);}
}
for(const id of ['titleForm','options']) el(id).onsubmit=e=>{e.preventDefault();load();};
el('provider').onchange=()=>{window.addEventListener('message',event=>{
  if(event.source!==parent || event.data?.type!=='online-state')return;
  for(const [key,value] of Object.entries(event.data.settings))localStorage.setItem(prefix+key,value);
  for(const key of ['langs','sub','lang','label','rate']) if(read(key))el(key).value=read(key);
  if(el('titleId').value && !el('watch').hidden)load();
},{capture:false});
parent.postMessage({type:'online-read'},'*');};
document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>send(b.dataset.action));
el('jump').onclick=()=>send('seek'+Math.max(0,Number(el('seek').value)||0));
el('rate').onchange=()=>{save('rate',el('rate').value);send('rate',Number(el('rate').value));};
const clock=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
window.addEventListener('message',e=>{
  if(e.origin!==origin || e.source!==screen.contentWindow || e.data?.type!=='PLAYER_EVENT')return;
  const d=e.data.data;if(!d || !Number.isFinite(d.player_progress))return;
  const first=el('controls').disabled;el('controls').disabled=false;if(first)send('rate',Number(el('rate').value));
  current=Math.max(0,d.player_progress);save(progressKey,current);
  const duration=Number(d.player_duration)||0;el('progress').max=duration||1;el('progress').value=current;
  el('time').textContent=clock(current)+' / '+clock(duration);tell(String(d.player_status));
});
if(el('titleId').value)load();


let catalogPage=1, catalogQuery='', catalogRequest=0;
function showWatch(watching) {
  el('watch').hidden=!watching;
  el('browse').hidden=watching;
  el('backMovies').hidden=!watching;
}
async function movies(page) {
  const request=++catalogRequest;
  el('prev').disabled=el('more').disabled=true;
  el('catalogStatus').textContent='Loading movies?';
  el('results').replaceChildren();
  try {
    const path=catalogQuery ? '/search/movies?'+new URLSearchParams({q:catalogQuery,page}) : '/latest/movies/page-'+page;
    const response=await fetch(path);
    if(!response.ok)throw Error();
    const data=await response.json();
    if(request!==catalogRequest)return;
    const items=data.results || data.result || [];
    catalogPage=page;
    for(const movie of items){
      const id=movie.imdb_id || movie.tmdb_id;
      if(!/^(tt)?\d+$/.test(id) || movie.adult===true)continue;
      const button=document.createElement('button');
      button.type='button';
      button.textContent='?  '+movie.title+[movie.year,movie.quality].filter(Boolean).map(v=>' ? '+v).join('');
      button.onclick=()=>{
        el('titleId').value=id;el('type').value='movie';el('season').value=el('episode').value='';
        showWatch(true);load();
      };
      el('results').append(button);
    }
    el('catalogStatus').textContent=el('results').children.length ? (catalogQuery?'Search results':'Recently added')+' ? Page '+page : 'No movies found.';
    el('prev').disabled=page===1;el('more').disabled=page>=Number(data.pages || data.total_pages || 1);
  }catch{if(request===catalogRequest)el('catalogStatus').textContent='Movies could not load. Press Search to retry.';}
}
el('movieSearch').onsubmit=e=>{e.preventDefault();catalogQuery=el('movieName').value.trim();movies(1);};
el('prev').onclick=()=>movies(catalogPage-1);el('more').onclick=()=>movies(catalogPage+1);
el('backMovies').onclick=()=>{serial++;screen.src='about:blank';origin='';progressKey='';current=0;showWatch(false);if(!el('results').children.length)movies(1);};
showWatch(Boolean(el('titleId').value));
if(!el('titleId').value)movies(1);
