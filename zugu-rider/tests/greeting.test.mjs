import {test} from 'node:test';
import assert from 'node:assert/strict';
import {riderGreeting} from '../www/integrations/greeting.mjs';
test('time boundaries match customer app with rider wording',()=>{
 for(const [hour,period] of [[4,'morning'],[11,'morning'],[12,'afternoon'],[16,'afternoon'],[17,'evening'],[22,'evening']])assert.match(riderGreeting('Caesar',hour).title,new RegExp('Good '+period+', Caesar'));
 assert.match(riderGreeting('Caesar',23).title,/night owl/i);
 assert.match(riderGreeting('Caesar',3,1).subtitle,/Caesar/);
 assert.notEqual(riderGreeting('Caesar',23,0).title,riderGreeting('Caesar',23,1).title);
});
