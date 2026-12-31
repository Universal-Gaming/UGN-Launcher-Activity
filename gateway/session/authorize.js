'use strict';
// A provider error after Microsoft approval must never initiate another device request.
async function authorize(flow,send,licensed,get=fetch){
  let stage='Microsoft sign-in';
  const notice=name=>{stage=name;send({event:'progress',text:name+'…'})};
  try{
    const msa=await flow.getMsaToken();
    notice('Xbox Live sign-in');
    const user=await flow.xbl.getUserToken(msa,true);
    notice('Xbox device authorization');
    const deviceToken=await flow.xbl.getDeviceToken(flow.options);
    notice('Xbox multiplayer authorization');
    const rp='rp://api.minecraftservices.com/';
    const xsts=await flow.xbl.getXSTSToken({userToken:user,deviceToken},{relyingParty:rp});
    notice('Minecraft Services sign-in');
    const token=await flow.mca.getAccessToken(xsts);
    notice('Checking Java Edition ownership');
    const entitlements=await flow.mca.fetchEntitlements(token);
    const profile=await flow.mca.fetchProfile(token);
    const session={token,entitlements,profile};
    if(!licensed(session))return {error:'A licensed Java Edition profile is required. Check which Microsoft account you used.'};
    notice('Checking multiplayer access');
    const attrs=await get('https://api.minecraftservices.com/player/attributes',{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!attrs.ok)return {error:'Could not verify multiplayer access (HTTP '+attrs.status+').'};
    const rights=await attrs.json();
    if(rights?.privileges?.multiplayerServer?.enabled!==true||rights?.banStatus?.bannedScopes?.MULTIPLAYER)return {error:'Multiplayer unavailable. Check Xbox privacy and Java multiplayer eligibility.'};
    notice('Preparing Java profile');
    session.certificates=await flow.mca.fetchCertificates(token).catch(()=>undefined);
    return {session};
  }catch(err){
    // Prismarine errors may include the entire provider response. Keep only the HTTP status.
    const status=/^([45]\d{2}) /.exec(err?.message)?.[1];
    if(stage==='Minecraft Services sign-in'&&status==='403'){
      const body=err.message.slice(0,16384);
      const reason=/invalid app registration|aka\.ms\/AppRegInfo|invalid application registration/i.test(body)?'APP':/<!doctype html|<html[ >]/i.test(body)?'WEB':'DENIED';
      const message={APP:'Minecraft rejected the application registration. Verify the approved UGN client ID.',WEB:'The Gateway received a web access block instead of a Minecraft sign-in response.',DENIED:'Minecraft Services denied this request without a recognized registration error.'};
      return {error:'Minecraft Services HTTP 403 '+reason+'. '+message[reason]+' Microsoft approval succeeded.'};
    }
    const detail=status?' (HTTP '+status+')':err?.name==='TimeoutError'?' (timeout)':err?.message==='fetch failed'?' (network)':'';
    return {error:stage+' failed'+detail+'. '+(stage==='Microsoft sign-in'?'The code may have expired or been declined.':'Microsoft approval completed. Check the account and service status.')};
  }
}
module.exports={authorize};
