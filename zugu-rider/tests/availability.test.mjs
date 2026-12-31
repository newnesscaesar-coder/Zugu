import {test} from 'node:test';
import assert from 'node:assert/strict';
import {availability,desiredOnline} from '../www/integrations/availability.mjs';
const now=1700000000000,t=ms=>({toMillis:()=>ms});
const profile={approved:true,online:true,heartbeatAt:t(now-600000),offerId:''};
const registered={...profile,pushInstallationId:'device-id',pushRegisteredAt:t(now-600000)};
const runtime={ready:true,updatedAt:t(now-60000)};
test('default online on first approved session, explicit offline survives restart',()=>{
 assert.equal(desiredOnline({approved:true},null),true);
 assert.equal(desiredOnline({approved:true},'offline'),false);
 assert.equal(desiredOnline({availabilityPreference:'offline'},'online'),false);
 assert.equal(desiredOnline({availabilityPreference:'online'},'offline'),true);
});
test('stale foreground lease is offline, active notification server and registered device keep background availability',()=>{
 assert.equal(availability(profile,runtime,now),'offline');
 assert.equal(availability({...profile,heartbeatAt:t(now-5000)},null,now),'foreground');
 assert.equal(availability(registered,runtime,now),'push');
 assert.equal(availability(registered,{...runtime,updatedAt:t(now-200000)},now),'offline');
 assert.equal(availability({...registered,pushRegisteredAt:t(now-31*86400000)},runtime,now),'offline');
 assert.equal(availability({...registered,pushInstallationId:''},runtime,now),'offline');
 assert.equal(availability({...registered,online:false},runtime,now),'offline');
 assert.equal(availability({...registered,availabilityPreference:'offline'},runtime,now),'offline');
 assert.equal(availability({...registered,approved:false},runtime,now),'offline');
});
