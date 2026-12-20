import {$,el,num} from './ui.mjs';
import {playingTimes,clock} from './model.mjs?v=playing-time';

export function drawTimes(rows,selected,choose) {
  const groups = playingTimes(rows);
  const ceiling = 60 * Math.max(1,Math.ceil(Math.max(0,...groups.map(g=>g.high || 0))/60));
  const list = $('time-rows');
  list.replaceChildren();
  if (!groups.length) {
    list.append(el('p','No rows match the other filters. Try a broader search.'));
    return groups;
  }
  const axis=el('div',undefined,'time-axis');
  for(const fraction of [0,.25,.5,.75,1]) axis.append(el('span',clock(fraction*ceiling)));
  list.append(axis);
  for (const g of groups) {
    const button = el('button',undefined,'time-row');
    button.type='button';
    button.setAttribute('aria-pressed',String(g.period===selected));
    const label=el('span',g.period,'period');
    const track=el('span',undefined,'time-track');
    track.setAttribute('aria-hidden','true');
    if(g.n) {
      const range=el('span',undefined,'middle-half');
      range.style.left=(100*g.low/ceiling)+'%';
      range.style.width=(100*(g.high-g.low)/ceiling)+'%';
      const dot=el('span',undefined,'midpoint');
      dot.style.left=(100*g.mid/ceiling)+'%';
      track.append(range,dot);
    }
    const values=el('span',g.n?'Median '+clock(g.mid):'No usable time','time-value');
    if(g.n)values.append(el('small','Middle half '+clock(g.low)+'–'+clock(g.high)));
    label.append(el('small',num(g.n)+' of '+num(g.total)+' timed'));
    button.append(label,track,values);
    button.onclick=()=>choose(g.period===selected?'':g.period);
    list.append(button);
  }
  return groups;
}
