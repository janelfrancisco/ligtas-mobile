import {auth} from './firebase';
export async function backendOperation<T=any>(path:string,body?:unknown,method='POST',authenticated=true):Promise<T>{
 const base=String(process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/,'');
 if(!base)throw new Error('The service is not configured. Please contact your administrator.');
 const token=authenticated?await auth.currentUser?.getIdToken():null;
 if(authenticated&&!token)throw new Error('Please sign in again.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const response=await fetch(base+'/'+path,{method,signal:controller.signal,headers:{Accept:'application/json',...(body!==undefined?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
  const payload=await response.json().catch(()=>null);
  if(!response.ok)throw Object.assign(new Error(payload?.error || 'The operation could not be completed.'), {
    status: response.status, code: payload?.code || (response.status >= 500 || response.status === 429 ? 'unavailable' : 'request-rejected'),
  });
  return payload?.data as T;
 }finally{clearTimeout(timer);}
}
