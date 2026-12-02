import { statLevelTier, legRaiseTargetForForceLevel, getStatLevelTarget, pullupTargetForRank } from "./progression.js?v=20261202-daily-force-milestones-v1";
import { applyRotationCatalog, activeCatalogEntry } from "./questCatalog.js?v=20261202-daily-force-milestones-v1";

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
    {id:"wall_sit",label:"Wall-sit",icon:"🦿"},
  ],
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
  // Un seul groupe musculaire parmi Dos, Abdos et Jambes est retenu chaque jour.
  if(!["back","abs","legs"].includes(current.body)){
    const previousDays=Object.keys(history).filter(d=>d<day).sort().reverse();
    const previousBody=previousDays.map(d=>history[d]?.body).find(v=>["back","abs","legs"].includes(v));
    const bodyPick=weightedExercisePick(["back","abs","legs"].map(id=>({id})),previousBody);
    current.body=bodyPick?.id||"back";
    changed=true;
  }
  for(const [family,allOptions] of Object.entries(EXERCISE_ROTATIONS)){
    const options=availableRotationOptions(allOptions);
    if(!options.length)continue;
    const manuallySelectedWallSit=family==="legs"&&current[family]==="wall_sit"&&(state.manualDailyQuestIdsByDay?.[day]||[]).includes("squats");
    if(options.some(o=>o.id===current[family])&&(!(family==="legs"&&current[family]==="wall_sit")||manuallySelectedWallSit)) continue;
    const last=previousRotationChoice(history,day,family);
    // Wall-sit reste sélectionnable manuellement, mais ne doit jamais être tiré automatiquement.
    const automaticOptions=options.filter(option=>!(family==="legs"&&option.id==="wall_sit"));
    const enabledOptions=automaticOptions.filter(option=>enabled[family].includes(option.id));
    const picked=weightedExercisePick(enabledOptions.length?enabledOptions:automaticOptions,last);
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
    if(["back","abs","legs"].includes(row.body)) clean.body=row.body;
    if(Object.keys(clean).length) out[day]=clean;
  });
  return out;
}
const DAILY_FORCE_MILESTONES={
  pushups:[75,150],
  dips:[75,150],
  pullups:[13,25],
  negative_pullups:[20,40],
  australian_pullups:[38,75],
  crunches:[125,250],
  leg_raises:[50,100],
  plank:[3,5],
  side_plank:[125,250],
  stomach_vacuum:[14,25],
  squats:[38,75],
  calves:[125,250],
  lunges:[125,250],
  wall_sit:[3,5],
};
function applyDailyForceMilestones(obj){
  const id=obj?.exerciseId;
  const thresholds=DAILY_FORCE_MILESTONES[id];
  if(!thresholds)return obj;
  const [first,second]=thresholds;
  return {
    ...obj,
    target:second,
    validateAt:second,
    customTarget:true,
    stat:"Force",
    stat2:null,
    xpPer2:null,
    tiers:[
      {at:first,xp:250,stat:"Force"},
      {at:second,xp:250,stat:"Force"}
    ]
  };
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
  }).map(applyRotationCatalog).map(applyDailyForceMilestones);
}
