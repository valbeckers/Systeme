import { EXERCISE_ROTATIONS, EXERCISE_DAILY_SETTINGS } from "./exerciseRotation.js?v=20261208-daily-multiples-bonus-v1";
import { DEFS, SP } from "./questDefs.js?v=20261202-daily-force-milestones-v1";
import { BONUS_QUESTS } from "./bonusQuestDefs.js?v=20261202-daily-force-milestones-v1";
import { DUNGEONS } from "./dungeonDefs.js?v=20261202-daily-force-milestones-v1";
import { BREACH_POOL } from "./breachDefs.js?v=20261202-daily-force-milestones-v1";
import { storedQuestCatalog, activeCatalogEntry } from "./questCatalog.js?v=20261208-daily-multiples-bonus-v1";

const TUNABLE_IDS=new Set([
  ...DEFS.filter(q=>q.daily&&!q.optional||q.weekly).map(q=>q.id),
  ...BONUS_QUESTS.map(q=>q.id),
  ...Object.values(EXERCISE_ROTATIONS).flat().map(x=>x.id),
  ...Object.values(SP).flat().map(q=>q.id),
  ...DUNGEONS.map(q=>q.id),...BREACH_POOL.map(q=>q.id),...Object.keys(storedQuestCatalog())
]);
const REWARD_KEYS=new Set(["xpPer","xpPer2","xpPer3","binaryXp","xp","xp2","xp3"]);
const LEGACY_DAILY_FORCE_MILESTONES={
  pushups:[75,150],dips:[75,150],pullups:[13,25],negative_pullups:[20,40],
  australian_pullups:[38,75],crunches:[125,250],leg_raises:[50,100],
  plank:[3,5],side_plank:[125,250],stomach_vacuum:[14,25],
  squats:[38,75],calves:[125,250],lunges:[125,250],wall_sit:[3,5]
};
const DAILY_FORCE_MILESTONES={
  pushups:[75,150],dips:[75,150],pullups:[13,25],negative_pullups:[20,40],
  australian_pullups:[38,75],crunches:[125,250],leg_raises:[50,100],
  plank:[3,5],side_plank:[125,250],stomach_vacuum:[14,25],
  squats:[38,75],calves:[125,250],lunges:[125,250],wall_sit:[3,5]
};


function cleanRewards(raw){
  if(!raw||typeof raw!=="object")return null;
  const rewards={};
  for(const [key,value] of Object.entries(raw)){
    if(REWARD_KEYS.has(key)&&Number.isFinite(Number(value))&&Number(value)>0)rewards[key]=Number(value);
    if(key==="tiers"&&Array.isArray(value)){
      const tiers=value.map(t=>{
        const clean={};
        for(const field of ["xp","xp2","xp3"]){
          if(t&&Number.isFinite(Number(t[field]))&&Number(t[field])>0)clean[field]=Number(t[field]);
        }
        return clean;
      });
      if(tiers.some(t=>Object.keys(t).length))rewards.tiers=tiers;
    }
  }
  return Object.keys(rewards).length?rewards:null;
}

export function cleanQuestTuning(raw){
  const result={};
  for(const [id,revisions] of Object.entries(raw||{})){
    if(!TUNABLE_IDS.has(id)||!Array.isArray(revisions))continue;
    const valid=revisions.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r?.from||""))
      .map(r=>({
        from:r.from,
        target:r.target===null?null:(Number.isFinite(Number(r.target))&&Number(r.target)>0?Number(r.target):null),
        buttons:Array.isArray(r.buttons)&&r.buttons.length>0&&r.buttons.length<=3&&r.buttons.every(n=>Number.isFinite(Number(n))&&Number(n)>0)
          ?r.buttons.map(Number):null,
        rewards:cleanRewards(r.rewards)
      }))
      .sort((a,b)=>a.from.localeCompare(b.from));
    if(valid.length)result[id]=valid;
  }
  return result;
}

export function questTuningForDay(tuning,id,day){
  return (tuning?.[id]||[]).filter(r=>r.from<=day).at(-1)||null;
}

export function nextQuestTuning(tuning,id,day){
  return (tuning?.[id]||[]).find(r=>r.from===day)||null;
}

export function saveQuestTuning(tuning,id,from,target,buttons,rewards=null){
  if(!TUNABLE_IDS.has(id))return tuning;
  const clean=cleanQuestTuning(tuning);
  return {...clean,[id]:[...(clean[id]||[]).filter(r=>r.from!==from),{from,target,buttons,rewards:cleanRewards(rewards)}].sort((a,b)=>a.from.localeCompare(b.from))};
}

export function applyQuestTuning(obj,tuning,day){
  const revision=questTuningForDay(tuning,obj.exerciseId||obj.id,day);
  const configured={...obj};
  if(revision){
    if(revision.target!=null){
      configured.target=revision.target;
      configured.validateAt=revision.target;
      configured.customTarget=true;
      configured.finalTargetCap=undefined;
    }
    if(revision.buttons)configured.quickAmounts=revision.buttons;
    const rewards=revision.rewards;
    if(rewards){
      for(const key of REWARD_KEYS){
        if(rewards[key]!=null)configured[key]=rewards[key];
      }
      if(Array.isArray(obj.tiers)&&Array.isArray(rewards.tiers)){
        configured.tiers=obj.tiers.map((tier,index)=>({...tier,...rewards.tiers[index]}));
        configured.xp=configured.tiers.reduce((sum,t)=>sum+(Number(t.xp)||0),0);
        if(configured.tiers.some(t=>t.xp2))configured.xp2=configured.tiers.reduce((sum,t)=>sum+(Number(t.xp2)||0),0);
      }else if(obj.id.startsWith("sp_")&&!obj.binary&&rewards.xpPer!=null){
        configured.xp=rewards.xpPer*(Number(configured.target)||1);
        if(rewards.xpPer2!=null)configured.xp2=rewards.xpPer2*(Number(configured.target)||1);
        if(rewards.xpPer3!=null)configured.xp3=rewards.xpPer3*(Number(configured.target)||1);
      }
    }
  }
  const exerciseId=obj.exerciseId||obj.id;
  const exerciseSettings=EXERCISE_DAILY_SETTINGS[exerciseId];
  const customExerciseCatalog=activeCatalogEntry(exerciseId);
  if(exerciseSettings && day>="2026-12-06" && customExerciseCatalog?.kind!=="daily"){
    configured.target=exerciseSettings.target;
    configured.validateAt=exerciseSettings.target;
    configured.customTarget=true;
    configured.unit=exerciseSettings.unit;
    configured.xpPer=exerciseSettings.xpPer;
    configured.stat="Force";
    configured.stat2=null;
    configured.xpPer2=null;
    configured.stat3=null;
    configured.xpPer3=null;
    configured.tiers=undefined;
    configured.bonusTarget=exerciseSettings.bonusTarget;
    configured.completionBonusXp=100;
  }else if(day<"2026-12-06"&&LEGACY_DAILY_FORCE_MILESTONES[exerciseId]){
    const milestones=LEGACY_DAILY_FORCE_MILESTONES[exerciseId];
    configured.target=milestones[1];
    configured.validateAt=milestones[1];
    configured.customTarget=true;
    configured.stat="Force";
    configured.stat2=null;
    configured.xpPer2=null;
    configured.tiers=milestones.map(at=>({at,xp:250,stat:"Force"}));
  }
  return configured;
}
