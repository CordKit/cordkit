export const archiveScript = `
function positionPanel(panel, trigger) {
  const rect = trigger.getBoundingClientRect();
  const mode = panel.dataset.archivePopover;
  const viewport = document.documentElement;
  if (panel.dataset.matchWidth) panel.style.width = rect.width + 'px';
  const right = rect.right + panel.offsetWidth + 8;
  const preferredX = mode === 'menu-end' ? rect.right - panel.offsetWidth :
    mode === 'popout' && right <= viewport.clientWidth - 12 ? rect.right + 8 : rect.left;
  const preferredY = mode === 'popout' ? rect.top :
    rect.bottom + panel.offsetHeight + 8 <= viewport.clientHeight ? rect.bottom + 5 :
    rect.top - panel.offsetHeight - 5;
  panel.style.left = Math.max(12, Math.min(preferredX, viewport.clientWidth - panel.offsetWidth - 12)) + 'px';
  panel.style.top = Math.max(12, Math.min(preferredY, viewport.clientHeight - panel.offsetHeight - 12)) + 'px';
}
let activePanel;
for (const panel of document.querySelectorAll('[data-archive-popover]')) {
  const trigger = panel.parentElement.querySelector(':scope > button[aria-expanded]');
  if (!trigger || trigger.popoverTargetElement) continue;
  trigger.popoverTargetElement = panel;
  if (trigger.matches('.zdc-select-trigger, .zdc-overflow-trigger')) {
    trigger.addEventListener('keydown', event => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      if (!panel.matches(':popover-open')) trigger.click();
      const items = panel.querySelectorAll('button:not(:disabled), a[href]');
      (event.key === 'ArrowDown' ? items[0] : items[items.length - 1])?.focus();
    });
    panel.addEventListener('keydown', event => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      const items = Array.from(panel.querySelectorAll('button:not(:disabled), a[href]'));
      if (!items.length) return;
      event.preventDefault();
      const current = items.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 :
        Math.max(0, Math.min(current + (event.key === 'ArrowDown' ? 1 : -1), items.length - 1));
      items[next].focus();
    });
  }
  panel.addEventListener('beforetoggle', event => {
    const open = event.newState === 'open';
    trigger.setAttribute('aria-expanded', String(open));
    trigger.classList.toggle('zdc-select-open', open && trigger.classList.contains('zdc-select-trigger'));
    trigger.querySelector('.zdc-select-chevron')?.classList.toggle('zdc-select-chevron-open', open);
  });
  panel.addEventListener('toggle', () => {
    if (panel.matches(':popover-open')) {
      activePanel = {panel, trigger};
      positionPanel(panel, trigger);
    } else if (activePanel?.panel === panel) activePanel = undefined;
  });
}
function keepPanelAnchored() {
  if (activePanel) positionPanel(activePanel.panel, activePanel.trigger);
}
window.addEventListener('resize', keepPanelAnchored);
window.addEventListener('scroll', keepPanelAnchored, {capture:true, passive:true});

for (const wrap of document.querySelectorAll('.zdc-thread-wrap')) {
  const panel = wrap.querySelector(':scope > .zdc-thread-panel');
  if (!panel) continue;
  const trigger = wrap.querySelector(':scope > button.zdc-thread-card');
  const close = panel.querySelector('.zdc-thread-panel-close');
  function setOpen(open) {
    panel.hidden = !open;
    wrap.classList.toggle('zdc-thread-wrap-open', open);
    trigger.setAttribute('aria-expanded', String(open));
    trigger.querySelector('.zdc-thread-chevron')?.classList.toggle('zdc-thread-chevron-open', open);
  }
  trigger.addEventListener('click', () => setOpen(panel.hidden));
  close.addEventListener('click', () => { setOpen(false); trigger.focus(); });
}

for (const link of document.querySelectorAll('[data-open-thread]')) {
  const card = document.getElementById(link.hash.slice(1))?.querySelector('.zdc-thread-preview');
  const preview = card?.querySelector('.zdc-thread-preview-text')?.textContent;
  if (!preview) continue;
  const author = card.querySelector('.archive-thread-author')?.firstChild?.textContent;
  link.querySelector('small').textContent = (author ? author + ' · ' : '') + preview;
}
const snapshotControls = 'button.zdc-button, button.zdc-overflow-item, button.zdc-select-option, button.zdc-poll-answer, button.zdc-reaction';
document.querySelectorAll(snapshotControls).forEach(button => {
  if (button.disabled || button.getAttribute('aria-disabled') === 'true') return;
  button.dataset.archiveStatic = '';
  button.setAttribute('aria-disabled', 'true');
  button.tabIndex = -1;
});
document.addEventListener('click', event => {
  if (event.target.closest('button[data-archive-static]')) {event.preventDefault();return;}
  const summary = event.target.closest('.archive-panel > summary');
  if (summary) requestAnimationFrame(() => {
    if (summary.parentElement.open) alignHeaderPanel(summary.parentElement);
  });
  for (const panel of document.querySelectorAll('.archive-panel[open]')) {
    if (!panel.contains(event.target) || event.target.closest('a')) panel.open = false;
  }
  const link = event.target.closest('[data-open-thread]');
  if (link) {
    const row = document.getElementById(link.hash.slice(1));
    row?.querySelector('button.zdc-thread-card[aria-expanded=false]')?.click();
  }
});
function alignHeaderPanel(panel) {
  const header = panel.closest('.ticket-header');
  const trigger = panel.querySelector('summary').getBoundingClientRect();
  const width = panel.querySelector('.archive-popover').offsetWidth;
  const center = trigger.left + trigger.width / 2 - header.getBoundingClientRect().left;
  const left = Math.max(16, Math.min(center - width / 2, header.clientWidth - width - 16));
  panel.style.setProperty('--panel-left', left + 'px');
}
window.addEventListener('resize', () => {
  const panel = document.querySelector('.archive-panel[open]');
  if (panel) alignHeaderPanel(panel);
});
document.addEventListener('toggle', event => {
  if (event.target.matches?.('.archive-panel[open]')) {
    alignHeaderPanel(event.target);
    document.querySelectorAll('.archive-panel[open]').forEach(panel => {
      if (panel !== event.target) panel.open = false;
    });
  }
}, true);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    const participants = document.querySelector('.archive-panel[open]');
    if (participants) {
      participants.open = false;
      participants.querySelector('summary').focus();
    }
  }
});
`;

