import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertBarangayReportReviewer, buildReportReview } from '../src/services/reportReview';
const official={id:'official',name:'Official'};

test('only an assigned barangay official can review a report from that same barangay',()=>{
  const local={role:'BARANGAY_OFFICIAL',barangayId:'borol_1st'};
  assert.doesNotThrow(()=>assertBarangayReportReviewer(local,{barangayId:'borol_1st'}));
  assert.throws(()=>assertBarangayReportReviewer(local,{barangayId:'wawa'}),/another barangay/);
  for(const profile of [{role:'LGU_ADMIN',barangayId:'borol_1st'},{role:'RESIDENT',barangayId:'borol_1st'},{role:'BARANGAY_OFFICIAL',barangayId:null}])assert.throws(()=>assertBarangayReportReviewer(profile),/Only the assigned/);
});
test('resolution preserves recorded review/verification times and creates its own event',()=>{
  const previous={status:'Verified',verification:'Verified',verifiedAt:'earlier',reviewedAt:'earlier'};
  const values=buildReportReview(previous,'Resolved',official,'resolution-time');
  assert.equal(values?.resolvedAt,'resolution-time');
  assert.equal('verifiedAt' in values!,false);assert.equal('reviewedAt' in values!,false);
  const resolved={...previous,...values};
  assert.equal(resolved.verifiedAt,'earlier');assert.equal(resolved.reviewedAt,'earlier');
  assert.equal(buildReportReview(resolved,'Resolved',official,'later'),null);
});
test('unreviewed and rejected reports cannot be marked resolved',()=>{
  for(const status of ['Pending','Rejected']) assert.throws(()=>buildReportReview({status,verification:status},'Resolved',official,'now'),/Verify/);
});
test('returning to pending clears old timings, while ordinary legacy reviews do not require a new field',()=>{
  const values=buildReportReview({status:'Resolved',resolvedAt:'old'},'Pending',official,'now');
  assert.equal(values?.resolvedAt,null);assert.equal(values?.reviewedAt,null);assert.equal(values?.verifiedAt,null);
  const legacy=buildReportReview({status:'Pending',verification:'Pending'},'Verified',official,'now');
  assert.equal(legacy?.verifiedAt,'now');assert.equal('resolvedAt' in legacy!,false);
});
