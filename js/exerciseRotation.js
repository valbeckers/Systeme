import { statLevelTier, legRaiseTargetForForceLevel, getStatLevelTarget, pullupTargetForRank } from "./progression.js?v=20261125-wall-sit-daily-v1";
import { applyRotationCatalog, activeCatalogEntry } from "./questCatalog.js?v=20261202-tier-labels-wall-sit-rotation-v1";

export const EXERCISE_ROTATIONS = {
  push:[
    {id:"pushups",label:"Pompes",icon:"💪🏼"},
    {id:"dips",label:"Dips",icon:"💪🏼"},
  ],
  back:[
    {id:"pullups",label:"Tractions",icon:"💪🏼"},
    {id:"negative_pullups",label:"Tractions négatives",icon:"💪🏼"},
    {id:"australian_pullups",label:"Tractions australiennes",icon:"💪🏼"},
  ],
  abs:[
    {id:"crunches",label:"Crunches",icon:"🧎🏻"},
    {id:"leg_raises",label:"Levées de jambes",icon:"🦵🏻"},
    {id:"plank",label:"Gainage",icon:"🫳🏼"},
    {id:"side_plank",label:"Gainage obliques",icon:"🧎🏻‍♂️‍➡️"},
    {id:"stomach_vacuum",label:"Stomach vacuum",icon:"🫁"},
  ],
  legs:[
    {id:"squats",label:"Squats",icon:"🦵🏻"},
    {id:"calves",label:"Mollets",icon:"🦵🏻"},
    {id:"lunges",label:"Fentes",icon:"🦵🏻"},
    {id:"wall_sit",label:"Wall-sit",icon:"🦵🏻"},
  ],
};
export const EXERCISE_DAILY_SETTINGS = {
  pushups:{target:40,bonusTarget:80,xpPer:5,unit:"rep"},
  dips:{target:40,bonusTarget:80,xpPer:5,unit:"rep"},
  pullups:{target:5,bonusTarget:10,xpPer:40,unit:"rep"},
  negative_pullups:{target:10,bonusTarget:20,xpPer:20,unit:"rep"},
  australian_pullups:{target:15,bonusTarget:30,xpPer:12.5,unit:"rep"},
  crunches:{target:50,bonusTarget:100,xpPer:4,unit:"rep"},
  leg_raises:{target:30,bonusTarget:60,xpPer:6.5,unit:"rep"},
  plank:{target:2,bonusTarget:4,xpPer:100,unit:"min"},
  side_plank:{target:40,bonusTarget:80,xpPer:5,unit:"rep"},
  stomach_vacuum:{target:10,bonusTarget:20,xpPer:20,unit:"rep"},
  squats:{target:20,bonusTarget:40,xpPer:10,unit:"rep"},
  calves:{target:60,bonusTarget:120,xpPer:3,unit:"rep"},
  lunges:{target:50,bonusTarget:100,xpPer:4,unit:"rep"},
  wall_sit:{target:2,bonusTarget:4,xpPer:100,unit:"min"}
};
export const EXERCISE_FAMILY_LABELS={push:"Pecs & Triceps",negative_pullups:"Dos & Biceps",abs:"Abdos",squats:"Jambes"};
export const EXERCISE_FAMILY_ICONS={push:"🦾",negative_pullups:"🦾",abs:"🧱",squats:"🦿"};
export const LEGACY_EXERCISE_DEFAULTS={push:"pushups",back:"negative_pullups",abs:"crunches",legs:"squats"};
export const availableRotationOptions=options=>options.filter(option=>{const q=activeCatalogEntry(option.id);return !q||q.kind==="daily";});
export function cleanExerciseRotationEnabled(raw){
  const enabled={};
  for(const [family,allOptions] of Object.entries(EXERCISE_ROTATIONS)){
    const options=availableRotationOptions(allOptions);
    const valid=new Set(options.map(option=>option.id));
    const selected=Array.isArray(raw?.[family])
      ? [...new Set(raw[family].filter(id=>valid.has(id)))]
      : options.map(option=>option.id);
    const withNewDailyOptions=family==="legs"?[...new Set([...selected,"wall_sit"].filter(id=>valid.has(id)))]:selected;
    enabled[family]=withNewDailyOptions.length?withNewDailyOptions:options.map(option=>option.id);
  }
  return enabled;
}
export function isExerciseFamilyQuestId(id){ return id==="push"||id==="negative_pullups"||id==="abs"||id==="squats"; }
export function exerciseFamilyLabel(id,fallback){ return EXERCISE_FAMILY_LABELS[id]||fallback||id; }
export function exerciseFamilyIcon(id,fallback){ return EXERCISE_FAMILY_ICONS[id]||fallback||"•"; }

