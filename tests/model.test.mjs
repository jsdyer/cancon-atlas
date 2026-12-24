import test from 'node:test';import assert from 'node:assert/strict';import {entries,selectRows} from '../web/model.mjs';
const items=entries([['ADAM ET EVE','Kaïn','Yes','French','CAP680524001','','','','21','N/A'],['COAX ME','Sloan','Yes','English','CAV170500004','','','','21','N/A']]);
test('Artist accents, word order and language filter',()=>{assert.equal(selectRows(items,'eve kain','Yes','French','21').length,1);assert.equal(selectRows(items,'Sloan','','French','').length,0);assert.equal(selectRows(items,'cav170500004','','','')[0].id,1);});
import {mixedIds} from '../web/model.mjs';
test('mixed decisions require both values under exact nonempty labels',()=>{
 const a=[['Song','Artist','Yes'],['Song','Artist','No'],['Song','Other','Yes'],['song','Artist','No'],['','A','Yes'],['','A','No']];
 assert.deepEqual([...mixedIds(a.map((row,id)=>({row,id})))],[0,1]);
});

import {durationLabel,durationKind} from '../web/model.mjs';
test('literal zero, blank and reported durations are distinct and retain their source values',()=>{
 const original=['00:00','','04:49','00:01','100:02','N/A'];
 const data=entries(original.map(value=>['Song','Artist','Yes','','','',value,'','','']));
 assert.deepEqual(original.map(durationKind),['zero','blank','timed','timed','timed','other']);
 assert.deepEqual(original.slice(0,3).map(durationLabel),['Unknown (00:00)','Unknown (blank)','04:49']);
 const matches=d=>selectRows(data,'artist','Yes','','','',d).map(e=>e.row[6]);
 assert.deepEqual(matches('zero'),['00:00']);
 assert.deepEqual(matches('timed'),['04:49','00:01','100:02']);
 assert.deepEqual(matches('blank'),['']);
 assert.deepEqual(matches(''),original);
});

import {playingTimes,clock} from '../web/model.mjs';
test('time bands count source rows, interpolate seconds and keep missing samples visible',()=>{
 const timed=(year,t)=>({row:['','','','','',year,t]});
 const bands=playingTimes([timed('1997','04:00'),timed('1998','02:00'),timed('1997','00:00'),timed('1980',''),timed('','03:59')]);
 assert.deepEqual(bands[1],{period:'1990s',total:3,n:2,low:150,mid:180,high:210});
 assert.equal(bands[0].mid,null);
 assert.equal(bands[2].low,239);
 assert.equal(clock(239.5),'4:00');
});

import {albumLink,rpmDates,rpmCredit} from '../web/model.mjs';
test('RPM dates require the complete title and artist credit and keep listed dates',()=>{
  const dates=rpmDates([['1985-07-13','Never Surrender','Corey Hart'],['1985-07-20','Never Surrender','Corey Hart']]);
  assert.deepEqual(dates.get(rpmCredit('NEVER SURRENDER','Corey Hart')),['1985-07-13','1985-07-20']);
  assert.equal(dates.get(rpmCredit('Never Surrender','Corey Hart & Friends')),undefined);
  assert.notEqual(rpmCredit('Étude','X'),rpmCredit('Etude','X'));
  assert.throws(()=>rpmDates([['1985-06-31','A','B']]));
  assert.throws(()=>rpmDates([['1985-07-13','A','B'],['1985-07-13','C','D']]));
  assert.equal(albumLink(''), '');
  const target=new URL(albumLink('A + B & C#1'));
  assert.equal(target.search,'');
  assert.equal(new URLSearchParams(target.hash.slice(8)).get('artist'),'A + B & C#1');
});

import {reviewGroups} from '../web/model.mjs';
test('clarifications follow the credit and exact code independently of the date comparison',()=>{
 const row=['3 FOOT TALL','Classified','No','English','CABS11200121','2011-10-03','03:41'];
 const {clarified,same}=reviewGroups(entries([row,
   [...row.slice(0,4),'NEW',row[5],row[6]],
   ['Other',...row.slice(1)],
   [...row.slice(0,6),'03:40']
 ]),{clarification:{title:row[0],artist:row[1],codes:[row[4]]},matchingDetails:[[row[0],row[1],row[5],row[6]]]});
 assert.deepEqual([...clarified],[0,3]);
 assert.deepEqual([...same],[0,1]);
 assert.equal(row[2],'No');
});
