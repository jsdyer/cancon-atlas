import {$,el,num,load,select,fail,link} from './ui.mjs?v=flags';
import {drawTimes} from './playing-time.mjs?v=vinyl';
import {albumLink,rpmCredit,rpmDates,entries,normalize,selectRows,decade,mixedIds,durationLabel,reviewGroups} from './model.mjs?v=flags';
const keys=['q','cancon','lang','genre','decade','group','duration'];
let mixed,review,clarification,all=[],matches=[],page=0,selected,edition;
function grouped(kind){
  const ids=kind==='mixed'?mixed:kind==='same'?review.same:null;
  return ids?all.filter(e=>ids.has(e.id)):all;
}
const size=30, fields=['Title','Artist','Canadian content','Majority language','ISRC','Release date','Duration','Content category','Subcategory','Emerging status'];
function share(id,record=false){
  const url=new URL(location.href);
  for(const key of keys)url.searchParams.set(key,$(key).value);
  if(Number.isInteger(id)){
    url.searchParams.set('edition',edition);url.searchParams.set('row',String(id+2));
  } else {url.searchParams.delete('row');url.searchParams.delete('edition');}
  if (record) url.hash='record';
  history.replaceState(null,'',url);
  if (Number.isInteger(id)) {
    url.hash='record';
    $('permalink').href=url.href;
  }
}
// Keep this optional same-site lookup independent of the CRTC download.
const rpm=fetch('../charttimemachine/data/charts.json',{
  credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout?.(12000),
}).then(r=>r.ok?r.json():null).then(rpmDates).catch(()=>null);
function follow([title,artist]){
  const panel=el('div');
  const albums=albumLink(artist);
  if(albums){
    const a=link('Find albums by '+artist+' in Setlist Atlas →',albums);
    a.referrerPolicy='no-referrer';
    panel.append(a);
  }
  rpm.then(index=>{
    if(!index || !panel.isConnected)return;
    const dates=index.get(rpmCredit(title,artist));
    if(!dates)return;
    panel.append(el('h3','Canadian #1 dates in Chart Time Machine'),
      el('p','The RPM listing has the same title and artist credit. The recording may differ.','quiet'));
    const links=el('div',undefined,'buttons');
    for(const date of dates){
      const a=link(date,'https://coolcode.ca/charttimemachine/#date='+date);
      a.referrerPolicy='no-referrer';
      links.append(a);
    }
    const source=el('p','Dates from Wikipedia contributors via ','quiet');
    source.append(link('Chart Time Machine sources','https://github.com/jsdyer/charttimemachine#sources-and-interpretation'),
      ' · ',link('CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/'));
    panel.append(links,source);
  });
  return panel;
}
// Each result points to a CRTC source row. Versions with the same title
// are separate matches, and related versions can be outside this search.
function sameCredit(a,b){
  return normalize(a.row[0])===normalize(b.row[0]) && normalize(a.row[1])===normalize(b.row[1]);
}
function markRow(){
  for (const row of $('rows').children){
    const current=Number(row.dataset.record)===selected;
    row.classList.toggle('chosen',current);
    row.querySelector('button').setAttribute('aria-current',String(current));
  }
}
function details(id,jump=false,navigate=false) {
  const entry=all[id]; if(!entry)return;
  selected=id;
  const position=matches.findIndex(entry=>entry.id===id);
  $('track-number').textContent=position<0?'Outside these filters':num(position+1)+' of '+num(matches.length);
  $('back-track').disabled=position<1;
  $('forward-track').disabled=position<0 || position===matches.length-1;
  if(position>=0 && Math.floor(position/size)!==page) {
    page=Math.floor(position/size);
    display();
  } else markRow();
  $('record-title').textContent=entry.row[0];
  const dl=el('dl');
  fields.slice(1).forEach((f,i)=>{
    const raw=entry.row[i+1];
    const value=el('dd',f==='Duration'?durationLabel(raw):raw||'Unspecified');
    if(f==='Duration' && raw==='00:00'){
      value.append(el('div','The source gives 00:00 for this version. Its playing time is unknown.','quiet'),
        link('How common is this?', './mixed-decisions/#duration'));
    }
    const label=f==='Canadian content' && review.clarified.has(id)?'CanCon in the source file':f;
    dl.append(el('dt',label),value);
  });
  const related=all.filter(e=>sameCredit(e,entry));
  const group=el('div',undefined,'buttons');
  for(const e of related) {
    const b=el('button',e.row[4]||('Source row '+(e.id+2)));b.disabled=e.id===id;b.onclick=()=>details(e.id,true);group.append(b);
  }
  $('detail').replaceChildren(el('p',entry.row[1]+' · CSV row '+(id+2),'meta'),follow(entry.row),dl,el('h3','Same artist and title in this edition'),group);
  if(review.clarified.has(id)){
    const note=el('aside',undefined,'correction');
    note.append(el('strong','Canadian · CRTC clarification, December 23, 2026'),
      el('p',clarification.note),link('See all seven flags →','./mixed-decisions/#classified'));
    $('detail').firstElementChild.after(note);
  }
  share(id,jump||navigate);
  if(jump){$('record').focus();$('record').scrollIntoView();}
}
function display() {
  const slice=matches.slice(page*size,(page+1)*size);
  const trs=slice.map(({id,row})=>{
    const tr=el('tr'),td=el('td'),b=el('button',row[0]||'Untitled','link');b.onclick=()=>details(id,true);
    tr.dataset.record=id;
    td.append(b);
    tr.append(td,...[1,2,3,4].map(i=>el('td',row[i]||'Unspecified')),el('td',durationLabel(row[6])));
    if(review.clarified.has(id)){
      tr.cells[2].append(el('br'),link('CRTC clarified · Yes','./mixed-decisions/#classified'));
    }
    Array.from(tr.cells).forEach((cell,i)=>{cell.dataset.label=$('rows').closest('table').tHead.rows[0].cells[i].textContent;});
    return tr;
  });
  $('rows').replaceChildren(...trs);
  markRow();
  $('browse').textContent='See '+num(matches.length)+' '+(matches.length===1?'match':'matches');
  $('browse').disabled=!matches.length;
  $('count').textContent=num(matches.length)+(matches.length===1?' matching row':' matching rows');
  const artists=new Set(matches.map(x=>x.row[1])).size;
  $('stats').textContent=num(matches.filter(x=>x.row[2]==='Yes').length)+' marked Canadian in the file · '+
    num(artists)+(artists===1?' distinct artist label · ':' distinct artist labels · ')+
    num(matches.filter(x=>x.row[6]==='00:00').length)+' with 00:00';
  $('range').textContent=matches.length?'Rows '+num(page*size+1)+'–'+num(page*size+slice.length)+' of '+num(matches.length):'No matching rows. Try a shorter search or change a filter.';
  $('prev').disabled=page===0;$('next').disabled=(page+1)*size>=matches.length;
}
function search() {
  const scope=selectRows(grouped($('group').value),$('q').value,$('cancon').value,$('lang').value,$('genre').value,'',$('duration').value);
  $('same-note').hidden=$('group').value!=='same';
  const period=$('decade').value;
  matches=period?scope.filter(e=>decade(e.row[5])===period):scope;
  const groups=drawTimes(scope,period,value=>{
    $('decade').value=value;
    search();
    $('index').focus();
    $('index').scrollIntoView();
  });
  const counts=new Map(groups.map(g=>[g.period,g.total]));
  for (const button of $('periods').children) {
    const key=button.value;
    const rows=counts.get(key)||0;
    button.querySelector('small').textContent=num(rows);
    button.setAttribute('aria-pressed',String(key===period));
    button.disabled=!rows && key!==period;
  }
  page=0;display();
  $('record').hidden=!matches.length;
  if(matches.length)details(matches[0].id); else share(null);
  $('random').disabled=$('export').disabled=!matches.length;
}
async function start(){
  const [data,status]=await Promise.all([load('recordings'),load('status')]);
  all=entries(data);mixed=mixedIds(all);edition=status.edition;
  if(status.atlas){
    review=reviewGroups(all,status.atlas);
    clarification=status.atlas.clarification;
  }else{
    review={clarified:new Set(),same:new Set()};
    $('group').querySelector('[value="same"]').remove();
  }
  const options=(id,column,label)=>select(id,[['',label],...[...new Set(data.map(r=>r[column]||'Unspecified'))].sort().map(v=>[v,v])]);
  options('cancon',2,'All statuses');options('lang',3,'All languages');options('genre',8,'All types');
  select('decade',[['','All decades'],...[...new Set(data.map(r=>decade(r[5])))].sort().map(x=>[x,x])]);
  for(const option of $('decade').options) {
    if(!option.value) continue;
    const button=el('button',option.textContent);
    button.type='button';
    button.value=option.value;
    button.append(el('small'));
    button.onclick=()=>{
      $('decade').value=$('decade').value===button.value?'':button.value;
      search();
    };
    $('periods').append(button);
  }
  const params=new URLSearchParams(location.search);
  if(!$('q').value) $('q').value=params.get('q')??'';
  $('raw').href=status.source;
  $('status').textContent=num(status.count)+' source rows · CRTC edition '+edition+' · Retrieved '+status.retrieved;
  for(const key of keys.slice(1))if([...$(key).options].some(o=>o.value===params.get(key)))$(key).value=params.get(key);
  function apply(values){
    for(const key of keys)$(key).value=values[key]||'';
    search();$('index').focus();$('index').scrollIntoView();
  }
  const ideas=[
    ['5th Dimension’s Aquarius',{q:'5th Dimension Aquarius'}],
    ['Different flags',{group:'mixed'}],
    ['French-language music',{lang:'French'}],
    ['1990s Canadian selections',{decade:'1990s',cancon:'Yes'}],
    ['Jazz and blues',{genre:'34 - Jazz and blues'}],
    ['Corey Hart’s Never Surrender',{q:'Corey Hart Never Surrender'}],
    ['Sloan’s Coax Me',{q:'Sloan Coax Me'}],
    ['Avril Lavigne’s Complicated',{q:'Avril Lavigne Complicated'}]
  ];
  for(const [name,values] of ideas){
    const n=selectRows(grouped(values.group),values.q||'',values.cancon,values.lang,values.genre,values.decade).length;
    if(!n)continue;
    const button=el('button',name+' · '+num(n));
    button.onclick=()=>apply(values);$('ideas').append(button);
  }
  $('clear').onclick=()=>apply({});
  $('random').onclick=()=>details(matches[Math.floor(Math.random()*matches.length)].id,true);
  $('export').onclick=()=>{
    const rows=matches.map(e=>({sourceRow:e.id+2,...Object.fromEntries(fields.map((name,i)=>[name,e.row[i]]))}));
    const doc={edition,source:status.source,durationNote:'Duration keeps the original CRTC field. CanCon Atlas treats 00:00 as an unknown playing time. Blank fields remain empty.',filters:Object.fromEntries(keys.map(id=>[id,$(id).value])),rows};
    const affected=matches.filter(e=>review.clarified.has(e.id));
    if(affected.length)doc.clarifications=[{source:'CRTC radio monitoring team, written response to CoolCode',
      date:clarification.date,note:clarification.note,canadian:'Yes',sourceRows:affected.map(e=>e.id+2)}];
    const url=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));
    const a=el('a');a.href=url;a.download='crtc-music-'+edition+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  $('return').onclick=event=>{
    const button=$('rows').querySelector('.chosen button');
    if(!button)return;
    event.preventDefault();
    history.replaceState(null,'','#index');
    button.focus({preventScroll:true});
    button.scrollIntoView({block:'center'});
  };
  $('filters').onsubmit=e=>{e.preventDefault();$('index').focus();$('index').scrollIntoView();};
  for(const [id,delta] of [['back-track',-1],['forward-track',1]]){
    $(id).onclick=()=>{
      const current=matches.findIndex(entry=>entry.id===selected);
      const next=matches[current+delta];
      if(current<0 || !next)return;
      details(next.id,false,true);
      if($(id).disabled) $(delta>0?'back-track':'forward-track').focus({preventScroll:true});
    };
  }
  $('q').oninput=search;for(const id of keys.slice(1))$(id).onchange=search;
  for(const [id,delta] of [['prev',-1],['next',1]]){
    $(id).onclick=()=>{
      page+=delta;
      display();
      $('rows').querySelector('button')?.focus();
    };
  }
  search();
  const openChart=()=>{$('playing-time').open=true;};
  $('open-times').onclick=openChart;
  window.addEventListener('hashchange',()=>{if(location.hash==='#playing-time')openChart()});
  if(location.hash==='#playing-time'){openChart();$('playing-time').scrollIntoView();}
  const target=Number(params.get('row'))-2;
  const wanted=all[target];
  if(params.get('edition')===edition && wanted &&
      (matches.includes(wanted)||matches.some(e=>sameCredit(e,wanted)))){
    details(target,location.hash==='#record');
  }
}
start().catch(fail);
