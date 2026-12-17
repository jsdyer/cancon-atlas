import {$,el,num,load,select,fail,link} from './ui.mjs';
import {drawTimes} from './playing-time.mjs';
import {albumLink,rpmCredit,rpmDates,entries,normalize,selectRows,decade,mixedIds,durationLabel} from './model.mjs?v=playing-time';
const keys=['q','cancon','lang','genre','decade','group','duration'];
let mixed,all=[],matches=[],page=0,selected,edition;
const size=30, fields=['Title','Artist','Canadian content','Majority language','ISRC','Release date','Duration','Content category','Subcategory','Emerging status'];
function share(id){
  const url=new URL(location.href);
  for(const key of keys)url.searchParams.set(key,$(key).value);
  if(Number.isInteger(id)){
    url.searchParams.set('edition',edition);url.searchParams.set('row',String(id+2));
  } else {url.searchParams.delete('row');url.searchParams.delete('edition');}
  history.replaceState(null,'',url);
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
function details(id,jump=false) {
  const entry=all[id]; if(!entry)return;
  selected=id;
  $('record-title').textContent=entry.row[0];
  const dl=el('dl');
  fields.slice(1).forEach((f,i)=>{
    const raw=entry.row[i+1];
    const value=el('dd',f==='Duration'?durationLabel(raw):raw||'Unspecified');
    if(f==='Duration' && raw==='00:00'){
      value.append(el('div','The source gives 00:00 for this version. Its playing time is unknown.','quiet'),
        link('How common is this?', './mixed-decisions/#duration'));
    }
    dl.append(el('dt',f),value);
  });
  const related=all.filter(e=>normalize(e.row[0])===normalize(entry.row[0]) && normalize(e.row[1])===normalize(entry.row[1]));
  const group=el('div',undefined,'buttons');
  for(const e of related) {
    const b=el('button',e.row[4]||('Source row '+(e.id+2)));b.disabled=e.id===id;b.onclick=()=>details(e.id);group.append(b);
  }
  $('detail').replaceChildren(el('p',entry.row[1]+' · CSV row '+(id+2),'meta'),follow(entry.row),dl,el('h3','Same artist and title in this edition'),group);
  share(id);
  if(jump){$('record').focus();$('record').scrollIntoView();}
}
function display() {
  const slice=matches.slice(page*size,(page+1)*size);
  const trs=slice.map(({id,row})=>{
    const tr=el('tr'),td=el('td'),b=el('button',row[0]||'Untitled','link');b.onclick=()=>details(id,true);
    td.append(b);tr.append(td,...[1,2,3,4].map(i=>el('td',row[i]||'Unspecified')),el('td',durationLabel(row[6])));return tr;
  });
  $('rows').replaceChildren(...trs);$('count').textContent=num(matches.length)+' matching rows';
  $('stats').textContent=num(matches.filter(x=>x.row[2]==='Yes').length)+' marked Canadian · '+num(new Set(matches.map(x=>x.row[1])).size)+' distinct artist labels · '+num(matches.filter(x=>x.row[6]==='00:00').length)+' with 00:00';
  $('range').textContent=matches.length?'Rows '+num(page*size+1)+'–'+num(page*size+slice.length)+' of '+num(matches.length):'No matching rows. Try a shorter search or change a filter.';
  $('prev').disabled=page===0;$('next').disabled=(page+1)*size>=matches.length;
}
function search() {
  const scope=selectRows($('group').value==='mixed'?all.filter(e=>mixed.has(e.id)):all,$('q').value,$('cancon').value,$('lang').value,$('genre').value,'',$('duration').value);
  const period=$('decade').value;
  matches=period?scope.filter(e=>decade(e.row[5])===period):scope;
  drawTimes(scope,period,value=>{
    $('decade').value=value;
    search();
    $('index').focus();
    $('index').scrollIntoView();
  });
  page=0;display();
  $('record').hidden=!matches.length;
  if(matches.length)details(matches[0].id); else share(null);
  $('random').disabled=$('export').disabled=!matches.length;
}
async function start(){
  const [data,status]=await Promise.all([load('recordings'),load('status')]);
  all=entries(data);mixed=mixedIds(all);edition=status.edition;
  const options=(id,column,label)=>select(id,[['',label],...[...new Set(data.map(r=>r[column]||'Unspecified'))].sort().map(v=>[v,v])]);
  options('cancon',2,'All statuses');options('lang',3,'All languages');options('genre',8,'All subcategories');
  select('decade',[['','All release decades'],...[...new Set(data.map(r=>decade(r[5])))].sort().map(x=>[x,x])]);
  const params=new URLSearchParams(location.search);
  $('q').value=params.get('q')??'';$('raw').href=status.source;
  $('status').textContent=num(status.count)+' source rows · CRTC edition '+edition+' · Retrieved '+status.retrieved;
  for(const key of keys.slice(1))if([...$(key).options].some(o=>o.value===params.get(key)))$(key).value=params.get(key);
  function apply(values){
    for(const key of keys)$(key).value=values[key]||'';
    search();$('index').focus();$('index').scrollIntoView();
  }
  const ideas=[
    ['5th Dimension’s Aquarius',{q:'5th Dimension Aquarius'}],
    ['Different decisions',{group:'mixed'}],
    ['French-language music',{lang:'French'}],
    ['1990s Canadian selections',{decade:'1990s',cancon:'Yes'}],
    ['Jazz and blues',{genre:'34 - Jazz and blues'}],
    ['Corey Hart’s Never Surrender',{q:'Corey Hart Never Surrender'}],
    ['Sloan’s Coax Me',{q:'Sloan Coax Me'}],
    ['Avril Lavigne’s Complicated',{q:'Avril Lavigne Complicated'}]
  ];
  for(const [name,values] of ideas){
    const n=selectRows(values.group?all.filter(e=>mixed.has(e.id)):all,values.q||'',values.cancon,values.lang,values.genre,values.decade).length;
    if(!n)continue;
    const button=el('button',name+' · '+num(n));
    button.onclick=()=>apply(values);$('ideas').append(button);
  }
  $('clear').onclick=()=>apply({});
  $('random').onclick=()=>details(matches[Math.floor(Math.random()*matches.length)].id,true);
  $('export').onclick=()=>{
    const rows=matches.map(e=>({sourceRow:e.id+2,...Object.fromEntries(fields.map((name,i)=>[name,e.row[i]]))}));
    const doc={edition,source:status.source,durationNote:'Duration keeps the original CRTC field. CanCon Atlas treats 00:00 as an unknown playing time. Blank fields remain empty.',filters:Object.fromEntries(keys.map(id=>[id,$(id).value])),rows};
    const url=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));
    const a=el('a');a.href=url;a.download='crtc-music-'+edition+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  $('filters').onsubmit=e=>e.preventDefault();
  $('q').oninput=search;for(const id of keys.slice(1))$(id).onchange=search;
  $('prev').onclick=()=>{page--;display();};$('next').onclick=()=>{page++;display();};
  search();
  const openChart=()=>{$('playing-time').open=true;};
  $('open-times').onclick=openChart;
  window.addEventListener('hashchange',()=>{if(location.hash==='#playing-time')openChart()});
  if(location.hash==='#playing-time'){openChart();$('playing-time').scrollIntoView();}
  const target=Number(params.get('row'))-2;
  if(params.get('edition')===edition && matches.some(e=>e.id===target))details(target,location.hash==='#record');
}
start().catch(fail);