export const viewerScript = `
{
 const pl = document.documentElement.lang.startsWith('pl');
 const viewer = document.createElement('dialog');
 viewer.className = 'archive-viewer';
 viewer.setAttribute('aria-label',pl ? 'Podgląd obrazu' : 'Image preview');
 const photo = document.createElement('img');
 const nav = document.createElement('nav');
 const position = document.createElement('span');
 viewer.append(photo,nav);
 document.body.append(viewer);
 let images = [];
 let index = 0;
 function show(next) {
   index = (next + images.length) % images.length;
   const source = images[index];
   photo.src = source.currentSrc || source.src;
   photo.alt = source.alt;
   position.textContent = (index+1) + ' / ' + images.length;
 }
 function control(symbol,label,action) {
   const button = document.createElement('button');
   button.type = 'button';
   button.textContent = symbol;
   button.setAttribute('aria-label',label);
   button.onclick = action;
   nav.append(button);
   return button;
 }
 const previous = control('‹',pl ? 'Poprzedni' : 'Previous',()=>show(index-1));
 nav.append(position);
 const next = control('›',pl ? 'Następny' : 'Next',()=>show(index+1));
 control('×',pl ? 'Zamknij' : 'Close',()=>viewer.close());
 viewer.onkeydown = event => {
   if (event.key === 'ArrowRight') show(index+1);
   if (event.key === 'ArrowLeft') show(index-1);
 };
 viewer.onclick = event => { if (event.target === viewer) viewer.close(); };
 viewer.onclose = () => {photo.removeAttribute('src'); images = [];};
 const candidates = Array.from(document.querySelectorAll('.zdc-messages :is(.zdc-gallery-image,.zdc-embed-image)'))
  .filter(image => !image.closest('a,button'));
 for (const image of candidates) {
   image.dataset.zoom = '';
   image.tabIndex = image.closest('.zdc-spoiler-box') ? -1 : 0;
   image.setAttribute('role','button');
   image.setAttribute('aria-label',image.alt || (pl ? 'Powiększ obraz' : 'Enlarge image'));
   image.onclick = () => {
     images = candidates.filter(item => item.getClientRects().length && !item.closest('.zdc-spoiler-box:not(.zdc-spoiler-revealed)'));
     const start = images.indexOf(image);
     if (start < 0) return;
     previous.hidden = next.hidden = images.length < 2;
     show(start);
     viewer.showModal();
   };
   image.onkeydown = event => {
     if (event.key === 'Enter' || event.key === ' ') {event.preventDefault(); image.click();}
   };
 }
}
`;
export const mediaScript = `
for (const overlay of document.querySelectorAll('.zdc-spoiler-overlay')) {
 overlay.onclick = () => {
  overlay.closest('.zdc-spoiler-box').classList.add('zdc-spoiler-revealed');
  overlay.closest('.zdc-spoiler-box').querySelectorAll('[data-zoom]').forEach(image=>image.tabIndex=0);
  overlay.remove();
 };
}
for (const player of document.querySelectorAll('.zdc-voice-message')) {
 const audio = player.querySelector('audio');
 if (!audio) continue;
 const play = player.querySelector('.zdc-voice-play');
 const mute = player.querySelector('.zdc-voice-mute');
 const speed = player.querySelector('.zdc-voice-speed');
 const wave = player.querySelector('.zdc-voice-wave');
 const time = player.querySelector('.zdc-voice-duration');
 const format = seconds => Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0');
 function refresh() {
  const active = !audio.paused;
  player.classList.toggle('zdc-voice-message-playing',active);
  play.setAttribute('aria-pressed',String(active));
  play.setAttribute('aria-label',active ? 'Pause' : 'Play');
  if (!Number.isFinite(audio.duration)) return;
  const current = audio.currentTime;
  time.textContent = format(current || audio.duration);
  time.title = format(current) + ' / ' + format(audio.duration);
  wave.setAttribute('aria-valuetext',time.title);
  wave.setAttribute('aria-valuenow',String(current));
  wave.setAttribute('aria-valuemax',String(audio.duration));
  Array.from(wave.children).forEach((bar,i,bars)=>bar.classList.toggle('zdc-voice-bar-played',(i+.5)/bars.length <= current/audio.duration));
 }
 audio.onloadedmetadata = audio.ontimeupdate = audio.onplay = audio.onpause = refresh;
 play.onclick = () => audio.paused ? audio.play().catch(()=>{time.textContent='Err'}) : audio.pause();
 mute.onclick = () => {
  audio.muted = !audio.muted;
  mute.classList.toggle('zdc-voice-mute-active',audio.muted);
  mute.setAttribute('aria-pressed',String(audio.muted));
  mute.setAttribute('aria-label',mute.title=audio.muted?'Unmute':'Mute');
 };
 speed.onclick = () => {
  audio.playbackRate = audio.playbackRate === 2 ? 1 : audio.playbackRate + .5;
  speed.textContent = audio.playbackRate + 'x';
  speed.setAttribute('aria-label',speed.textContent);
 };
 wave.onclick = e => {
  const rect = wave.getBoundingClientRect();
  if (Number.isFinite(audio.duration)) audio.currentTime = audio.duration*(e.clientX-rect.left)/rect.width;
 };
 wave.onkeydown = e => {
  if (!Number.isFinite(audio.duration)) return;
  const at = {Home:0,End:audio.duration,ArrowLeft:audio.currentTime-5,ArrowRight:audio.currentTime+5}[e.key];
  if (typeof at === 'number') {e.preventDefault();audio.currentTime=Math.max(0,Math.min(at,audio.duration));}
 };
 refresh();
}
`;

