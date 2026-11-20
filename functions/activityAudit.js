'use strict';
const {createHash}=require('node:crypto');
// Classify committed changes only. Never copy document bodies or personal details.
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function changeActivity(collection,before,after,id){
 if(!after)return null;
 const details={};let action,module,targetType;
 if(collection==='reports'){
  module='Reports';targetType='report';
  const status=String(after.verification || after.status || '').toLowerCase();
  if(!before)action=after.submittedByOfficial?'report_submitted_by_official':'report_submitted';
  else if(status!==String(before.verification || before.status || '').toLowerCase())action='report_'+status;
  details.type=after.type || after.reportType || 'flood';details.status=after.verification || after.status || '';details.barangayId=after.barangayId || null;
 }else if(collection==='users'){
  module='User Management';targetType='user';
  const fields=['name','displayName','phone','address','barangayId','photoURL','role','disabled','email'];
  if(!before)action='user_created';
  else if(before.role!==after.role)action='user_role_changed';
  else if(before.disabled!==after.disabled)action=after.disabled?'user_deactivated':'user_activated';
  else if(fields.some(key=>!equal(before[key],after[key])))action='profile_updated';
  details.role=after.role || 'RESIDENT';details.changedFields=fields.filter(key=>!equal(before?.[key],after[key]));
 }else if(collection==='evacuationRecords'){
  module='Evacuation Centers';targetType='evacuationRecord';
  if(!before && after.status==='checked_in')action='evacuee_checked_in';
  else if(before?.status!==after.status && after.status==='checked_out')action='evacuee_checked_out';
  details.centerId=after.evacuationCenterId || '';details.peopleCount=Number(after.peopleCount || 0);details.barangayId=after.barangayId || null;
 }else if(collection==='activeEvacuations'){
  module='Evacuation Centers';targetType='evacuationRecord';
  if(before?.evacuationCenterId && before.evacuationCenterId!==after.evacuationCenterId && after.memberIds?.length){action='evacuees_transferred';details.fromCenterId=before.evacuationCenterId;details.toCenterId=after.evacuationCenterId;details.peopleCount=after.memberIds.length;}
 }else if(collection==='alerts'){
  module='Alerts';targetType='alert';const active=value=>['active','published'].includes(String(value?.status).toLowerCase());
  if(!before)action=active(after)?'alert_created_and_published':'alert_created_draft';
  else if(active(before)&&!active(after))action=String(after.status).toLowerCase()==='expired'?'alert_expired':'alert_deactivated';
  else if(!active(before)&&active(after))action='alert_published';
  else if(['title','message','priority','locationScope','status'].some(key=>!equal(before[key],after[key])))action='alert_updated';
  details.status=after.status || '';
 }else if(collection==='evacuationCenters'){
  module='Evacuation Centers';targetType='evacuationCenter';
  const fields=['name','address','capacity','maxCapacity','status','facilities','contactPerson','contactNumber','latitude','longitude'];
  if(!before)action='evacuation_center_created';
  else if(String(before.status).toUpperCase()!==String(after.status).toUpperCase() && String(after.status).toUpperCase()==='CLOSED')action='evacuation_center_deactivated';
  else if(fields.some(key=>!equal(before[key],after[key])))action='evacuation_center_updated';
  details.changedFields=fields.filter(key=>!equal(before?.[key],after[key]));
 }
 return action?{action,module,targetType,targetId:id,details,outcome:'success'}:null;
}
function createActivityHandler(db,collection){return async event=>{
 // Admin SDK operations already log in backend transactions. Do not duplicate them.
 if(event.authType==='service_account'||event.authType==='system')return;
 if(!event.authId || event.authType!=='api_key') {console.warn('Activity event has no verified client identity:',event.id);return;}
 const before=event.data?.before.data(),after=event.data?.after.data();
 const activity=changeActivity(collection,before,after,event.params.id);
 if(!activity)return;
 const profile=(await db.doc('users/'+event.authId).get()).data();
 const actor=profile || (collection==='users' && event.authId===event.params.id ? after : null);
 if(String(actor?.role || '').trim().toUpperCase()==='RESIDENT')return;
 const record={...activity,actorId:event.authId,actorName:actor?.name || actor?.displayName || 'Not recorded',actorRole:actor?.role || 'UNKNOWN',actorBarangayId:actor?.barangayId || null,
  timestamp:event.data.after.updateTime || new Date(event.time),source:'firestore',eventId:event.id};
 const key=createHash('sha256').update(collection+':'+event.id).digest('hex');
 try{await db.collection('auditLogs').doc(key).create(record);}catch(error){if(error.code!==6 && error.code!=='already-exists')throw error;}
};}
module.exports={changeActivity,createActivityHandler};