export function weightedExercisePick(options,lastId){
  if(!Array.isArray(options)||!options.length) return null;
  if(!lastId || !options.some(o=>o.id===lastId)) return options[Math.floor(Math.random()*options.length)];
  const n=options.length;
  const repeatWeight=n===2?.30:n===3?.20:.10;
  const otherWeight=(1-repeatWeight)/(n-1);
  let roll=Math.random();
  for(const option of options){
    roll-=option.id===lastId?repeatWeight:otherWeight;
    if(roll<=0) return option;
  }
  return options[options.length-1];
}
export function previousRotationChoice(history,day,family){
  const days=Object.keys(history||{}).filter(d=>d<day).sort().reverse();
  for(const d of days){
    const id=history[d]&&history[d][family];
    if(id) return id;
  }
  return null;
}
export function ensureExerciseRotationForDay(state,day){
  const history={...(state.exerciseRotationByDay||{})};
  const current={...(history[day]||{})};
  const enabled=cleanExerciseRotationEnabled(state.exerciseRotationEnabled);
  let changed=!history[day];
  // Les quatre familles sont tirées chaque jour ; seule la variante de chaque famille est aléatoire.
  if(day>="2026-12-06" && Object.prototype.hasOwnProperty.call(current,"body")){
    delete current.body;
    changed=true;
  }
  for(const [family,allOptions] of Object.entries(EXERCISE_ROTATIONS)){
    const options=availableRotationOptions(allOptions);
    if(!options.length)continue;
    if(options.some(o=>o.id===current[family])) continue;
    const last=previousRotationChoice(history,day,family);
    const eligible=options.filter(option=>enabled[family].includes(option.id));
    const picked=weightedExercisePick(eligible.length?eligible:options,last);
    current[family]=picked&&picked.id;
    changed=true;
  }
  if(!changed) return state;
  history[day]=current;
  return {...state,exerciseRotationByDay:history};
}
export function cleanExerciseRotationByDay(raw){
  const out={};
  Object.entries(raw||{}).forEach(([day,row])=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!row||typeof row!=="object") return;
    const clean={};
    Object.entries(EXERCISE_ROTATIONS).forEach(([family,options])=>{
      if(options.some(o=>o.id===row[family])) clean[family]=row[family];
    });
    // Migration d'une ancienne variante supprimée.
    if(row.abs==="reverse_plank" && !clean.abs) clean.abs="plank";
    if(["push","back","abs","legs"].includes(row.body)) clean.body=row.body;
    if(Object.keys(clean).length) out[day]=clean;
  });
  return out;
}
export function rotatedQuestObjects(baseObjs,rotation,stats,totalXp,rankIdx=0,prestige=0){
  const force=Math.max(1,Number((stats||{}).Force)||1);
  const tier=statLevelTier(force);
  const byId=(family,id)=>{const options=availableRotationOptions(EXERCISE_ROTATIONS[family]);return options.find(o=>o.id===id)||options[0]||EXERCISE_ROTATIONS[family][0];};
  const chest=byId("push",rotation&&rotation.push);
  const back=byId("back",rotation&&rotation.back);
  const abs=byId("abs",rotation&&rotation.abs);
  const legs=byId("legs",rotation&&rotation.legs);
  return (baseObjs||[]).map(obj=>{
    if(obj.id==="push") return {...obj,name:"Pecs & Triceps - "+chest.label,icon:chest.icon,exerciseId:chest.id,exerciseIcon:chest.icon,rotationExercise:chest.label,target:getStatLevelTarget("push",stats),unit:"rep",xpPer:3,stat2:null,xpPer2:null};
    if(obj.id==="negative_pullups"){
      if(back.id==="pullups") return {...obj,name:"Dos & Biceps - Tractions",icon:back.icon,exerciseId:back.id,exerciseIcon:back.icon,rotationExercise:back.label,target:pullupTargetForRank(back.id,rankIdx,prestige),unit:"rep",xpPer:30,stat2:null,xpPer2:null};
      if(back.id==="australian_pullups") return {...obj,name:"Dos & Biceps - Tractions australiennes",icon:back.icon,exerciseId:back.id,exerciseIcon:back.icon,rotationExercise:back.label,target:pullupTargetForRank(back.id,rankIdx,prestige),unit:"rep",xpPer:7.5,stat2:null,xpPer2:null};
      return {...obj,name:"Dos & Biceps - Tractions négatives",icon:back.icon,exerciseId:back.id,exerciseIcon:back.icon,rotationExercise:back.label,target:pullupTargetForRank(back.id,rankIdx,prestige),unit:"rep",xpPer:15,stat2:null,xpPer2:null};
    }
    if(obj.id==="abs"){
      if(abs.id==="crunches") return {...obj,name:"Abdos - Crunches",icon:abs.icon,exerciseId:abs.id,exerciseIcon:abs.icon,rotationExercise:abs.label,target:getStatLevelTarget("abs",stats),unit:"rep",xpPer:1.5};
      if(abs.id==="leg_raises") return {...obj,name:"Abdos - Levées de jambes",icon:abs.icon,exerciseId:abs.id,exerciseIcon:abs.icon,rotationExercise:abs.label,target:legRaiseTargetForForceLevel(force),unit:"rep",xpPer:3};
      if(abs.id==="side_plank") return {...obj,name:"Abdos - Gainage obliques",icon:abs.icon,exerciseId:abs.id,exerciseIcon:abs.icon,rotationExercise:abs.label,target:getStatLevelTarget("push",stats),unit:"rep",xpPer:3};
      if(abs.id==="stomach_vacuum") return {...obj,name:"Abdos - Stomach vacuum",icon:abs.icon,exerciseId:abs.id,exerciseIcon:abs.icon,rotationExercise:abs.label,target:20,unit:"rep",xpPer:10,fixedBase:true,quickAmounts:[1,5,10],desc:"Sortir le ventre → Inspirer au max → Rentrer le ventre le plus possible → Apnée 5 sec → Expirer pour faire de la buée le plus longtemps possible. Variantes possibles : assis / à 4 pattes."};
      return {...obj,name:"Abdos - Gainage",icon:abs.icon,exerciseId:abs.id,exerciseIcon:abs.icon,rotationExercise:abs.label,target:Math.max(1,Math.ceil(force/10)),unit:"min",xpPer:50};
    }
    if(obj.id==="squats"){
      if(legs.id==="wall_sit") return {...obj,name:"Jambes - Wall-sit",icon:legs.icon,exerciseId:legs.id,exerciseIcon:legs.icon,rotationExercise:legs.label,target:5,unit:"min",xpPer:100,stat:"Force",stat2:null,xpPer2:null};
      if(legs.id==="calves") return {...obj,name:"Jambes - Mollets",icon:legs.icon,exerciseId:legs.id,exerciseIcon:legs.icon,rotationExercise:legs.label,target:getStatLevelTarget("calves",stats),unit:"rep",xpPer:2,stat2:"Agilite",xpPer2:1};
      if(legs.id==="lunges") return {...obj,name:"Jambes - Fentes",icon:legs.icon,exerciseId:legs.id,exerciseIcon:legs.icon,rotationExercise:legs.label,target:getStatLevelTarget("push",stats),unit:"rep",xpPer:3,stat2:null,xpPer2:null};
      return {...obj,name:"Jambes - Squats",icon:legs.icon,exerciseId:legs.id,exerciseIcon:legs.icon,rotationExercise:legs.label,target:getStatLevelTarget("squats",stats),unit:"rep",xpPer:3,stat2:"Agilite",xpPer2:3};
    }
    return obj;
  }).map(applyRotationCatalog).map(obj=>{
    const settings=EXERCISE_DAILY_SETTINGS[obj.exerciseId];
    // Les réglages personnalisés du Codex priment sur les valeurs par défaut.
    const custom=activeCatalogEntry(obj.exerciseId);
    if(!settings || custom?.kind==="daily")return obj;
    return {
      ...obj,
      target:settings.target,
      validateAt:settings.target,
      customTarget:true,
      unit:settings.unit,
      xpPer:settings.xpPer,
      stat:"Force",
      stat2:null,
      xpPer2:null,
      stat3:null,
      xpPer3:null,
      tiers:undefined,
      daily:true,
      optional:false,
      weekly:false
    };
  });
}