export const profileScript = `
const anchors = new WeakMap();
const profiles = new Map();
function attachProfile(trigger,card) {
  trigger.popoverTargetElement = card;
  trigger.setAttribute('aria-label',card.getAttribute('aria-label'));
  trigger.addEventListener('click',()=>anchors.set(card,trigger));
  card.addEventListener('toggle',()=>trigger.setAttribute('aria-expanded',String(card.matches(':popover-open') && anchors.get(card) === trigger)));
}
for (const card of document.querySelectorAll('.profile-card')) {
  if (card.dataset.userId) profiles.set(card.dataset.userId,card);
  const article = card.closest('article');
  for(const trigger of article.querySelectorAll('.zdc-avatar-trigger, .zdc-author-trigger:has(.zdc-author)')) if(trigger.closest('article')===article) attachProfile(trigger,card);
}
for (const mention of document.querySelectorAll('.zdc-mention-user[data-user-id]')) {
 const card=profiles.get(mention.dataset.userId);
 if(card) attachProfile(mention,card);
}
function positionProfile() {
  const card = document.querySelector('.profile-card:popover-open');
  if (!card) return;
  const trigger = anchors.get(card);
  if (!trigger) return;
  const rect = trigger.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const height = document.documentElement.clientHeight;
  const right = rect.right + 8;
  const left = rect.left - card.offsetWidth - 8;
  const x = right + card.offsetWidth <= width - 12 ? right : left >= 12 ? left : rect.left;
  const y = x === rect.left ? rect.bottom + 6 : rect.top - 12;
  card.classList.add('anchored');
  card.style.left = Math.max(12, Math.min(x, width - card.offsetWidth - 12)) + 'px';
  card.style.top = Math.max(12, Math.min(y, height - card.offsetHeight - 12)) + 'px';
}
document.addEventListener('toggle', positionProfile, true);
window.addEventListener('resize', positionProfile);
window.addEventListener('scroll', positionProfile, {passive:true});
`;

