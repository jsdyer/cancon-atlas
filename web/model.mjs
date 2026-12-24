export function normalize(value) {
  return value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
}
export function entries(rows) {
  return rows.map((r,i)=>({id:i,row:r,text:normalize([r[0],r[1],r[4],r[4].replaceAll('-','')].join(' '))}));
}
export function decade(date) {
  return /^\d{4}(?:-|$)/.test(date)?date.slice(0,3)+'0s':'Unspecified';
}
// Keep the original value intact for exports. The CRTC does not define a
// special meaning for 00:00, so the Atlas cannot infer a playing time.
export function durationKind(value){
  if(!value)return 'blank';
  if(value==='00:00')return 'zero';
  return /^\d+:[0-5]\d$/.test(value) ? 'timed' : 'other';
}
export function durationLabel(value){
  return ({blank:'Unknown (blank)',zero:'Unknown (00:00)'})[durationKind(value)] || value;
}
export function selectRows(items,query,cancon,language,sub,period='',duration='') {
  const words=normalize(query).split(/\s+/).filter(Boolean);
  return items.filter(({row:r,text}) => words.every(w=>text.includes(w))
    && (!cancon || r[2]===cancon) && (!language || (r[3]||'Unspecified')===language) && (!sub || r[8]===sub) && (!period || decade(r[5])===period)
    && (!duration || durationKind(r[6])===duration));
}

export function mixedIds(items){
  const groups=new Map();
  for(const entry of items){
    const [title,artist]=entry.row;
    if(!title||!artist)continue;
    const key=JSON.stringify([title,artist]);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(entry);
  }
  const ids=new Set();
  for(const group of groups.values()){
    const decisions=new Set(group.map(e=>e.row[2]));
    if(decisions.has('Yes')&&decisions.has('No'))for(const e of group)ids.add(e.id);
  }
  return ids;
}

// Keys are built from the full edition before any search or language filters.
export function reviewGroups(items, atlas) {
  const keys=new Set(atlas.matchingDetails.map(key=>JSON.stringify(key)));
  const info=atlas.clarification;
  const clarified=new Set(),same=new Set();
  for(const {id,row} of items) {
    const [title,artist,,,code,date,duration]=row;
    if(keys.has(JSON.stringify([title,artist,date,duration])))same.add(id);
    if(title===info.title && artist===info.artist && info.codes.includes(code))clarified.add(id);
  }
  return {clarified,same};
}

// Linear interpolation on zero-based ranks, the same convention as PERCENTILE.INC.
export function playingTimes(items) {
  const groups = new Map();
  for (const {row} of items) {
    const period = decade(row[5]);
    if (!groups.has(period)) groups.set(period, {period, total: 0, times: []});
    const g = groups.get(period);
    g.total++;
    if (durationKind(row[6]) !== 'timed') continue;
    const [minutes,seconds] = row[6].split(':').map(Number);
    const value = 60 * minutes + seconds;
    if (value > 0 && Number.isSafeInteger(value)) g.times.push(value);
  }
  return Array.from(groups.values(), ({period,total,times}) => {
    times.sort((a,b) => a-b);
    function at(q) {
      if (!times.length) return null;
      const i = (times.length-1)*q, j = Math.floor(i);
      return times[j] + (times[Math.ceil(i)]-times[j])*(i-j);
    }
    return {period,total,n:times.length,low:at(.25),mid:at(.5),high:at(.75)};
  }).sort((a,b) => a.period.localeCompare(b.period));
}

export function clock(seconds) {
  if (seconds === null) return '—';
  const s = Math.round(seconds);
  return Math.floor(s/60) + ':' + String(s%60).padStart(2,'0');
}

// Preserve punctuation, accents and collaborations. Matching printed labels
// cannot establish that a particular ISRC was on the RPM chart.
export function rpmCredit(title,artist) {
  if(!title?.trim() || !artist?.trim())return null;
  return JSON.stringify([title,artist].map(x=>x.normalize('NFC').trim().toLowerCase()));
}
export function rpmDates(rows) {
  const byCredit=new Map();
  let previous='';
  for(const [date,title,artist] of rows) {
    const credit=rpmCredit(title,artist);
    if(!credit || !/^\d{4}-\d\d-\d\d$/.test(date) || date<=previous ||
       new Date(date).toISOString().slice(0,10)!==date) throw Error('Invalid chart listing');
    previous=date;
    if(!byCredit.has(credit))byCredit.set(credit,[]);
    byCredit.get(credit).push(date);
  }
  return byCredit;
}
export function albumLink(artist) {
  const value=artist?.trim();
  if(!value || value.length>150 || /\p{Cc}/u.test(value))return '';
  return 'https://coolcode.ca/setlistatlas/#albums&'+new URLSearchParams({artist:value,store:'CA'});
}
