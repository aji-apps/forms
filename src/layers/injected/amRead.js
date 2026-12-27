function amRead(){const serial=++amReadSequence;
 try{const {data:s,error}=await hp.rpc(amStatusName).abortSignal(AbortSignal.timeout(6500));if(error)throw Error('Status not available');if(!amFormat(s))throw Error('Unexpected state');if(serial>=amAccepted){amAccepted=serial;amPublish(s);}return amState;}
 catch(e){window.__amErr=String(e&&e.message||e);if(serial>=amAccepted)for(const fn of amListeners)fn(amState);return null;}
}
