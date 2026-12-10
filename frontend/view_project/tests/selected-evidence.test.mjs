import assert from 'node:assert/strict'
import {connectProjectTasks as connect,disconnectProjectTask as disconnect,selectedEvidenceRequests as requests} from '../src/services/analysisBasket.js'
const old={linked:['A'],selected:['A'],draft:'기존 초안',actionIds:{existing:'ACT'}}
const linked=connect(old,['B','B'])
assert.deepEqual(linked.linked,['A','B']);assert.deepEqual(linked.selected,['A']);assert.equal(linked.draft,old.draft)
assert.deepEqual(disconnect(linked,'A').linked,['B']);assert.deepEqual(disconnect(linked,'A').selected,[])
const tasks=[{category_id:'CAT_PARKING',tag_id:'T1',name:'혼잡',reviews:[{review_id:'R1'}]},{category_id:'CAT_PARKING',tag_id:'T2',name:'space',reviews:[{review_id:'R2'}]}]
const scoped=requests(tasks.slice(0,1))[0]
assert.deepEqual(scoped.tag_ids,['T1']);assert.deepEqual(scoped.review_ids,['R1']);assert.ok(!scoped.review_ids.includes('R2'))
assert.notEqual(scoped.scopeKey,requests(tasks)[0].scopeKey)
assert.throws(()=>requests([{...tasks[0],reviews:[]}]),/근거/)
assert.throws(()=>requests([{...tasks[0],reviews:Array.from({length:31},(_,i)=>({review_id:'R'+i}))}]),/30/)
console.log('PASS: explicit links separate from draft selection, unlink, retained draft, exact evidence payload, subset-specific action keys, empty/oversized evidence rejected.')
