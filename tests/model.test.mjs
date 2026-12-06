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