export const searchScript = String.raw`
const input = document.querySelector('input[type="search"]');
const mediaFilter = document.querySelector('.archive-filter');
const allMessages = document.querySelector('.archive-all');
const searchKinds = new Map([
 ['has:image','.zdc-gallery-image,.zdc-embed-image,.zdc-embed-thumbnail'],
 ['has:audio','.zdc-voice-message'], ['has:video','.archive-video,video'],
 ['has:file','.zdc-file,.zdc-media-gallery,.zdc-voice-message,.archive-video'],
 ['has:embed','.zdc-embed,.archive-component-embed,.archive-gif'], ['has:poll','.zdc-poll'], ['has:reaction','.zdc-reaction'],
 ['has:link','a[href^="https:"],a[href^="http:"]'], ['has:code','pre code'],
 ['is:edited','.zdc-edited-label']
]);
const rows = Array.from(document.querySelectorAll('[data-author].zdc-message, [data-author].zdc-system-message'), row => {
  const hasPanel = row.querySelector('.profile-card, [data-archive-popover], .zdc-thread-panel');
 const copy = hasPanel ? row.cloneNode(true) : row;
  if (hasPanel) copy.querySelectorAll('.profile-card, [data-archive-popover], .zdc-thread-panel').forEach(panel=>panel.remove());
  const media = !!copy.querySelector('.zdc-file, .zdc-media-gallery, .zdc-voice-message, .archive-video, .zdc-embed-image');
  const normalize = value => value.normalize('NFC').trim().toLocaleLowerCase();
  const authors = [row.dataset.author, row.dataset.username, row.dataset.authorId]
    .filter(Boolean).map(normalize);
  const kinds = new Set([row.dataset.bot ? 'is:bot' : 'is:user']);
  if(row.dataset.reply) kinds.add('is:reply');
  if(row.dataset.pinned) kinds.add('is:pinned');
  if(row.dataset.thread) kinds.add('has:thread');
  if(row.classList.contains('zdc-system-message')) kinds.add('is:system');
  for(const [key,selector] of searchKinds) if(copy.querySelector(selector)) kinds.add(key);
  return {row, media, text:normalize(copy.textContent), authors, kinds};
});
const filePanel = document.querySelector('.archive-files');
const list = filePanel.querySelector('ul');
const assets = Array.from(document.querySelectorAll('.zdc-message[data-author] :is(.zdc-gallery-image,.zdc-embed-image,.archive-video,.zdc-file,.zdc-voice-message)'))
  .filter(node => !node.closest('.zdc-thread-panel,[data-archive-popover]'));
filePanel.hidden = !assets.length;
const total = document.createElement('span');
total.className = 'archive-count';
total.textContent = String(assets.length);
filePanel.querySelector('h2').append(total);
const mediaIcons = {
 file:'M14 2H5v20h14V7l-5-5Zm0 0v6h5M9 12h6M9 16h4',
 audio:'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',
 image:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M16 8h.1',
 spoiler:'M3 3l18 18M9 5C14 3 19 7 22 12l-3 4M6 6l-4 6c3 5 8 8 14 6M10 10a3 3 0 0 0 4 4',
 video:'M7 4v16l13-8Z'
};
function mediaThumbnail(asset,type) {
 const frame = document.createElement('span');
 frame.className='media-thumb';
 frame.dataset.type=type;
 frame.setAttribute('aria-hidden','true');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');
 const path=document.createElementNS(svg.namespaceURI,'path');
 path.setAttribute('d',mediaIcons[type]);
 path.setAttribute('stroke','currentColor');
 path.setAttribute('stroke-width','1.8');
 path.setAttribute('stroke-linecap','round');
 path.setAttribute('stroke-linejoin','round');
 path.setAttribute('fill',type==='video'?'currentColor':'none');
 svg.append(path);
 frame.append(svg);
 if(type==='image'||type==='video'){
  const url=type==='image'?asset.src:asset.poster;
  if(url){
   const img=document.createElement('img');
   img.loading='lazy';
   img.alt='';
   img.onerror=()=>img.remove();
   img.src=url;
   frame.append(img);
  }else if(asset.src){
   const clip=document.createElement('video');
   clip.muted=true;
   clip.playsInline=true;
   clip.preload='none';
   clip.onerror=()=>clip.remove();
   clip.src=asset.src.split('#')[0]+'#t=0.1';
   frame.append(clip);
   if(videoObserver)videoObserver.observe(clip);
   else clip.preload='metadata';
  }
 }
 return frame;
}
const videoObserver=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){
  entry.target.preload='metadata';
  videoObserver.unobserve(entry.target);
 }
},{root:list});
filePanel.addEventListener('toggle', () => {
  videoObserver?.disconnect();
  list.replaceChildren();
  if (!filePanel.open) return;
  const pl = document.documentElement.lang.startsWith('pl');
  const labels={image:pl?'Obraz':'Image',video:pl?'Film':'Video',audio:pl?'Wiadomość głosowa':'Voice message',file:pl?'Plik':'File',spoiler:'Spoiler'};
  const fragment=document.createDocumentFragment();
  for (const asset of assets) {
    const row = asset.closest('[data-author]');
    const link = document.createElement('a');
    link.className = 'archive-item archive-jump';
    link.href = '#' + row.id;
    const masked = asset.closest('.zdc-spoiler-box:not(.zdc-spoiler-revealed)');
    const type=masked?'spoiler':asset.matches('img')?'image':asset.matches('video')?'video':asset.matches('.zdc-voice-message')?'audio':'file';
    const copy=document.createElement('span');
    copy.className='archive-copy';
    const title=document.createElement('strong');
    title.textContent=masked?labels.spoiler:asset.querySelector('.zdc-file-details strong')?.textContent || asset.title || asset.alt || labels[type];
    link.title=title.textContent;
    const meta=document.createElement('span');
    meta.className='archive-meta';
    const author=document.createElement('small');
    author.textContent=row.dataset.author;
    meta.append(author);
    const info=masked?null:asset.querySelector('.zdc-file-details small,.zdc-voice-duration')?.textContent;
    if(info){
      const detail=document.createElement('small');
      detail.textContent=info;
      meta.append(detail);
    }
    copy.append(title,meta);
    link.append(mediaThumbnail(asset,type),copy);
    const item=document.createElement('li');
    item.append(link);
    fragment.append(item);
  }
  list.append(fragment);
});
const nav=document.querySelector('.match-nav');
let matchIndex=-1;
function go(row){
 if(!row)return;
 document.querySelector('.match-current')?.classList.remove('match-current');
 row.classList.add('match-current');
 row.scrollIntoView({block:'center'});
}
const results=()=>rows.filter(item=>!item.row.hidden);
nav.querySelectorAll('button').forEach((button,index)=>button.addEventListener('click',()=>{
 const found=results();
 if(!found.length)return;
 matchIndex=matchIndex<0?(index?0:found.length-1):(matchIndex+(index?1:-1)+found.length)%found.length;
 go(found[matchIndex].row);
 document.querySelector('.archive-search output').textContent=(matchIndex+1)+' / '+found.length;
}));
const timeline=document.querySelector('.timeline');
const [rangeStart,rangeEnd]=document.querySelectorAll('.timeline-range input');
if(timeline){
 const pl=document.documentElement.lang.startsWith('pl');
 const days=new Map();
 for(const {row,media} of rows){
 const day=row.dataset.day||'...';
 if(!days.has(day))days.set(day,{first:row,total:0,hours:new Map(),pins:0,files:0});
 const group=days.get(day); group.total++;
 if(row.dataset.pinned)group.pins++;
 if(media)group.files++;
 const hour=row.dataset.hour;
 if(!hour)continue;
 if(!group.hours.has(hour))group.hours.set(hour,{first:row,total:0});
 group.hours.get(hour).total++;
 }
 const dates=[...days.keys()].filter(day=>/^\d{4}-\d{2}-\d{2}$/.test(day)).sort();
if(dates.length){
 for(const field of [rangeStart,rangeEnd]){
 field.min=dates[0];field.max=dates.at(-1);field.addEventListener('change',filterRows);
 }
}else timeline.querySelector('.timeline-range').hidden=true;
 for(const [date,group] of days){
 const li=document.createElement('li');
 li.className='timeline-day';
 const title=document.createElement('a');
 title.href='#'+group.first.id;
 title.className='timeline-day-link archive-jump';
 const dateEl=document.createElement('span');
 dateEl.textContent=date;
 const badges=document.createElement('span');
 badges.className='timeline-day-badges';
 const addBadge=text=>{const s=document.createElement('span');s.className='timeline-badge';s.textContent=text;badges.append(s);};
 addBadge(group.total+' '+(pl?'wiad.':'msgs'));
 if(group.pins)addBadge(group.pins+' '+(pl?'przyp.':'pin'));
 if(group.files)addBadge(group.files+' '+(pl?'plik.':'files'));
 title.append(dateEl,badges);
 li.append(title);
 if(group.hours.size){
 const bars=document.createElement('div');bars.className='timeline-bars';
 const max=Math.max(...Array.from(group.hours.values(),v=>v.total));
 for(const [hour,bucket] of group.hours){
 const label=hour+':00 · '+bucket.total+' '+(pl?'wiadomości':'messages');
 const bar=document.createElement('a');
 bar.href='#'+bucket.first.id;
 bar.className='archive-jump';
 bar.title=label;
 bar.setAttribute('aria-label',label);
 bar.style.setProperty('--level',Math.ceil(bucket.total/max*100)+'%');
 const h=document.createElement('span');h.textContent=hour+':00';
 const c=document.createElement('small');c.textContent=String(bucket.total);
 bar.append(h,c);
 bars.append(bar);
 }
 li.append(bars);
 }
 timeline.querySelector('ul').append(li);
 }
 timeline.querySelectorAll('button').forEach((button,index)=>button.addEventListener('click',()=>{
 const selected=results();
 if(index===2){
 const data=selected.map(({row})=>{
 const copy=row.cloneNode(true);
 copy.querySelectorAll('.profile-card,[data-archive-popover],.zdc-thread-panel').forEach(el=>el.remove());
 return [row.dataset.day,row.dataset.author,copy.textContent.trim()].join(' ');
 }).join('\n\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'text/plain;charset=utf-8'}));a.download=pl?'wyniki.txt':'results.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }else{timeline.closest('details').open=false;go(selected.at(index?-1:0)?.row);}
 }));
}
function filterRows() {
 matchIndex=-1;document.querySelector('.match-current')?.classList.remove('match-current');
  const filters = [];
  const value = input.value.normalize('NFC').toLocaleLowerCase().replace(
    /"(?:[^"\\]|\\.)*"|(^|\s)((?:has|is):\S+|(on|before|after):(\d{4}-\d{2}-\d{2}))(?=\s|$)/gu,
    (original,space,token,op,date) => {
      if(op) filters.push(({row:{dataset:{day}}}) => day && (op==='on' ? day===date : op==='before' ? day<date : day>date));
      else if(searchKinds.has(token) || ['is:bot','is:user','is:system','is:reply','is:pinned','has:thread'].includes(token))
        filters.push(({kinds})=>kinds.has(token));
      else return original;
      return '';
    }).trim();
  const authorMatch = /(?:^|\s)(?:od|from):\s*@?(?:"((?:[^"\\]|\\.)*)"|([^"].*)$)/u.exec(value);
  const author = authorMatch ? (authorMatch[1] ?? authorMatch[2] ?? '').replace(/\\(["\\])/gu, '$1').trim() : '';
  const query = authorMatch
    ? (value.slice(0, authorMatch.index) + ' ' + value.slice(authorMatch.index + authorMatch[0].length)).trim()
    : value;
  let matches = 0;
  const onlyMedia = mediaFilter.checked;
  let previousVisible = true;
  for (const item of rows) {
    const {row,text,authors,media} = item;
    const hide = Boolean((rangeStart?.value&&row.dataset.day<rangeStart.value)||(rangeEnd?.value&&row.dataset.day>rangeEnd.value)) || (onlyMedia && !media) || !text.includes(query) || (author !== '' && !authors.includes(author)) || !filters.every(test=>test(item));
    if (hide !== row.hidden) row.hidden = hide;
    if(row.classList.contains('archive-message-grouped')) row.classList.toggle('archive-show-header', !hide && !previousVisible);
    previousVisible = !row.hidden;
    if (!row.hidden) matches++;
  }
  const active = query || author || onlyMedia || filters.length || rangeStart?.value || rangeEnd?.value;nav.hidden=!active||!matches;
  for (const divider of document.querySelectorAll('.zdc-date-divider')) {
    divider.hidden = Boolean(active);
  }
  const out = document.querySelector('.archive-search output');
  out.textContent = !active ? '' : matches === 0 ? '0' : matches === 1 ? '1 / 1' : String(matches);
  out.title = active ? matches + ' / ' + rows.length : '';
}
document.addEventListener('click',event=>{
 if(event.target.closest('.archive-jump') && (input.value || mediaFilter.checked||rangeStart?.value||rangeEnd?.value)){input.value='';if(rangeStart){rangeStart.value='';rangeEnd.value='';}allMessages.checked=true;filterRows();}
});
const suggestBox = document.querySelector('.search-suggest');
if (suggestBox) {
  const pl = document.documentElement.lang.startsWith('pl');
  const fromPrefix = pl ? 'od:' : 'from:';
  const norm = v => v.normalize('NFC').trim().toLocaleLowerCase();
  const byKey = new Map();
  const nameCounts = new Map();
  for (const {row} of rows) {
    const name = row.dataset.author || '';
    if (!name) continue;
    const id = row.dataset.authorId || '';
    const username = row.dataset.username || '';
    const key = id || norm(name);
    let entry = byKey.get(key);
    if (!entry) {
      const avatarImg = row.querySelector('.zdc-avatar img, .zdc-avatar-trigger img');
      entry = {
        name,
        username,
        id,
        bot: Boolean(row.dataset.bot),
        avatar: avatarImg?.getAttribute('src') || '',
        count: 0,
        tokens: [name, username, id].filter(Boolean).map(norm),
      };
      byKey.set(key, entry);
      nameCounts.set(norm(name), (nameCounts.get(norm(name)) || 0) + 1);
    }
    entry.count++;
  }
  const participants = Array.from(byKey.values()).sort((a, b) => b.count - a.count);
  const formatAuthor = p => {
    const raw = (nameCounts.get(norm(p.name)) || 0) > 1 ? (p.username || p.id || p.name) : p.name;
    return /\s|["\\]/.test(raw) ? JSON.stringify(raw) : raw;
  };
  const filterMeta = [
    ['has:image', pl ? 'Wiadomości z obrazami' : 'Messages with images'],
    ['has:video', pl ? 'Wiadomości z wideo' : 'Messages with videos'],
    ['has:audio', pl ? 'Wiadomości głosowe' : 'Voice messages'],
    ['has:file', pl ? 'Załączniki i pliki' : 'Files and attachments'],
    ['has:link', pl ? 'Wiadomości z linkami' : 'Messages with links'],
    ['has:embed', pl ? 'Osadzenia (embedy)' : 'Embeds'],
    ['has:poll', pl ? 'Ankiety' : 'Polls'],
    ['has:reaction', pl ? 'Z reakcjami' : 'With reactions'],
    ['has:code', pl ? 'Bloki kodu' : 'Code blocks'],
    ['has:thread', pl ? 'Wątki' : 'Threads'],
    ['is:pinned', pl ? 'Przypięte wiadomości' : 'Pinned messages'],
    ['is:bot', pl ? 'Wiadomości botów' : 'Bot messages'],
    ['is:reply', pl ? 'Odpowiedzi' : 'Replies'],
    ['is:edited', pl ? 'Edytowane' : 'Edited messages'],
  ].map(([token, label]) => ({
    token,
    label,
    count: rows.filter(r => r.kinds.has(token)).length,
  })).filter(f => f.count > 0);

  let activeIdx = -1;
  let currentItems = [];

  function closeSuggest() {
    suggestBox.hidden = true;
    suggestBox.replaceChildren();
    activeIdx = -1;
    currentItems = [];
  }

  function applySuggestion(item) {
    const raw = input.value;
    if (item.kind === 'author') {
      const replacement = fromPrefix + formatAuthor(item.person);
      const authorToken = /(?:^|\s)(?:od|from):\s*@?(?:"(?:[^"\\]|\\.)*"?|[^\s]*)$/iu;
      if (authorToken.test(raw)) {
        input.value = raw.replace(authorToken, m => (m.startsWith(' ') ? ' ' : '') + replacement);
      } else {
        const plain = raw.trim();
        const matchesName = plain && item.person.tokens.some(t => t.includes(norm(plain)));
        input.value = matchesName ? replacement : (plain ? plain + ' ' + replacement : replacement);
      }
    } else if (item.kind === 'filter') {
      const filterToken = /(?:^|\s)(?:has|is):[^\s]*$/iu;
      if (filterToken.test(raw)) {
        input.value = raw.replace(filterToken, m => (m.startsWith(' ') ? ' ' : '') + item.token + ' ');
      } else {
        const trimmed = raw.trim();
        input.value = trimmed ? trimmed + ' ' + item.token + ' ' : item.token + ' ';
      }
    }
    filterRows();
    closeSuggest();
    input.focus({preventScroll:true});
  }

  function setHighlight(next) {
    const buttons = suggestBox.querySelectorAll('.search-suggest-item');
    if (!buttons.length) return;
    activeIdx = (next + buttons.length) % buttons.length;
    buttons.forEach((btn, i) => btn.dataset.active = String(i === activeIdx));
    buttons[activeIdx]?.scrollIntoView({block:'nearest'});
  }

  function renderSuggest() {
    const raw = input.value;
    const trimmed = raw.trim();
    const authorTail = /(?:^|\s)(?:od|from):\s*@?"?([^"]*)$/iu.exec(raw);
    const filterTail = /(?:^|\s)((?:has|is):[^\s]*)$/iu.exec(raw);
    const sections = [];

    if (authorTail) {
      const needle = norm(authorTail[1] || '');
      const matched = participants.filter(p => !needle || p.tokens.some(t => t.includes(needle)));
      if (matched.length) {
        sections.push({
          title: pl ? 'Uczestnicy' : 'Participants',
          items: matched.slice(0, 8).map(person => ({kind:'author', person})),
        });
      }
    } else if (filterTail) {
      const needle = norm(filterTail[1] || '');
      const matched = filterMeta.filter(f => f.token.includes(needle));
      if (matched.length) {
        sections.push({
          title: pl ? 'Filtry' : 'Filters',
          items: matched.slice(0, 8).map(f => ({kind:'filter', ...f})),
        });
      }
    } else if (!trimmed) {
      if (participants.length) {
        sections.push({
          title: pl ? 'Uczestnicy' : 'Participants',
          items: participants.slice(0, 6).map(person => ({kind:'author', person})),
        });
      }
      if (filterMeta.length) {
        sections.push({
          title: pl ? 'Filtry' : 'Filters',
          items: filterMeta.slice(0, 5).map(f => ({kind:'filter', ...f})),
        });
      }
    } else {
      const needle = norm(trimmed);
      const matched = participants.filter(p => p.tokens.some(t => t.includes(needle)));
      if (matched.length) {
        sections.push({
          title: pl ? 'Filtruj po uczestniku' : 'Filter by participant',
          items: matched.slice(0, 5).map(person => ({kind:'author', person})),
        });
      }
    }

    if (!sections.length) {
      closeSuggest();
      return;
    }

    const frag = document.createDocumentFragment();
    currentItems = [];
    activeIdx = -1;
    for (const section of sections) {
      const head = document.createElement('div');
      head.className = 'search-suggest-head';
      head.textContent = section.title;
      frag.append(head);
      for (const item of section.items) {
        currentItems.push(item);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'search-suggest-item';
        if (item.kind === 'author') {
          const av = document.createElement('span');
          av.className = 'participant-avatar';
          av.setAttribute('aria-hidden', 'true');
          if (item.person.avatar) {
            const img = document.createElement('img');
            img.src = item.person.avatar;
            img.alt = '';
            av.append(img);
          } else {
            av.textContent = (item.person.name[0] || '?').toUpperCase();
          }
          const copy = document.createElement('span');
          copy.className = 'search-suggest-copy';
          const strong = document.createElement('strong');
          strong.textContent = item.person.name;
          copy.append(strong);
          if (item.person.bot) {
            const tag = document.createElement('span');
            tag.className = 'archive-bot';
            tag.textContent = 'BOT';
            copy.append(tag);
          }
          if (item.person.username && norm(item.person.username) !== norm(item.person.name)) {
            const handle = document.createElement('small');
            handle.textContent = '@' + item.person.username;
            copy.append(handle);
          }
          const cnt = document.createElement('span');
          cnt.className = 'search-suggest-count';
          cnt.textContent = String(item.person.count);
          btn.append(av, copy, cnt);
        } else {
          const tok = document.createElement('span');
          tok.className = 'search-suggest-token';
          tok.textContent = item.token;
          const copy = document.createElement('span');
          copy.className = 'search-suggest-copy';
          const desc = document.createElement('small');
          desc.textContent = item.label;
          copy.append(desc);
          const cnt = document.createElement('span');
          cnt.className = 'search-suggest-count';
          cnt.textContent = String(item.count);
          btn.append(tok, copy, cnt);
        }
        btn.addEventListener('mousedown', e => {
          e.preventDefault();
        });
        btn.addEventListener('click', () => applySuggestion(item));
        frag.append(btn);
      }
    }
    suggestBox.replaceChildren(frag);
    suggestBox.hidden = false;
  }

  input.addEventListener('focus', renderSuggest);
  input.addEventListener('input', renderSuggest);
  input.addEventListener('keydown', event => {
    if (suggestBox.hidden) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlight(activeIdx < 0 ? 0 : activeIdx + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlight(activeIdx < 0 ? currentItems.length - 1 : activeIdx - 1);
    } else if (event.key === 'Enter') {
      if (activeIdx >= 0 && currentItems[activeIdx]) {
        event.preventDefault();
        applySuggestion(currentItems[activeIdx]);
      } else if (/(?:^|\s)(?:od|from):/iu.test(input.value) && currentItems.length === 1 && currentItems[0]) {
        event.preventDefault();
        applySuggestion(currentItems[0]);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeSuggest();
    }
  });
  input.addEventListener('blur', () => {
    setTimeout(() => {
      if (!suggestBox.contains(document.activeElement) && document.activeElement !== input) closeSuggest();
    }, 0);
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.search-wrap')) closeSuggest();
  });
}
input.addEventListener('input', filterRows);
filePanel.addEventListener('change', filterRows);
window.addEventListener('pageshow', event=>{if(event.persisted)filterRows()});
if(input.value || mediaFilter.checked) filterRows();
document.querySelectorAll('[data-filter-author]').forEach(button => {
  button.addEventListener('click', () => {
    button.closest('aside')?.hidePopover();
    const panel = button.closest('details');
    if(panel) panel.open = false;
    allMessages.checked = true;
    input.value = (document.documentElement.lang.startsWith('pl') ? 'od:' : 'from:') + JSON.stringify(button.dataset.filterAuthor);
    filterRows();
    input.focus({preventScroll:true});
  });
});
`;
