import test from 'node:test';
import assert from 'node:assert/strict';
import {matchPreset,presets} from '../custom_components/calendar_modifier/frontend/presets.js';
import {resolvePresentation,matchesCustom,toHex,contrast} from '../custom_components/calendar_modifier/frontend/rules.js';
import {buildStyles,makeHook,install} from '../custom_components/calendar_modifier/frontend/calendar-modifier.js';

const entity = 'calendar.holidays';
const event = title => ({title,extendedProps:{calendar:entity}});
const preset = (name,options={})=>({preset:name,entities:[entity],enabled:true,priority:0,translate:true,show_icon:true,color_mode:'background',language:'auto',...options});

test('Luxembourg and waste titles localize automatically',()=>{
  assert.equal(matchPreset('holidays_lu','Nationalfeierdag','ru').label,'Национальный праздник Люксембурга');
  assert.equal(matchPreset('waste_lu','Papier/Carton','ru').label,'Бумага и картон');
  assert.equal(matchPreset('waste_lu','SuperDrecksKëscht','fr').icon,'mdi:alert-circle');
});
test('four national holiday presets recognize names in multiple languages',()=>{
  assert.equal(matchPreset('holidays_fr','Bastille Day','de').key,'frNational');
  assert.equal(matchPreset('holidays_de','Tag der Deutschen Einheit','fr').key,'deUnity');
  assert.equal(matchPreset('holidays_ru','День Победы','en').key,'victory');
  assert.equal(matchPreset('holidays_lu','Europe Day','lb').key,'europe');
  assert.equal(matchPreset('holidays_ru','Christmas Day','ru').key,'orthodoxChristmas');
  assert.equal(matchPreset('holidays_fr','Victory Day','ru').key,'frVictory');
});
test('all preset entries have nine translations',()=>{
  for (const item of Object.values(presets).flat()) assert.equal(item.names.length,9,item.key);
});
test('unrelated calendars, unknown events and disabled rules remain unchanged',()=>{
  const rules=[preset('holidays_fr')];
  assert.equal(resolvePresentation({title:'Noël',extendedProps:{calendar:'calendar.work'}},rules,'ru'),null);
  assert.equal(resolvePresentation(event('Appointment'),rules,'ru'),null);
  assert.equal(resolvePresentation(event('Noël'),[preset('holidays_fr',{enabled:false})],'ru'),null);
});
test('custom rules win equal priority and control color/name/icon',()=>{
  const rules=[preset('holidays_fr'),preset('custom',{pattern:'Noël',match_mode:'exact',replacement:'My holiday',color:[255,200,0],icon:'mdi:star',color_mode:'text'})];
  assert.deepEqual(resolvePresentation(event('Noël'),rules,'ru'),{label:'My holiday',icon:'mdi:star',color:'#FFC800',mode:'text'});
  rules[0].priority=10;
  assert.equal(resolvePresentation(event('Noël'),rules,'ru').label,'Рождество');
});
test('language override, original title, no icon and disabled color',()=>{
  const rules=[preset('holidays_fr',{language:'de',show_icon:false,color_mode:'none'})];
  assert.deepEqual(resolvePresentation(event('Noël'),rules,'ru'),{label:'1. Weihnachtstag',icon:null,color:null,mode:'none'});
  rules[0].translate=false;
  assert.equal(resolvePresentation(event('Noël'),rules,'ru').label,'Noël');
});
test('birthday names stay intact, regex is constrained, color helpers',()=>{
  assert.equal(matchPreset('birthdays','Birthday: Alice','ru').label,'Birthday: Alice');
  assert.equal(matchesCustom('Meeting 123',{pattern:'^Meeting [0-9]+$',match_mode:'regex'}),true);
  assert.equal(matchesCustom('x',{pattern:'(x+)+$',match_mode:'regex'}),false);
  assert.equal(matchesCustom('x',{pattern:'[',match_mode:'regex'}),false);
  assert.equal(toHex([256,0,0]),null);
  assert.equal(contrast('#FFFFFF'),'#000000');
  assert.equal(contrast('#000000'),'#FFFFFF');
  assert.match(buildStyles([preset('custom',{color:[255,200,0]})]),/#FFC800/);
});
test('DOM hook retains unrelated events and replaces title safely',()=>{
  class FakeNode {
    constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.attributes={};}
    append(...nodes){this.children.push(...nodes);}
    setAttribute(k,v){this.attributes[k]=v;}
  }
  global.document={createElement:tag=>new FakeNode(tag)};
  const original=()=>({native:true});
  const hook=makeHook(original,[preset('holidays_lu')],'ru');
  const result=hook({event:event('Europe Day')});
  assert.equal(result.domNodes[0].children[0].attributes.icon,'mdi:star-circle');
  assert.equal(result.domNodes[0].children[1].textContent,'День Европы');
  assert.deepEqual(hook({event:event('Unknown')}),{native:true});
  delete global.document;
});
