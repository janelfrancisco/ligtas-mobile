import test from 'node:test';
import assert from 'node:assert/strict';
import { newestReportFirst, reportMillis, reportSubmissionLabel } from '../src/services/reportOrder';

test('submission order handles native and serialized timestamps, offsets, legacy records and ties without status or edit priority', () => {
  const reports = [
    {id:'old-critical',createdAt:{seconds:1},updatedAt:'2099-01-01',priority:'Critical'},
    {id:'new-resolved',createdAt:{_seconds:200,_nanoseconds:1e6},status:'Resolved'},
    {id:'tie-b',createdAt:{toMillis:()=>200000}},
    {id:'tie-a',createdAt:new Date(200000)},
    {id:'legacy',submittedAt:'1970-01-01T08:01:40+08:00'},
    {id:'missing',updatedAt:'2099-01-01'},
    {id:'bad',createdAt:'bad',submittedAt:500},
  ];
  assert.deepEqual([...reports].sort(newestReportFirst).map(item=>item.id), ['new-resolved','tie-a','tie-b','legacy','old-critical','bad','missing']);
  assert.equal(reports[0].id,'old-critical');
  assert.equal(reportMillis({toDate:()=>new Date(1234)}),1234);
  assert.equal(reportMillis({seconds:NaN}),null);
  assert.match(reportSubmissionLabel({createdAt:'2026-12-03T02:00:00Z'}),/10:00/);
  assert.equal(reportSubmissionLabel({createdAt:null}),'Time not recorded');
});
