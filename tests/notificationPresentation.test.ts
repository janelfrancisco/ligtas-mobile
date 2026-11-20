import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createForegroundPresentation, notificationDestination, notificationIdentity, prepareAndroidNotificationChannels, STANDARD_ALERT_CHANNEL, URGENT_ALERT_CHANNEL} from '../src/services/notificationPresentation';

test('standard alerts stay in the foreground tray; high/critical alert and evacuation pushes show banners and sound',()=>{
 for (const userId of ['resident','bo']) for(const kind of ['alert','evacuation']) for(const alertPriority of ['Low','Moderate','Normal','High','Critical','unspecified']) {
   const present=createForegroundPresentation(()=>userId);
   const urgent=['High','Critical'].includes(alertPriority);
   assert.deepEqual(present({userId,kind,alertPriority},alertPriority),{shouldShowBanner:urgent,shouldShowList:true,shouldPlaySound:urgent,shouldSetBadge:true});
 }
});
test('stable delivery IDs suppress duplicate foreground pushes even when transport IDs change; updated deliveries still show',()=>{
 const present=createForegroundPresentation(()=>'resident');
 const data={userId:'resident',kind:'alert',alertPriority:'Critical',notificationId:'delivery-1'};
 assert.equal(present(data,'transport-1').shouldShowBanner,true);
 assert.equal(present(data,'transport-2').shouldShowList,false);
 assert.equal(present({...data,notificationId:'delivery-2'},'transport-3').shouldShowBanner,true);
 assert.equal(present({...data,userId:'bo'},'transport-4').shouldShowList,false);
 assert.notEqual(notificationIdentity(data,'fallback'),notificationIdentity({...data,userId:'bo'},'fallback'));
 assert.equal(createForegroundPresentation(()=>undefined)(data,'transport').shouldShowList,false);
});
test('existing iOS and non-alert notification presentation remains enabled',()=>{
 assert.equal(createForegroundPresentation(()=>'resident',false)({userId:'resident',kind:'alert',alertPriority:'Low'},'ios').shouldShowBanner,true);
 assert.equal(createForegroundPresentation(()=>'resident')({userId:'resident',kind:'report'},'report').shouldPlaySound,true);
});
test('channel initialization preserves existing user settings, creates sound/vibration urgent channel and ordinary standard channel',async()=>{
 const saved=new Map<string,any>([[URGENT_ALERT_CHANNEL,{importance:0,sound:null}]]),created:any[]=[];
 const notifications:any={AndroidImportance:{DEFAULT:3,HIGH:4,MAX:5},getNotificationChannelAsync:async(id:string)=>saved.get(id)||null,setNotificationChannelAsync:async(id:string,value:any)=>{created.push({id,...value});saved.set(id,value);}};
 await prepareAndroidNotificationChannels(notifications);
 assert.equal(created.some(value=>value.id===URGENT_ALERT_CHANNEL),false);
 assert.equal(created.find(value=>value.id===STANDARD_ALERT_CHANNEL).importance,3);
 await prepareAndroidNotificationChannels(notifications);assert.equal(created.length,2);
 saved.delete(URGENT_ALERT_CHANNEL);await prepareAndroidNotificationChannels(notifications);
 assert.deepEqual(created.at(-1),{id:URGENT_ALERT_CHANNEL,name:'High and Critical Alerts',importance:4,sound:'default',enableVibrate:true,vibrationPattern:[0,250,250,250],lightColor:'#DC2626'});
});
test('notification taps open the corresponding alert for both roles and reject other-account or malformed routes',()=>{
 for(const role of ['RESIDENT','BARANGAY_OFFICIAL'])for(const kind of ['alert','evacuation']) {
  const data={userId:role,targetId:'real-alert-id',kind};
  assert.deepEqual(notificationDestination(data,role,role),{pathname:'/alert-details',params:{alertId:'real-alert-id'}});
  assert.equal(notificationDestination(data,'other',role),null);
  assert.equal(notificationDestination({...data,targetId:'alerts/id'},role,role),null);
 }
 assert.equal(notificationDestination({userId:'bo',kind:'unknown',targetId:'id'},'bo'),null);
});
