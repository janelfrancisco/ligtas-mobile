import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reportPhotoFile} from '../src/services/reportPhotoFile';
test('report photos append as binary multipart files, not URI descriptor objects',async()=>{
 const file=await reportPhotoFile('data:image/png;base64,aGVsbG8=');
 const body=new FormData();body.append('file',file,'report.png');body.append('upload_preset','ligtas_reports');
 const request=new Request('https://example.test',{method:'POST',body});
 const parsed=await request.formData() as unknown as {get(name:string): string | Blob | null};const uploaded=parsed.get('file');
 assert.ok(uploaded instanceof Blob);assert.equal(await uploaded.text(),'hello');assert.equal(uploaded.type,'image/png');assert.equal(parsed.get('upload_preset'),'ligtas_reports');
});
test('unreadable photo reports a retryable selection error',async()=>{
 await assert.rejects(reportPhotoFile('invalid-photo-uri'), /parse|URL|scheme/i);
});
