import './style.css';
import treeUrl from './tree.webp';
import brandUrl from './brand.webp';
import artEnUrl from './header-en.webp';
import artBgUrl from './header-bg.webp';
import assetsUrl from './assets-icon.webp';
import vaultUrl from './vault-icon.webp';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { App as CapApp } from '@capacitor/app';
import { BiometricAuth } from '@aparajita/capacitor-biometric-auth';

const KEY = 'my-money-manager-v3';
const oldKeys = ['my-money-manager-v2','my-money-manager-v1'];
const localISO = (d=new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const todayISO = () => localISO();
const addMonths = (iso, months) => { const d = new Date(`${iso}T12:00:00`); const day=d.getDate(); d.setDate(1); d.setMonth(d.getMonth()+months); const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate(); d.setDate(Math.min(day,last)); return localISO(d); };
const DEFAULT_GOOGLE_CLIENT_ID='537060919598-soihb0tcl53ofrr8rl38uq597rnuqrba.apps.googleusercontent.com';
const defaults = { roundTen:true,hideAmounts:false,salary:10000,currency:'SAR',language:'en',bills:[],installments:[],emergencyMonthly:0,emergencyYearly:0,extraMonthly:0,extraYearly:0,userName:'',spend:{entries:[],defCur:'',trip:{from:'',to:'',cur:''},startMode:'day',startDay:1},goals:[],balances:{bills:0,installments:0,emergency:0,extra:0},history:[],paymentLog:[],skips:{},accounts:[],extraIncome:[],subscriptions:[],debts:[],cards:[],fx:{rates:{},updatedAt:0,source:''},emergencyAccountId:null,extraAccountId:null,nextId:1,showBillOverview:true,monthlyReminderEnabled:true,monthlyReminderTime:'09:00',googleDriveClientId:DEFAULT_GOOGLE_CLIENT_ID,googleDriveConnected:false,googleDriveEmail:'',googleDriveFileId:'',googleDriveLastSync:'',googleDriveStatus:'disconnected',googleDriveLastSyncAt:0,_updatedAt:0 };
const categories = {home:'🏠',car:'🚗',school:'🎓',utilities:'💡',insurance:'🛡️',subscription:'📱',health:'🩺',other:'📄'};
function migrate(raw={}) {
 const s={...structuredClone(defaults),...raw}; s.balances={...defaults.balances,...(raw.balances||{})}; if(!String(s.googleDriveClientId||'').trim())s.googleDriveClientId=DEFAULT_GOOGLE_CLIENT_ID;
 s.bills=(raw.bills||[]).map(b=>{const f=Math.max(1,Math.floor(Number(b.frequencyMonths)||12));const annual=b.annual!==undefined?(Number(b.annual)||0):(Number(b.amount)||0)*12/f;return {id:b.id??Date.now()+Math.random(),name:b.name||'Bill',category:b.category||'other',annual,currency:b.currency||'',accountId:b.accountId??null,frequencyMonths:f,firstDueDate:b.firstDueDate||b.nextDueDate||todayISO(),balance:Number(b.balance)||0,lastRecordedMonth:b.lastRecordedMonth||'',lastRecordedAmount:Number(b.lastRecordedAmount)||0,paid:(b.paid&&typeof b.paid==='object')?b.paid:{},part:(b.part&&typeof b.part==='object')?b.part:{},payments:Array.isArray(b.payments)?b.payments:[]};});
 s.installments=(raw.installments||[]).map(x=>({id:x.id,name:x.name||'Installment',amount:Number(x.amount)||0,currency:x.currency||'',accountId:x.accountId??null,months:Math.max(0,Math.floor(Number(x.months)||0)),firstDueDate:x.firstDueDate||todayISO(),every:(x.every==='week'||x.every==='fortnight')?x.every:'month',paid:(x.paid&&typeof x.paid==='object')?x.paid:{},part:(x.part&&typeof x.part==='object')?x.part:{}}));
 s.paymentLog=Array.isArray(raw.paymentLog)?raw.paymentLog:[];
 s.skips=Object.fromEntries(Object.entries(raw.skips||{}).filter(([k,v])=>v&&k.startsWith(todayISO().slice(0,7)+'|')));
 s.accounts=(Array.isArray(raw.accounts)?raw.accounts:[]).filter(a=>a&&a.id!==undefined).map(a=>({id:a.id,name:String(a.name||'Account')}));
 s.extraIncome=(Array.isArray(raw.extraIncome)?raw.extraIncome:[]).filter(e=>e&&e.id!==undefined).map(e=>({id:e.id,month:String(e.month||todayISO().slice(0,7)),amount:Number(e.amount)||0,currency:e.currency||'SAR',note:String(e.note||'')}));
 s.cards=(Array.isArray(raw.cards)?raw.cards:[]).filter(c=>c&&c.id!==undefined).map(c=>({id:c.id,name:String(c.name||'Card')}));
 s.subscriptions=(Array.isArray(raw.subscriptions)?raw.subscriptions:[]).filter(x=>x&&x.id!==undefined).map(x=>({id:x.id,name:x.name||'Subscription',amount:Number(x.amount)||0,currency:x.currency||'SAR',period:x.period==='yearly'?'yearly':'monthly',renewMonth:Math.min(12,Math.max(0,Math.floor(Number(x.renewMonth)||0))),category:x.category||'other',cardId:x.cardId??null,accountId:x.accountId??null,paid:(x.paid&&typeof x.paid==='object')?x.paid:{},part:(x.part&&typeof x.part==='object')?x.part:{}}));
 s.debts=(Array.isArray(raw.debts)?raw.debts:[]).filter(x=>x&&x.id!==undefined).map(x=>({id:x.id,name:x.name||'Debt',who:x.who||'',amount:Number(x.amount)||0,currency:x.currency||'SAR',freq:Number.isFinite(Number(x.freq))?Math.max(0,Math.floor(Number(x.freq))):1,count:Math.max(1,Math.floor(Number(x.count)||1)),over:Math.max(0,Math.floor(Number(x.over)||((Number(x.freq)||0)*(Math.floor(Number(x.count))||0)))),adjust:!!x.adjust,amts:(x.amts&&typeof x.amts==='object')?x.amts:{},firstDueDate:x.firstDueDate||todayISO(),accountId:x.accountId??null,paid:(x.paid&&typeof x.paid==='object')?x.paid:{},part:(x.part&&typeof x.part==='object')?x.part:{}}));
 s.goals=(Array.isArray(raw.goals)?raw.goals:((Number(raw.extraMonthly)||Number(raw.extraYearly))?[{id:'g0',name:'',monthly:Number(raw.extraMonthly)||0,yearly:Number(raw.extraYearly)||0,accountId:raw.extraAccountId??null}]:[])).filter(g=>g&&g.id!==undefined).map(g=>({id:g.id,name:String(g.name||''),monthly:Number(g.monthly)||0,yearly:Number(g.yearly)||0,accountId:g.accountId??null}));
 s.userName=String(raw.userName||'').slice(0,40);
 {const sp=raw.spend||{};s.spend={entries:(Array.isArray(sp.entries)?sp.entries:[]).filter(e=>e&&e.id!==undefined&&/^\d{4}-\d{2}-\d{2}$/.test(e.date||'')).map(e=>({id:e.id,date:e.date,cat:String(e.cat||'other'),amount:Math.max(0,Number(e.amount)||0),cur:String(e.cur||''),orig:Number(e.orig)||0,note:String(e.note||'').slice(0,80)})),defCur:String(sp.defCur||''),trip:{from:String((sp.trip&&sp.trip.from)||''),to:String((sp.trip&&sp.trip.to)||''),cur:String((sp.trip&&sp.trip.cur)||'')},startMode:sp.startMode==='transfer'?'transfer':'day',startDay:Math.min(28,Math.max(1,Math.floor(Number(sp.startDay)||1))),budgetMode:sp.budgetMode==='own'?'own':sp.budgetMode==='salary'?'salary':'auto',ownBudget:Math.max(0,Number(sp.ownBudget)||0),topups:(Array.isArray(sp.topups)?sp.topups:[]).filter(x=>x&&/^\d{4}-\d{2}-\d{2}$/.test(x.date||'')&&Number(x.amount)>0).map(x=>({id:x.id!==undefined?x.id:Date.now(),date:x.date,amount:Number(x.amount),note:String(x.note||'').slice(0,80)}))};}
 s.fx={rates:{...((raw.fx&&raw.fx.rates)||{})},updatedAt:Number(raw.fx&&raw.fx.updatedAt)||0,source:String((raw.fx&&raw.fx.source)||'')};
 s.history=(Array.isArray(s.history)?s.history:[]).map((h,i)=>({...h,id:h.id??Date.now()+i}));
 s.nextId=Math.max(Number(s.nextId)||1,...s.bills.map(x=>Number(x.id)+1),...s.installments.map(x=>Number(x.id)+1),...s.accounts.map(x=>Number(x.id)+1),...s.subscriptions.map(x=>Number(x.id)+1),...s.debts.map(x=>Number(x.id)+1),...s.cards.map(x=>Number(x.id)+1),...s.extraIncome.map(x=>Number(x.id)+1),...s.goals.map(x=>Number(x.id)+1||0),...s.spend.entries.map(x=>Number(x.id)+1||0)); return s;
}
function load(){try{const cur=localStorage.getItem(KEY);if(cur)return migrate(JSON.parse(cur));for(const k of oldKeys){const old=localStorage.getItem(k);if(old){const s=migrate(JSON.parse(old));localStorage.setItem(KEY,JSON.stringify(s));return s;}}return migrate();}catch{return migrate();}}
let state=load();
let driveAccessToken='';
let driveSyncTimer=null;
let driveSyncBusy=false;
const DEVICE_KEY='my-money-manager-device-id';
const getDeviceId=()=>{let id=localStorage.getItem(DEVICE_KEY);if(!id){id=`device-${Date.now()}-${Math.random().toString(36).slice(2,10)}`;localStorage.setItem(DEVICE_KEY,id);}return id;};
const save=()=>{state._updatedAt=Date.now();localStorage.setItem(KEY,JSON.stringify(state));void syncMonthlyReminder(false);syncDueSoon();scheduleDriveSync();};
const num=v=>{if(typeof v==='string'&&spIsExpr(v)){const r=spEval(v);if(!isNaN(r))v=r;}return Math.max(0,Number(v)||0);};
let moneyReveal=false;
const withReveal=fn=>{const o=moneyReveal;moneyReveal=true;try{return fn();}finally{moneyReveal=o;}};
const hiddenNow=()=>false;
const moneyH=n=>state.hideAmounts?'••••••':money(n);
const roundStep=()=>state.roundStep!==undefined?Number(state.roundStep)||1:(state.roundTen===false?1:10);
const rnd=n=>{const v=Number(n||0),st=roundStep(),av=Math.abs(v),sg=v<0?-1:1;let r=Math.round(av/st)*st;if(st>1&&av>0&&r===0)r=5;return sg*r;};
const money=n=>hiddenNow()?'••••••':`${rnd(n).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:0})} ${state.currency}`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const t=(en,ar)=>state.language==='ar'?ar:en;
const billFreq=b=>Math.max(1,Math.floor(Number(b.frequencyMonths)||12));
const billCount=b=>Math.max(1,Math.ceil(12/billFreq(b)));
const billInstallment=b=>billAnnualApp(b)/billCount(b);
const monthsUntil=iso=>(Number(iso.slice(0,4))-Number(todayISO().slice(0,4)))*12+Number(iso.slice(5,7))-Number(todayISO().slice(5,7));
const billSavedBase=b=>{const bal=num(b.balance);return b.lastRecordedMonth&&b.lastRecordedMonth===todayISO().slice(0,7)?Math.max(0,bal-num(b.lastRecordedAmount)):bal;};
const skipKey=(kind,id)=>`${todayISO().slice(0,7)}|${kind}|${id}`;
const isSkipped=(kind,id)=>!!(state.skips&&state.skips[skipKey(kind,id)]);
const setSkipped=(kind,id,v)=>{state.skips=state.skips||{};if(v)state.skips[skipKey(kind,id)]=true;else delete state.skips[skipKey(kind,id)];};
let openRowMenu=null;
let tightForce=null;
const tightOn=()=>tightForce!==null?tightForce:!!(state.tight&&state.tight[todayISO().slice(0,7)]);
const tightDue=(kind,id)=>{const mk=todayISO().slice(0,7);
 if(kind==='bill'){const b=state.bills.find(x=>x.id===id);return !!b&&billSchedule(b).some(r=>!r.paid&&r.date.slice(0,7)<=mk);}
 if(kind==='installment'){const x=state.installments.find(y=>y.id===id);return !!x&&installmentRaw(x)>0;}
 if(kind==='debt'){const d=(state.debts||[]).find(y=>y.id===id);return !!d&&debtSchedule(d).some(r=>!r.paid&&r.date.slice(0,7)<=mk);}
 if(kind==='subscription'){const x=(state.subscriptions||[]).find(y=>y.id===id);return !!x&&(x.period!=='yearly'||Number(x.renewMonth)===new Date().getMonth()+1);}
 return false;};
const skipNow=(kind,id)=>isSkipped(kind,id)||(tightOn()&&!tightDue(kind,id));
const tightDeferred=()=>{const f=tightForce;tightForce=true;const a=totalTransfer();tightForce=false;const b=totalTransfer();tightForce=f;return Math.max(0,b-a);};
const billReserve=b=>skipNow('bill',b.id)?0:billReserveRaw(b);
const billReserveRaw=b=>{
 if(!(num(b.annual)>0))return 0;
 const rows=billSchedule(b).filter(r=>!r.paid&&monthsUntil(r.date)<=12),base=billSavedBase(b);
 let cum=0,need=0;
 for(const r of rows){cum+=r.amount;need=Math.max(need,(cum-base)/Math.max(1,monthsUntil(r.date)));}
 return Math.max(0,need);
};
const billSchedule=b=>{const f=billFreq(b),first=b.firstDueDate||todayISO(),amt=billInstallment(b),horizon=addMonths(todayISO(),12),rows=[];for(let k=0;k<400;k++){const d=addMonths(first,k*f);if(k>=billCount(b)&&d>horizon)break;rows.push({date:d,amount:amt,paid:!!(b.paid&&b.paid[d])});}return rows;};
const billNext=b=>billSchedule(b).find(r=>!r.paid)||null;
const editingBills=new Set();
const billMonthly=()=>state.bills.reduce((a,b)=>a+billReserve(b),0);
const addDaysISO=(iso,n)=>{const d=new Date(`${iso}T12:00:00`);d.setDate(d.getDate()+n);return localISO(d);};
const partList=(it,key)=>((it&&it.part&&Array.isArray(it.part[key]))?it.part[key]:[]);
const partSum=(it,key)=>partList(it,key).reduce((a,p)=>a+(Number(p.a)||0),0);
const instEvery=x=>(x.every==='week'||x.every==='fortnight')?x.every:'month';
const instFactor=x=>instEvery(x)==='week'?52/12:instEvery(x)==='fortnight'?26/12:1;
const instDate=(x,k)=>{const f=x.firstDueDate||todayISO(),e=instEvery(x);return e==='week'?addDaysISO(f,7*k):e==='fortnight'?addDaysISO(f,14*k):addMonths(f,k);};
const instKindLabel=x=>({week:t('Weekly installment','قسط أسبوعي'),fortnight:t('Installment every 2 weeks','قسط كل أسبوعين')})[instEvery(x)]||t('Monthly installment','قسط شهري');
const instPayLabel=x=>({week:t('Weekly payment','القسط الأسبوعي'),fortnight:t('Payment every 2 weeks','القسط كل أسبوعين')})[instEvery(x)]||t('Monthly payment','القسط الشهري');
const installmentSchedule=x=>{const n=Math.min(600,Math.max(0,Math.floor(num(x.months)))),first=x.firstDueDate||todayISO(),rows=[];for(let k=0;k<n;k++){const d=instDate(x,k);rows.push({date:d,amount:instAmtApp(x),part:partSum(x,d),paid:!!(x.paid&&x.paid[d])});}return rows;};
const installmentRaw=x=>installmentSchedule(x).some(r=>!r.paid)?instAmtApp(x)*instFactor(x):0;
const installmentReserve=x=>skipNow('installment',x.id)?0:installmentRaw(x);
const installmentMonthly=()=>state.installments.reduce((a,x)=>a+installmentReserve(x),0);
let historyFilter='all';
const logPayment=(kind,item,dueDate,amount,partial)=>{(state.paymentLog=state.paymentLog||[]).push({id:Date.now()+Math.random(),kind,itemId:item.id,name:item.name,dueDate,paidOn:todayISO(),amount,...(partial?{partial:true}:{})});};
const unlogPartial=(kind,item,key,a)=>{const log=state.paymentLog||[];for(let k=log.length-1;k>=0;k--){const l=log[k];if(l.partial&&l.kind===kind&&l.itemId===item.id&&l.dueDate===key&&Math.abs((Number(l.amount)||0)-a)<0.0001){log.splice(k,1);break;}}};
const paidOnOf=(id,date)=>{const l=state.paymentLog||[];for(let k=l.length-1;k>=0;k--){if(String(l[k].itemId)===String(id)&&l[k].dueDate===date)return l[k].paidOn||'';}return '';};
const dayDiff=(a,b)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(a||'')||!/^\d{4}-\d{2}-\d{2}$/.test(b||''))return 0;return Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5);};
const lateTag=n=>n>0?`<em class="late">⚠ ${n} ${n===1?t('day late','يوم تأخير'):t('days late','أيام تأخير')}</em>`:'';
const paidNote=(id,date)=>{const po=paidOnOf(id,date);return po?`<small class="paid-on">${t('Paid on','دُفع في')} ${esc(po)} ${lateTag(dayDiff(date,po))}</small>`:'';};
const overdueNote=date=>{const n=dayDiff(date,todayISO());return n>0?`<small class="paid-on"><em class="late" style="margin:0">⚠ ${t('Overdue','متأخرة')} ${n} ${n===1?t('day','يوم'):t('days','أيام')}</em></small>`:'';};
const unlogPayment=(kind,item,dueDate)=>{const log=state.paymentLog||[];for(let k=log.length-1;k>=0;k--){if(log[k].kind===kind&&log[k].itemId===item.id&&log[k].dueDate===dueDate){log.splice(k,1);break;}}};
const emergencyRaw=()=>num(state.emergencyMonthly)+num(state.emergencyYearly)/12;
const emergencyMonthly=()=>skipNow('emergency',0)?0:emergencyRaw();
const goalRaw=g=>num(g.monthly)+num(g.yearly)/12;
const extraRaw=()=>(state.goals||[]).reduce((a,g)=>a+goalRaw(g),0);
const extraMonthly=()=>skipNow('extra',0)?0:extraRaw();
const subCategories={google:'🔵',apple:'🍎',streaming:'📺',music:'🎵',software:'💻',ai:'🤖',cloud:'☁️',games:'🎮',education:'📚',other:'📦'};
const SUB_SVG={
tv:'<svg class="subico" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="3.5" width="20" height="14" rx="2.6" fill="#1f6b3a"/><rect x="4" y="5.5" width="16" height="10" rx="1.4" fill="#d9ecf5"/><path d="M10 8v5.2l4.4-2.6z" fill="#1f6b3a"/><rect x="7.5" y="19.2" width="9" height="2" rx="1" fill="#7a4a2a"/></svg>',
google:'<svg class="subico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="2" fill="#4a7fd8"/><rect x="14" y="3" width="7" height="7" rx="2" fill="#e5554d"/><rect x="3" y="14" width="7" height="7" rx="2" fill="#f2b632"/><rect x="14" y="14" width="7" height="7" rx="2" fill="#3da35d"/></svg>'};
const subIcon=c=>c==='streaming'?SUB_SVG.tv:c==='google'?SUB_SVG.google:(subCategories[c]||'📦');
const subCategoryLabel=c=>({google:t('Google apps','تطبيقات جوجل'),apple:t('Apple apps','تطبيقات آبل'),streaming:t('Streaming / watching','المشاهدة والبث'),music:t('Music & audio','الموسيقى والصوتيات'),software:t('Programs / software','البرامج'),ai:t('AI tools','أدوات الذكاء الاصطناعي'),cloud:t('Cloud storage','التخزين السحابي'),games:t('Games','الألعاب'),education:t('Learning / news','التعلّم والأخبار'),other:t('Other','أخرى')}[c]||t('Other','أخرى'));
const subCurrencies=['SAR','USD','EGP','EUR','AED','KWD','OMR','GBP'];
const FX_FALLBACK={USD:1,SAR:3.75,EGP:50,EUR:0.92,AED:3.6725,KWD:0.307,OMR:0.3845,GBP:0.78,QAR:3.64,BHD:0.376,JOD:0.709,CHF:0.88,CAD:1.37,AUD:1.5,JPY:150,CNY:7.2,INR:84,TRY:34};
const fxRate=c=>{const r=Number(state.fx&&state.fx.rates&&state.fx.rates[c]);return r>0?r:(FX_FALLBACK[c]||1);};
const fxConvert=(amt,from,to)=>from===to?amt:amt/fxRate(from)*fxRate(to);
const billCur=b=>b.currency||state.currency,instCur=x=>x.currency||state.currency;
const billAnnualApp=b=>fxConvert(num(b.annual),billCur(b),state.currency);
const instAmtApp=x=>fxConvert(num(x.amount),instCur(x),state.currency);
const nativeNote=(amt,cur)=>hiddenNow()?'':cur&&cur!==state.currency?` <small class="native-amt">(${Number(num(amt)).toLocaleString('en-US',{maximumFractionDigits:0})} ${cur})</small>`:'';
const curSelect=(cls,val)=>`<select class="${cls}">${subCurrencies.map(c=>`<option ${(val||state.currency)===c?'selected':''}>${c}</option>`).join('')}</select>`;
const subMonthlyIn=(x,cur)=>fxConvert(num(x.amount),x.currency||'SAR',cur)/(x.period==='yearly'?12:1);
const subscriptionRaw=x=>subMonthlyIn(x,state.currency);
const subReserveAt=(x,k)=>{if(x.period!=='yearly'||!x.renewMonth)return subscriptionRaw(x);const full=fxConvert(num(x.amount),x.currency||'SAR',state.currency),d=new Date(),cur=(d.getMonth()+k)%12,diff=(x.renewMonth-1-cur+12)%12;if(diff===0){const mk=todayISO().slice(0,7);return k===0&&x.paid&&x.paid[mk]?full/12:full;}return full/diff;};
const subscriptionReserve=x=>skipNow('subscription',x.id)?0:subReserveAt(x,0);
const subscriptionMonthly=()=>(state.subscriptions||[]).reduce((a,x)=>a+subscriptionReserve(x),0);
const cardName=id=>{const c=(state.cards||[]).find(x=>x.id===id);return c?c.name:''};
const debtFreqLabel=f=>f===0?t('All at once','دفعة واحدة'):f===1?t('Every month','كل شهر'):t(`Every ${f} months`,`كل ${f} أشهر`);
const debtAmtApp=d=>fxConvert(num(d.amount),d.currency||'SAR',state.currency);
const debtCount=d=>{const f=Number(d.freq)||0;if(f===0)return 1;const o=Math.floor(num(d.over));return Math.min(600,Math.max(1,o>0?Math.ceil(o/f):(Math.floor(num(d.count))||1)));};
const debtNative=d=>{const n=debtCount(d),tot=num(d.amount);if(!d.adjust)return Array(n).fill(tot/n);const a=d.amts||{},has=k=>a[k]!==undefined&&a[k]!=='';let set=0,unset=0;for(let k=0;k<n;k++){if(has(k))set+=num(a[k]);else unset++;}const rest=Math.max(0,tot-set)/Math.max(1,unset);return Array.from({length:n},(_,k)=>has(k)?num(a[k]):rest);};
const debtSchedule=d=>{const f=Number(d.freq)||0,first=d.firstDueDate||todayISO(),am=debtNative(d),rows=[];for(let k=0;k<am.length;k++){const dt=addMonths(first,k*(f||1));rows.push({date:dt,amount:fxConvert(am[k],d.currency||'SAR',state.currency),paid:!!(d.paid&&d.paid[dt])});}return rows;};
const debtReserveAt=(d,k)=>{const un=debtSchedule(d).filter(r=>!r.paid);if(k===0){const now=un.filter(r=>monthsUntil(r.date)<=0).reduce((a,r)=>a+r.amount,0);if(now>0)return now;}const nx=un.find(r=>monthsUntil(r.date)>=k);return nx?nx.amount/Math.max(1,monthsUntil(nx.date)-k):0;};
const debtReserve=d=>skipNow('debt',d.id)?0:debtReserveAt(d,0);
const debtMonthly=()=>(state.debts||[]).reduce((a,d)=>a+debtReserve(d),0);
const transferredNow=()=>(state.history||[]).some(h=>!h.type&&!h.partial&&h.monthKey===todayISO().slice(0,7));
const monthPlan=mk=>{const h=(state.history||[]).find(x=>x.partial&&x.monthKey===mk&&x.plan);return h?h.plan:null;};
const planTotal=(mk,cur)=>{const pl=monthPlan(mk);return pl?pl.total:cur;};
const partialDoneFor=mk=>(state.history||[]).filter(h=>h.partial&&h.monthKey===mk).reduce((a,h)=>a+num(h.total),0);
let wbSpark=false;
const totalTransfer=()=>billMonthly()+installmentMonthly()+subscriptionMonthly()+debtMonthly()+emergencyMonthly()+extraMonthly();
const extraIncomeItems=()=>(state.extraIncome||[]).filter(e=>e.month===todayISO().slice(0,7));
const extraIncomeTotal=()=>extraIncomeItems().reduce((a,e)=>a+fxConvert(num(e.amount),e.currency||'SAR',state.currency),0);
const isFree=()=>state.mode==='free';
const incomeTotal=()=>(isFree()?0:num(state.salary))+extraIncomeTotal();
const spendable=()=>isFree()?freeFilled().daily:incomeTotal()-totalTransfer();
const qs=s=>document.querySelector(s)||{};
const frequencyLabel=n=>n===1?t('Every month','كل شهر'):n===3?t('Every 3 months','كل 3 أشهر'):n===6?t('Every 6 months','كل 6 أشهر'):n===12?t('Once yearly','مرة سنويًا'):t(`Every ${n} months`,`كل ${n} أشهر`);
const categoryLabel=c=>({home:t('Home / Rent','السكن / الإيجار'),car:t('Car','السيارة'),school:t('School','المدرسة'),utilities:t('Utilities','الفواتير والخدمات'),insurance:t('Insurance','التأمين'),subscription:t('Subscription','اشتراك'),health:t('Health','الصحة'),other:t('Other','أخرى')}[c]||t('Other','أخرى'));
const uiStore=()=>{try{return JSON.parse(localStorage.getItem('mmm-ui')||'{}')}catch{return{}}};
const uiGet=(k,def)=>{const v=uiStore()[k];return v===undefined?def:v};
const uiSet=(k,v)=>{const o=uiStore();o[k]=v;try{localStorage.setItem('mmm-ui',JSON.stringify(o))}catch{}};
const listOpen=(k,def=true)=>uiGet('list:'+k,def);
const listToggle=(k,count,def=true)=>`<button class="overview-toggle" data-listtoggle="${k}" data-def="${def}" aria-expanded="${listOpen(k,def)}">${listOpen(k,def)?t('Hide list ▲','إخفاء القائمة ▲'):t('Show list ▼','عرض القائمة ▼')} (${count})</button>`;
function foldPanel(key,icon,title,sub,body,cls=''){const open=uiGet('fold:'+key,false);return `<details class="panel fold ${cls}" data-fold="${key}" ${open?'open':''}><summary><span class="fold-title">${icon} ${title}</span><span class="fold-sub">${sub}</span><span class="fold-chev">${chevronSvg}</span></summary><div class="fold-body">${body}</div></details>`;}
const monthShort=m=>new Date(2026,m-1,1).toLocaleDateString(state.language==='ar'?'ar-u-ca-gregory-nu-latn':'en-US',{month:'long'});
const renewOpts=sel=>[1,2,3,4,5,6,7,8,9,10,11,12].map(m=>`<option value="${m}" ${Number(sel)===m?'selected':''}>${monthShort(m)}</option>`).join('');
const monthName=()=>new Date().toLocaleDateString(state.language==='ar'?'ar-u-ca-gregory-nu-latn':'en-US',{month:'long',year:'numeric'});
let transferDateValue=todayISO();
const editingHistory=new Set();
const acctName=id=>{const a=(state.accounts||[]).find(x=>x.id===id);return a?a.name:''};
const acctTag=id=>acctName(id)?` · 🏦 ${esc(acctName(id))}`:'';
function accountPicker(selectedId,attr){
 if(!state.accounts.length)return `<div class="hint">${t('Add a bank account in Settings (⚙ at the top) to choose where this is transferred.','أضف حسابًا بنكيًا من الإعدادات (⚙ في الأعلى) لاختيار جهة التحويل.')}</div>`;
 return `<div class="acct-pick"><small>${t('Transfer to account','التحويل إلى حساب')}</small><div class="chips">${state.accounts.map(a=>`<button type="button" class="chip ${a.id===selectedId?'on':''}" ${attr}="${a.id}" aria-pressed="${a.id===selectedId}">🏦 ${esc(a.name)}</button>`).join('')}</div></div>`;
}
function accountTotals(){
 const map=new Map(state.accounts.map(a=>[a.id,{account:a,total:0,items:[]}])),none={account:null,total:0,items:[]};
 const add=(id,label,amt,kind,iid)=>{if(!(amt>0))return;const e=map.get(id)||none;e.total+=amt;e.items.push([label,amt,kind,iid]);};
 state.bills.forEach(b=>add(b.accountId,b.name,billReserve(b),'bill',b.id));
 state.installments.forEach(x=>add(x.accountId,x.name,installmentReserve(x),'installment',x.id));
 (state.debts||[]).forEach(x=>add(x.accountId,x.name,debtReserve(x),'debt',x.id));
 (state.subscriptions||[]).forEach(x=>add(x.accountId,x.name,subscriptionReserve(x),'subscription',x.id));
 add(state.emergencyAccountId,t('Emergency savings','مدخرات الطوارئ'),emergencyMonthly(),'emergency',0);
 if(!skipNow('extra',0))(state.goals||[]).forEach(g=>add(g.accountId,g.name||t('Extra savings','ادخار إضافي'),goalRaw(g),'extra',0));
 {const pm={};dueThisMonth().forEach(i=>{const k=i.kind+':'+i.id,o=pm[k]||(pm[k]={all:true,amt:0,name:i.name});o.all=o.all&&i.paid;o.amt+=i.amount;});
  const seen=new Set(),holder={bill:state.bills,installment:state.installments,debt:state.debts||[],subscription:state.subscriptions||[]};
  [...map.values(),none].forEach(e=>e.items.forEach(it=>{const k=it[2]+':'+it[3];seen.add(k);if(pm[k]&&pm[k].all)it[4]=true;}));
  Object.keys(pm).forEach(k=>{if(seen.has(k)||!pm[k].all)return;const [kind,id]=k.split(':'),src=(holder[kind]||[]).find(x=>String(x.id)===id);if(!src)return;const e=map.get(src.accountId)||none;e.items.push([pm[k].name,pm[k].amt,kind,src.id,true]);});}
 return {rows:[...map.values()],none};
}
function accountTotalsPanel(){
 const at=accountTotals(),rows=at.rows.concat(at.none.total>0&&state.accounts.length?[at.none]:[]);
 const body=state.accounts.length?rows.map(e=>`<div class="acct-row acct-tap" role="button" tabindex="0" data-acctdetail="${e.account?e.account.id:'none'}"><div class="acct-head"><b>🏦 ${e.account?esc(e.account.name):t('Not assigned','غير محدد')}</b><strong>${money(e.total)} <span class="acct-chev">›</span></strong></div><small>${e.items.length} ${t('items · tap for the table','بنود · اضغط لعرض الجدول')}</small></div>`).join('')+`<div class="total-line"><span>${t('Total monthly transfer','إجمالي التحويل الشهري')}</span><strong>${money(totalTransfer())}</strong></div>`:`<p class="empty">${t('Add your bank accounts in Settings (⚙ at the top) to see how much to send to each one.','أضف حساباتك البنكية من الإعدادات (⚙ في الأعلى) لترى المبلغ المطلوب تحويله لكل حساب.')}</p>`;
 return `<section class="panel accounts-total-panel"><div class="section-head"><div><h2>🏦 ${t('Total to transfer to each account','إجمالي التحويل لكل حساب')}</h2><p>${t('Monthly amount to send to every account.','المبلغ الشهري الذي يُحوَّل إلى كل حساب.')}</p></div></div>${body}</section>`;
}
function accountsPanel(){
 return `${foldPanel('accounts','🏦',`${t('Bank accounts','الحسابات البنكية')}`,`${state.accounts.length} ${t('accounts','حسابات')}`,`<p class="hint">${t('Add the accounts you transfer to. They appear as choices in every bill, installment and saving.','أضف الحسابات التي تحوّل إليها. ستظهر كخيارات في كل فاتورة وقسط وادخار.')}</p><div class="acct-add"><input id="newAccountName" type="text" placeholder="${t('Account name, e.g. Savings bank','اسم الحساب، مثل: حساب الادخار')}"><button class="add" id="addAccount">＋ ${t('Add','إضافة')}</button></div>${state.accounts.map(a=>`<div class="acct-item"><span>🏦</span><input class="acct-name" data-acct="${a.id}" value="${esc(a.name)}" aria-label="${t('Account name','اسم الحساب')}"><button class="remove" data-remove-account="${a.id}" aria-label="${t('Remove account','حذف الحساب')}">×</button></div>`).join('')}`)}`;
}
function historyRowHtml(h){
 const editing=editingHistory.has(h.id),label=h.type==='bill-payment'?`${t('Bill payment','سداد فاتورة')}: ${esc(h.name)}`:(h.partial?t('Partial transfer','تحويل جزئي'):t('Recorded monthly transfer','تم تسجيل تحويل شهري'));
 return `<div class="history-row"><span class="h-main">${editing?`<input type="date" class="h-date" data-hdate="${h.id}" value="${esc(h.date)}">`:esc(h.date)}<small>${label}</small></span><span class="h-side"><b>${money(h.total)}</b><button class="edit-pencil" data-hedit="${h.id}" aria-label="${t('Edit transfer date','تعديل تاريخ التحويل')}">${pencilSvg}</button></span>${editing?`<div class="h-cancel-row"><button class="h-cancel" data-hcancel="${h.id}">❌ ${t('Cancel this transfer','إلغاء هذا التحويل')}</button></div>`:''}</div>`;
}
function missedMonthRows(){
 const ar=state.language==='ar',cur=todayISO().slice(0,7),tr=(state.history||[]).filter(h=>!h.type&&h.monthKey);
 if(!tr.length)return [];
 const start=tr.map(h=>h.monthKey).sort()[0],rows=[];
 let [y,m]=start.split('-').map(Number);const [cy,cm]=cur.split('-').map(Number);
 for(let n=0;n<60&&(y<cy||(y===cy&&m<cm));n++){
  const mk=`${y}-${String(m).padStart(2,'0')}`;
  if(!tr.some(h=>!h.partial&&h.monthKey===mk)){
   const nm=new Date(`${mk}-01T12:00:00`).toLocaleDateString(ar?'ar-u-ca-gregory-nu-latn':'en-US',{month:'long',year:'numeric'}),done=partialDoneFor(mk),pl=monthPlan(mk);
   const left=pl?Math.max(0,pl.total-done):0;
   rows.push({key:mk+'-99',html:`<div class="history-row h-missed"><span class="h-main">${esc(nm)}<small>${done>0?`⚠️ ${t('Partial transfer only','تحويل جزئي فقط')} · ${t('Transferred','تم تحويل')} ${money(done)}`:`⚠️ ${t('No transfer done','لم يتم أي تحويل')}`}</small></span><span class="h-side"><b>${done>0?`${t('Left','المتبقي')} ${money(left)}`:money(0)}</b></span></div>`});
  }
  m++;if(m>12){m=1;y++;}
 }
 return rows;
}
function historyBody(){
 const list=state.history.map(h=>({key:String(h.date),html:historyRowHtml(h)})).concat(missedMonthRows()).sort((a,b)=>b.key.localeCompare(a.key));
 return `${list.length?`${listToggle('history',list.length,false)}<div id="historyList" ${listOpen('history',false)?'':'hidden'}><div class="history">${list.map(x=>x.html).join('')}</div></div>`:`<p class="empty">${t('No transfers recorded yet.','لم يتم تسجيل تحويلات بعد.')}</p>`}`;
}
const walletLogo=`<svg viewBox="0 0 64 64" role="img" aria-hidden="true"><defs><linearGradient id="mmmW" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc83d"/><stop offset="1" stop-color="#f08a00"/></linearGradient><linearGradient id="mmmC" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#f4ecd0"/></linearGradient></defs><g transform="rotate(-9 32 22)"><rect x="12" y="6" width="38" height="25" rx="5" fill="url(#mmmC)"/><rect x="17" y="12" width="13" height="4.5" rx="2.2" fill="#b8893a"/><rect x="17" y="20" width="22" height="3" rx="1.5" fill="#d9bd6a"/></g><rect x="5" y="20" width="54" height="37" rx="10" fill="url(#mmmW)"/><path d="M5 30c0-5.5 4.5-10 10-10h34a10 10 0 0 1 10 10v2H5z" fill="#ffffff" opacity=".18"/><path d="M40 33h19v15H40a7.5 7.5 0 0 1 0-15z" fill="#ffe08a"/><circle cx="45.5" cy="40.5" r="3.4" fill="#fff"/><circle cx="45.5" cy="40.5" r="1.4" fill="#f08a00"/></svg>`;
function roundPanel(){const st=roundStep(),lab=x=>x===10?t('Nearest 10','لأقرب 10'):x===5?t('Nearest 5','لأقرب 5'):t('Nearest whole number','لأقرب عدد صحيح');return foldPanel('round','🔢',t('Rounding','التقريب'),lab(st),`<div class="seg-tabs round-opts">${[10,5,1].map(x=>`<button type="button" data-round="${x}" class="${st===x?'on':''}">${x===1?t('Whole number','عدد صحيح'):x}</button>`).join('')}</div><div class="hint">${t('Round every amount shown to the nearest 10, 5 or whole number. With 10 or 5, amounts above 0 never show as 0.','تقريب كل المبالغ المعروضة لأقرب 10 أو 5 أو عدد صحيح. مع 10 أو 5 لا تظهر المبالغ الأكبر من صفر كصفر.')}</div>`);}
function reminderBody(){return `<label class="reminder-setting"><span>${t('Enable monthly notification','تفعيل إشعار شهري')}</span><input id="monthlyReminderEnabled" type="checkbox" ${state.monthlyReminderEnabled?'checked':''}></label><label>${t('Notification time (phone local time)','وقت الإشعار (حسب توقيت الهاتف)')}<input id="monthlyReminderTime" type="time" value="${esc(state.monthlyReminderTime||'09:00')}"></label><div class="hint">${t('Scheduled for the 1st day of every month. The amount is refreshed whenever you update the app. Android notification permission is required.','مجدول لليوم الأول من كل شهر. يتم تحديث المبلغ عند تعديل بيانات التطبيق. يلزم السماح بإشعارات Android.')}</div>`;}
function drivePanel(){return foldPanel('drive','☁',t('Google Drive sync','مزامنة Google Drive'),state.googleDriveConnected?t('Connected','متصل'):t('Not connected','غير متصل'),`<div class="drive-status"><span class="drive-dot ${state.googleDriveConnected?'connected':''}"></span><span>${state.googleDriveConnected?`${t('Connected as','متصل باسم')} ${esc(state.googleDriveEmail||'Google account')}`:t('Not connected','غير متصل')}</span></div><details class="adv-settings"><summary>${t('Advanced','متقدم')}</summary><label>${t('Google Web OAuth Client ID','معرّف عميل OAuth للويب من Google')}<input id="googleDriveClientId" type="text" autocomplete="off" placeholder="123456789-abc.apps.googleusercontent.com" value="${esc(state.googleDriveClientId||'')}"></label><div class="hint">${t('Already filled in. Change it only if you use your own Google Cloud project. Never enter a client secret here.','معبأ مسبقًا. غيّره فقط إذا كنت تستخدم مشروع Google Cloud الخاص بك. لا تدخل سرّ العميل هنا.')}</div></details><div class="hint">${t('Tap Connect, choose your Google account, and allow access. Your data is saved in a private app folder in your own Google Drive.','اضغط ربط واختر حساب Google الخاص بك ثم اسمح بالوصول. تُحفظ بياناتك في مجلد خاص بالتطبيق داخل Google Drive الخاص بك.')}</div><div class="hero-actions drive-actions"><button class="primary" id="connectGoogleDrive">${state.googleDriveConnected?t('Reconnect Google','إعادة الاتصال بـ Google'):t('Connect Google Drive','ربط Google Drive')}</button><button class="add" id="syncGoogleDrive" ${state.googleDriveConnected?'':'disabled'}>${t('Sync now','مزامنة الآن')}</button>${state.googleDriveConnected?`<button class="danger-outline" id="disconnectGoogleDrive">${t('Disconnect','قطع الاتصال')}</button>`:''}</div><p class="hint" id="driveSyncInfo">${state.googleDriveLastSync?`${t('Last successful sync','آخر مزامنة ناجحة')}: ${esc(state.googleDriveLastSync)}`:t('After connecting, the app syncs when opened, resumed, and after you make changes.','بعد الربط، تتم المزامنة عند فتح التطبيق والعودة إليه وبعد إجراء التغييرات.')}</p>`,'drive-panel');}
function backupPanel(){return foldPanel('backup','💾',t('Backup & restore','النسخ الاحتياطي والاستعادة'),t('Export · Import','تصدير · استيراد'),`<div class="hero-actions"><button class="add" id="exportData">↓ ${t('Export backup','تصدير نسخة')}</button><button class="add" id="exportExcel">📊 ${t('Export Excel','تصدير Excel')}</button><button class="add" id="exportPdf">📄 ${t('Export PDF','تصدير PDF')}</button><button class="add" id="importButton">↑ ${t('Import backup','استيراد نسخة')}</button><input id="importFile" type="file" accept="application/json,.json" hidden></div>`);}
function billsPanel(){return foldPanel('bills','🧾',`${t('Bills & payment schedule','الفواتير ومواعيد السداد')}`,money(billMonthly()),`<div class="ov-actions sub-add-row"><button class="add" id="addBill">＋ ${t('Add bill','إضافة فاتورة')}</button></div>${listToggle('bills',state.bills.length)}<div id="billList" ${listOpen('bills')?'':'hidden'}>${state.bills.map(b=>billCard(b)).join('')||`<p class="empty">${t('No bills added yet.','لم تتم إضافة فواتير بعد.')}</p>`}</div><div class="total-line"><span>${t('Total per month','الإجمالي شهريًا')}</span><strong>${money(billMonthly())}</strong></div><div class="hint formula-note">${t('Enter the yearly total and how often you pay. Each payment = yearly total ÷ payments per year. Monthly saving = yearly total ÷ 12.','أدخل الإجمالي السنوي وعدد مرات السداد. قيمة الدفعة = الإجمالي السنوي ÷ عدد الدفعات في السنة. الادخار الشهري = الإجمالي السنوي ÷ 12.')}</div>`);}
function installmentsPanel(){return foldPanel('installments','💳',`${t('Monthly installments','الأقساط الشهرية')}`,money(installmentMonthly()),`<div class="ov-actions sub-add-row"><button class="add" id="addInstallment">＋ ${t('Add installment','إضافة قسط')}</button></div>${listToggle('installments',state.installments.length)}<div id="installmentList" ${listOpen('installments')?'':'hidden'}>${state.installments.map(b=>installmentCard(b)).join('')||`<p class="empty">${t('No installments added yet.','لا توجد أقساط مضافة.')}</p>`}</div><div class="total-line"><span>${t('Total per month','الإجمالي شهريًا')}</span><strong>${money(installmentMonthly())}</strong></div><div class="hint formula-note">${t('Enter the monthly payment, the number of months and the first payment date. Switch each payment to paid when you pay it.','أدخل القسط الشهري وعدد الأشهر وتاريخ أول دفعة. فعّل مفتاح كل دفعة عند سدادها.')}</div>`);}
function emergencyPanel(){return foldPanel('emergency','🛟',`${t('Emergency savings','مدخرات الطوارئ')}`,money(emergencyMonthly()),`<p class="hint">${t('Build a safety fund for unexpected expenses.','كوّن صندوقًا للمصروفات غير المتوقعة.')}</p><div class="two"><label>${t('Save every month','ادخار شهري')} (${state.currency})<input id="emergencyMonthly" type="number" min="0" value="${state.emergencyMonthly}"></label><label>${t('Yearly savings contribution','مساهمة سنوية')} (${state.currency})<input id="emergencyYearly" type="number" min="0" value="${state.emergencyYearly}"></label></div><div class="hint">${t('Emergency fund monthly allocation','مخصص الطوارئ الشهري')}: <b>${money(emergencyMonthly())}</b></div>${accountPicker(state.emergencyAccountId,'data-acct-emergency')}`);}
function goalCard(g,n){return `<div class="goal-card" data-goal="${g.id}"><div class="goal-head"><input class="goal-name" data-gf="name" data-gid="${g.id}" type="text" maxlength="40" placeholder="${t('Goal name (e.g. Travel)','اسم الهدف (مثال: سفر)')}" value="${esc(g.name)}"><button type="button" class="goal-del" data-gdel="${g.id}" aria-label="${t('Delete','حذف')}">🗑</button></div><div class="two"><label>${t('Save every month','ادخار شهري')} (${state.currency})<input data-gf="monthly" data-gid="${g.id}" type="number" inputmode="decimal" min="0" value="${g.monthly||''}" placeholder="0"></label><label>${t('Yearly savings contribution','مساهمة سنوية')} (${state.currency})<input data-gf="yearly" data-gid="${g.id}" type="number" inputmode="decimal" min="0" value="${g.yearly||''}" placeholder="0"></label></div><div class="hint">${t('Monthly allocation','المخصص الشهري')}: <b>${money(goalRaw(g))}</b></div><div data-gwrap="${g.id}">${accountPicker(g.accountId,'data-gacct')}</div></div>`;}
function extraPanel(){const gs=state.goals||[];return foldPanel('extra','🎯',`${t('Extra savings goals','أهداف الادخار الإضافية')}`,money(extraMonthly()),`<p class="hint">${t('For travel, a car, a home or any personal goal.','للسفر أو السيارة أو المنزل أو أي هدف شخصي.')}</p>${gs.length?gs.map(goalCard).join(''):`<p class="empty">${t('No goals yet.','لا توجد أهداف بعد.')}</p>`}<div class="ov-actions sub-add-row"><button class="add" id="addGoal">＋ ${t('Add goal','إضافة هدف')}</button></div>${gs.length>1?`<div class="total-line"><span>${t('Total goals per month','إجمالي الأهداف شهريًا')}</span><strong>${money(extraMonthly())}</strong></div>`:''}`);}
/* ===== Vault: gold, money wallets, stocks ===== */
const VCUR_NAMES={SAR:['Saudi riyal','ريال سعودي'],EGP:['Egyptian pound','جنيه مصري'],USD:['US dollar','دولار أمريكي'],EUR:['Euro','يورو'],AED:['UAE dirham','درهم إماراتي'],KWD:['Kuwaiti dinar','دينار كويتي'],OMR:['Omani rial','ريال عماني'],GBP:['Pound sterling','جنيه إسترليني'],QAR:['Qatari riyal','ريال قطري'],BHD:['Bahraini dinar','دينار بحريني'],JOD:['Jordanian dinar','دينار أردني'],CHF:['Swiss franc','فرنك سويسري'],CAD:['Canadian dollar','دولار كندي'],AUD:['Australian dollar','دولار أسترالي'],JPY:['Japanese yen','ين ياباني'],CNY:['Chinese yuan','يوان صيني'],INR:['Indian rupee','روبية هندية'],TRY:['Turkish lira','ليرة تركية']};
const VMK={SA:{cur:'SAR',flag:'🇸🇦',en:'Saudi Arabia',ar:'السعودية'},EG:{cur:'EGP',flag:'🇪🇬',en:'Egypt',ar:'مصر'},KW:{cur:'KWD',flag:'🇰🇼',en:'Kuwait',ar:'الكويت'},WD:{cur:'USD',flag:'🌍',en:'World',ar:'العالمي'}};
const VKARATS=[24,21,18];
const vShownMk=()=>{const g=V().gold;return Object.keys(VMK).filter(k=>g.show[k]);};
const vShownK=()=>{const g=V().gold;return VKARATS.filter(k=>g.kshow[k]);};
const vn=x=>Number(x)||0;
const vaultCurs=()=>Object.keys(FX_FALLBACK);
const vcurLabel=c=>{const n=VCUR_NAMES[c];return n?`${c} — ${t(n[0],n[1])}`:c;};
const vcurOptions=sel=>vaultCurs().map(c=>`<option value="${c}" ${c===sel?'selected':''}>${esc(vcurLabel(c))}</option>`).join('');
const vf=(n,cur,d=0)=>state.hideAmounts?'••••••':`${Number(n||0).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})} ${cur}`;
function V(){
 const v=state.vault=state.vault&&typeof state.vault==='object'?state.vault:{};
 if(!v.cur||!FX_FALLBACK[v.cur])v.cur=FX_FALLBACK[state.currency]?state.currency:'SAR';
 v.tab=v.tab||'gold';
 const g=v.gold=v.gold||{};g.market=VMK[g.market]?g.market:'SA';g.items=Array.isArray(g.items)?g.items:[];g.sold=Array.isArray(g.sold)?g.sold:[];g.manual=g.manual||{};g.manual.SA=g.manual.SA||{};g.manual.EG=g.manual.EG||{};g.manual.KW=g.manual.KW||{};g.manual.WD=g.manual.WD||{};g.show=g.show||{SA:true,EG:true,KW:false,WD:true};Object.keys(VMK).forEach(k=>{if(typeof g.show[k]!=='boolean')g.show[k]=k!=='KW';});if(!Object.keys(VMK).some(k=>g.show[k]))g.show.SA=true;if(!g.show[g.market])g.market=Object.keys(VMK).find(k=>g.show[k]);g.kshow=g.kshow||{24:true,21:true,18:true,pound:false};[24,21,18].forEach(k=>{if(typeof g.kshow[k]!=='boolean')g.kshow[k]=true;});if(!VKARATS.some(k=>g.kshow[k])&&!g.kshow.pound)g.kshow[21]=true;g.spot=g.spot||{usd:0,at:0};
 v.wallets=Array.isArray(v.wallets)?v.wallets:[];v.stocks=Array.isArray(v.stocks)?v.stocks:[];v.nid=v.nid||1;
 return v;
}
const vid=()=>{const v=V();return v.nid++;};
const goldPrice=(mk,k)=>{const g=V().gold,man=num(g.manual[mk]&&g.manual[mk][k]);if(man>0)return man;if(!(g.spot.usd>0))return 0;return g.spot.usd/31.1035*(k/24)*fxRate(VMK[mk].cur);};
const goldAuto=(mk,k)=>{const g=V().gold;return g.spot.usd>0?g.spot.usd/31.1035*(k/24)*fxRate(VMK[mk].cur):0;};
const goldGrams=it=>num(it.bars)*num(it.grams);
const goldItemVal=(it,mk)=>goldGrams(it)*goldPrice(mk,Number(it.karat));
const goldValMk=mk=>V().gold.items.reduce((a,it)=>a+goldItemVal(it,mk),0);
const goldTotal=()=>{const v=V(),mk=v.gold.market;return fxConvert(goldValMk(mk),VMK[mk].cur,v.cur);};
const walletBal=w=>(w.entries||[]).reduce((a,e)=>a+vn(e.amount),0);
const moneyTotal=()=>{const v=V();return v.wallets.reduce((a,w)=>a+fxConvert(walletBal(w),w.cur,v.cur),0);};
const stockVal=s=>num(s.qty)*num(s.price),stockCost=s=>num(s.qty)*num(s.buy);
const stocksTotal=()=>{const v=V();return v.stocks.reduce((a,s)=>a+fxConvert(stockVal(s),s.cur,v.cur),0);};
const stocksCost=()=>{const v=V();return v.stocks.reduce((a,s)=>a+fxConvert(stockCost(s),s.cur,v.cur),0);};
let vaultOpen=false,vaultScroll=0,vSheetEl=null,goldBusy=false;
async function vaultFetchGold(manual){
 if(goldBusy)return;goldBusy=true;
 const get=async url=>{const c=new AbortController(),to=setTimeout(()=>c.abort(),12000);try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw new Error(r.status);return await r.json();}finally{clearTimeout(to);}};
 let usd=0;
 try{const j=await get('https://api.gold-api.com/price/XAU');if(j&&Number(j.price)>0)usd=Number(j.price);}catch{}
 if(!usd){try{const j=await get('https://open.er-api.com/v6/latest/USD');if(j&&j.rates&&Number(j.rates.XAU)>0)usd=1/Number(j.rates.XAU);}catch{}}
 if(!usd){try{const j=await get('https://data-asg.goldprice.org/dbXRates/USD');if(j&&j.items&&j.items[0]&&Number(j.items[0].xauPrice)>0)usd=Number(j.items[0].xauPrice);}catch{}}
 try{await autoFx();}catch{}
 goldBusy=false;
 if(usd>300&&usd<30000){V().gold.spot={usd,at:Date.now()};save();if(vaultOpen)render();}
 else if(manual){alert(t('Could not get the gold price. Check your internet connection, or type the price per gram yourself.','تعذّر جلب سعر الذهب. تحقق من الاتصال بالإنترنت أو اكتب سعر الجرام بنفسك.'));if(vaultOpen)render();}
}
function openVSheet(html,bindFn){
 closeVSheet();const m=document.createElement('div');m.className='modal-back';m.id='vSheet';m.dir=state.language==='ar'?'rtl':'ltr';
 m.innerHTML=`<div class="modal-sheet" role="dialog" aria-modal="true">${html}</div>`;document.body.appendChild(m);vSheetEl=m;
 try{history.pushState({l:'vs'},'')}catch{}
 m.onclick=e=>{if(e.target===m)vBackSheet();};
 const x=m.querySelector('#vsX');if(x)x.onclick=vBackSheet;

 bindFn(m);calcAttach(m);
}
function calcAttach(m){['veA','vgoA','aaB','aaV','auV','asP'].forEach(id=>{const i=m.querySelector('#'+id);if(!i)return;const lab=i.closest('label');if(!lab)return;
  const on=()=>!!uiGet('vcalc');i.type='text';i.removeAttribute('min');i.removeAttribute('step');i.setAttribute('inputmode',on()?'none':'decimal');i.autocomplete='off';
  const w=document.createElement('div');w.className='calc-wrap';lab.insertAdjacentElement('afterend',w);
  const paint=()=>{i.setAttribute('inputmode',on()?'none':'decimal');const r=spEval(i.value),show=spIsExpr(i.value)&&!isNaN(r)?`= ${r.toLocaleString('en-US',{maximumFractionDigits:2})}`:'';w.innerHTML=`<div class="calc-top"><button type="button" class="sp-calcbtn ${on()?'on':''}" data-ct>🧮 ${t('Calculator','آلة حاسبة')}</button><span class="calc-res">${show}</span></div>${on()?`<div class="sp-pad">${['7','8','9','÷','4','5','6','×','1','2','3','−','0','.','⌫','+'].map(k=>`<button type="button" data-pk="${k}" class="${/[÷×−+]/.test(k)?'op':''}">${k}</button>`).join('')}<button type="button" data-pk="C" class="clr">C</button><button type="button" data-pk="=" class="eq">=</button></div>`:''}`;
   w.querySelector('[data-ct]').onclick=()=>{uiSet('vcalc',!on());paint();};
   w.querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>{const k=b.dataset.pk;let v=i.value;if(k==='C')v='';else if(k==='⌫')v=v.slice(0,-1);else if(k==='='){const r=spEval(v);if(!isNaN(r))v=String(r);}else{if(/[÷×−+]/.test(k)&&/[÷×−+*\/-]$/.test(v))v=v.slice(0,-1);v+=k;}i.value=v;i.dispatchEvent(new Event('input'));});};
  i.addEventListener('input',()=>{const r=spEval(i.value),e=w.querySelector('.calc-res');if(e)e.textContent=spIsExpr(i.value)&&!isNaN(r)?`= ${r.toLocaleString('en-US',{maximumFractionDigits:2})}`:'';});
  paint();});}
function vBackSheet(){try{history.back()}catch{closeVSheet();if(vaultOpen||assetsOpen)render();}}
function closeVSheet(){if(vSheetEl){vSheetEl.remove();vSheetEl=null;}}
const vsHead=(icon,title)=>`<div class="modal-head"><h3>${icon} ${title}</h3><button class="modal-x" id="vsX" aria-label="${t('Close','إغلاق')}">×</button></div>`;
const vDate=()=>todayISO();
/* ---- gold ---- */
function vPickHtml(){
 if(!uiGet('goldPick',false))return '';const g=V().gold;
 const chip=(attr,on,label)=>`<label class="v-pk ${on?'on':''}"><input type="checkbox" ${attr} ${on?'checked':''}><span>${label}</span></label>`;
 return `<div class="v-pick"><div class="v-sub">${t('Markets to show','الأسواق المعروضة')}</div><div class="v-pks">${Object.keys(VMK).map(k=>chip(`data-vshow="${k}"`,g.show[k],`${VMK[k].flag} ${t(VMK[k].en,VMK[k].ar)}`)).join('')}</div><div class="v-sub">${t('Prices to show','الأسعار المعروضة')}</div><div class="v-pks">${VKARATS.map(k=>chip(`data-vkshow="${k}"`,g.kshow[k],k+'K')).join('')}${chip('data-vkshow="pound"',g.kshow.pound,t('Gold pound','الجنيه الذهب'))}</div></div>`;
}
function vGoldBody(){
 const v=V(),g=v.gold,mk=g.market,mc=VMK[mk].cur,spot=g.spot,items=g.items;
 const upd=spot.at?`${t('Updated','آخر تحديث')}: ${new Date(spot.at).toLocaleString(state.language==='ar'?'ar-EG':'en-GB',{dateStyle:'medium',timeStyle:'short'})} · ${t('World price','السعر العالمي')} $${Number(spot.usd).toLocaleString('en-US',{maximumFractionDigits:0})} / oz`:t('No price yet — tap “Update price”.','لا يوجد سعر بعد — اضغط «تحديث السعر».');
 const totalG=items.reduce((a,it)=>a+goldGrams(it),0);
 return `<section class="v-card"><div class="v-ch"><b>🪙 ${t('Gold price today','سعر الذهب اليوم')}</b><button class="v-mini" id="vGoldPick">⚙ ${t('Choose','اختيار')}</button><button class="v-mini" id="vGoldUpd">${goldBusy?'…':'↻ '+t('Update price','تحديث السعر')}</button></div>
 <div class="v-seg">${vShownMk().map(k=>`<button class="${mk===k?'on':''}" data-vmk="${k}">${VMK[k].flag} ${t(VMK[k].en,VMK[k].ar)} · ${VMK[k].cur}</button>`).join('')}</div>
 ${vPickHtml()}<div class="v-prices">${vShownK().map(k=>{const man=num(g.manual[mk][k]),auto=goldAuto(mk,k);return `<label><span>${k}K <small>${t('per gram','للجرام')} (${mc})</small></span><input type="number" inputmode="decimal" min="0" step="any" data-vprice="${k}" value="${man>0?man:''}" placeholder="${auto>0?auto.toFixed(0):'—'}"></label>`;}).join('')}${g.kshow.pound?`<div class="v-pound"><span>🪙 ${t('Gold pound (8 g, 21K)','الجنيه الذهب (8 جم، عيار 21)')}</span><b>${vf(goldPrice(mk,21)*8,mc)}</b></div>`:''}</div>
 <p class="hint">${upd}<br>${t('The price is the world gold price converted to the market currency. Jewellers in each country add their own margin, so type your jeweller’s price per gram to override it (clear the box to go back to the automatic price).','السعر هو سعر الذهب العالمي محوّلًا لعملة السوق. التجار في كل بلد يضيفون هامشهم، فاكتب سعر الجرام عند تاجرك لتعتمده (امسح الخانة للعودة للسعر التلقائي).')}</p></section>
 <section class="v-card"><div class="v-ch"><b>${t('My gold','ذهبي')}</b><button class="v-mini on" id="vGoldAdd">＋ ${t('Add gold','إضافة ذهب')}</button></div>
 ${items.length?items.map(it=>`<div class="v-row"><div><b>${it.karat}K · ${num(it.bars)} ${num(it.bars)===1?t('bar','سبيكة'):t('bars','سبائك')} × ${num(it.grams)} g</b><small>${Number(goldGrams(it)).toLocaleString('en-US',{maximumFractionDigits:2})} g${it.note?' · '+esc(it.note):''}</small></div><div class="v-amt"><b>${vf(goldItemVal(it,mk),mc)}</b><small>≈ ${vf(fxConvert(goldItemVal(it,mk),mc,v.cur),v.cur)}</small></div><button class="v-sell" data-vgsell="${it.id}" aria-label="${t('Sell','بيع')}"><i>💰</i><small>${t('Sell','بيع')}</small></button><button class="v-del" data-vgdel="${it.id}" aria-label="${t('Delete','حذف')}">🗑</button></div>`).join(''):`<p class="empty">${t('No gold added yet.','لم تضف ذهبًا بعد.')}</p>`}
 ${items.length?`<div class="v-sum"><span>${t('Total weight','إجمالي الوزن')}</span><b>${Number(totalG).toLocaleString('en-US',{maximumFractionDigits:2})} g</b></div>
 <div class="v-sub">${t('Worth today','قيمته اليوم')}</div>
 ${vShownMk().map(k=>`<div class="v-sum ${k===mk?'sel':''}"><span>${VMK[k].flag} ${t(VMK[k].en,VMK[k].ar)}</span><b>${vf(goldValMk(k),VMK[k].cur)}</b></div>`).join('')}
 <div class="v-sum tot"><span>${t('Counted in the total','المحسوب في الإجمالي')} (${VMK[mk].flag})</span><b>${vf(goldTotal(),v.cur)}</b></div>`:''}</section>${vSoldCard()}`;
}
const vMonthLbl=k=>{let nm=k;try{if(/^\d{4}-\d{2}$/.test(k))nm=new Date(k+'-15T12:00:00').toLocaleDateString(state.language==='ar'?'ar-u-ca-gregory-nu-latn':'en-US',{month:'long',year:'numeric'});}catch(_){}return nm;};
function vSoldCard(){
 const v=V(),L=v.gold.sold.slice().sort((a,b)=>String(b.soldDate).localeCompare(String(a.soldDate))||b.id-a.id);if(!L.length)return '';
 const open=uiGet('vgsold',false);let body='';
 if(open){const g={},ord=[];L.forEach(e=>{const k=String(e.soldDate||'').slice(0,7)||'—';if(!g[k]){g[k]=[];ord.push(k);}g[k].push(e);});
  body=ord.map(k=>{const A=g[k],pl=A.reduce((a,e)=>a+(e.buyPpg>0?(e.sellPpg-e.buyPpg)*goldGrams(e):0),0),tot=A.reduce((a,e)=>a+goldGrams(e)*e.sellPpg,0);
   return `<div class="v-mh"><b>📅 ${esc(vMonthLbl(k))}</b><span class="pos">${vf(tot,A[0].cur)}</span></div>`+A.map(e=>{const gr=goldGrams(e),sale=gr*e.sellPpg,p=e.buyPpg>0?(e.sellPpg-e.buyPpg)*gr:null;
    return `<div class="v-row sm"><div><b>${e.karat}K · ${num(e.bars)} ${num(e.bars)===1?t('bar','سبيكة'):t('bars','سبائك')} × ${num(e.grams)} g</b><small>${e.buyPpg>0?`${t('Got','حصلت')} ${esc(e.addedDate||'')} @ ${vf(e.buyPpg,e.cur,2)}/g<br>`:''}${t('Sold','بعت')} ${esc(e.soldDate)} @ ${vf(e.sellPpg,e.cur,2)}/g${e.note?' · '+esc(e.note):''}<br>${e.dest==='wallet'?'💵 → '+esc(e.wname||''):'🛍 '+t('Spent','تم صرفه')}</small></div><div class="v-amt ${p==null?'':p<0?'neg':'pos'}"><b>${vf(sale,e.cur,2)}</b>${p==null?'':`<small>${p<0?'−':'+'}${vf(Math.abs(p),e.cur,2)}</small>`}</div><button class="v-del" data-vgsdel="${e.id}" aria-label="${t('Delete','حذف')}">✕</button></div>`;}).join('');}).join('');}
 return `<section class="v-card"><div class="v-ch"><b>📜 ${t('Sold gold history','سجل الذهب المباع')} (${L.length})</b><button class="v-mini" id="vSoldTog">${open?'▲':'▼'}</button></div>${body}</section>`;
}
function vGoldSellSheet(id){
 const v=V(),it=v.gold.items.find(x=>String(x.id)===String(id));if(!it)return;
 const mk=it.mk&&VMK[it.mk]?it.mk:v.gold.market,cur=VMK[mk].cur,k=Number(it.karat),now=goldPrice(mk,k),has=num(it.ppg)>0;
 openVSheet(`${vsHead('💰',t('Sell gold','بيع الذهب'))}
 <p class="hint"><b>${k}K · ${num(it.bars)} × ${num(it.grams)} g</b>${it.date?` · ${t('got on','حصلت عليه في')} ${esc(it.date)}`:''}${has?` · ${t('price then','سعره وقتها')} ${vf(it.ppg,cur,2)}/g`:''}</p>
 <div class="two"><label>${t('Bars to sell','عدد السبائك للبيع')}<input id="vsB" type="number" inputmode="decimal" min="0" step="any" value="${num(it.bars)}"></label><label>${t('Sale date','تاريخ البيع')}<input id="vsD" type="date" value="${todayISO()}"></label></div>
 <div class="two"><label>${t('Selling price per gram','سعر بيع الجرام')} (${cur})<input id="vsP" type="number" inputmode="decimal" min="0" step="any" value="${now>0?Number(now.toFixed(2)):''}"></label><label>${t('Price per gram when you got it','سعر الجرام وقت الحصول')}<input id="vsO" type="number" inputmode="decimal" min="0" step="any" value="${has?Number(num(it.ppg).toFixed(2)):''}" placeholder="${t('optional','اختياري')}"></label></div>
 <div class="v-lbl">${t('The money you get','المبلغ الذي ستحصل عليه')}</div>
 <div class="v-seg" id="vsDest"><button type="button" class="${v.wallets.length?'on':''}" data-d="wallet" ${v.wallets.length?'':'disabled'}>💵 ${t('Add to a wallet','إضافته لمحفظة')}</button><button type="button" class="${v.wallets.length?'':'on'}" data-d="spent">🛍 ${t('I spent it','صرفته')}</button></div>
 <div id="vsWbox" ${v.wallets.length?'':'hidden'}><select id="vsW">${v.wallets.map(w=>`<option value="${w.id}">${esc(w.name||w.cur)} · ${w.cur}</option>`).join('')}</select><select id="vsA"></select></div>
 <p class="hint" id="vsPrev"></p><button class="primary wide" id="vsSave">${t('Confirm sale','تأكيد البيع')}</button>`,m=>{
  const q=s=>m.querySelector(s);let dest=v.wallets.length?'wallet':'spent';
  const wSel=()=>v.wallets.find(x=>String(x.id)===String(q('#vsW').value)),fillA=()=>{const w=wSel();if(!w)return;q('#vsA').innerHTML=`<option value="">${t('No specific account','بدون حساب محدد')}</option><option value="cash">💵 ${t('Cash','نقدًا')}</option>`+(w.banks||[]).map(b=>`<option value="${b.id}">🏦 ${esc(b.name)}</option>`).join('');};
  const prev=()=>{const b=Math.min(num(q('#vsB').value),num(it.bars)),gr=b*num(it.grams),sp=num(q('#vsP').value),bp=num(q('#vsO').value);let tx=gr>0&&sp>0?`${t('You receive','تستلم')} ${vf(gr*sp,cur,2)}`:'';if(tx&&dest==='wallet'){const w=wSel();if(w&&w.cur!==cur)tx+=` ≈ ${vf(fxConvert(gr*sp,cur,w.cur),w.cur,2)}`;}if(tx&&bp>0){const pl=(sp-bp)*gr;tx+=` · ${pl<0?t('Loss','خسارة'):t('Profit','ربح')} ${vf(Math.abs(pl),cur,2)}`;}q('#vsPrev').textContent=tx;};
  fillA();q('#vsW').onchange=()=>{fillA();prev();};
  m.querySelectorAll('#vsDest button').forEach(bn=>bn.onclick=()=>{if(bn.disabled)return;dest=bn.dataset.d;m.querySelectorAll('#vsDest button').forEach(x=>x.classList.toggle('on',x===bn));q('#vsWbox').hidden=dest!=='wallet';prev();});
  ['#vsB','#vsP','#vsO'].forEach(s=>q(s).oninput=prev);prev();
  q('#vsSave').onclick=()=>{const b=Math.min(num(q('#vsB').value),num(it.bars)),sp=num(q('#vsP').value);if(!(b>0)){q('#vsB').focus();return;}if(!(sp>0)){q('#vsP').focus();return;}
   const bp=num(q('#vsO').value);const sd=q('#vsD').value||todayISO(),rec={id:vid(),karat:k,bars:b,grams:num(it.grams),note:it.note||'',mk,cur,addedDate:it.date||'',buyPpg:bp,soldDate:sd,sellPpg:sp,dest:'spent'};
   if(dest==='wallet'){const w=wSel();if(w){const av=q('#vsA').value,ent={id:vid(),date:sd,amount:Number(fxConvert(b*num(it.grams)*sp,cur,w.cur).toFixed(2)),note:`${t('Gold sale','بيع ذهب')}: ${k}K ${b} × ${num(it.grams)} g`};if(av){const bk=(w.banks||[]).find(x=>String(x.id)===av);ent.acct=av==='cash'?'cash':(bk?bk.id:undefined);if(ent.acct===undefined)delete ent.acct;}w.entries=w.entries||[];w.entries.push(ent);rec.dest='wallet';rec.wname=w.name||w.cur;}}
   v.gold.sold.push(rec);
   if(b>=num(it.bars)-1e-9)v.gold.items=v.gold.items.filter(x=>x!==it);else it.bars=num(it.bars)-b;
   save();vBackSheet();};
 });
}
function vGoldAddSheet(){
 openVSheet(`${vsHead('🪙',t('Add gold','إضافة ذهب'))}
 <div class="two"><label>${t('Karat','العيار')}<select id="vgK">${VKARATS.map(k=>`<option value="${k}" ${k===21?'selected':''}>${k}K</option>`).join('')}</select></label><label>${t('Number of bars','عدد السبائك')}<input id="vgB" type="number" inputmode="decimal" min="0" step="any" value="1"></label></div>
 <label>${t('Weight of each bar (grams)','وزن السبيكة الواحدة (جرام)')}<input id="vgW" type="number" inputmode="decimal" min="0" step="any" placeholder="e.g. 10"></label>
 <div class="two"><label>${t('Date you got it','تاريخ الحصول عليه')}<input id="vgD" type="date" value="${todayISO()}"></label><label>${t('Price per gram then','سعر الجرام وقتها')} (${VMK[V().gold.market].cur})<input id="vgP" type="number" inputmode="decimal" min="0" step="any" placeholder="${t('today’s price','سعر اليوم')}"></label></div>
 <label>${t('Note (optional)','ملاحظة (اختياري)')}<input id="vgN" type="text" maxlength="40" placeholder="${t('e.g. Wedding gift','مثال: هدية الزفاف')}"></label>
 <p class="hint" id="vgPrev"></p><button class="primary wide" id="vgSave">${t('Save','حفظ')}</button>`,m=>{
  const q=s=>m.querySelector(s),mk=V().gold.market,prev=()=>{const k=Number(q('#vgK').value),gr=num(q('#vgB').value)*num(q('#vgW').value);q('#vgPrev').textContent=gr>0?`${gr.toLocaleString('en-US',{maximumFractionDigits:2})} g ≈ ${vf(gr*goldPrice(mk,k),VMK[mk].cur)}`:'';};
  ['#vgK','#vgB','#vgW'].forEach(s=>q(s).oninput=prev);q('#vgK').onchange=prev;
  q('#vgSave').onclick=()=>{const bars=num(q('#vgB').value),gr=num(q('#vgW').value);if(!(bars>0)){q('#vgB').focus();return;}if(!(gr>0)){q('#vgW').focus();return;}{const k=Number(q('#vgK').value),pp=num(q('#vgP').value)||goldPrice(mk,k);V().gold.items.push({id:vid(),karat:k,bars,grams:gr,note:q('#vgN').value.trim(),date:q('#vgD').value||todayISO(),mk,ppg:pp});}save();vBackSheet();};
 });
}
function vMonthGroups(w,es){
 const loc=state.language==='ar'?'ar-u-ca-gregory-nu-latn':'en-US',g={},ord=[];
 es.forEach(e=>{const k=String(e.date||'').slice(0,7)||'—';if(!g[k]){g[k]=[];ord.push(k);}g[k].push(e);});
 return ord.map(k=>{const L=g[k],net=L.reduce((a,e)=>a+vn(e.amount),0);let nm=k;try{if(/^\d{4}-\d{2}$/.test(k))nm=new Date(k+'-15T12:00:00').toLocaleDateString(loc,{month:'long',year:'numeric'});}catch(_){}
  return `<div class="v-mh"><b>📅 ${esc(nm)}</b><span class="${net<0?'neg':'pos'}">${net<0?'−':'+'}${vf(Math.abs(net),w.cur,2)}</span></div>`+L.map(e=>`<div class="v-row sm"><div><b>${esc(e.date)}</b><small>${e.acct!=null?(e.acct==='cash'?'💵 ':'🏦 ')+esc(vAcctName(w,e.acct))+(e.note?' · ':''):''}${e.note?esc(e.note):(e.acct!=null?'':'—')}</small></div><div class="v-amt ${vn(e.amount)<0?'neg':'pos'}"><b>${vn(e.amount)<0?'−':'+'}${vf(Math.abs(vn(e.amount)),w.cur,2)}</b></div><button class="v-del" data-vedel="${w.id}:${e.id}" aria-label="${t('Delete','حذف')}">✕</button></div>`).join('');}).join('');
}
/* ---- money ---- */
function vMoneyBody(){
 const v=V(),ws=v.wallets;
 const wo=uiGet('vwall',false),PAL=[['#14502f','#eaf4ee'],['#9a5b13','#fdf3e3'],['#2a5ea8','#e9f1fb'],['#7a3b8f','#f4ebf8'],['#a03a55','#fbeaf0'],['#2c7a7a','#e6f4f4']];
 return `<section class="v-card v-wh"><div class="v-whrow"><button class="v-wt" id="vWalToggle">💵 ${t('My wallets','محافظي')} (${ws.length}) <i>${wo?'▲':'▼'}</i></button><button class="v-mini on" id="vWalAdd">＋ ${t('New wallet','محفظة جديدة')}</button></div><div class="v-whrow"><button class="v-mini sm" id="vGoalBring">🎯 ${t('Bring extra goal','جلب هدف إضافي')}</button></div></section>
 ${!wo?'':ws.length?ws.map((w,wi)=>{const bal=walletBal(w),open=uiGet('vw:'+w.id,false),es=(w.entries||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);return `<section class="v-card v-w" style="--wc:${PAL[wi%6][0]};--wb:${PAL[wi%6][1]}"><div class="v-ch"><b>${esc(w.name||w.cur)} <small>${w.cur}</small></b><button class="v-del" data-vwdel="${w.id}" aria-label="${t('Delete','حذف')}">🗑</button></div>
 <div class="v-bal">${vf(bal,w.cur,2)}</div>${w.cur!==v.cur?`<small class="v-eq">≈ ${vf(fxConvert(bal,w.cur,v.cur),v.cur)}</small>`:''}
 ${(()=>{const gr=vAcctGroups(w);return gr.length>1||(gr.length===1&&gr[0].key!=='none')?`<div class="v-accts">${gr.map(g=>`<div class="v-sum"><span>${g.icon} ${esc(g.name)}</span><b>${vf(g.bal,w.cur,2)}</b></div>`).join('')}</div>`:'';})()}
 <div class="v-btns"><button class="v-mini on" data-vwadd="${w.id}">＋ ${t('Add money','إضافة مال')}</button><button class="v-mini out" data-vwout="${w.id}">− ${t('Withdraw','سحب')}</button><button class="v-mini" data-vwhist="${w.id}">${open?'▲':'▼'} ${t('History','السجل')} (${es.length})</button></div>
 ${open?(es.length?`<div class="v-hist">${vMonthGroups(w,es)}</div>`:`<p class="empty">${t('No entries yet.','لا توجد حركات بعد.')}</p>`):''}</section>`;}).join(''):`<p class="empty v-empty">${t('No wallets yet. Tap “New wallet” to start.','لا توجد محافظ بعد. اضغط «محفظة جديدة» للبدء.')}</p>`}
 ${ws.length>1?`<div class="v-sum tot"><span>${t('All wallets','كل المحافظ')}</span><b>${vf(moneyTotal(),v.cur)}</b></div>`:''}`;
}
function vWalletAddSheet(){
 openVSheet(`${vsHead('💵',t('New wallet','محفظة جديدة'))}
 <label>${t('Currency','العملة')}<select id="vwC">${vcurOptions(V().cur)}</select></label>
 <label>${t('Name (optional)','الاسم (اختياري)')}<input id="vwN" type="text" maxlength="30" placeholder="${t('e.g. Dollar savings','مثال: مدخرات الدولار')}"></label>
 <button class="primary wide" id="vwSave">${t('Create wallet','إنشاء المحفظة')}</button>`,m=>{
  m.querySelector('#vwSave').onclick=()=>{const cur=m.querySelector('#vwC').value;V().wallets.push({id:vid(),cur,name:m.querySelector('#vwN').value.trim()||(VCUR_NAMES[cur]?t(VCUR_NAMES[cur][0],VCUR_NAMES[cur][1]):cur),entries:[]});save();vBackSheet();};
 });
}
const vAcctName=(w,id)=>id==='cash'?t('Cash','نقدًا'):(((w.banks||[]).find(b=>String(b.id)===String(id))||{}).name||t('Unspecified','غير محدد'));
function vAcctGroups(w){
 const m={};(w.entries||[]).forEach(e=>{const k=e.acct==null?'none':String(e.acct);m[k]=(m[k]||0)+vn(e.amount);});(w.banks||[]).forEach(b=>{if(!(String(b.id) in m))m[String(b.id)]=0;});
 const ord=k=>k==='cash'?0:k==='none'?2:1;
 return Object.keys(m).sort((a,b)=>ord(a)-ord(b)).map(k=>({key:k,name:k==='none'?t('Unspecified','غير محدد'):vAcctName(w,k),bal:m[k],icon:k==='cash'?'💵':k==='none'?'•':'🏦'}));
}
function vEntrySheet(wid,mode){
 const w=V().wallets.find(x=>String(x.id)===String(wid));if(!w)return;w.banks=w.banks||[];
 const pay=dueThisMonth().filter(i=>!i.paid),out0=mode==='out';
 openVSheet(`${vsHead('💵',`${esc(w.name)} · ${w.cur}`)}
 <div class="v-seg two-seg" id="vtype"><button class="${out0?'':'on'}" data-t="1">＋ ${t('Add','إضافة')}</button><button class="${out0?'on':''}" data-t="-1">− ${t('Withdraw','سحب')}</button></div>
 <label>${t('Amount','المبلغ')} (${w.cur})<input id="veA" type="number" inputmode="decimal" min="0" step="any" placeholder="0"></label>
 <div class="v-lbl" id="veWhereL">${t('Where is it?','أين المبلغ؟')}</div>
 <div class="v-seg" id="vkind"><button class="on" data-k="bank">🏦 ${t('Bank','بنك')}</button><button data-k="cash">💵 ${t('Cash','نقدًا')}</button></div>
 <div id="vbankBox">${w.banks.length?`<select id="veBank">${w.banks.map(b=>`<option value="${b.id}">${esc(b.name)} — ${vf(vAcctGroups(w).find(g=>g.key===String(b.id)).bal,w.cur,2)}</option>`).join('')}<option value="new">＋ ${t('New bank','بنك جديد')}</option></select>`:''}<input id="veBankNew" type="text" maxlength="30" placeholder="${t('Bank name (e.g. Al Rajhi)','اسم البنك (مثال: الراجحي)')}" ${w.banks.length?'hidden':''}></div>
 <div class="two"><label>${t('Date','التاريخ')}<input id="veD" type="date" value="${vDate()}"></label><label id="veNL">${t('From (note)','المصدر (ملاحظة)')}<input id="veN" type="text" maxlength="40" placeholder="${t('e.g. Salary, Ahmed','مثال: راتب، أحمد')}"></label></div>
 <div id="vpayBox" hidden><div class="v-lbl">${t('What is it for?','لأي غرض؟')}</div><div class="v-seg" id="vuse"><button class="on" data-u="0">${t('Just withdraw','سحب فقط')}</button><button data-u="1" ${pay.length?'':'disabled'}>🧾 ${t('Pay a due item','سداد مستحق')}</button></div>
 <div id="vpayPick" hidden><select id="vePay">${pay.map((i,n)=>`<option value="${n}">${i.icon} ${esc(i.name)} — ${money(i.amount)}</option>`).join('')}</select></div>${pay.length?'':`<p class="hint">${t('Nothing left to pay this month.','لا يوجد مستحق غير مدفوع هذا الشهر.')}</p>`}</div>
 <button class="primary wide" id="veSave">${t('Save','حفظ')}</button>`,m=>{
  const q=s=>m.querySelector(s);let sign=out0?-1:1,kind='bank',use=0,dirty=false;
  const sync=()=>{q('#vpayBox').hidden=sign>0;q('#veNL').firstChild.textContent=sign>0?t('From (note)','المصدر (ملاحظة)'):t('Note','ملاحظة');q('#veWhereL').textContent=sign>0?t('Where is it?','أين المبلغ؟'):t('Take it from','اسحب من');q('#vbankBox').hidden=kind==='cash';q('#vpayPick').hidden=!(sign<0&&use===1);
   if(sign<0&&use===1&&!dirty){const it=pay[Number(q('#vePay').value)];if(it)q('#veA').value=Math.round(fxConvert(it.amount,state.currency,w.cur)*100)/100;}};
  const bk=q('#veBank');if(bk)bk.onchange=()=>{q('#veBankNew').hidden=bk.value!=='new';};
  q('#veA').oninput=()=>{dirty=true;};
  m.querySelectorAll('#vtype button').forEach(b=>b.onclick=()=>{sign=Number(b.dataset.t);m.querySelectorAll('#vtype button').forEach(x=>x.classList.toggle('on',x===b));sync();});
  m.querySelectorAll('#vkind button').forEach(b=>b.onclick=()=>{kind=b.dataset.k;m.querySelectorAll('#vkind button').forEach(x=>x.classList.toggle('on',x===b));sync();});
  m.querySelectorAll('#vuse button').forEach(b=>b.onclick=()=>{if(b.disabled)return;use=Number(b.dataset.u);dirty=false;m.querySelectorAll('#vuse button').forEach(x=>x.classList.toggle('on',x===b));sync();});
  q('#vePay').onchange=()=>{dirty=false;sync();};sync();
  q('#veSave').onclick=()=>{
   const a=num(q('#veA').value);if(!(a>0)){q('#veA').focus();return;}
   let acct;
   if(kind==='cash')acct='cash';
   else{const sel=bk?bk.value:'new';if(sel==='new'){const nm=q('#veBankNew').value.trim();if(!nm){q('#veBankNew').focus();return;}let b=w.banks.find(x=>x.name.toLowerCase()===nm.toLowerCase());if(!b){b={id:vid(),name:nm};w.banks.push(b);}acct=b.id;}else acct=Number(sel);}
   if(sign<0){const g=vAcctGroups(w).find(x=>x.key===String(acct)),have=g?g.bal:0;if(a>have+0.005&&!confirm(`${t('This is more than the balance in','هذا أكبر من الرصيد في')} ${vAcctName(w,acct)} (${vf(have,w.cur,2)}). ${t('Continue?','متابعة؟')}`))return;}
   let note=q('#veN').value.trim(),item=null;
   if(sign<0&&use===1){item=pay[Number(q('#vePay').value)];if(item&&!note)note=`${item.icon} ${t('Paid','سداد')}: ${item.name}`;}
   w.entries=w.entries||[];w.entries.push({id:vid(),date:q('#veD').value||vDate(),amount:sign*a,note,acct});
   if(item)applyDue(item,true,true);
   uiSet('vw:'+w.id,true);save();vBackSheet();
  };
 });
}
function vGoalSheet(){
 const v=V(),gs=(state.goals||[]).filter(g=>goalRaw(g)>0||g.name);
 if(!gs.length){openVSheet(`${vsHead('🎯',t('Bring extra goal','جلب هدف إضافي'))}<p class="empty">${t('You have no extra goals on the home page yet.','لا توجد أهداف إضافية في الصفحة الرئيسية بعد.')}</p><button class="primary wide" id="vsX2">${t('OK','حسنًا')}</button>`,m=>{m.querySelector('#vsX2').onclick=vBackSheet;});return;}
 openVSheet(`${vsHead('🎯',t('Bring extra goal','جلب هدف إضافي'))}
 <p class="hint">${t('Moves the goal’s monthly saving into a vault wallet as a new entry.','ينقل ادخار الهدف الشهري إلى محفظة في الخزنة كحركة جديدة.')}</p>
 <label>${t('Goal','الهدف')}<select id="vgoG">${gs.map(g=>`<option value="${g.id}">${esc(g.name||t('Extra savings','ادخار إضافي'))} — ${money(goalRaw(g))}</option>`).join('')}</select></label>
 <label>${t('Into wallet','إلى المحفظة')}<select id="vgoW">${v.wallets.map(w=>`<option value="w${w.id}">${esc(w.name)} · ${w.cur}</option>`).join('')}<option value="new" ${v.wallets.length?'':'selected'}>＋ ${t('New wallet in','محفظة جديدة بعملة')} ${state.currency}</option></select></label>
 <div class="two"><label>${t('Amount','المبلغ')}<input id="vgoA" type="number" inputmode="decimal" min="0" step="any"></label><label>${t('Date','التاريخ')}<input id="vgoD" type="date" value="${vDate()}"></label></div>
 <button class="primary wide" id="vgoSave">${t('Bring to vault','انقل إلى الخزنة')}</button>`,m=>{
  const q=s=>m.querySelector(s);let dirty=false;
  const wcur=()=>{const w=q('#vgoW').value;if(w==='new')return state.currency;const ww=v.wallets.find(x=>'w'+x.id===w);return ww?ww.cur:state.currency;};
  const fill=()=>{if(dirty)return;const g=gs.find(x=>String(x.id)===q('#vgoG').value);q('#vgoA').value=g?Math.round(fxConvert(goalRaw(g),state.currency,wcur())*100)/100||'':'';};
  q('#vgoA').oninput=()=>{dirty=true;};q('#vgoG').onchange=()=>{dirty=false;fill();};q('#vgoW').onchange=()=>{dirty=false;fill();};fill();
  q('#vgoSave').onclick=()=>{const g=gs.find(x=>String(x.id)===q('#vgoG').value),a=num(q('#vgoA').value);if(!g||!(a>0)){q('#vgoA').focus();return;}
   let w;const sel=q('#vgoW').value;if(sel==='new'){w={id:vid(),cur:state.currency,name:t('Savings','المدخرات'),entries:[]};v.wallets.push(w);}else w=v.wallets.find(x=>'w'+x.id===sel);
   w.entries=w.entries||[];w.entries.push({id:vid(),date:q('#vgoD').value||vDate(),amount:a,note:`🎯 ${g.name||t('Extra goal','هدف إضافي')}`});uiSet('vw:'+w.id,true);v.tab='money';save();vBackSheet();};
 });
}
/* ---- stocks ---- */
const VMARKETS=[['TASI','🇸🇦','Tadawul (Saudi)','تداول (السعودية)','SAR'],['EGX','🇪🇬','EGX (Egypt)','البورصة المصرية','EGP'],['US','🇺🇸','US market','السوق الأمريكي','USD'],['OTHER','🌍','Other','أخرى','SAR']];
function vStocksBody(){
 const v=V(),ss=v.stocks,val=stocksTotal(),cost=stocksCost(),pl=val-cost,pct=cost>0?pl/cost*100:0;
 return `<section class="v-card"><div class="v-ch"><b>📈 ${t('My portfolio','محفظتي الاستثمارية')}</b><button class="v-mini on" id="vStkAdd">＋ ${t('Add stock','إضافة سهم')}</button></div>
 ${ss.length?`<div class="v-sum"><span>${t('Market value','القيمة السوقية')}</span><b>${vf(val,v.cur)}</b></div><div class="v-sum"><span>${t('Cost','التكلفة')}</span><b>${vf(cost,v.cur)}</b></div><div class="v-sum ${pl>=0?'gain':'loss'}"><span>${t('Profit / loss','الربح / الخسارة')}</span><b>${pl>=0?'+':'−'}${vf(Math.abs(pl),v.cur)} (${pl>=0?'+':'−'}${Math.abs(pct).toFixed(1)}%)</b></div>`:`<p class="hint">${t('Add each stock with the number of shares and your average buy price. Update the current price whenever you like.','أضف كل سهم مع عدد الأسهم ومتوسط سعر الشراء. حدّث السعر الحالي متى شئت.')}</p>`}</section>
 ${ss.map(s=>{const val=stockVal(s),cost=stockCost(s),pl=val-cost,pct=cost>0?pl/cost*100:0,m=VMARKETS.find(x=>x[0]===s.market)||VMARKETS[3];return `<section class="v-card"><div class="v-ch"><b>${esc(s.name)} <small>${s.sym?esc(s.sym)+' · ':''}${m[1]} ${s.cur}</small></b><button class="v-del" data-vsdel="${s.id}" aria-label="${t('Delete','حذف')}">🗑</button></div>
 <div class="v-three"><label>${t('Shares','الأسهم')}<input type="number" inputmode="decimal" min="0" step="any" data-vsf="qty" data-vsid="${s.id}" value="${s.qty||''}"></label><label>${t('Avg buy','متوسط الشراء')}<input type="number" inputmode="decimal" min="0" step="any" data-vsf="buy" data-vsid="${s.id}" value="${s.buy||''}"></label><label>${t('Price now','السعر الآن')}<input type="number" inputmode="decimal" min="0" step="any" data-vsf="price" data-vsid="${s.id}" value="${s.price||''}"></label></div>
 <div class="v-sum"><span>${t('Value','القيمة')}</span><b>${vf(val,s.cur,2)}</b></div>
 <div class="v-sum ${pl>=0?'gain':'loss'}"><span>${t('Profit / loss','الربح / الخسارة')}</span><b>${pl>=0?'+':'−'}${vf(Math.abs(pl),s.cur,2)} (${pl>=0?'+':'−'}${Math.abs(pct).toFixed(1)}%)</b></div>
 ${s.cur!==v.cur?`<small class="v-eq">≈ ${vf(fxConvert(val,s.cur,v.cur),v.cur)}</small>`:''}${s.priceAt?`<small class="v-eq">${t('Price updated','تحديث السعر')}: ${esc(s.priceAt)}</small>`:''}</section>`;}).join('')}`;
}
function vStockSheet(){
 openVSheet(`${vsHead('📈',t('Add stock','إضافة سهم'))}
 <label>${t('Company / stock name','اسم الشركة / السهم')}<input id="vsN" type="text" maxlength="40" placeholder="${t('e.g. Al Rajhi Bank','مثال: مصرف الراجحي')}"></label>
 <div class="two"><label>${t('Symbol (optional)','الرمز (اختياري)')}<input id="vsS" type="text" maxlength="12" placeholder="1120"></label><label>${t('Market','السوق')}<select id="vsM">${VMARKETS.map(m=>`<option value="${m[0]}">${m[1]} ${t(m[2],m[3])}</option>`).join('')}</select></label></div>
 <label>${t('Currency','العملة')}<select id="vsC">${vcurOptions('SAR')}</select></label>
 <div class="two"><label>${t('Number of shares','عدد الأسهم')}<input id="vsQ" type="number" inputmode="decimal" min="0" step="any"></label><label>${t('Average buy price','متوسط سعر الشراء')}<input id="vsB" type="number" inputmode="decimal" min="0" step="any"></label></div>
 <label>${t('Current price (optional)','السعر الحالي (اختياري)')}<input id="vsP" type="number" inputmode="decimal" min="0" step="any"></label>
 <button class="primary wide" id="vsSave">${t('Save','حفظ')}</button>`,m=>{
  const q=s=>m.querySelector(s);q('#vsM').onchange=()=>{const mm=VMARKETS.find(x=>x[0]===q('#vsM').value);if(mm)q('#vsC').value=mm[4];};
  q('#vsSave').onclick=()=>{const name=q('#vsN').value.trim(),qty=num(q('#vsQ').value);if(!name){q('#vsN').focus();return;}if(!(qty>0)){q('#vsQ').focus();return;}const buy=num(q('#vsB').value),price=num(q('#vsP').value)||buy;V().stocks.push({id:vid(),name,sym:q('#vsS').value.trim(),market:q('#vsM').value,cur:q('#vsC').value,qty,buy,price,priceAt:todayISO()});V().tab='stocks';save();vBackSheet();};
 });
}
/* ---- page ---- */
function renderVault(){
 const ar=state.language==='ar',v=V();document.documentElement.lang=ar?'ar':'en';document.documentElement.dir=ar?'rtl':'ltr';
 const gT=goldTotal(),mT=moneyTotal(),sT=stocksTotal(),all=gT+mT+sT;
 const tabs=[['gold','🪙',t('Gold','الذهب'),gT],['money','💵',t('Money','النقود'),mT],['stocks','📈',t('Stocks','الأسهم'),sT]];
 const body=v.tab==='money'?vMoneyBody():v.tab==='stocks'?vStocksBody():vGoldBody();
 document.querySelector('#app').innerHTML=`<header class="top plan-top vault-top"><button class="lang-toggle" id="vBack">${ar?'›':'‹'} ${t('Back','رجوع')}</button><div class="plan-title"><h1>🔐 ${t('My Vault','خزنتي')}</h1></div><select id="vCur" aria-label="${t('Preferred currency','العملة المفضلة')}">${vaultCurs().map(c=>`<option value="${c}" ${c===v.cur?'selected':''}>${c}</option>`).join('')}</select></header>
 <main class="vault-page">${svcBrand()}${svcNav('vault')}<section class="v-total"><small>${t('Total in vault','إجمالي الخزنة')}</small><strong>${vf(all,v.cur)}</strong><span>${t('Shown in','معروض بـ')} ${esc(vcurLabel(v.cur))}</span></section><div class="v-share"><button class="v-ic pdf" id="vShPdf" aria-label="PDF" title="PDF">📄<small>PDF</small></button><button class="v-ic xls" id="vShXls" aria-label="Excel" title="Excel">📊<small>Excel</small></button><button class="v-ic wa" id="vShWa" aria-label="WhatsApp" title="WhatsApp">${vWaSvg}<small>WhatsApp</small></button></div>
 <div class="v-tabs">${tabs.map(x=>`<button class="v-tab ${v.tab===x[0]?'on':''}" data-vtab="${x[0]}"><i>${x[1]}</i><b>${x[2]}</b><span>${vf(x[3],v.cur)}</span></button>`).join('')}</div>${body}</main>`;
 bindVault();
}
function bindVault(){
 const q=s=>document.querySelector(s),all=(s,f)=>document.querySelectorAll(s).forEach(f),v=V();
 q('#vBack').onclick=()=>{try{history.back()}catch{vaultOpen=false;render();}};
 q('#vShPdf').onclick=()=>void vaultPdf();q('#vShXls').onclick=()=>void vaultExcel();q('#vShWa').onclick=vaultShareWa;
 q('#vCur').onchange=e=>{v.cur=e.target.value;save();render();};
 all('[data-vtab]',b=>b.onclick=()=>{v.tab=b.dataset.vtab;save();render();if(v.tab==='gold'&&(!v.gold.spot.at||Date.now()-v.gold.spot.at>6*3600*1000))void vaultFetchGold(false);});
 const gp=q('#vGoldPick');if(gp)gp.onclick=()=>{uiSet('goldPick',!uiGet('goldPick',false));render();};
 all('[data-vshow]',i=>i.onchange=()=>{const g=v.gold;g.show[i.dataset.vshow]=i.checked;if(!Object.keys(VMK).some(k=>g.show[k]))g.show[i.dataset.vshow]=true;if(!g.show[g.market])g.market=Object.keys(VMK).find(k=>g.show[k]);save();render();});
 all('[data-vkshow]',i=>i.onchange=()=>{const g=v.gold,k=i.dataset.vkshow;g.kshow[k]=i.checked;if(!VKARATS.some(x=>g.kshow[x])&&!g.kshow.pound)g.kshow[k]=true;save();render();});
 const gu=q('#vGoldUpd');if(gu)gu.onclick=()=>{void vaultFetchGold(true);render();};
 all('[data-vmk]',b=>b.onclick=()=>{v.gold.market=b.dataset.vmk;save();render();});
 all('[data-vprice]',i=>i.onchange=()=>{v.gold.manual[v.gold.market][i.dataset.vprice]=num(i.value)>0?num(i.value):'';save();render();});
 const ga=q('#vGoldAdd');if(ga)ga.onclick=vGoldAddSheet;
 all('[data-vgsell]',b=>b.onclick=()=>vGoldSellSheet(b.dataset.vgsell));
 {const st=q('#vSoldTog');if(st)st.onclick=()=>{uiSet('vgsold',!uiGet('vgsold',false));render();};}
 all('[data-vgsdel]',b=>b.onclick=()=>{if(confirm(t('Delete this record?','حذف هذا السجل؟'))){v.gold.sold=v.gold.sold.filter(x=>String(x.id)!==b.dataset.vgsdel);save();render();}});
 all('[data-vgdel]',b=>b.onclick=()=>{if(confirm(t('Delete this gold item?','حذف هذا الذهب؟'))){v.gold.items=v.gold.items.filter(x=>String(x.id)!==b.dataset.vgdel);save();render();}});
 const wt=q('#vWalToggle');if(wt)wt.onclick=()=>{uiSet('vwall',!uiGet('vwall',false));render();};const wa=q('#vWalAdd');if(wa)wa.onclick=vWalletAddSheet;const gb=q('#vGoalBring');if(gb)gb.onclick=vGoalSheet;
 all('[data-vwadd]',b=>b.onclick=()=>vEntrySheet(b.dataset.vwadd,'in'));all('[data-vwout]',b=>b.onclick=()=>vEntrySheet(b.dataset.vwout,'out'));
 all('[data-vwhist]',b=>b.onclick=()=>{uiSet('vw:'+b.dataset.vwhist,!uiGet('vw:'+b.dataset.vwhist,false));render();});
 all('[data-vwdel]',b=>b.onclick=()=>{if(confirm(t('Delete this wallet and all its entries?','حذف هذه المحفظة وكل حركاتها؟'))){v.wallets=v.wallets.filter(x=>String(x.id)!==b.dataset.vwdel);save();render();}});
 all('[data-vedel]',b=>b.onclick=()=>{const [w,e]=b.dataset.vedel.split(':'),ww=v.wallets.find(x=>String(x.id)===w);if(ww&&confirm(t('Delete this entry?','حذف هذه الحركة؟'))){ww.entries=ww.entries.filter(x=>String(x.id)!==e);save();render();}});
 const sa=q('#vStkAdd');if(sa)sa.onclick=vStockSheet;
 all('[data-vsf]',i=>i.onchange=()=>{const s=v.stocks.find(x=>String(x.id)===i.dataset.vsid);if(!s)return;s[i.dataset.vsf]=num(i.value);if(i.dataset.vsf==='price')s.priceAt=todayISO();save();render();});
 all('[data-vsdel]',b=>b.onclick=()=>{if(confirm(t('Delete this stock?','حذف هذا السهم؟'))){v.stocks=v.stocks.filter(x=>String(x.id)!==b.dataset.vsdel);save();render();}});
}
function vaultSvgDoor(){
 const spokes=[0,60,120,180,240,300].map(a=>`<g transform="rotate(${a} 100 100)"><rect x="96" y="58" width="8" height="42" rx="4" fill="#e9c46a" stroke="#8a6a1c" stroke-width="2"/><circle cx="100" cy="52" r="9" fill="#f6e7b0" stroke="#8a6a1c" stroke-width="2.5"/></g>`).join('');
 const bolts=Array.from({length:12},(_,i)=>{const a=i*30*Math.PI/180;return `<circle cx="${(100+86*Math.sin(a)).toFixed(1)}" cy="${(100-86*Math.cos(a)).toFixed(1)}" r="3.6" fill="#b9962f" stroke="#6b5214" stroke-width="1"/>`;}).join('');
 return `<svg viewBox="0 0 200 200" class="vt-svg" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="#1d3b2c" stroke="#c9a640" stroke-width="3"/><circle cx="100" cy="100" r="92" fill="url(#vtg)" stroke="#8a6a1c" stroke-width="2"/><defs><radialGradient id="vtg" cx="40%" cy="35%"><stop offset="0" stop-color="#3f7a58"/><stop offset="1" stop-color="#17372a"/></radialGradient></defs>${bolts}<circle cx="100" cy="100" r="70" fill="none" stroke="#c9a640" stroke-width="2" stroke-dasharray="3 5"/><g class="vt-handle">${spokes}<circle cx="100" cy="100" r="34" fill="#c9a640" stroke="#6b5214" stroke-width="3"/><circle cx="100" cy="100" r="22" fill="#f1d98a" stroke="#8a6a1c" stroke-width="2"/><text x="100" y="108" text-anchor="middle" font-size="22" fill="#6b5214" font-weight="800" font-family="Georgia,serif">B</text></g></svg>`;
}
function vaultText(){
 const v=V(),c=v.cur,g=v.gold,mk=g.market,lines=[];
 lines.push(`🔐 ${t('My Vault and Assets','خزنتي وأصولي')} — ${todayISO()}`,`${t('Total','الإجمالي')}: ${Math.round(goldTotal()+moneyTotal()+stocksTotal()).toLocaleString('en-US')} ${c}`,'');
 lines.push(`🪙 ${t('Gold','الذهب')}: ${Math.round(goldTotal()).toLocaleString('en-US')} ${c}`);
 g.items.forEach(it=>lines.push(`  • ${it.karat}K · ${num(it.bars)} × ${num(it.grams)} g = ${Math.round(goldGrams(it)*100)/100} g`));
 if(g.items.length)vShownMk().forEach(k=>lines.push(`  ${VMK[k].flag} ${Math.round(goldValMk(k)).toLocaleString('en-US')} ${VMK[k].cur}`));
 lines.push('',`💵 ${t('Money','النقود')}: ${Math.round(moneyTotal()).toLocaleString('en-US')} ${c}`);
 v.wallets.forEach(w=>{lines.push(`  • ${w.name}: ${(Math.round(walletBal(w)*100)/100).toLocaleString('en-US')} ${w.cur}`);const gr=vAcctGroups(w);if(gr.length>1||(gr.length===1&&gr[0].key!=='none'))gr.forEach(x=>lines.push(`     ${x.icon} ${x.name}: ${(Math.round(x.bal*100)/100).toLocaleString('en-US')}`));});
 lines.push('',`📈 ${t('Stocks','الأسهم')}: ${Math.round(stocksTotal()).toLocaleString('en-US')} ${c}`);
 v.stocks.forEach(s=>{const pl=stockVal(s)-stockCost(s);lines.push(`  • ${s.name}${s.sym?' ('+s.sym+')':''}: ${vn(s.qty)} × ${vn(s.price)} ${s.cur} (${pl>=0?'+':'−'}${Math.abs(Math.round(pl)).toLocaleString('en-US')})`);});
 {const as=A(),r0=n=>Math.round(Number(n)||0).toLocaleString('en-US');
  if(as.items.length){lines.push('',`🏛 ${t('Assets','الأصول')}: ${r0(assetsOnlyTotal())} ${c}`);ACATS().forEach(ct=>{const L=as.items.filter(x=>x.cat===ct[0]);if(!L.length)return;lines.push(`  ${ct[1]} ${ct[2]}: ${r0(aCatTotal(ct[0]))} ${c}`);L.forEach(it=>{const g=it.buy>0?num(it.value)-it.buy:null;lines.push(`     • ${it.name}: ${r0(it.value)} ${it.cur}${g==null?'':` (${g<0?'−':'+'}${r0(Math.abs(g))})`}`);});});}
  if(as.items.length||(state.debts||[]).length)lines.push('',`💎 ${t('Net worth','صافي الثروة')}: ${r0(netWorth())} ${c}${debtsLeft()>0?` (${t('after debts','بعد الديون')} ${r0(debtsLeft())})`:''}`);}
 return lines.join('\n');
}
function vaultShareWa(){window.open(`https://wa.me/?text=${encodeURIComponent(vaultText())}`,'_blank','noopener');}
function vaultRows(){
 const v=V(),vc=v.cur,r2=n=>Math.round((Number(n)||0)*100)/100;
 return [
  [`${t('Total in vault','إجمالي الخزنة')} (${vc})`,r2(goldTotal()+moneyTotal()+stocksTotal())],
  [`${t('Gold','الذهب')} (${vc})`,r2(goldTotal())],[`${t('Money','النقود')} (${vc})`,r2(moneyTotal())],[`${t('Stocks','الأسهم')} (${vc})`,r2(stocksTotal())],[`${t('Assets','الأصول')} (${vc})`,r2(assetsOnlyTotal())],[`${t('Debts left','الديون المتبقية')} (${vc})`,r2(debtsLeft())],[`${t('Net worth','صافي الثروة')} (${vc})`,r2(netWorth())],[],
  [t('Gold','الذهب'),t('Karat','العيار'),t('Bars','السبائك'),t('Grams each','جرام للسبيكة'),t('Total grams','إجمالي الجرامات'),t('Note','ملاحظة')],
  ...v.gold.items.map(x=>[t('Gold','الذهب'),x.karat,num(x.bars),num(x.grams),r2(goldGrams(x)),x.note||'']),[],
  [t('Wallet','المحفظة'),t('Currency','العملة'),t('Date','التاريخ'),t('Amount','المبلغ'),t('Account','الحساب'),t('Note','ملاحظة')],
  ...v.wallets.flatMap(w=>(w.entries||[]).map(e=>[w.name,w.cur,e.date,r2(e.amount),e.acct!=null?vAcctName(w,e.acct):'',e.note||''])),[],
  [t('Stock','السهم'),t('Symbol','الرمز'),t('Currency','العملة'),t('Shares','الأسهم'),t('Avg buy','متوسط الشراء'),t('Price now','السعر الآن'),t('Value','القيمة')],
  ...v.stocks.map(x=>[x.name,x.sym||'',x.cur,num(x.qty),r2(x.buy),r2(x.price),r2(stockVal(x))]),[],
  [t('Asset','الأصل'),t('Type','النوع'),t('Currency','العملة'),t('Got on','تاريخ الحصول'),t('Price paid','سعر الشراء'),t('Value now','القيمة الآن'),t('Gain / loss','ربح / خسارة'),t('Note','ملاحظة')],
  ...A().items.map(x=>{const ct=ACATS().find(k=>k[0]===x.cat);return [x.name,ct?ct[2]:'',x.cur,x.buyDate||'',r2(x.buy),r2(x.value),x.buy>0?r2(num(x.value)-x.buy):'',x.note||''];}),[],
  [t('Sold asset','أصل مباع'),t('Type','النوع'),t('Currency','العملة'),t('Got on','تاريخ الحصول'),t('Price paid','سعر الشراء'),t('Sold on','تاريخ البيع'),t('Sold for','بيع بـ'),t('Profit / loss','ربح / خسارة'),t('Where the money went','وجهة المبلغ')],
  ...A().sold.map(x=>{const ct=ACATS().find(k=>k[0]===x.cat);return [x.name,ct?ct[2]:'',x.cur,x.buyDate||'',r2(x.buy),x.soldDate,r2(x.price),x.buy>0?r2(x.price-x.buy):'',x.dest==='wallet'?(x.wname||t('Wallet','المحفظة')):t('Spent','تم صرفه')];}),[],
  [t('Sold gold','ذهب مباع'),t('Karat','العيار'),t('Bars','السبائك'),t('Grams each','جرام للسبيكة'),t('Currency','العملة'),t('Got on','تاريخ الحصول'),t('Price/g then','سعر الجرام وقتها'),t('Sold on','تاريخ البيع'),t('Price/g sold','سعر الجرام عند البيع'),t('Profit / loss','ربح / خسارة'),t('Where the money went','وجهة المبلغ')],
  ...v.gold.sold.map(x=>[t('Gold','الذهب'),x.karat,num(x.bars),num(x.grams),x.cur,x.addedDate||'',r2(x.buyPpg),x.soldDate,r2(x.sellPpg),x.buyPpg>0?r2((x.sellPpg-x.buyPpg)*goldGrams(x)):'',x.dest==='wallet'?(x.wname||t('Wallet','المحفظة')):t('Spent','تم صرفه')])
 ];
}
async function vaultExcel(){
 try{
  const XLSX=await import('xlsx'),wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet(vaultRows());ws['!cols']=[26,14,14,16,16,16,16,16,18,14,16].map(w=>({wch:w}));XLSX.utils.book_append_sheet(wb,ws,t('Vault and assets','الخزنة والأصول'));
  const fileName=`bostan-vault-${todayISO()}.xlsx`;
  if(Capacitor.isNativePlatform()){const data=XLSX.write(wb,{bookType:'xlsx',type:'base64'});const saved=await Filesystem.writeFile({path:fileName,data,directory:Directory.Cache});await Share.share({title:fileName,dialogTitle:t('Share the vault Excel file','مشاركة ملف Excel للخزنة'),files:[saved.uri]});}
  else XLSX.writeFile(wb,fileName);
 }catch(error){console.error(error);if(/cancel/i.test(String(error?.message||error)))return;alert(`${t('Excel export failed','فشل تصدير Excel')}: ${error?.message||error}`);}
}
async function vaultPdf(){
 try{
  const v=V(),ar=state.language==='ar',W=1240,H=1754,M=84,L=ar?W-M:M,R=ar?M:W-M,aS=ar?'right':'left',aE=ar?'left':'right',c=v.cur;
  const FONT='"Noto Sans Arabic","Segoe UI",Roboto,"Noto Sans",Arial,sans-serif',pages=[];let cv,x,y;
  const newPage=()=>{cv=document.createElement('canvas');cv.width=W;cv.height=H;x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);x.direction=ar?'rtl':'ltr';x.textBaseline='alphabetic';y=M;pages.push(cv);};
  const need=h=>{if(y+h>H-M-40)newPage();};
  const font=(sz,b)=>{x.font=`${b?700:400} ${sz}px ${FONT}`;};
  const fit=(s,mw)=>{s=String(s==null?'':s);if(x.measureText(s).width<=mw)return s;while(s.length>1&&x.measureText(s+'…').width>mw)s=s.slice(0,-1);return s+'…';};
  const title=s=>{need(110);y+=24;font(32,true);x.fillStyle='#14502f';x.textAlign=aS;x.fillText(s,L,y+30);y+=46;x.fillStyle='#c9b36b';x.fillRect(M,y,W-2*M,3);y+=20;};
  const line=(l,r,o={})=>{const sz=o.sz||25,ind=o.ind||0;need(sz*1.5+(o.sub?sz:0)+6);font(sz,o.bold);x.textAlign=aE;x.fillStyle=o.rc||'#14502f';x.fillText(r==null?'':String(r),R,y+sz);const rw=x.measureText(String(r==null?'':r)).width;x.textAlign=aS;x.fillStyle='#1f3a2c';x.fillText(fit(l,W-2*M-rw-50-ind),L+(ar?-ind:ind),y+sz);y+=sz*1.45;if(o.sub){font(sz-6,false);x.textAlign=aS;x.fillStyle='#7a8a80';x.fillText(fit(o.sub,W-2*M-ind),L+(ar?-ind:ind),y+sz-6);y+=(sz-6)*1.5;}y+=4;};
  const rule=()=>{need(20);y+=6;x.fillStyle='#e3dcc0';x.fillRect(M,y,W-2*M,1);y+=12;};
  const f=(n,cur,d=0)=>`${Number(n||0).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})} ${cur}`;
  newPage();
  font(46,true);x.fillStyle='#14502f';x.textAlign=aS;x.fillText(`🔐 ${t('My Vault and Assets','خزنتي وأصولي')}`,L,y+44);y+=66;font(26,false);x.fillStyle='#7a8a80';x.fillText(`${t('Exported','تاريخ التصدير')} ${todayISO()}${state.userName?' · '+state.userName:''}`,L,y+24);y+=40;
  title(t('Total','الإجمالي'));
  line(t('Total in vault','إجمالي الخزنة'),f(goldTotal()+moneyTotal()+stocksTotal(),c),{bold:true,sz:30});
  line(`🪙 ${t('Gold','الذهب')}`,f(goldTotal(),c));line(`💵 ${t('Money','النقود')}`,f(moneyTotal(),c));line(`📈 ${t('Stocks','الأسهم')}`,f(stocksTotal(),c));
  rule();line(`🏛 ${t('Assets','الأصول')}`,f(assetsOnlyTotal(),c));line(`🤝 ${t('Debts left','الديون المتبقية')}`,f(debtsLeft(),c));line(`💎 ${t('Net worth','صافي الثروة')}`,f(netWorth(),c),{bold:true,sz:30});
  const g=v.gold,mk=g.market;title(`🪙 ${t('Gold','الذهب')}`);
  vShownK().forEach(k=>{const p=goldPrice(mk,k);line(`${k}K ${t('per gram','للجرام')} · ${VMK[mk].flag}`,p>0?f(p,VMK[mk].cur,2):'—',{sz:23});});rule();
  if(!g.items.length)line(t('No gold added yet.','لم تضف ذهبًا بعد.'),'');
  g.items.forEach(it=>line(`${it.karat}K · ${num(it.bars)} × ${num(it.grams)} g`,f(goldItemVal(it,mk),VMK[mk].cur),{sz:24,sub:`${Math.round(goldGrams(it)*100)/100} g${it.note?' · '+it.note:''}`}));
  if(g.items.length){rule();vShownMk().forEach(k=>line(`${VMK[k].flag} ${t(VMK[k].en,VMK[k].ar)}`,f(goldValMk(k),VMK[k].cur),{sz:24,bold:k===mk}));}
  title(`💵 ${t('Money','النقود')}`);
  if(!v.wallets.length)line(t('No wallets yet.','لا توجد محافظ بعد.'),'');
  v.wallets.forEach((w,i)=>{if(i)rule();line(`${w.name} · ${w.cur}`,f(walletBal(w),w.cur,2),{bold:true,sz:27});const gr=vAcctGroups(w);if(gr.length>1||(gr.length===1&&gr[0].key!=='none'))gr.forEach(a=>line(`${a.icon} ${a.name}`,f(a.bal,w.cur,2),{sz:22,ind:30}));});
  title(`📈 ${t('Stocks','الأسهم')}`);
  if(!v.stocks.length)line(t('No stocks yet.','لا توجد أسهم بعد.'),'');
  v.stocks.forEach(s=>{const pl=stockVal(s)-stockCost(s);line(`${s.name}${s.sym?' · '+s.sym:''}`,f(stockVal(s),s.cur,2),{sz:24,sub:`${vn(s.qty)} × ${vn(s.price)} · ${pl>=0?'+':'−'}${f(Math.abs(pl),s.cur,2)}`});});
  {const as=A();title(`🏛 ${t('Assets','الأصول')}`);if(!as.items.length)line(t('No assets added yet.','لم تضف أصولًا بعد.'),'');
   ACATS().forEach(ct=>{const L=as.items.filter(x=>x.cat===ct[0]);if(!L.length)return;rule();line(`${ct[1]} ${ct[2]}`,f(aCatTotal(ct[0]),c),{bold:true,sz:26});L.forEach(it=>{const g2=it.buy>0?num(it.value)-it.buy:null;line(it.name,f(it.value,it.cur),{sz:23,ind:30,sub:`${it.buyDate||''}${it.buy>0?' · '+t('Paid','دفعت')+' '+f(it.buy,it.cur):''}${g2==null?'':' · '+(g2<0?'−':'+')+f(Math.abs(g2),it.cur)}${it.note?' · '+it.note:''}`});});});}
  pages.forEach((p,i)=>{const gx=p.getContext('2d');gx.font=`400 22px ${FONT}`;gx.fillStyle='#9aa59d';gx.textAlign='center';gx.direction='ltr';gx.fillText(`${i+1} / ${pages.length}`,W/2,H-50);});
  const jpgs=pages.map(p=>{const bin=atob(p.toDataURL('image/jpeg',.9).split(',')[1]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return {data:u,w:W,h:H};});
  const bytes=pdfFromJpegs(jpgs),fileName=`bostan-vault-${todayISO()}.pdf`;
  if(Capacitor.isNativePlatform()){let s='';for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000));const saved=await Filesystem.writeFile({path:fileName,data:btoa(s),directory:Directory.Cache});await Share.share({title:fileName,dialogTitle:t('Share the vault PDF','مشاركة PDF الخزنة'),files:[saved.uri]});}
  else{const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));const a=document.createElement('a');a.href=url;a.download=fileName;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);}
 }catch(error){console.error(error);if(/cancel/i.test(String(error?.message||error)))return;alert(`${t('PDF export failed','فشل تصدير PDF')}: ${error?.message||error}`);}
}
const vWaSvg='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 8.5c.3 2.8 3.2 5.7 6 6l1.3-1.4-2-1-1 .8c-1-.4-2-1.4-2.4-2.4l.8-1-1-2z" fill="currentColor"/></svg>';
function vaultInsideSvg(){
 const bar=(x,y,w=26,h=11)=>`<path d="M${x+3} ${y}L${x+w-3} ${y}L${x+w} ${y+h}L${x} ${y+h}Z" fill="url(#vgb)" stroke="#7a5200" stroke-width="1" stroke-linejoin="round"/><path d="M${x+6} ${y+2.6}H${x+w-6}" stroke="#fff8d2" stroke-width="1.6" stroke-linecap="round" opacity=".85"/>`;
 const cash=(x,y,w=24,h=14)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="#4a9a60" stroke="#1d5430" stroke-width="1"/><rect x="${x}" y="${y}" width="${w}" height="3.4" rx="1.5" fill="#9ad9a6"/><rect x="${x+w*.38}" y="${y}" width="${w*.24}" height="${h}" fill="#efe0a6" stroke="#9a8440" stroke-width=".6"/><path d="M${x+2} ${y+h*.55}H${x+w*.34}M${x+w*.66} ${y+h*.55}H${x+w-2}" stroke="#216b3a" stroke-width="1"/>`;
 const coin=(x,y,r=5.2)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="url(#vgc)" stroke="#7a5200" stroke-width=".9"/><circle cx="${x}" cy="${y}" r="${(r*.6).toFixed(1)}" fill="none" stroke="#fff3b0" stroke-width=".7" opacity=".85"/>`;
 const star=(x,y,d)=>`<path class="vt-tw" style="animation-delay:${d}s" d="M${x} ${y-7}L${x+1.8} ${y-1.8}L${x+7} ${y}L${x+1.8} ${y+1.8}L${x} ${y+7}L${x-1.8} ${y+1.8}L${x-7} ${y}L${x-1.8} ${y-1.8}Z" fill="#fffbe0"/>`;
 let o='<defs><radialGradient id="vgbg" cx="50%" cy="58%" r="70%"><stop offset="0" stop-color="#ffecA0"/><stop offset=".38" stop-color="#d79a1c"/><stop offset=".8" stop-color="#4a2f08"/><stop offset="1" stop-color="#160e03"/></radialGradient><linearGradient id="vgb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a0"/><stop offset=".45" stop-color="#e0aa25"/><stop offset="1" stop-color="#a8720c"/></linearGradient><radialGradient id="vgc" cx="38%" cy="32%"><stop offset="0" stop-color="#fff6c0"/><stop offset=".6" stop-color="#f0bd2e"/><stop offset="1" stop-color="#b9820f"/></radialGradient><linearGradient id="vgf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a5612"/><stop offset="1" stop-color="#1b1204"/></linearGradient></defs>';
 o+='<rect width="200" height="200" fill="url(#vgbg)"/>';
 o+='<g stroke="#00000030" stroke-width="1">'+[40,70,100,130,160].map(x=>`<path d="M${x} 0V135"/>`).join('')+'</g>';
 o+='<path d="M100 -10L40 135H160Z" fill="#fff6c8" opacity=".13"/>';
 o+='<rect x="0" y="134" width="200" height="70" fill="url(#vgf)"/>';
 o+='<rect x="14" y="78" width="172" height="6" rx="2" fill="#6d7d74" stroke="#26302b"/><rect x="14" y="128" width="172" height="6" rx="2" fill="#6d7d74" stroke="#26302b"/>';
 [[30,67],[57,67],[84,67],[43.5,56],[70.5,56],[57,45]].forEach(b=>o+=bar(b[0],b[1]));
 o+=cash(122,64)+cash(148,64)+cash(135,50)+cash(135,36,24,14);
 o+='<path d="M34 128c-9-3-14-12-11-21 2-6 7-9 11-11l-3-7h14l-3 7c4 2 9 5 11 11 3 9-2 18-11 21z" fill="#9a7a44" stroke="#4a3512" stroke-width="1.4"/><path d="M31 89h14" stroke="#4a3512" stroke-width="2"/><text x="40" y="118" text-anchor="middle" font-size="17" font-weight="800" fill="#ffe27a" stroke="#6b4a08" stroke-width=".6" font-family="Georgia,serif">$</text>';
 [[86,123],[96,123],[106,123],[116,123],[91,114],[101,114],[111,114],[96,105],[106,105]].forEach(c=>o+=coin(c[0],c[1]));
 [[134,117],[160,117],[147,106]].forEach(b=>o+=bar(b[0],b[1]));
 o+=cash(30,144,28,16);
 o+=bar(66,150,32,13)+bar(100,150,32,13)+bar(83,137,32,13);
 [[150,160],[160,155],[170,160],[142,158],[154,168],[166,168],[176,166],[138,168],[148,176],[160,178],[172,177],[128,172],[60,172],[72,176],[84,178],[48,170],[96,176],[110,178],[122,177]].forEach(c=>o+=coin(c[0],c[1],6));
 o+=cash(36,166,28,16);
 o+=star(58,40,0)+star(158,100,.5)+star(100,96,.9)+star(120,150,.2)+star(30,150,.7);
 return `<svg viewBox="0 0 200 200" class="vt-in-svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${o}</svg>`;
}
function vaultRoomSvg(){
 let tiles='';for(let k=-6;k<=6;k++)tiles+=`<line x1="${200+k*18}" y1="620" x2="${200+k*70}" y2="800" stroke="#ffffff14"/>`;
 for(let r=0;r<5;r++)tiles+=`<line x1="0" y1="${630+r*r*7+r*14}" x2="400" y2="${630+r*r*7+r*14}" stroke="#ffffff10"/>`;
 let seams='';for(let k=1;k<5;k++)seams+=`<line x1="${k*80}" y1="0" x2="${k*80}" y2="620" stroke="#00000030"/><line x1="${k*80+1.5}" y1="0" x2="${k*80+1.5}" y2="620" stroke="#ffffff10"/>`;
 let riv='';for(let k=0;k<9;k++){riv+=`<circle cx="22" cy="${80+k*62}" r="2.2" fill="#9aa4ae"/><circle cx="378" cy="${80+k*62}" r="2.2" fill="#9aa4ae"/>`;}
 return `<svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="vrWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3138"/><stop offset=".7" stop-color="#46505a"/><stop offset="1" stop-color="#2d343b"/></linearGradient><linearGradient id="vrFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#252b31"/><stop offset="1" stop-color="#0d1013"/></linearGradient><radialGradient id="vrSpot" cx="50%" cy="45%" r="55%"><stop offset="0" stop-color="#ffe9b0" stop-opacity=".42"/><stop offset="1" stop-color="#ffe9b0" stop-opacity="0"/></radialGradient><linearGradient id="vrBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d6" stop-opacity=".5"/><stop offset="1" stop-color="#fff6d6" stop-opacity="0"/></linearGradient></defs>
 <rect width="400" height="620" fill="url(#vrWall)"/>${seams}
 <rect y="620" width="400" height="180" fill="url(#vrFloor)"/>${tiles}
 <rect y="612" width="400" height="9" fill="#d9a521"/><path d="M0 612 h400 v9 h-400z" fill="url(#vrStripe)" opacity="0"/>${Array.from({length:14},(_,k)=>`<polygon points="${k*30},612 ${k*30+15},612 ${k*30+7},621 ${k*30-8},621" fill="#1b1f24"/>`).join('')}
 <rect x="0" y="0" width="400" height="26" fill="#161a1f"/><rect x="40" y="22" width="130" height="8" rx="3" fill="#fff6d6" class="vr-lamp"/><rect x="230" y="22" width="130" height="8" rx="3" fill="#fff6d6" class="vr-lamp"/>
 <polygon points="40,30 170,30 230,420 -20,420" fill="url(#vrBeam)" opacity=".35"/><polygon points="230,30 360,30 420,420 170,420" fill="url(#vrBeam)" opacity=".35"/>
 <rect width="400" height="620" fill="url(#vrSpot)"/>
 <rect x="0" y="26" width="34" height="594" fill="#3b444d"/><rect x="366" y="26" width="34" height="594" fill="#3b444d"/><rect x="34" y="26" width="3" height="594" fill="#00000050"/><rect x="363" y="26" width="3" height="594" fill="#00000050"/>${riv}
 <g transform="translate(318 50)"><rect width="46" height="22" rx="5" fill="#222a31" stroke="#6b7782"/><circle cx="38" cy="11" r="4" fill="#e23b3b" class="vr-led"/><rect x="-8" y="6" width="10" height="10" fill="#6b7782"/></g>
 <g transform="translate(46 330)"><rect width="30" height="54" rx="5" fill="#1e252b" stroke="#6b7782"/><rect x="5" y="6" width="20" height="8" fill="#3fd17f" opacity=".85"/>${[0,1,2].map(r=>[0,1,2].map(c=>`<rect x="${5+c*7}" y="${20+r*9}" width="5" height="6" rx="1" fill="#8a96a1"/>`).join('')).join('')}</g>
 <g transform="translate(330 250)"><rect width="30" height="40" rx="4" fill="#1e252b" stroke="#6b7782"/><circle cx="15" cy="14" r="5" fill="#e23b3b" class="vr-led"/><text x="15" y="32" font-size="7" fill="#c3ccd4" text-anchor="middle" font-family="sans-serif">ALARM</text></g>
 <rect x="60" y="600" width="280" height="12" fill="#00000040"/>
 <ellipse cx="200" cy="700" rx="150" ry="22" fill="#ffe9b0" opacity=".08"/>
 </svg>`;
}
function openVault(){
 if(document.querySelector('.vt-ov'))return;
 const ov=document.createElement('div');ov.className='vt-ov';ov.innerHTML=`<div class="vt-room">${vaultRoomSvg()}</div><div class="vt-body"><div class="vt-hole">${vaultInsideSvg()}<div class="vt-glow"></div></div><div class="vt-hinge" style="top:26%"></div><div class="vt-hinge" style="top:66%"></div><div class="vt-door"><div class="vt-df">${vaultSvgDoor()}</div><div class="vt-db"></div></div></div><div class="vt-txt">${t('Opening the vault…','جارٍ فتح الخزنة…')}</div>`;document.body.appendChild(ov);
 setTimeout(()=>ov.classList.add('open'),600);
 setTimeout(()=>ov.classList.add('zoom'),1100);
 setTimeout(()=>{vaultScroll=window.scrollY;vaultOpen=true;try{history.pushState({l:'v'},'')}catch{}render();window.scrollTo(0,0);const v=V();if(v.tab==='gold'&&(!v.gold.spot.at||Date.now()-v.gold.spot.at>6*3600*1000))void vaultFetchGold(false);},1500);
 setTimeout(()=>ov.classList.add('out'),1550);
 setTimeout(()=>ov.remove(),3400);
}

/* ---- assets ---- */
let assetsOpen=false,assetsScroll=0;
const assetsIconSvg=`<img src="${assetsUrl}" alt="" class="ic-img" draggable="false">`;
const ACATS=()=>[['house','🏠',t('Houses','المنازل'),'#7F77DD'],['land','🌍',t('Lands','الأراضي'),'#D85A30'],['car','🚗',t('Cars','السيارات'),'#BA7517'],['other','💎',t('Other','أخرى'),'#878787']];
function A(){const a=state.assets=state.assets&&typeof state.assets==='object'?state.assets:{};a.items=Array.isArray(a.items)?a.items:[];a.sold=Array.isArray(a.sold)?a.sold:[];a.nid=a.nid||1;return a;}
const aid=()=>{const a=A();return a.nid++;};
const aVal=it=>fxConvert(num(it.value),it.cur||V().cur,V().cur);
const aCatTotal=c=>A().items.filter(x=>x.cat===c).reduce((s,x)=>s+aVal(x),0);
const vaultAllTotal=()=>goldTotal()+moneyTotal()+stocksTotal();
const debtsLeft=()=>{const v=V();return fxConvert((state.debts||[]).reduce((a,d)=>a+debtSchedule(d).filter(r=>!r.paid).reduce((s,r)=>s+Math.max(0,r.amount-partSum(d,r.date)),0),0),state.currency,v.cur);};
const assetsOnlyTotal=()=>ACATS().reduce((s,c)=>s+aCatTotal(c[0]),0);
const netWorth=()=>vaultAllTotal()+assetsOnlyTotal()-debtsLeft();
function assetsEnterNow(){assetsScroll=window.scrollY;assetsOpen=true;try{history.pushState({l:'as'},'')}catch{}render();window.scrollTo(0,0);}
function palaceSvg(){
 const pane=(x,y,w,h,lit)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${lit?'url(#plGlow)':'url(#plGlass)'}"/>`;
 let tw='';[84,112,140].forEach(y=>{for(let k=0;k<4;k++)tw+=pane(134+k*23,y,20,22,(k+(y/28|0))%3!==0);});
 let fins='';for(let k=0;k<9;k++)fins+=`<rect x="${128+k*13}" y="64" width="2.2" height="104" fill="#d8dde2"/>`;
 const wing=x=>{let w='';for(let k=0;k<4;k++)w+=pane(x+10+k*21,204,17,36,k%2===0);return `<rect x="${x}" y="192" width="100" height="70" fill="#f4f6f7"/><rect x="${x-8}" y="184" width="116" height="9" fill="#2a3340"/><rect x="${x-8}" y="193" width="116" height="2" fill="#d4af37"/>${w}`;};
 const sky=[[-6,150,34],[26,120,26],[52,168,30],[84,138,22],[258,142,26],[286,112,30],[318,160,28],[344,132,24]].map(([x,y,w])=>{let lw='';for(let r=0;r<Math.floor((262-y)/14);r++)for(let c=0;c<Math.floor(w/9);c++)if((r*7+c*3+x)%4!==0)lw+=`<rect x="${x+3+c*9}" y="${y+5+r*14}" width="4" height="6" fill="#ffd978" opacity=".75"/>`;return `<rect x="${x}" y="${y}" width="${w}" height="${262-y}" fill="#18264d"/>${lw}`;}).join('');
 const palm=(x,h,sc)=>{let f='';[[-26,-6],[-20,-18],[-6,-24],[8,-24],[22,-16],[28,-4],[-30,6],[30,8]].forEach(([dx,dy])=>{f+=`<path d="M${x} ${262-h} q${dx*0.6} ${dy-8} ${dx} ${dy+10}" fill="none" stroke="#2f8a4e" stroke-width="${4.4*sc}" stroke-linecap="round"/><path d="M${x} ${262-h} q${dx*0.5} ${dy-4} ${dx*0.9} ${dy+14}" fill="none" stroke="#3fae66" stroke-width="${1.6*sc}" stroke-linecap="round"/>`;});return `<path d="M${x} 264 q${6*sc} ${-h/2} ${2*sc} ${-h+2}" fill="none" stroke="#6e4b2c" stroke-width="${5*sc}" stroke-linecap="round"/>${f}<circle cx="${x}" cy="${262-h+3}" r="${3*sc}" fill="#8a5a2a"/>`;};
 const lamp=x=>`<rect x="${x-1}" y="238" width="2.2" height="28" fill="#4b5560"/><circle cx="${x}" cy="236" r="9" fill="#ffe08a" opacity=".28"/><circle cx="${x}" cy="236" r="3.6" fill="#fff0b0"/>`;
 return `<svg class="pl-svg" viewBox="0 0 360 300" aria-hidden="true"><defs><linearGradient id="plGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6f94b8"/><stop offset="1" stop-color="#1e3a5c"/></linearGradient><linearGradient id="plGlow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c2"/><stop offset="1" stop-color="#f3b24a"/></linearGradient><linearGradient id="plWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe4e8"/></linearGradient><radialGradient id="plLight" cx="50%" cy="65%" r="75%"><stop offset="0" stop-color="#fffbe0"/><stop offset=".55" stop-color="#ffe08a"/><stop offset="1" stop-color="#eaa43a"/></radialGradient><linearGradient id="plPool" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb4d6"/><stop offset="1" stop-color="#2a4a73"/></linearGradient><linearGradient id="plLawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c8a4c"/><stop offset="1" stop-color="#1f5a33"/></linearGradient></defs>
 ${sky}
 <rect x="-20" y="262" width="400" height="40" fill="url(#plLawn)"/>
 ${wing(8)}${wing(252)}
 <rect x="112" y="56" width="136" height="206" fill="url(#plWall)"/>
 <rect x="104" y="48" width="152" height="9" fill="#2a3340"/><rect x="104" y="57" width="152" height="2" fill="#d4af37"/>
 ${fins}${tw}
 <rect x="138" y="36" width="84" height="12" fill="#f4f6f7"/><rect x="132" y="30" width="96" height="7" fill="#2a3340"/>
 <rect x="179" y="6" width="2.4" height="26" fill="#aab4bd"/><circle cx="180.2" cy="6" r="4" fill="#e6c14a"/>
 <rect x="112" y="164" width="136" height="8" fill="#2a3340"/><rect x="112" y="172" width="136" height="2.4" fill="#d4af37"/>
 <rect x="142" y="174" width="76" height="88" fill="#1a232d"/>
 <rect x="147" y="178" width="66" height="84" fill="url(#plLight)" class="pl-light"/>
 <g class="pl-dl"><rect x="147" y="178" width="33" height="84" fill="url(#plGlass)" opacity=".92"/><rect x="147" y="178" width="33" height="84" fill="none" stroke="#c9d3dc" stroke-width="1.6"/><rect x="171" y="214" width="3" height="18" fill="#d4af37"/></g>
 <g class="pl-dr"><rect x="180" y="178" width="33" height="84" fill="url(#plGlass)" opacity=".92"/><rect x="180" y="178" width="33" height="84" fill="none" stroke="#c9d3dc" stroke-width="1.6"/><rect x="186" y="214" width="3" height="18" fill="#d4af37"/></g>
 ${[118,134,150,166,182,198,214,230,246].map(x=>`<circle cx="${x}" cy="168.5" r="1.6" fill="#ffe9a0"/>`).join('')}
 <polygon points="130,262 230,262 262,300 98,300" fill="#d9d2c0"/><polygon points="150,262 210,262 226,300 134,300" fill="#e8e2d2"/>
 <path d="M152 270 H208 M148 278 H212 M143 288 H217" stroke="#c4bca8" stroke-width="1"/>
 <rect x="44" y="276" width="62" height="18" rx="3" fill="url(#plPool)"/><rect x="254" y="276" width="62" height="18" rx="3" fill="url(#plPool)"/>
 <rect x="52" y="281" width="30" height="1.6" fill="#fff" opacity=".6"/><rect x="274" y="281" width="30" height="1.6" fill="#fff" opacity=".6"/>
 <rect x="0" y="262" width="40" height="14" rx="6" fill="#215f35"/><rect x="320" y="262" width="40" height="14" rx="6" fill="#215f35"/>
 <rect x="118" y="256" width="8" height="8" rx="3" fill="#2c7a45"/><rect x="234" y="256" width="8" height="8" rx="3" fill="#2c7a45"/>
 ${palm(22,92,1)}${palm(340,104,1.1)}${palm(62,60,.75)}${palm(300,58,.75)}
 ${lamp(112)}${lamp(248)}${lamp(96)}${lamp(264)}
 </svg>`;
}
function openAssets(){
 if(document.querySelector('.pl-ov'))return;
 const r=spRng(11);let st='';for(let i=0;i<40;i++)st+=`<i class="pl-star" style="left:${(r()*98).toFixed(1)}%;top:${(r()*46).toFixed(1)}%;animation-delay:${(r()*2).toFixed(2)}s"></i>`;
 const ov=document.createElement('div');ov.className='pl-ov';
 ov.innerHTML=`${st}<div class="pl-moon"></div><div class="pl-body">${palaceSvg()}</div><div class="pl-flash"></div><div class="pl-txt">🏛 ${t('Entering the palace…','جارٍ دخول القصر…')}</div>`;
 document.body.appendChild(ov);
 setTimeout(()=>ov.classList.add('go'),40);
 setTimeout(()=>ov.classList.add('open'),650);
 setTimeout(()=>ov.classList.add('zoom'),1150);
 setTimeout(assetsEnterNow,1750);
 setTimeout(()=>ov.classList.add('out'),1800);
 setTimeout(()=>ov.remove(),2400);
}
function assetsEnter(){assetsScroll=0;assetsOpen=true;render();window.scrollTo(0,0);}
function aDestHtml(v){const has=v.wallets.length;return `<div class="v-lbl">${t('The money you get','المبلغ الذي ستحصل عليه')}</div>
 <div class="v-seg" id="asDest"><button type="button" class="${has?'on':''}" data-d="wallet" ${has?'':'disabled'}>💵 ${t('Add to a wallet','إضافته لمحفظة')}</button><button type="button" class="${has?'':'on'}" data-d="spent">🛍 ${t('I spent it','صرفته')}</button></div>
 <div id="asWbox" ${has?'':'hidden'}><select id="asW">${v.wallets.map(w=>`<option value="${w.id}">${esc(w.name||w.cur)} · ${w.cur}</option>`).join('')}</select><select id="asA"></select></div>`;}
function aDestBind(m,v,onChange){
 const q=s=>m.querySelector(s);let dest=v.wallets.length?'wallet':'spent';
 const wSel=()=>v.wallets.find(x=>String(x.id)===String(q('#asW').value)),fillA=()=>{const w=wSel();if(!w)return;q('#asA').innerHTML=`<option value="">${t('No specific account','بدون حساب محدد')}</option><option value="cash">💵 ${t('Cash','نقدًا')}</option>`+(w.banks||[]).map(b=>`<option value="${b.id}">🏦 ${esc(b.name)}</option>`).join('');};
 if(v.wallets.length){fillA();q('#asW').onchange=()=>{fillA();onChange();};}
 m.querySelectorAll('#asDest button').forEach(bn=>bn.onclick=()=>{if(bn.disabled)return;dest=bn.dataset.d;m.querySelectorAll('#asDest button').forEach(x=>x.classList.toggle('on',x===bn));q('#asWbox').hidden=dest!=='wallet';onChange();});
 return {dest:()=>dest,wallet:wSel,deposit(cur,amount,date,note){const w=wSel();if(!w)return null;const av=q('#asA').value,ent={id:vid(),date,amount:Number(fxConvert(amount,cur,w.cur).toFixed(2)),note};if(av){const bk=(w.banks||[]).find(x=>String(x.id)===av);const ac=av==='cash'?'cash':(bk?bk.id:undefined);if(ac!==undefined)ent.acct=ac;}w.entries=w.entries||[];w.entries.push(ent);return w.name||w.cur;}};
}
function vAssetAddSheet(cat,id){
 const v=V(),ex=id!=null?A().items.find(x=>String(x.id)===String(id)):null;if(ex)cat=ex.cat;
 openVSheet(`${vsHead('🏛',ex?t('Edit asset','تعديل الأصل'):t('Add asset','إضافة أصل'))}
 <div class="two"><label>${t('Type','النوع')}<select id="aaC">${ACATS().map(c=>`<option value="${c[0]}" ${c[0]===cat?'selected':''}>${c[1]} ${c[2]}</option>`).join('')}</select></label><label>${t('Currency','العملة')}<select id="aaR">${vaultCurs().map(c=>`<option value="${c}" ${c===(ex?ex.cur:v.cur)?'selected':''}>${c}</option>`).join('')}</select></label></div>
 <label>${t('Name','الاسم')}<input id="aaN" type="text" maxlength="40" value="${ex?esc(ex.name):''}" placeholder="${t('e.g. Apartment, Cairo','مثال: شقة القاهرة')}"></label>
 <div class="two"><label>${t('Date you got it','تاريخ الحصول عليه')}<input id="aaD" type="date" value="${ex?esc(ex.buyDate||todayISO()):todayISO()}"></label><label>${t('Price you paid','سعر الشراء')}<input id="aaB" type="number" inputmode="decimal" min="0" step="any" value="${ex&&ex.buy>0?ex.buy:''}" placeholder="${t('optional','اختياري')}"></label></div>
 <label>${t('Value today','قيمته اليوم')}<input id="aaV" type="number" inputmode="decimal" min="0" step="any" value="${ex?num(ex.value):''}" placeholder="${t('what it is worth now','كم يساوي الآن')}"></label>
 <label>${t('Note (optional)','ملاحظة (اختياري)')}<input id="aaT" type="text" maxlength="60" value="${ex?esc(ex.note||''):''}"></label>
 <button class="primary wide" id="aaSave">${t('Save','حفظ')}</button>`,m=>{
  const q=s=>m.querySelector(s);
  q('#aaSave').onclick=()=>{const name=q('#aaN').value.trim(),val=num(q('#aaV').value),buy=num(q('#aaB').value);if(!name){q('#aaN').focus();return;}if(!(val>0||buy>0)){q('#aaV').focus();return;}
   const value=val>0?val:buy,d=q('#aaD').value||todayISO();
   if(ex){Object.assign(ex,{cat:q('#aaC').value,name,cur:q('#aaR').value,buyDate:d,buy,note:q('#aaT').value.trim()});if(value!==num(ex.value)){ex.value=value;ex.hist=Array.isArray(ex.hist)?ex.hist:[];ex.hist.push({date:todayISO(),value});}}
   else A().items.push({id:aid(),cat:q('#aaC').value,name,cur:q('#aaR').value,buyDate:d,buy,value,note:q('#aaT').value.trim(),hist:[{date:d,value}]});save();vBackSheet();};
 });
}
function vAssetUpdSheet(id){
 const it=A().items.find(x=>String(x.id)===String(id));if(!it)return;
 const hs=(it.hist||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,5);
 openVSheet(`${vsHead('✎',esc(it.name))}
 <div class="two"><label>${t('New value','القيمة الجديدة')} (${it.cur})<input id="auV" type="number" inputmode="decimal" min="0" step="any" value="${num(it.value)}"></label><label>${t('Date','التاريخ')}<input id="auD" type="date" value="${todayISO()}"></label></div>
 ${hs.length?`<div class="v-lbl">${t('Earlier values','القيم السابقة')}</div>`+hs.map(h=>`<div class="v-sum"><span>${esc(h.date)}</span><b>${vf(h.value,it.cur)}</b></div>`).join(''):''}
 <button class="primary wide" id="auSave">${t('Save value','حفظ القيمة')}</button>`,m=>{
  const q=s=>m.querySelector(s);
  q('#auSave').onclick=()=>{const val=num(q('#auV').value);if(!(val>0)){q('#auV').focus();return;}it.value=val;it.hist=Array.isArray(it.hist)?it.hist:[];it.hist.push({date:q('#auD').value||todayISO(),value:val});save();vBackSheet();};
 });
}
function vAssetSellSheet(id){
 const v=V(),it=A().items.find(x=>String(x.id)===String(id));if(!it)return;
 openVSheet(`${vsHead('💰',t('Sell','بيع')+' · '+esc(it.name))}
 <p class="hint">${it.buy>0?`${t('You paid','دفعت')} ${vf(it.buy,it.cur)}${it.buyDate?' · '+esc(it.buyDate):''}`:''}</p>
 <div class="two"><label>${t('Selling price','سعر البيع')} (${it.cur})<input id="asP" type="number" inputmode="decimal" min="0" step="any" value="${num(it.value)}"></label><label>${t('Sale date','تاريخ البيع')}<input id="asD" type="date" value="${todayISO()}"></label></div>
 ${aDestHtml(v)}
 <p class="hint" id="asPrev"></p><button class="primary wide" id="asSave">${t('Confirm sale','تأكيد البيع')}</button>`,m=>{
  const q=s=>m.querySelector(s);
  const prev=()=>{const sp=num(q('#asP').value);let tx=sp>0?`${t('You receive','تستلم')} ${vf(sp,it.cur,2)}`:'';if(tx&&it.buy>0){const pl=sp-it.buy;tx+=` · ${pl<0?t('Loss','خسارة'):t('Profit','ربح')} ${vf(Math.abs(pl),it.cur,2)}`;}if(tx&&D.dest()==='wallet'){const w=D.wallet();if(w&&w.cur!==it.cur)tx+=` ≈ ${vf(fxConvert(sp,it.cur,w.cur),w.cur,2)}`;}q('#asPrev').textContent=tx;};
  const D=aDestBind(m,v,prev);q('#asP').oninput=prev;prev();
  q('#asSave').onclick=()=>{const sp=num(q('#asP').value);if(!(sp>0)){q('#asP').focus();return;}const sd=q('#asD').value||todayISO(),rec={id:aid(),cat:it.cat,name:it.name,cur:it.cur,buy:it.buy||0,buyDate:it.buyDate||'',price:sp,soldDate:sd,dest:'spent'};
   if(D.dest()==='wallet'){const wn=D.deposit(it.cur,sp,sd,`${t('Sale','بيع')}: ${it.name}`);if(wn){rec.dest='wallet';rec.wname=wn;}}
   A().sold.push(rec);A().items=A().items.filter(x=>x!==it);save();vBackSheet();};
 });
}
function aSoldCard(){
 const L=A().sold.slice().sort((a,b)=>String(b.soldDate).localeCompare(String(a.soldDate))||b.id-a.id);if(!L.length)return '';
 const open=uiGet('asold',false);let body='';
 if(open){const g={},ord=[];L.forEach(e=>{const k=String(e.soldDate||'').slice(0,7)||'—';if(!g[k]){g[k]=[];ord.push(k);}g[k].push(e);});
  body=ord.map(k=>`<div class="v-mh"><b>📅 ${esc(vMonthLbl(k))}</b></div>`+g[k].map(e=>{const p=e.buy>0?e.price-e.buy:null,ct=ACATS().find(c=>c[0]===e.cat);
   return `<div class="v-row sm"><div><b>${ct?ct[1]+' ':''}${esc(e.name)}</b><small>${e.buy>0?`${t('Got','حصلت')} ${esc(e.buyDate||'')} @ ${vf(e.buy,e.cur)}<br>`:''}${t('Sold','بعت')} ${esc(e.soldDate)} @ ${vf(e.price,e.cur)}<br>${e.dest==='wallet'?'💵 → '+esc(e.wname||''):'🛍 '+t('Spent','تم صرفه')}</small></div><div class="v-amt ${p==null?'':p<0?'neg':'pos'}"><b>${vf(e.price,e.cur)}</b>${p==null?'':`<small>${p<0?'−':'+'}${vf(Math.abs(p),e.cur)}</small>`}</div><button class="v-del" data-adsdel="${e.id}" aria-label="${t('Delete','حذف')}">✕</button></div>`;}).join('')).join('');}
 return `<section class="v-card"><div class="v-ch"><b>📜 ${t('Sold assets history','سجل الأصول المباعة')} (${L.length})</b><button class="v-mini" id="aSoldTog">${open?'▲':'▼'}</button></div>${body}</section>`;
}
function renderAssets(){
 const ar=state.language==='ar',v=V(),a=A();document.documentElement.lang=ar?'ar':'en';document.documentElement.dir=ar?'rtl':'ltr';
 const cats=ACATS(),vt=vaultAllTotal(),tots=cats.map(c=>aCatTotal(c[0])),tot=vt+tots.reduce((x,y)=>x+y,0),dl=debtsLeft(),net=tot-dl;
 const segs=[['vault','🔐',t('Vault','الخزنة'),'#1D9E75',vt,t('Money, gold, stocks','النقود والذهب والأسهم')],...cats.map((c,i)=>[c[0],c[1],c[2],c[3],tots[i],(n=>`${n} ${n===1?t('item','عنصر'):t('items','عناصر')}`)(a.items.filter(x=>x.cat===c[0]).length)])];
 const pct=x=>tot>0?x/tot*100:0;
 const bar=tot>0?`<div class="a-bar">${segs.filter(x=>x[4]>0).map(x=>`<i style="width:${pct(x[4]).toFixed(2)}%;background:${x[3]}"></i>`).join('')}</div>`:'';
 const rows=segs.map(x=>`<div class="a-cat" ${x[0]==='vault'?'data-svc="vault" style="cursor:pointer"':''}><span class="a-dot" style="background:${x[3]}"></span><div class="a-cn"><b>${x[1]} ${x[2]}</b><small>${x[5]}</small></div><div class="v-amt"><b>${vf(x[4],v.cur)}</b><small>${Math.round(pct(x[4]))}%</small></div></div>`).join('');
 const cards=cats.map(c=>{const L=a.items.filter(x=>x.cat===c[0]);
  return `<section class="v-card"><div class="v-ch"><b>${c[1]} ${c[2]} (${L.length})</b><button class="v-mini on" data-aadd="${c[0]}">＋ ${t('Add','إضافة')}</button></div>`+(L.length?L.map(it=>{const g=it.buy>0?num(it.value)-it.buy:null;
   return `<div class="a-item"><div class="a-top"><div class="a-nm"><b>${esc(it.name)}</b><small>${it.buyDate?esc(it.buyDate)+' · ':''}${it.buy>0?t('Paid','دفعت')+' '+vf(it.buy,it.cur):t('Price not entered','لم يُدخل سعر الشراء')}${it.note?' · '+esc(it.note):''}</small></div><div class="v-amt ${g==null?'':g<0?'neg':'pos'}"><b>${vf(it.value,it.cur)}</b>${g==null?'':`<small>${g<0?'−':'+'}${vf(Math.abs(g),it.cur)}${it.buy>0?' · '+(g/it.buy*100).toFixed(1)+'%':''}</small>`}${it.cur!==v.cur?`<small>≈ ${vf(aVal(it),v.cur)}</small>`:''}</div></div>
   <div class="a-btns"><button class="v-mini" data-aupd="${it.id}">📈 ${t('Value','القيمة')}</button><button class="v-mini" data-aedit="${it.id}">✎ ${t('Edit','تعديل')}</button><button class="v-mini" data-asell="${it.id}">💰 ${t('Sell','بيع')}</button><button class="v-mini out" data-adel="${it.id}">🗑</button></div></div>`;}).join(''):`<p class="empty">${t('Nothing added yet.','لم تضف شيئًا بعد.')}</p>`)+`</section>`;}).join('');
 document.querySelector('#app').innerHTML=`<header class="top plan-top vault-top"><button class="lang-toggle" id="aBack">${ar?'›':'‹'} ${t('Back','رجوع')}</button><div class="plan-title"><h1>🏛 ${t('My Assets','أصولي')}</h1></div><select id="aCur" aria-label="${t('Preferred currency','العملة المفضلة')}">${vaultCurs().map(c=>`<option value="${c}" ${c===v.cur?'selected':''}>${c}</option>`).join('')}</select></header>
 <main class="vault-page">${svcBrand()}${svcNav('assets')}<section class="v-total"><small>${t('Total net worth','صافي الثروة')}</small><strong>${vf(net,v.cur)}</strong><span>${t('Assets','الأصول')} ${vf(tot,v.cur)} − ${t('Debts','الديون')} ${vf(dl,v.cur)}</span>${bar}</section><div class="v-share"><button class="v-ic pdf" id="aShPdf" aria-label="PDF">📄<small>PDF</small></button><button class="v-ic xls" id="aShXls" aria-label="Excel">📊<small>Excel</small></button><button class="v-ic wa" id="aShWa" aria-label="WhatsApp">${vWaSvg}<small>WhatsApp</small></button></div>
 <section class="v-card">${rows}</section>${cards}${aSoldCard()}</main>`;
 const q=s=>document.querySelector(s),all=(s,f)=>document.querySelectorAll(s).forEach(f);
 q('#aBack').onclick=()=>{try{history.back()}catch{assetsOpen=false;render();}};
 q('#aCur').onchange=e=>{v.cur=e.target.value;save();render();};
 q('#aShPdf').onclick=()=>void vaultPdf();q('#aShXls').onclick=()=>void vaultExcel();q('#aShWa').onclick=vaultShareWa;
 all('[data-aadd]',b=>b.onclick=()=>vAssetAddSheet(b.dataset.aadd));
 all('[data-aupd]',b=>b.onclick=()=>vAssetUpdSheet(b.dataset.aupd));
 all('[data-aedit]',b=>b.onclick=()=>vAssetAddSheet(null,b.dataset.aedit));
 all('[data-asell]',b=>b.onclick=()=>vAssetSellSheet(b.dataset.asell));
 all('[data-adel]',b=>b.onclick=()=>{if(confirm(t('Delete this item?','حذف هذا العنصر؟'))){a.items=a.items.filter(x=>String(x.id)!==b.dataset.adel);save();render();}});
 {const st=q('#aSoldTog');if(st)st.onclick=()=>{uiSet('asold',!uiGet('asold',false));render();};}
 all('[data-adsdel]',b=>b.onclick=()=>{if(confirm(t('Delete this record?','حذف هذا السجل؟'))){a.sold=a.sold.filter(x=>String(x.id)!==b.dataset.adsdel);save();render();}});
}
let lastPageKey=null;
function render(){
 const key=vaultOpen?'v':assetsOpen?'as':spendOpen?(spendView==='main'?'sp':'sp:'+spendView):settingsOpen?'s':sectionOpen?'sec:'+sectionOpen:planOpen?'p':'h';
 try{renderCore();}catch(e){try{console.error(e);}catch{}ensureBnav();throw e;}
 {const a0=document.querySelector('#app');if(a0)a0.classList.toggle('sp-app',!!spendOpen);document.body.classList.toggle('sp-on',!!spendOpen);}
 if(lastPageKey!==null&&key!==lastPageKey){const a=document.querySelector('#app');if(a){a.classList.remove('page-in','app-in');void a.offsetWidth;const c=(key==='sp'||key==='sp:orchard')?'app-in':'page-in';a.classList.add(c);setTimeout(()=>a.classList.remove(c),460);}}
 lastPageKey=key;
 updateFabs(key);updateBnav(key);
}
function openSpendAdd(){spendScroll=window.scrollY;spendOpen=true;spendView='main';spendDay=null;spendWeek=0;spendGrid=true;try{history.pushState({l:'sp'},'')}catch{}render();window.scrollTo(0,0);setTimeout(()=>{const el=document.querySelector('.sp-add');if(el)el.scrollIntoView({block:'center'});},60);}
function updateFabs(key){
 let f=document.querySelector('#fabs');
 if(!f){f=document.createElement('div');f.id='fabs';f.innerHTML='<button type="button" class="fab fab-sp" id="fabSp"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg><i>🍃</i></button><button type="button" class="fab fab-add" id="fabAdd"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg><i>🧾</i></button>';document.body.appendChild(f);
  f.querySelector('#fabSp').onclick=()=>openSpendAdd();f.querySelector('#fabAdd').onclick=()=>openModal({type:'addchoice'});}
 f.querySelector('#fabSp').setAttribute('aria-label',t("Add today's expense",'أضف مصروف اليوم'));f.querySelector('#fabAdd').setAttribute('aria-label',t('Add bill, installment, subscription…','إضافة فاتورة أو قسط أو اشتراك…'));
 const on=key==='h'||key.startsWith('sec:');f.style.display=on?'flex':'none';document.body.classList.toggle('fab-on',on);
}
function renderCore(){
 if(vaultOpen){renderVault();return;}
 if(assetsOpen){renderAssets();return;}
 if(spendOpen){renderSpend();return;}
 if(settingsOpen){renderSettings();return;}
 if(sectionOpen){renderSection();return;}
 if(planOpen){renderPlan();return;}
 const total=totalTransfer(), ar=state.language==='ar'; document.documentElement.lang=ar?'ar':'en';document.documentElement.dir=ar?'rtl':'ltr';
 const billRows=state.bills.map(b=>ovRow({kind:'bill',id:b.id,icon:categories[b.category]||'📄',name:esc(b.name),sub:`${money(billInstallment(b))} · ${frequencyLabel(billFreq(b))}${acctTag(b.accountId)}`,amount:billReserveRaw(b),skipped:isSkipped('bill',b.id),unit:t('this month','هذا الشهر')})).join('');
  const installmentRows=state.installments.map(x=>{const rows=installmentSchedule(x),paid=rows.filter(r=>r.paid).length;return ovRow({kind:'installment',id:x.id,icon:'💳',name:esc(x.name),sub:`${money(instAmtApp(x))}${nativeNote(x.amount,x.currency)} · ${paid}/${rows.length} ${t('paid','مدفوعة')}${acctTag(x.accountId)}`,amount:installmentRaw(x),skipped:isSkipped('installment',x.id),done:!installmentRaw(x),unit:t('per month','شهريًا')})}).join('');
  const subRows=(state.subscriptions||[]).map(x=>ovRow({kind:'subscription',id:x.id,icon:subIcon(x.category),name:esc(x.name),sub:`${subNative(x)}${cardName(x.cardId)?` · 💳 ${esc(cardName(x.cardId))}`:''}${acctTag(x.accountId)}`,amount:subscriptionRaw(x),skipped:isSkipped('subscription',x.id),unit:t('per month','شهريًا')})).join('');
  const debtRows=(state.debts||[]).map(x=>{const rows=debtSchedule(x),paid=rows.filter(r=>r.paid).length;return ovRow({kind:'debt',id:x.id,icon:'🤝',name:esc(x.name),sub:`${x.who?esc(x.who)+' · ':''}${debtFreqLabel(Number(x.freq)||0)} · ${paid}/${rows.length} ${t('paid','مدفوعة')}${acctTag(x.accountId)}`,amount:debtReserveAt(x,0),skipped:isSkipped('debt',x.id),done:!rows.some(r=>!r.paid),unit:t('saving this month','ادخار هذا الشهر')})}).join('');
  const savingRows=[['emergency','🛟',t('Emergency savings','مدخرات الطوارئ'),emergencyRaw(),state.emergencyAccountId],['extra','🎯',t('Extra savings','ادخار إضافي'),extraRaw(),state.extraAccountId]].filter(r=>r[3]>0).map(r=>ovRow({kind:r[0],id:0,icon:r[1],name:r[2],sub:acctName(r[4])?`🏦 ${esc(acctName(r[4]))}`:'',amount:r[3],skipped:isSkipped(r[0],0),unit:t('per month','شهريًا')})).join('');
  const HC={greet:`${greetHtml()}`,hero:isFree()?`<section class="hero hero-free">${heroSyncHtml()}</section>`:`<section class="hero"><div class="eyebrow">${ar?`تحويل شهر ${monthName()}`:`${monthName().toUpperCase()} TRANSFER`}</div><div class="hero-amount">${money(transferredNow()?0:Math.max(0,planTotal(todayISO().slice(0,7),total)-partialDoneFor(todayISO().slice(0,7))))}</div>${!transferredNow()&&partialDoneFor(todayISO().slice(0,7))>0?`<div class="hero-partnote">💰 ${t('Transferred so far','تم تحويل')} ${money(partialDoneFor(todayISO().slice(0,7)))} ${t('of','من')} ${money(planTotal(todayISO().slice(0,7),total))}</div>`:''}${transferredNow()?(()=>{const mk0=todayISO().slice(0,7),h=state.history.filter(x=>!x.type&&!x.partial&&x.monthKey===mk0).pop();return `<div class="hero-done"><span class="hd-emo">🎉</span><b>${t('Good job!','أحسنت!')} ${t('Transfer completed','تم التحويل')}</b><small>${t('You transferred','لقد حوّلت')} ${money((h?h.total:0)+partialDoneFor(mk0))}</small></div>`;})():''}<p>${transferredNow()?'':t('Transfer this amount to your separate account every payday.','حوّل هذا المبلغ إلى حسابك المنفصل في يوم الراتب.')}</p>${tightHtml()}<div class="hero-actions"><button class="primary" id="recordTransfer">${t('Record transfer','تسجيل التحويل')}</button>${transferredNow()?'':`<button class="hero-part" id="partTransfer" aria-label="${t('Partial transfer','تحويل جزئي')}" title="${t('Partial transfer','تحويل جزئي')}">${t('Partial transfer','تحويل جزئي')}</button>`}<label class="date-pick" aria-label="${t('Transfer date','تاريخ التحويل')}"><span>📅</span><input type="date" id="transferDate" value="${esc(transferDateValue)}"></label></div>${heroSyncHtml()}</section>`,sum:isFree()?freeCardHtml():`<section class="sum-card" id="openIncome" role="button" tabindex="0"><button class="eye-btn" id="toggleHide" aria-label="${state.hideAmounts?t('Show amounts','إظهار المبالغ'):t('Hide amounts','إخفاء المبالغ')}">${state.hideAmounts?eyeOffSvg:eyeSvg}</button><div class="sc-spend" id="openSpend" role="button" tabindex="0"><span class="sc-k">${t('Available to spend','المتاح للصرف')}</span><strong class="sc-big ${spendable()<0?'negative':'positive'}">${moneyH(spendable())}</strong><small class="sc-s">${t('After all allocations','بعد جميع المخصصات')}</small><em class="sc-go">🍃 ${t('Daily spending','المصروف اليومي')} ${ar?'‹':'›'}</em></div><div class="sc-row"><span>${t('Monthly salary','الراتب الشهري')} <i class="metric-pen">${pencilSvg}</i></span><b>${moneyH(state.salary)}</b></div><small class="sc-s">${extraIncomeTotal()>0?`＋ ${moneyH(extraIncomeTotal())} ${t('extra this month','إضافي هذا الشهر')}`:t('Tap to edit or add extra income','اضغط للتعديل أو إضافة دخل إضافي')}</small></section>${spendable()<0?`<div class="warning">${t('Your planned allocations are higher than your salary. Reduce savings or commitments.','المخصصات أعلى من الراتب. قلّل الادخار أو الالتزامات.')}</div>`:''}`,water:`${waterCard()}`,quote:`${state.sideCard==='quote'?'':quoteCard()}`,accounts:isFree()?'':`${accountTotalsPanel()}`,due:`${dueCardHtml()}`,overview:`  <section class="panel overview-panel"><div class="section-head"><div><h2>📋 ${t('Monthly Plan','الخطة الشهرية')}</h2><p>${state.bills.length} ${t('bills','فواتير')} · ${state.installments.length} ${t('installments','أقساط')} · ${(state.subscriptions||[]).length} ${t('subscriptions','اشتراكات')}</p></div><div class="ov-actions"><button class="add" id="overviewAdd">＋ ${t('Add','إضافة')}</button></div></div>
    <div class="ov-month"><span>${monthName()}</span></div>
    <div class="seg-tabs"><button class="${ovTab()==='items'?'on':''}" data-ovtab="items">${t('Items','البنود')}</button><button class="${ovTab()==='commit'?'on':''}" data-ovtab="commit">${t('Commitments','الالتزامات')}</button></div>
    <div id="ovSum" hidden>${line(t('Bills reserve','مخصص الفواتير'),billMonthly(),'Bills')}${line(t('Installments','الأقساط'),installmentMonthly(),'Installments')}${line(t('Subscriptions','الاشتراكات'),subscriptionMonthly(),'Subscriptions')}${debtMonthly()>0?line(t('Debts','الديون'),debtMonthly(),'Debts'):''}${line(t('Emergency fund','صندوق الطوارئ'),emergencyMonthly(),'Emergency')}${line(t('Extra savings','ادخار إضافي'),extraMonthly(),'Extra')}
    <div class="total-line"><span>${t('Total to transfer','إجمالي المبلغ للتحويل')}</span><strong>${money(total)}</strong></div></div>
    <div id="ovCommit" ${ovTab()==='commit'?'':'hidden'}>${commitGrid()}<div class="total-line"><span>${t('Total to transfer','إجمالي المبلغ للتحويل')}</span><strong>${money(total)}</strong></div></div>
    <div id="overviewBills" ${ovTab()==='items'?'':'hidden'}>${billRows?`<div class="ov-sub">${t('Bills','الفواتير')} · ${t('saving this month','ادخار هذا الشهر')}: ${money(billMonthly())}</div>${billRows}`:''}${installmentRows?`<div class="ov-sub">${t('Installments','الأقساط')} · ${t('monthly','شهريًا')}: ${money(installmentMonthly())}</div>${installmentRows}`:''}${subRows?`<div class="ov-sub">${t('Subscriptions','الاشتراكات')} · ${t('monthly','شهريًا')}: ${money(subscriptionMonthly())}</div>${subRows}`:''}${debtRows?`<div class="ov-sub">${t('Debts','الديون')} · ${t('monthly','شهريًا')}: ${money(debtMonthly())}</div>${debtRows}`:''}${savingRows?`<div class="ov-sub">${t('Savings','الادخار')} · ${t('monthly','شهريًا')}: ${money(emergencyMonthly()+extraMonthly())}</div>${savingRows}`:''}${(billRows||installmentRows||subRows||debtRows||savingRows)?`<div class="total-line"><span>${t('Total monthly transfer','إجمالي التحويل الشهري')}</span><strong>${money(totalTransfer())}</strong></div><div class="total-line"><span>${t('Available to spend','المتاح للصرف')}</span><strong>${money(spendable())}</strong></div>`:`<p class="empty">${t('Nothing added yet.','لم تتم إضافة شيء بعد.')}</p>`}</div>
    <button class="plan-open-btn" id="openPlan">📅 ${t('See the next 12 months','عرض الأشهر الـ 12 القادمة')} ›</button>
    <div class="share-row"><button class="share-btn wa" id="shareWhatsApp">${waSvg}<span>${t('WhatsApp','واتساب')}</span></button><button class="share-btn pdf" id="sharePdf">${pdfSvg}<span>${t('PDF','PDF')}</span></button></div>
  </section>`,commit:'',history:`${historyCard()}`};
 document.querySelector('#app').innerHTML=`
 <header class="top main-top art ${ar?'art-ar':''}"><div class="tree-art" role="img" aria-label="Bostan Orchard" style="background-image:url(${treeUrl})"></div><div class="brand-center">${ar?`<div class="ar-title">بستـان</div><div class="ar-en">BOSTAN</div><div class="orn"><i></i><b></b><i></i></div><div class="ar-banner">مدير الأموال</div>`:`<div class="brand-img" role="img" aria-label="Bostan Orchard Money Manager" style="background-image:url(${brandUrl})"></div>`}<p>${t('Small steps today, big changes tomorrow.','خطوات صغيرة اليوم، تغيير كبير غدًا')}</p></div><div class="top-tools"><button class="icon-btn" id="openSettings" aria-label="${t('Settings','الإعدادات')}">${gearSvg}<span>${t('Settings','الإعدادات')}</span></button><button class="icon-btn vault-btn" id="openVault" aria-label="${t('Vault','الخزنة')}">${vaultIconSvg}</button><button class="icon-btn vault-btn" id="openAssets" aria-label="${t('Assets','الأصول')}">${assetsIconSvg}</button><button class="lang-toggle" id="languageToggle">${ar?'English':'العربية'}</button><select id="currency" aria-label="Currency"><option ${state.currency==='SAR'?'selected':''}>SAR</option><option ${state.currency==='KWD'?'selected':''}>KWD</option><option ${state.currency==='OMR'?'selected':''}>OMR</option><option ${state.currency==='EGP'?'selected':''}>EGP</option><option ${state.currency==='USD'?'selected':''}>USD</option></select></div>${svcNav('home')}</header>
 <main>
  ${homeOrder().map(k=>HC[k]||'').join('')}
  <section class="footer-actions"><button class="to-top" id="toTop" aria-label="${t('Back to top','للأعلى')}">↑ ${t('Back to top','للأعلى')}</button><p>${t('Your information is saved locally on this device. No bank connection or automatic transfer is made.','تُحفظ بياناتك على هذا الجهاز. لا يوجد اتصال بنكي أو تحويل تلقائي.')}</p></section>
 </main>`; bind();
}
const pencilSvg='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
function billPlanNote(b){const next=billNext(b);if(!next||!(num(b.annual)>0))return '';const n=Math.max(1,monthsUntil(next.date)),left=Math.max(0,next.amount-billSavedBase(b));return `${t('Next payment','الدفعة التالية')}: <b>${money(next.amount)}</b> · ${esc(next.date)} · ${t('ready in','جاهزة خلال')} ${n} ${n===1?t('month','شهر'):t('months','أشهر')}${left<=0?` · ✓ ${t('fully saved','مدخرة بالكامل')}`:''}`;}
function billHint(b){return `${t('Each payment','كل دفعة')}: <b>${money(billInstallment(b))}</b> · ${frequencyLabel(billFreq(b))} (${billCount(b)}× ${t('per year','في السنة')}) · ${t('Save this month','ادخر هذا الشهر')}: <b>${money(billReserveRaw(b))}</b>${billPlanNote(b)?`<br>${billPlanNote(b)}`:''}`;}
const expandedSchedules=new Set();
const eyeSvg='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const eyeOffSvg='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 4.4-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
const waSvg='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.3z"/><path d="M9 8.6c.2-.5.7-.4 1-.2l.9 1.7c.1.3 0 .5-.2.7l-.5.6c.6 1.2 1.6 2.1 2.8 2.7l.7-.6c.2-.2.5-.2.7-.1l1.6.9c.3.2.3.7 0 1-.7.8-1.7 1.1-2.7.7-2.4-.9-4.2-2.7-5-5-.2-.9 0-1.7.7-2.4z" fill="currentColor" stroke="none"/></svg>';
const pdfSvg='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2.5h8l5 5V21a.5.5 0 0 1-.5.5h-12A.5.5 0 0 1 6 21z"/><path d="M14 2.5v5h5"/><path d="M9 14.5h6M9 17.5h4"/></svg>';
const chevronSvg='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
function scheduleRowHtml(r,id){return `<label class="schedule-row ${r.paid?'is-paid':''}"><span class="sch-date">${esc(r.date)}<small>${r.paid?t('Paid','تم السداد'):t('Due','مستحقة')}</small>${id==null?'':r.paid?paidNote(id,r.date):overdueNote(r.date)}</span><b>${money(r.amount)}</b><span class="switch"><input type="checkbox" data-paid-toggle="${esc(r.date)}" ${r.paid?'checked':''} aria-label="${t('Paid','تم السداد')} ${esc(r.date)}"><i></i></span></label>`;}
function scheduleBlock(id,rows){
 if(!rows.length)return '';
 const open=expandedSchedules.has(id),next=rows.find(r=>!r.paid),shown=open?rows:[next||rows[rows.length-1]];
 return `<div class="schedule">${shown.map(r=>scheduleRowHtml(r,id)).join('')}</div>${rows.length>1?`<button class="expand-btn ${open?'open':''}" data-expand="${id}" aria-expanded="${open}" aria-label="${open?t('Hide other payments','إخفاء باقي الدفعات'):t('Show all payments','عرض كل الدفعات')}">${chevronSvg}</button>`:''}`;
}
function wireExpand(el,id){const b=el.querySelector('[data-expand]');if(b)b.onclick=()=>{if(expandedSchedules.has(id))expandedSchedules.delete(id);else expandedSchedules.add(id);const y=window.scrollY;render();window.scrollTo(0,y);};}
function addInstallment(){const id=state.nextId++;state.installments.unshift({id,name:t('New installment','قسط جديد'),amount:0,currency:'SAR',accountId:null,months:12,firstDueDate:todayISO(),every:'month',paid:{},part:{}});uiSet('fold:installments',true);uiSet('list:installments',true);editingBills.add(id);save();render();focusNew(id);}
function rowMenuHtml(key,kind,id,skipped,canSkip){
 const open=openRowMenu===key;
 return `<span class="row-menu-wrap"><button class="row-kebab" data-rowmenu="${key}" aria-label="${t('Options','خيارات')}" aria-expanded="${open}"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg></button>${open?`<div class="row-menu" role="menu">${canSkip?`<button data-rowaction="skip" data-kind="${kind}" data-id="${id}">${skipped?t('Pay this month','ادفع هذا الشهر'):t('Skip this month','تخطَّ هذا الشهر')}</button>`:''}<button data-rowaction="edit" data-kind="${kind}" data-id="${id}">${t('Edit','تعديل')}</button></div>`:''}</span>`;
}
function ovRow(o){
 const key=o.kind+':'+o.id;
 return `<div class="overview-row ${o.skipped?'is-skipped':''}"><span class="bill-ident"><i>${o.icon}</i><span class="ov-name">${o.name}<small>${o.sub}</small></span></span><span class="ov-save">${o.skipped?`<b><s>${money(o.amount)}</s></b><small>${t('skipped','متخطى')}</small>`:`<b>${o.done?t('Completed','مكتمل'):money(o.amount)}</b>${o.done?'':`<small>${o.unit}</small>`}`}</span>${rowMenuHtml(key,o.kind,o.id,o.skipped,!o.done)}</div>`;
}
function editRow(kind,id){
 const map={bill:'bills',installment:'installments',subscription:'subs',debt:'debts'};
 if(map[kind]){const k=map[kind];uiSet('fold:'+k,true);uiSet('list:'+k,true);editingBills.add(id);openSection(k);focusNew(id);return;}
 openSection(kind);
}
function focusNew(id){setTimeout(()=>{const el=document.querySelector(`.entry[data-id="${id}"]`);if(el)el.scrollIntoView({behavior:'smooth',block:'center'});},60);}
function billCard(b){
 return editingBills.has(b.id)?billEditCard(b):billViewCard(b);
}
function billViewCard(b){
 const rows=billSchedule(b),next=billNext(b),paidCount=rows.filter(r=>r.paid).length;
 return `<div class="entry bill-view" data-id="${b.id}" data-type="bill-view">
  <div class="bill-view-head"><span class="bill-icon">${categories[b.category]||'📄'}</span><div class="bill-view-title"><strong>${esc(b.name)}</strong><small>${categoryLabel(b.category)} · ${frequencyLabel(billFreq(b))}${acctTag(b.accountId)}</small></div><button class="edit-pencil" data-edit="${b.id}" aria-label="${t('Edit bill','تعديل الفاتورة')}">${pencilSvg}</button></div>
  <div class="bill-stats"><div><small>${t('Yearly total','الإجمالي السنوي')}</small><b>${money(billAnnualApp(b))}</b>${nativeNote(b.annual,b.currency)}</div><div><small>${t('Each payment','كل دفعة')}</small><b>${money(billInstallment(b))}</b></div><div class="save-stat"><small>${t('Save this month','ادخر هذا الشهر')}</small><b>${money(billReserveRaw(b))}</b></div></div>
  ${isSkipped('bill',b.id)?`<div class="skip-note">⏸ ${t('Skipped this month - not counted in the transfer','متخطاة هذا الشهر - غير محسوبة في التحويل')}</div>`:''}${billPlanNote(b)?`<div class="hint plan-note">${billPlanNote(b)}</div>`:''}<div class="schedule-title"><strong>${t('Payment schedule','جدول السداد')}</strong><small>${paidCount}/${rows.length} ${t('paid','مدفوعة')}${next?` · ${t('Next','التالية')}: ${esc(next.date)}`:` · ✓ ${t('All paid','تم سداد الكل')}`}</small></div>
  ${scheduleBlock(b.id,rows)}
 </div>`;
}
function billEditCard(b){
 const freq=billFreq(b),std=[1,3,6,12].includes(freq);
 return `<div class="entry" data-id="${b.id}" data-type="bill">
  <div class="entry-title"><span class="bill-icon">${categories[b.category]||'📄'}</span><input class="name" aria-label="${t('Bill name','اسم الفاتورة')}" value="${esc(b.name)}"><button class="remove" data-remove="bill" data-id="${b.id}" aria-label="${t('Remove bill','حذف الفاتورة')}">×</button></div>
  <label>${t('Bill category','تصنيف الفاتورة')}<select class="category">${Object.keys(categories).map(c=>`<option value="${c}" ${b.category===c?'selected':''}>${categories[c]} ${categoryLabel(c)}</option>`).join('')}</select></label>
  <div class="two"><label>${t('Total for the whole year','الإجمالي لمدة سنة كاملة')}<input class="annual" type="number" inputmode="decimal" min="0" step="0.01" value="${b.annual}"></label><label>${t('Currency','العملة')}${curSelect('bcur',b.currency)}</label></div><div class="hint rate-row"><span>${billCur(b)!==state.currency?`${t('Converted','بعد التحويل')}: <b>${money(billAnnualApp(b))}</b> (1 ${esc(billCur(b))} = ${fxConvert(1,billCur(b),state.currency).toFixed(4)} ${state.currency}) · `:''}${fxInfo()}</span>${rateBtn()}</div>
  <div class="two"><label>${t('Pay it every','أدفعها كل')}<select class="frequency"><option value="1" ${freq===1?'selected':''}>${t('Month','شهر')}</option><option value="3" ${freq===3?'selected':''}>${t('3 months','3 أشهر')}</option><option value="6" ${freq===6?'selected':''}>${t('6 months','6 أشهر')}</option><option value="12" ${freq===12?'selected':''}>${t('Year','سنة')}</option><option value="custom" ${!std?'selected':''}>${t('Custom','مخصص')}</option></select></label><label class="custom-wrap" style="${std?'display:none':''}">${t('Custom months','عدد الأشهر المخصص')}<input class="custom-frequency" type="number" min="1" step="1" value="${freq}"></label></div>
  <label>${t('First payment date','تاريخ أول دفعة')}<input class="due-date" type="date" value="${esc(b.firstDueDate)}"></label>
  <label>${t('Already saved for this bill','المبلغ المدخر لهذه الفاتورة')} (${state.currency})<input class="bill-balance" type="number" inputmode="decimal" min="0" step="0.01" value="${b.balance}"></label>
  <div class="hint bill-hint">${billHint(b)}</div>${accountPicker(b.accountId,'data-acct-pick')}
  <button class="save-bill" data-save-bill="${b.id}">💾 ${t('Save bill','حفظ الفاتورة')}</button>
 </div>`;
}
function paymentsBody(){
 const list=(state.paymentLog||[]).slice().reverse().filter(x=>historyFilter==='all'||x.kind===historyFilter);
 const total=list.reduce((a,x)=>a+num(x.amount),0);
 const pill=(k,label)=>`<button class="pill ${historyFilter===k?'active':''}" data-hfilter="${k}">${label}</button>`;
 return `${listToggle('payments',(state.paymentLog||[]).length,false)}<div ${listOpen('payments',false)?'':'hidden'}><div class="pill-row">${pill('all',t('All','الكل'))}${pill('bill',t('Bills','الفواتير'))}${pill('installment',t('Installments','الأقساط'))}${pill('subscription',t('Subscriptions','الاشتراكات'))}</div>${list.length?`<div class="history">${histSorted(list.slice(0,100)).map(x=>x==='SEP'?'<div class="hist-sep"></div>':`<div class="history-row"><span>${kindIcon(x.kind)} ${esc(x.name)}<small>${kindLabel(x.kind)} · ${t('due','الاستحقاق')} ${esc(x.dueDate)} · ${t('paid on','دُفعت في')} ${esc(x.paidOn)}</small></span><b>${money(x.amount)}</b></div>`).join('')}</div><div class="hint">${t('Total paid','إجمالي المدفوع')}: <b>${money(total)}</b></div>`:`<p class="empty">${t('No payments recorded yet.','لا توجد مدفوعات مسجلة بعد.')}</p>`}</div>`;
}
function histSorted(list){const mk=todayISO().slice(0,7),cu=list.filter(x=>String(x.dueDate).slice(0,7)===mk),rest=list.filter(x=>String(x.dueDate).slice(0,7)!==mk);return cu.length&&rest.length?[...cu,'SEP',...rest]:[...cu,...rest];}
function historyCard(){
 const tab=uiGet('histab','transfers'),nT=state.history.length,nP=(state.paymentLog||[]).length;
 return `<section class="panel"><div class="section-head"><div><h2>🧾 ${t('History','السجل')}</h2><p>${t('Transfers you confirm and bills or installments you mark as paid.','التحويلات التي تؤكدها والفواتير أو الأقساط التي تحددها كمدفوعة.')}</p></div></div><div class="seg-tabs"><button class="${tab==='transfers'?'on':''}" data-histab="transfers">${t('Transfers','التحويلات')} (${nT})</button><button class="${tab==='payments'?'on':''}" data-histab="payments">${t('Payments','المدفوعات')} (${nP})</button></div>${tab==='transfers'?historyBody():paymentsBody()}</section>`;
}
function installmentCard(x){return editingBills.has(x.id)?installmentEditCard(x):installmentViewCard(x);}
function installmentHint(x){const n=Math.max(0,Math.floor(num(x.months)));return `${t('Total','الإجمالي')}: <b>${money(instAmtApp(x)*n)}</b>${nativeNote(num(x.amount)*n,x.currency)} · ${n} ${instEvery(x)==='month'?t('monthly payments','دفعات شهرية'):t('payments','دفعات')}`;}
function installmentViewCard(x){
 const rows=installmentSchedule(x),next=rows.find(r=>!r.paid),paidCount=rows.filter(r=>r.paid).length,remaining=rows.filter(r=>!r.paid).reduce((a,r)=>a+Math.max(0,r.amount-r.part),0);
 return `<div class="entry bill-view" data-id="${x.id}" data-type="installment-view">
  <div class="bill-view-head"><span class="bill-icon">💳</span><div class="bill-view-title"><strong>${esc(x.name)}</strong><small>${instKindLabel(x)} · ${rows.length} ${t('payments','دفعات')}${acctTag(x.accountId)}</small></div><button class="edit-pencil" data-edit="${x.id}" aria-label="${t('Edit installment','تعديل القسط')}">${pencilSvg}</button></div>
  <div class="bill-stats"><div><small>${instPayLabel(x)}</small><b>${money(instAmtApp(x))}</b>${nativeNote(x.amount,x.currency)}</div><div><small>${t('Total','الإجمالي')}</small><b>${money(instAmtApp(x)*rows.length)}</b></div><div class="save-stat"><small>${t('Remaining','المتبقي')}</small><b>${money(remaining)}</b></div></div>
  ${isSkipped('installment',x.id)?`<div class="skip-note">⏸ ${t('Skipped this month - not counted in the transfer','متخطى هذا الشهر - غير محسوب في التحويل')}</div>`:''}<div class="schedule-title"><strong>${t('Payment schedule','جدول السداد')}</strong><small>${paidCount}/${rows.length} ${t('paid','مدفوعة')}${next?` · ${t('Next','التالية')}: ${esc(next.date)}`:rows.length?` · ✓ ${t('Completed','مكتمل')}`:''}</small></div>
  ${scheduleBlock(x.id,rows)}
 </div>`;
}
function installmentEditCard(x){
 return `<div class="entry" data-id="${x.id}" data-type="installment">
  <div class="entry-title"><span class="bill-icon">💳</span><input class="name" aria-label="${t('Installment name','اسم القسط')}" value="${esc(x.name)}"><button class="remove" data-remove="installment" data-id="${x.id}" aria-label="${t('Remove installment','حذف القسط')}">×</button></div>
  <div class="two"><label>${instPayLabel(x)}<input class="amount" type="number" inputmode="decimal" min="0" step="0.01" value="${x.amount}"></label><label>${instEvery(x)==='month'?t('Number of months','عدد الأشهر'):t('Number of payments','عدد الدفعات')}<input class="months" type="number" inputmode="numeric" min="1" step="1" value="${x.months}"></label></div>
  <label class="every-chk" style="display:flex;align-items:center;gap:10px;flex-direction:row"><input type="checkbox" class="everyon" style="width:22px;height:22px;flex:none" ${instEvery(x)!=='month'?'checked':''}> <span>${t('Pay by week (not monthly)','الدفع بالأسبوع (وليس شهريًا)')}</span></label>${instEvery(x)!=='month'?`<label>${t('Repeats','التكرار')}<select class="every"><option value="week" ${instEvery(x)==='week'?'selected':''}>${t('Every week','كل أسبوع')}</option><option value="fortnight" ${instEvery(x)==='fortnight'?'selected':''}>${t('Every 2 weeks','كل أسبوعين')}</option></select></label>`:''}
  <label>${t('Currency','العملة')}${curSelect('icur',x.currency)}</label><div class="hint rate-row"><span>${instCur(x)!==state.currency?`${t('Converted','بعد التحويل')}: <b>${money(instAmtApp(x))}</b> (1 ${esc(instCur(x))} = ${fxConvert(1,instCur(x),state.currency).toFixed(4)} ${state.currency}) · `:''}${fxInfo()}</span>${rateBtn()}</div>
  <label>${t('First payment date','تاريخ أول دفعة')}<input class="due-date" type="date" value="${esc(x.firstDueDate)}"></label>
  <div class="hint inst-hint">${installmentHint(x)}</div>${accountPicker(x.accountId,'data-acct-pick')}
  <button class="save-bill" data-save-installment="${x.id}">💾 ${t('Save installment','حفظ القسط')}</button>
 </div>`;
}
const subNative=x=>`${hiddenNow()?'•••':Number(num(x.amount)).toLocaleString('en-US',{maximumFractionDigits:0})} ${x.currency||'SAR'} · ${x.period==='yearly'?t('yearly','سنوي')+(x.renewMonth?' ('+monthShort(x.renewMonth)+')':''):t('monthly','شهري')}`;
function fxInfo(){const f=state.fx||{};return f.updatedAt?`${t('Rates updated','تم تحديث الأسعار')}: ${new Date(f.updatedAt).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'})}`:t('Using approximate rates until updated','أسعار تقريبية حتى يتم التحديث');}
function subViewCard(x){
 const need=x.currency!==state.currency;
 return `<div class="entry bill-view sub-entry" data-id="${x.id}" data-type="sub-view"><div class="bill-view-head"><span class="bill-icon">${subIcon(x.category)}</span><div class="bill-view-title"><strong>${esc(x.name)}</strong><small>${subCategoryLabel(x.category)} · ${subNative(x)}${cardName(x.cardId)?` · 💳 ${esc(cardName(x.cardId))}`:''}${acctTag(x.accountId)}</small></div><button class="edit-pencil" data-edit="${x.id}" aria-label="${t('Edit subscription','تعديل الاشتراك')}">${pencilSvg}</button></div><div class="bill-stats sub-stats"><div><small>${t('Per month','شهريًا')}</small><b>${money(subMonthlyIn(x,state.currency))}</b></div><div><small>${t('Per year','سنويًا')}</small><b>${money(subMonthlyIn(x,state.currency)*12)}</b></div>${need?`<div><small>${t('Converted from','محوّل من')}</small><b>${esc(x.currency)}</b></div>`:''}</div>${isSkipped('subscription',x.id)?`<div class="skip-note">⏸ ${t('Skipped this month - not counted in the transfer','متخطى هذا الشهر - غير محسوب في التحويل')}</div>`:''}</div>`;
}
function subEditCard(x){
 return `<div class="entry" data-id="${x.id}" data-type="sub"><div class="entry-title"><span class="bill-icon">${subIcon(x.category)}</span><input class="name" aria-label="${t('Subscription name','اسم الاشتراك')}" value="${esc(x.name)}"><button class="remove" data-remove-sub="${x.id}" aria-label="${t('Remove subscription','حذف الاشتراك')}">×</button></div>
 <label>${t('Category','التصنيف')}<select class="category">${Object.keys(subCategories).map(c=>`<option value="${c}" ${x.category===c?'selected':''}>${subCategories[c]} ${subCategoryLabel(c)}</option>`).join('')}</select></label>
 <div class="two"><label>${t('Price','السعر')}<input class="amount" type="number" inputmode="decimal" min="0" step="0.01" value="${x.amount}"></label><label>${t('Currency','العملة')}<select class="currency">${subCurrencies.map(c=>`<option ${x.currency===c?'selected':''}>${c}</option>`).join('')}</select></label></div>
 <label>${t('Billed','يُدفع')}<select class="period"><option value="monthly" ${x.period!=='yearly'?'selected':''}>${t('Every month','كل شهر')}</option><option value="yearly" ${x.period==='yearly'?'selected':''}>${t('Every year','كل سنة')}</option></select></label>
 ${x.period==='yearly'?`<label>${t('Payment month (every year)','شهر الدفع (كل سنة)')}<select class="renew"><option value="0" ${x.renewMonth?'':'selected'}>—</option>${renewOpts(x.renewMonth)}</select></label>`:''}
 <div class="hint sub-hint rate-row"><span>${t('Save this month','ادخار هذا الشهر')}: <b>${money(subReserveAt(x,0))}</b>${x.currency!==state.currency?` (1 ${esc(x.currency)} = ${fxConvert(1,x.currency,state.currency).toFixed(4)} ${state.currency})`:''}</span>${rateBtn()}</div>
 ${(state.cards||[]).length?`<div class="acct-pick"><small>${t('Paid with card','مدفوع ببطاقة')}</small><div class="chips">${state.cards.map(c=>`<button type="button" class="chip ${c.id===x.cardId?'on':''}" data-card-pick="${c.id}" aria-pressed="${c.id===x.cardId}">💳 ${esc(c.name)}</button>`).join('')}</div></div>`:`<div class="hint">${t('Add your cards above (My payment cards) to choose one here.','أضف بطاقاتك أعلاه (بطاقاتي) لاختيار واحدة هنا.')}</div>`}
 ${accountPicker(x.accountId,'data-acct-pick')}
 <button class="save-bill" data-save-sub="${x.id}">💾 ${t('Save subscription','حفظ الاشتراك')}</button></div>`;
}
function debtViewCard(d){
 const rows=debtSchedule(d),next=rows.find(r=>!r.paid),paidN=rows.filter(r=>r.paid).length,rem=rows.filter(r=>!r.paid).reduce((a,r)=>a+Math.max(0,r.amount-partSum(d,r.date)),0);
 return `<div class="entry bill-view debt-entry" data-id="${d.id}" data-type="debt-view"><div class="bill-view-head"><span class="bill-icon">🤝</span><div class="bill-view-title"><strong>${esc(d.name)}</strong><small>${d.who?`${t('To','إلى')} ${esc(d.who)} · `:''}${money(debtAmtApp(d))}${nativeNote(d.amount,d.currency)} · ${debtFreqLabel(Number(d.freq)||0)}${acctTag(d.accountId)}</small></div><button class="edit-pencil" data-edit="${d.id}" aria-label="${t('Edit debt','تعديل الدين')}">${pencilSvg}</button></div><div class="bill-stats"><div><small>${t('Remaining','المتبقي')}</small><b>${money(rem)}</b></div><div><small>${t('Payments','الدفعات')}</small><b>${paidN}/${rows.length}</b></div><div><small>${t('Save this month','ادخر هذا الشهر')}</small><b>${money(debtReserveAt(d,0))}</b></div></div>${next?'':`<div class="skip-note">✓ ${t('Fully paid','تم السداد بالكامل')}</div>`}${(next||paidN)?`<div class="schedule">${next?scheduleRowHtml(next,d.id).replace('data-paid-toggle','data-debt-pay'):''}${rows.filter(r=>r.paid).map(r=>scheduleRowHtml(r,d.id).replace('data-paid-toggle','data-debt-pay')).join('')}</div>${paidN?`<div class="hint">↩ ${t('Paid by mistake? Turn the switch off to undo the payment.','دفعت بالخطأ؟ أوقف المفتاح لإلغاء الدفعة.')}</div>`:''}`:''}${isSkipped('debt',d.id)?`<div class="skip-note">⏸ ${t('Skipped this month - not counted in the transfer','متخطى هذا الشهر - غير محسوب في التحويل')}</div>`:''}</div>`;
}
function debtEditCard(d){
 const f=Number(d.freq)||0,n=debtCount(d),am=debtNative(d),setSum=d.adjust?am.reduce((a,v)=>a+v,0):num(d.amount);
 return `<div class="entry" data-id="${d.id}" data-type="debt"><div class="entry-title"><span class="bill-icon">🤝</span><input class="name" aria-label="${t('Debt name','اسم الدين')}" value="${esc(d.name)}"><button class="remove" data-remove-debt="${d.id}" aria-label="${t('Remove debt','حذف الدين')}">×</button></div>
 <label>${t('Owed to (who)','لمن الدين')}<input class="who" type="text" value="${esc(d.who)}"></label>
 <div class="two"><label>${t('Total amount','إجمالي الدين')}<input class="amount" type="number" inputmode="decimal" min="0" step="0.01" value="${d.amount}"></label><label>${t('Currency','العملة')}<select class="currency">${subCurrencies.map(c=>`<option ${d.currency===c?'selected':''}>${c}</option>`).join('')}</select></label></div>
 <label>${t('How to pay','طريقة السداد')}<select class="ptype"><option value="parts" ${f?'selected':''}>${t('In payments','على دفعات')}</option><option value="once" ${f?'':'selected'}>${t('All at once','دفعة واحدة')}</option></select></label>
 ${f?`<div class="two"><label>${t('Pay over (months)','السداد خلال (أشهر)')}<input class="over" type="number" inputmode="numeric" min="1" step="1" value="${Math.floor(num(d.over))||n*f}"></label><label>${t('Every (months)','كل (أشهر)')}<input class="every" type="number" inputmode="numeric" min="1" step="1" value="${f}"></label></div><div class="hint">${n} ${t('payments','دفعات')} · ${debtFreqLabel(f)}</div>`:''}
 <label>${f?t('First payment date','تاريخ أول دفعة'):t('Payment date (month)','تاريخ السداد (الشهر)')}<input class="due-date" type="date" value="${esc(d.firstDueDate)}"></label>
 ${f?`<label>${t('Payment amounts','مبالغ الدفعات')}<select class="adjust"><option value="0" ${d.adjust?'':'selected'}>${t('Equal payments','دفعات متساوية')}</option><option value="1" ${d.adjust?'selected':''}>${t('Adjustable (set each payment)','قابلة للتعديل (حدد كل دفعة)')}</option></select></label>`:''}
 ${f&&d.adjust?`<div class="adj-list">${am.map((v,k)=>`<label class="adj-row"><span>${k+1}. ${esc(addMonths(d.firstDueDate||todayISO(),k*f))}</span><input class="adj-amt" data-k="${k}" type="number" inputmode="decimal" min="0" step="0.01" value="${Math.round(v*100)/100}"></label>`).join('')}</div><div class="hint ${Math.abs(setSum-num(d.amount))>0.01?'warn-text':''}">${t('Payments total','مجموع الدفعات')}: <b>${setSum.toLocaleString('en-US',{maximumFractionDigits:0})} ${esc(d.currency)}</b> / ${t('Debt','الدين')}: ${num(d.amount)} ${esc(d.currency)}</div>`:''}
 <div class="hint rate-row"><span>${d.adjust&&f?'':`${t('Each payment','كل دفعة')}: <b>${money(debtAmtApp(d)/n)}</b> · `}${t('Save this month','ادخر هذا الشهر')}: <b>${money(debtReserveAt(d,0))}</b></span>${rateBtn()}</div>
 ${accountPicker(d.accountId,'data-debt-acct')}
 <button class="save-bill" data-save-debt="${d.id}">💾 ${t('Save debt','حفظ الدين')}</button></div>`;
}
function debtsPanel(){
 const ds=state.debts||[];
 const addBtn=`<div class="ov-actions sub-add-row"><button class="add" id="addDebt">＋ ${t('Add debt','إضافة دين')}</button></div>`;
 const body=addBtn+(ds.length?`${listToggle('debts',ds.length)}<div ${listOpen('debts')?'':'hidden'}>${ds.map(d=>editingBills.has(d.id)?debtEditCard(d):debtViewCard(d)).join('')}</div><div class="total-line"><span>${t('Remaining debts','إجمالي المتبقي')}</span><strong>${money(ds.reduce((a,d)=>a+debtSchedule(d).filter(r=>!r.paid).reduce((b,r)=>b+r.amount,0),0))}</strong></div>`:`<p class="empty">${t('No debts added yet.','لا توجد ديون مضافة.')}</p>`);
 return foldPanel('debts','🤝',t('Debts','الديون'),money(debtMonthly()),body);
}
function subscriptionsPanel(){
 const subs=state.subscriptions||[],cur=state.currency;
 const catMap={},cardMap={};subs.forEach(x=>{const v=subscriptionReserve(x);catMap[x.category]=(catMap[x.category]||0)+v;const k=x.cardId??'none';cardMap[k]=(cardMap[k]||0)+v;});
 const catChips=Object.keys(catMap).filter(k=>catMap[k]>0).map(k=>`<span class="sub-chip">${subIcon(k)} ${subCategoryLabel(k)} <b>${money(catMap[k])}</b></span>`).join('');
 const cardChips=Object.keys(cardMap).filter(k=>cardMap[k]>0&&(state.cards||[]).length).map(k=>`<span class="sub-chip">💳 ${k==='none'?t('No card','بدون بطاقة'):esc(cardName(Number(k))||'?')} <b>${money(cardMap[k])}</b></span>`).join('');
 const body=`<div class="sub-fx"><span>${fxInfo()}</span><button class="add" id="refreshFx">↻ ${t('Update rates','تحديث الأسعار')}</button></div>
 <details class="adv-settings"><summary>💳 ${t('My payment cards','بطاقاتي')} (${(state.cards||[]).length})</summary><div class="acct-add"><input id="newCardName" type="text" placeholder="${t('Card name, e.g. Visa 1234','اسم البطاقة، مثل: فيزا 1234')}"><button class="add" id="addCard">＋ ${t('Add','إضافة')}</button></div>${(state.cards||[]).map(c=>`<div class="acct-item"><span>💳</span><input class="card-name" data-card="${c.id}" value="${esc(c.name)}" aria-label="${t('Card name','اسم البطاقة')}"><button class="remove" data-remove-card="${c.id}" aria-label="${t('Remove card','حذف البطاقة')}">×</button></div>`).join('')}</details>
 <div class="ov-actions sub-add-row"><button class="add" id="addSub">＋ ${t('Add subscription','إضافة اشتراك')}</button></div>
 ${catChips?`<div class="sub-chips"><small>${t('By category','حسب التصنيف')}</small>${catChips}</div>`:''}${cardChips?`<div class="sub-chips"><small>${t('By card','حسب البطاقة')}</small>${cardChips}</div>`:''}
 ${subs.length?`${listToggle('subs',subs.length)}<div ${listOpen('subs')?'':'hidden'}>${subs.map(x=>editingBills.has(x.id)?subEditCard(x):subViewCard(x)).join('')}</div><div class="total-line"><span>${t('Total subscriptions per month','إجمالي الاشتراكات شهريًا')}</span><strong>${money(subscriptionMonthly())}</strong></div><div class="total-line"><span>${t('Total per year','الإجمالي سنويًا')}</span><strong>${money(subs.reduce((a,x)=>a+subMonthlyIn(x,state.currency)*12,0))}</strong></div>`:`<p class="empty">${t('No subscriptions added yet.','لا توجد اشتراكات بعد.')}</p>`}`;
 return foldPanel('subs','📱',t('Subscriptions','الاشتراكات'),money(subscriptionMonthly()),body);
}
function addSubscription(){const id=state.nextId++;state.subscriptions.unshift({id,name:t('New subscription','اشتراك جديد'),amount:0,currency:state.currency&&subCurrencies.includes(state.currency)?state.currency:'SAR',period:'monthly',renewMonth:new Date().getMonth()+1,category:'streaming',cardId:null,accountId:null});uiSet('fold:subs',true);uiSet('list:subs',true);editingBills.add(id);save();render();focusNew(id);}
let fxBusy=false;
async function refreshFx(manual){
 if(fxBusy)return;fxBusy=true;const btn=document.querySelector('#refreshFx');if(btn&&manual){btn.disabled=true;btn.textContent='…';}
 const get=async url=>{const c=new AbortController(),to=setTimeout(()=>c.abort(),12000);try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw new Error(r.status);return await r.json();}finally{clearTimeout(to);}};
 let rates=null,source='';
 try{const j=await get('https://open.er-api.com/v6/latest/USD');if(j&&j.rates&&j.rates.SAR){rates=j.rates;source='open.er-api.com';}}catch{}
 if(!rates){try{const j=await get('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json');if(j&&j.usd&&j.usd.sar){rates={};Object.keys(FX_FALLBACK).forEach(c=>{const v=j.usd[c.toLowerCase()];if(v)rates[c]=v;});source='currency-api';}}catch{}}
 fxBusy=false;
 if(rates){const keep={};Object.keys(FX_FALLBACK).forEach(c=>{if(Number(rates[c])>0)keep[c]=Number(rates[c]);});state.fx={rates:keep,updatedAt:Date.now(),source};try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}
  const a=document.activeElement;if(manual||!(a&&/INPUT|SELECT|TEXTAREA/.test(a.tagName))){const y=window.scrollY;render();window.scrollTo(0,y);}}
 else if(manual){alert(t('Could not update the rates. Check your internet connection and try again.','تعذّر تحديث الأسعار. تحقق من الاتصال بالإنترنت وأعد المحاولة.'));const b=document.querySelector('#refreshFx');if(b){b.disabled=false;b.innerHTML='↻ '+t('Update rates','تحديث الأسعار');}}
}
let fxLast=0;
async function autoFx(){if(fxBusy||Date.now()-fxLast<60000)return false;fxLast=Date.now();const before=state.fx&&state.fx.updatedAt;try{await refreshFx(false);}catch{}return (state.fx&&state.fx.updatedAt)!==before;}
/* ===== Daily spending (Bostan Garden) ===== */
const SP_CATS=[['coffee','☕','Coffee','قهوة','#b4563a'],['tea','🍵','Tea','شاي','#8aa63a'],['breakfast','🥐','Breakfast','فطور','#f2a33a'],['lunch','🍽️','Lunch','غداء','#e8574f'],['dinner','🍲','Dinner','عشاء','#d9803a'],['restaurant','🍴','Restaurant','مطعم','#d9803a'],['fastfood','🍔','Fast food','وجبات سريعة','#f08a3c'],['pizza','🍕','Pizza','بيتزا','#e8574f'],['bakery','🥖','Bakery','مخبوزات','#d9a066'],['sweets','🍬','Sweets','حلويات','#e56ba0'],['icecream','🍦','Ice cream','آيس كريم','#f5a6c8'],['snacks','🍿','Snacks','سناكس','#f2c94c'],['drinks','🥤','Drinks','مشروبات','#f2c94c'],['juice','🧃','Juice','عصير','#f59e0b'],['water','💧','Water','ماء',''],['fruits','🍎','Fruits','فواكه','#e53935'],['groceries','🛒','Groceries','بقالة','#8bc34a'],['gas','⛽','Gas','بنزين',''],['ride','🚕','Ride','مواصلات',''],['parking','🅿️','Parking','مواقف',''],['carcare','🔧','Car care','سيارة',''],['pharmacy','💊','Pharmacy','صيدلية',''],['doctor','🩺','Doctor','طبيب',''],['personal','🧴','Personal','عناية شخصية',''],['haircut','💈','Haircut','حلاقة',''],['clothes','👕','Clothes','ملابس',''],['shoes','👟','Shoes','أحذية',''],['home','🏠','Home','منزل',''],['phone','📱','Phone / net','اتصالات',''],['gift','🎁','Gift','هدية',''],['charity','🤲','Charity','صدقة',''],['kids','🧸','Kids','أطفال',''],['pets','🐾','Pets','حيوانات',''],['books','📚','Books','كتب',''],['fun','🎬','Fun','ترفيه',''],['travel','✈️','Travel','سفر',''],['other','🧾','Other','أخرى','']];
const spCatsAll=()=>{const cf=state.spend.cats||{},ed=cf.ed||{},ord=cf.order||[];let a=SP_CATS.map(c=>{const e=ed[c[0]];return e?[c[0],e.e||c[1],e.n||c[2],e.n||c[3],c[4]]:c;});if(ord.length){const ix=id=>{const i=ord.indexOf(id);return i<0?999:i;};a=a.map((c,i)=>[c,i]).sort((p,q)=>(ix(p[0][0])-ix(q[0][0]))||(p[1]-q[1])).map(x=>x[0]);}return a;};
const spCatsShown=()=>{const h=(state.spend.cats&&state.spend.cats.hide)||[];return spCatsAll().filter(c=>!h.includes(c[0]));};
const spCat=id=>spCatsAll().find(c=>c[0]===id)||SP_CATS[SP_CATS.length-1];
const spCardOrder=()=>{const d=['add','week','total','hist'],o=(state.spend.cardOrder||[]).filter(k=>d.includes(k));d.forEach(k=>{if(!o.includes(k))o.push(k);});return o;};
const spName=c=>t(c[2],c[3]);
let spendOpen=false,spendView='main',spendSheet=null,spendDay=null,spendWeek=0,spendGrid=false,spendNew=null,spendScroll=0,spToast='',spendDayGrid=false;const spHistOpen=new Set();
const spD=iso=>new Date(iso+'T12:00:00');
const spAdd=(iso,n)=>{const d=spD(iso);d.setDate(d.getDate()+n);return localISO(d);};
const spLoc=()=>state.language==='ar'?'ar-u-ca-gregory-nu-latn':'en-US';
const spFmt=(iso,o)=>spD(iso).toLocaleDateString(spLoc(),o);
const spWeekStart=iso=>spAdd(iso,-((spD(iso).getDay()+1)%7));
const spM=n=>state.hideAmounts?'••••••':`${(Math.round(n*100)/100).toLocaleString('en-US',{maximumFractionDigits:2})} ${state.currency}`;
const spTransfers=()=>(state.history||[]).filter(h=>!h.type&&!h.partial&&h.date).map(h=>h.date).sort();
function spStartFor(iso){const sp=state.spend;if(sp.startMode==='transfer'){const ts=spTransfers().filter(x=>x<=iso);return ts.length?ts[ts.length-1]:iso.slice(0,8)+'01';}
 const d=Math.min(28,Math.max(1,Number(sp.startDay)||1)),[y,m,dd]=iso.split('-').map(Number),p2=n=>String(n).padStart(2,'0');
 if(dd>=d)return `${y}-${p2(m)}-${p2(d)}`;return `${m===1?y-1:y}-${p2(m===1?12:m-1)}-${p2(d)}`;}
function spStats(){const today=todayISO(),start=spStartFor(today),cur=state.spend.entries.filter(e=>e.date>=start&&e.date<=today),total=cur.reduce((a,e)=>a+e.amount,0),base=state.spend.budgetMode==='own'?(Number(state.spend.ownBudget)||0):state.spend.budgetMode==='salary'?incomeTotal():spendable(),added=(state.spend.topups||[]).filter(x=>x.date>=start&&x.date<=today).reduce((a,x)=>a+x.amount,0),budget=base+added,days=Math.max(1,Math.round((spD(today)-spD(start))/864e5)+1);return {today,start,cur,total,budget,base,added,left:budget-total,days,avg:total/days};}
const SP_BR=[
 {p:[[100,152],[91,132],[70,124],[46,98]],w:[6.5,2.2],o:0},
 {p:[[100,148],[111,130],[134,120],[158,92]],w:[6.5,2.2],o:0},
 {p:[[100,142],[98,114],[105,88],[98,48]],w:[6,2],o:0},
 {p:[[66,118],[55,126],[42,125],[28,117]],w:[3.2,1.3],o:.25},
 {p:[[58,106],[50,92],[54,76],[42,60]],w:[3.2,1.2],o:.25},
 {p:[[130,121],[142,128],[157,127],[172,118]],w:[3.2,1.3],o:.25},
 {p:[[141,105],[148,91],[144,77],[156,62]],w:[3.2,1.2],o:.25},
 {p:[[102,98],[116,88],[124,74],[136,62]],w:[3,1.2],o:.2},
 {p:[[100,82],[88,74],[80,60],[70,50]],w:[3,1.2],o:.2},
 {p:[[98,60],[108,52],[112,40],[110,28]],w:[2.4,1],o:.3}
];
const spBez=(P,t)=>{const u=1-t;return [0,1].map(k=>u*u*u*P[0][k]+3*u*u*t*P[1][k]+3*u*t*t*P[2][k]+t*t*t*P[3][k]);};
const spSub=(P,a,b)=>{const q=(t)=>spBez(P,t),d=(t)=>{const u=1-t;return [0,1].map(k=>3*u*u*(P[1][k]-P[0][k])+6*u*t*(P[2][k]-P[1][k])+3*t*t*(P[3][k]-P[2][k]));};const A=q(a),B=q(b),dA=d(a),dB=d(b),s=(b-a)/3;return [A,[A[0]+dA[0]*s,A[1]+dA[1]*s],[B[0]-dB[0]*s,B[1]-dB[1]*s],B];};
const SP_BRANCH_SVG=SP_BR.map(b=>{let out='';const N=8;for(let i=0;i<N;i++){const Q=spSub(b.p,i/N,(i+1)/N),w=b.w[0]+(b.w[1]-b.w[0])*(i+.5)/N;out+=`<path d="M${Q[0][0].toFixed(1)} ${Q[0][1].toFixed(1)}C${Q[1][0].toFixed(1)} ${Q[1][1].toFixed(1)} ${Q[2][0].toFixed(1)} ${Q[2][1].toFixed(1)} ${Q[3][0].toFixed(1)} ${Q[3][1].toFixed(1)}" stroke-width="${w.toFixed(2)}"/>`;}return out;}).join('');
const spMix=(hex,pct,to)=>{const n=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),a=n(hex),b=n(to);return '#'+a.map((v,i)=>Math.round(v+(b[i]-v)*pct).toString(16).padStart(2,'0')).join('');};
const SP_CROWN=[[100,68,46],[64,82,32],[136,82,32],[82,44,28],[118,44,28],[100,30,22],[46,100,22],[154,100,22],[100,96,34]];
const spRng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const SP_TREE=(()=>{const r=spRng(11),tot=SP_CROWN.reduce((a,c)=>a+c[2]*c[2],0),leaves=[],fruits=[];
 for(let i=0;i<150;i++){let q=r()*tot,c=SP_CROWN[0];for(const k of SP_CROWN){q-=k[2]*k[2];if(q<=0){c=k;break;}}const a=r()*6.2832,rad=Math.sqrt(r())*c[2];leaves.push({x:c[0]+Math.cos(a)*rad*1.05,y:c[1]+Math.sin(a)*rad*.9,a:r()*360,s:.95+r()*.5,k:r()});}
 leaves.sort((p,q)=>p.y-q.y);
 for(let i=0,tries=0;i<36&&tries<3000;tries++){const c=SP_CROWN[Math.floor(r()*SP_CROWN.length)],a=r()*6.2832,rad=c[2]*(.5+r()*.45),x=c[0]+Math.cos(a)*rad,y=c[1]+Math.sin(a)*rad*.9;if(y<46)continue;if(fruits.some(f=>Math.hypot(f.x-x,f.y-y)<13))continue;fruits.push({x,y,s:.95+r()*.3,col:['#e53935','#f2a33a','#f2c94c','#d6477f','#8bc34a'][i%5]});i++;}
 const perm=n=>{const a=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
 return {leaves,fruits,lp:perm(leaves.length),fp:perm(fruits.length)};})();
const SP_FR={'#e53935':['M0 -4.2 C-2.6 -6.2 -7 -3.4 -6.2 1 C-5.4 5 -2.4 7 0 6 C2.4 7 5.4 5 6.2 1 C7 -3.4 2.6 -6.2 0 -4.2Z',-4.2],'#f2a33a':['M0 -6 C4.2 -6 6.6 -3 6.6 .4 C6.6 4.4 3.6 6.6 0 6.6 C-3.6 6.6 -6.6 4.4 -6.6 .4 C-6.6 -3 -4.2 -6 0 -6Z',-6],'#f2c94c':['M-7.6 .4 C-6.2 -4.4 -3 -5.8 0 -5.8 C3 -5.8 6.2 -4.4 7.6 .4 C6.2 5.2 3 6 0 6 C-3 6 -6.2 5.2 -7.6 .4Z',-5.8],'#d6477f':['M0 -5.6 C4 -6 6.6 -3 6.4 .6 C6.2 4.6 3.4 6.4 0 6.2 C-3.4 6.4 -6.2 4.6 -6.4 .6 C-6.6 -3 -4 -6 0 -5.6Z',-5.6],'#8bc34a':['M0 -6.5 C2 -6.5 2.8 -4.4 3.4 -2.4 C4 -.4 7 .8 7 4 C7 7 3.6 8 0 8 C-3.6 8 -7 7 -7 4 C-7 .8 -4 -.4 -3.4 -2.4 C-2.8 -4.4 -2 -6.5 0 -6.5Z',-6.5]};
const spFruitG=(col)=>{const [d,T]=SP_FR[col]||SP_FR['#e53935'];return `<path d="${d}" fill="url(#f${col.slice(1)})"/><ellipse cx="-2.3" cy="${T+2.6}" rx="1.7" ry="1" transform="rotate(-35 -2.3 ${T+2.6})" fill="#fff" opacity=".55"/><path d="M0 ${T} q.4 -2.6 2.2 -3.6" stroke="#6a4a2a" fill="none" stroke-width="1" stroke-linecap="round"/><path d="M.8 ${T-1.4} q3 -2.4 5.2 -.6 q-2.6 2.4 -5.2 .6Z" fill="#5cb04f"/>`;};
const spLeafPath='M0 0 C3 -6.5 11 -6.5 17 0 C11 6.5 3 6.5 0 0Z';
const spApple='M0 -4.2 C-2.6 -6.2 -7 -3.4 -6.2 1 C-5.4 5 -2.4 7 0 6 C2.4 7 5.4 5 6.2 1 C7 -3.4 2.6 -6.2 0 -4.2Z';
function spUnits(budget){const fv=Number(state.spend.fruitVal)||0,lv=Number(state.spend.leafVal)||0;let fu=fv>0?fv:500,lu=lv>0?lv:100;if(budget>0){fu=Math.max(fu,budget/36);lu=Math.max(lu,budget/150);}return {fu,lu};}
function spFix(spent,budget,prev){const T=SP_TREE,{fu,lu}=spUnits(budget),NF=T.fruits.length,NL=T.leaves.length,fl=x=>Math.floor(Math.max(0,x)/fu+1e-9),ll=x=>Math.floor(Math.max(0,x)/lu+1e-9);prev=prev==null?spent:prev;
 const initF=Math.max(0,Math.min(NF,Math.floor(Math.max(0,budget)/fu+1e-9))),gF=Math.min(initF,fl(spent)),pF=Math.min(initF,fl(prev)),L0=Math.max(0,Math.min(NL,Math.floor(Math.max(0,budget)/lu+1e-9))),gL=Math.min(L0,ll(spent)),pL=Math.min(L0,ll(prev));
 return {f:initF-gF,l:L0-gL,initL:NL-L0,gF,gL,nF:gF-pF,nL:gL-pL,init:NF-initF,u:fu,lu};}
function spTree(list,newId,night,noDefs,mult,fix){mult=mult||1;
 const T=SP_TREE,LEAF=['#79c466','#5cb04f','#8fd16c','#47a047','#3f8f45'],goneL=new Set(),goneF=new Set(),fallen=[];let lc=0,fc=0;
 fix=fix||spFix(0,0,0);
 for(let i=0;i<fix.init;i++)goneF.add(T.fp[i]);
 for(let j=0;j<fix.gF;j++){const k=T.fp[fix.init+j];goneF.add(k);fallen.push({f:1,k,nw:j>=fix.gF-fix.nF});}
 const lShow=Math.max(0,80-fix.gF);
 for(let i=0;i<(fix.initL||0);i++)goneL.add(T.lp[i]);for(let i=0;i<fix.gL;i++)goneL.add(T.lp[(fix.initL||0)+i]);
 for(let i=Math.max(0,fix.gL-lShow);i<fix.gL;i++)fallen.unshift({f:0,k:T.lp[(fix.initL||0)+i],nw:i>=fix.gL-fix.nL});
 const leavesLeft=T.leaves.length-goneL.size,fruitsLeft=T.fruits.length-goneF.size,frac=leavesLeft/Math.max(1,T.leaves.length-(fix.initL||0));
 const used={};T.fruits.forEach(f=>used[f.col]=1);
 const crown=SP_CROWN.map(c=>`<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}" fill="url(#spCrown)"/>`).join('');
 const lv=T.leaves.map((l,i)=>goneL.has(i)?'':`<g transform="translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.a.toFixed(0)}) scale(${l.s.toFixed(2)})"><path d="${spLeafPath}" fill="${LEAF[Math.floor(l.k*5)%5]}"/><path d="M1 0 L14 0" stroke="#fff" stroke-opacity=".3" stroke-width=".7" fill="none"/></g>`).join('');
 const fr=T.fruits.map((f,i)=>goneF.has(i)?'':`<g transform="translate(${f.x.toFixed(1)} ${f.y.toFixed(1)}) scale(${f.s.toFixed(2)})">${spFruitG(f.col)}</g>`).join('');
 const gr=spRng(5),ground=fallen.slice(-80).map((q,i)=>{const gx=100+(gr()+gr()-1)*70,gy=221+gr()*8,a=gr()*360,isNew=!!q.nw;let fx=0,fy=0,body;
  if(q.f){const f=T.fruits[q.k],sc=(f.s*.95).toFixed(2);fx=f.x-gx;fy=f.y-gy;body=`<ellipse cx="0" cy="5.5" rx="5" ry="1.6" fill="#000" opacity=".18"/><g transform="scale(${sc})"><g transform="translate(0 -1)">${spFruitG(f.col)}</g></g>`;}
  else{const l=q.k>=0?T.leaves[q.k]:T.leaves[i%T.leaves.length];fx=l.x-gx;fy=l.y-gy;body=`<g transform="rotate(${a.toFixed(0)}) scale(.9 .5)"><path d="${spLeafPath}" fill="${q.k>=0?LEAF[Math.floor(l.k*5)%5]:'#7a9a4a'}" opacity=".95"/></g>`;}
  return `<g transform="translate(${gx.toFixed(1)} ${gy.toFixed(1)})"><g class="${isNew?'sp-fall':''}" style="--fx:${fx.toFixed(0)}px;--fy:${fy.toFixed(0)}px">${body}</g></g>`;}).join('');
 const defs=`<linearGradient id="spTrunk" x1="0" x2="1"><stop offset="0" stop-color="#5d4129"/><stop offset=".55" stop-color="#8a6842"/><stop offset="1" stop-color="#6b4d31"/></linearGradient><radialGradient id="spGr" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="${night?'#5d8f58':'#b9e29f'}"/><stop offset="1" stop-color="${night?'#3f6d42':'#8fc977'}"/></radialGradient><radialGradient id="spCrown" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#4f9f4a"/><stop offset="1" stop-color="#2f7a3a"/></radialGradient>`+Object.keys(used).map(h=>`<radialGradient id="f${h.slice(1)}" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="${spMix(h,.45,'#ffffff')}"/><stop offset=".55" stop-color="${h}"/><stop offset="1" stop-color="${spMix(h,.35,'#000000')}"/></radialGradient>`).join('');
 const svg=`<svg viewBox="0 0 200 236" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="tree" style="${night?'filter:brightness(.82) saturate(.9)':''}"><defs>${noDefs?'':defs}</defs><ellipse cx="100" cy="226" rx="76" ry="9.5" fill="url(#spGr)"/><path d="M80 227 C90 224 93 218 94 202 C95 182 94 164 95 146 L105 146 C106 164 105 182 106 202 C107 218 110 224 120 227 C110 229 90 229 80 227Z" fill="url(#spTrunk)"/><path d="M98 214 C99 196 98 176 99 152 M103 210 C104 194 103 178 103 156" stroke="#4e3622" stroke-opacity=".35" stroke-width="1" fill="none" stroke-linecap="round"/><g fill="none" stroke="#7b5a3a" stroke-linecap="round">${SP_BRANCH_SVG}</g><g opacity="${(.06+.46*frac).toFixed(2)}">${crown}</g>${lv}${fr}${ground}</svg>`;
 return {svg,leavesLeft,fruitsLeft};}
function spSky(){const d=new Date(),h=d.getHours()+d.getMinutes()/60;let kind,bg;
 if(h>=7.5&&h<16.5){kind='day';bg='linear-gradient(180deg,#86cdf0 0%,#bfe8f6 55%,#e4f6d9 100%)';}
 else if(h>=5.5&&h<7.5){kind='dawn';bg='linear-gradient(180deg,#f4a97b 0%,#f9d4a0 50%,#d9efc8 100%)';}
 else if(h>=16.5&&h<19){kind='dusk';bg='linear-gradient(180deg,#f2916a 0%,#f7c27e 50%,#eadfb0 100%)';}
 else{kind='night';bg='linear-gradient(180deg,#0c1a36 0%,#1b3558 60%,#25506a 100%)';}
 const sun=h>=5.5&&h<19,p=sun?(h-5.5)/13.5:((h>=19?h-19:h+5)/10.5),pos=`left:calc(${(p*84+4).toFixed(1)}% - 24px);top:${(46-40*Math.sin(Math.PI*p)).toFixed(0)}px`;
 let html=sun?`<i class="sp-sun" style="${pos}"></i>`:`<i class="sp-moon" style="${pos}"></i>`;
 if(kind==='day'||kind==='dawn')html+=`<i class="sp-cloud c1"></i><i class="sp-cloud c2"></i>`;
 if(kind==='night'){const r=spRng(3);for(let i=0;i<22;i++)html+=`<i class="sp-star" style="left:${(r()*96).toFixed(0)}%;top:${(r()*120).toFixed(0)}px;animation-delay:${(r()*3).toFixed(1)}s"></i>`;}
 return {kind,bg,html:`<div class="sp-sky">${html}</div>`};}
function spTripOn(){const tr=state.spend.trip,td=todayISO();return !!(tr&&tr.from&&tr.to&&tr.cur&&td>=tr.from&&td<=tr.to);}
const spDefCur=()=>spTripOn()?state.spend.trip.cur:(state.spend.defCur||state.currency);
const spCurList=()=>{const l=subCurrencies.slice();[state.currency,spDefCur()].forEach(c=>{if(c&&!l.includes(c))l.push(c);});return l;};
function spSave(cat,orig,date,cur,note){cur=cur||state.currency;const amount=cur===state.currency?orig:fxConvert(orig,cur,state.currency);state.spend.entries.push({id:state.nextId++,date,cat,amount:Math.round(amount*100)/100,cur:cur===state.currency?'':cur,orig:cur===state.currency?0:Math.round(orig*100)/100,note:(note||'').trim().slice(0,80)});spendNew=state.nextId-1;save();spToast=`${spCat(cat)[1]} ${spM(amount)}`;spendGrid=false;spendDayGrid=false;
 try{history.back()}catch{spendSheet=null;render();}
 setTimeout(()=>{spToast='';const el=document.querySelector('.sp-toast');if(el)el.remove();},1900);setTimeout(()=>{spendNew=null;},1500);}
function spendPanel(){const sp=state.spend,tr=spTransfers(),last=tr[tr.length-1];
 return foldPanel('spend','🍃',t('Daily spending','المصروف اليومي'),esc(spFmt(spStartFor(todayISO()),{day:'numeric',month:'short'})),`<p class="hint">${t('Start counting daily spending from:','ابدأ حساب المصروف اليومي من:')}</p><div class="chips"><button type="button" class="chip ${sp.startMode==='day'?'on':''}" data-spmode="day">📅 ${t('Day of month','يوم من الشهر')}</button><button type="button" class="chip ${sp.startMode==='transfer'?'on':''}" data-spmode="transfer">🏦 ${t('Last recorded transfer','آخر تحويل مسجل')}</button></div>${sp.startMode==='day'?`<label>${t('Start day','يوم البداية')}<select id="spDay">${Array.from({length:28},(_,i)=>`<option value="${i+1}" ${Number(sp.startDay)===i+1?'selected':''}>${i+1}</option>`).join('')}</select></label>`:`<div class="hint">${last?`${t('Last transfer','آخر تحويل')}: <b>${esc(last)}</b>`:t('No transfer recorded yet. Counting from the 1st of the month.','لا يوجد تحويل مسجل. الحساب من أول الشهر.')}</div>`}<div class="hint">${t('Current period starts','الفترة الحالية تبدأ')}: <b>${esc(spStartFor(todayISO()))}</b></div><div class="sp-set-sec"><b>💰 ${t('Money to use','المبلغ المتاح للصرف')}</b><div class="chips"><button type="button" class="chip ${sp.budgetMode!=='own'&&sp.budgetMode!=='salary'?'on':''}" data-spbm="auto">🔄 ${t('Auto (income − transfers)','تلقائي (الدخل − التحويلات)')}</button><button type="button" class="chip ${sp.budgetMode==='salary'?'on':''}" data-spbm="salary">💵 ${t('My whole salary','راتبي كاملاً')}</button><button type="button" class="chip ${sp.budgetMode==='own'?'on':''}" data-spbm="own">✍️ ${t('My own amount','مبلغ من عندي')}</button></div>${sp.budgetMode==='own'?`<input id="spOwn" type="text" inputmode="decimal" placeholder="0" value="${sp.ownBudget?esc(String(sp.ownBudget)):''}"> <span class="hint">${state.currency}</span><p class="hint">${t('Left to spend starts from this amount each period. You can still add more money from the spending page.','المتبقي للصرف يبدأ من هذا المبلغ في كل فترة. ويمكنك إضافة مبلغ آخر من صفحة المصروف.')}</p>`:sp.budgetMode==='salary'?`<p class="hint">${t('Left to spend starts from your whole income','المتبقي للصرف يبدأ من دخلك كاملاً')}: <b>${spM(incomeTotal())}</b> ${t('(transfers are ignored).','(بدون خصم التحويلات).')}</p>`:`<p class="hint">${t('Left to spend = income − planned transfers. Choose your whole salary or your own amount to ignore that.','المتبقي للصرف = الدخل − التحويلات المخططة. اختر راتبك كاملاً أو مبلغًا من عندك لتجاهل ذلك.')}</p>`}</div><div class="sp-set-sec"><b>🍎 ${t('Fruit value','قيمة الثمرة')}</b><p class="hint">${t('Each fruit equals this amount (default 500). Every 100 you spend drops leaves, and a fruit falls each time you pass its amount. If the budget is above 20,000 and this is empty, the tree scales automatically.','كل ثمرة تساوي هذا المبلغ (الافتراضي 500). كل 100 تصرفها تُسقط أوراقاً، وتسقط ثمرة كلما تجاوزت مبلغها. إذا كانت الميزانية أكبر من 20,000 وهذا الحقل فارغ يتم الحساب تلقائياً.')}</p><input id="spFruit" type="number" inputmode="decimal" min="0" step="any" placeholder="500" value="${sp.fruitVal?esc(String(sp.fruitVal)):''}"> <span class="hint">${state.currency}</span></div><div class="sp-set-sec"><b>💱 ${t('Default currency','العملة الافتراضية')}</b><select id="spDefCur">${spCurList().map(x=>`<option ${x===(sp.defCur||state.currency)?'selected':''}>${x}</option>`).join('')}</select></div><div class="sp-set-sec"><b>✈️ ${t('Trip / travel period','فترة السفر')}</b><p class="hint">${t('During these dates, new expenses use the trip currency and are converted to','خلال هذه التواريخ تُسجَّل المصروفات بعملة الرحلة وتُحوَّل إلى')} ${state.currency}.</p><div class="two"><label>${t('From','من')}<input type="date" id="spTripFrom" value="${esc(sp.trip.from)}"></label><label>${t('To','إلى')}<input type="date" id="spTripTo" value="${esc(sp.trip.to)}"></label></div><label>${t('Trip currency','عملة الرحلة')}<select id="spTripCur"><option value="">—</option>${spCurList().map(x=>`<option ${x===sp.trip.cur?'selected':''}>${x}</option>`).join('')}</select></label>${(sp.trip.from||sp.trip.to||sp.trip.cur)?`<button type="button" class="chip" id="spTripClear">✕ ${t('Clear trip','مسح الرحلة')}</button>`:''}${spTripOn()?`<div class="hint">✈️ ${t('Trip is active now','الرحلة نشطة الآن')}</div>`:''}</div>`);}
function bindSpendSettings(){document.querySelectorAll('[data-spbm]').forEach(b=>b.onclick=()=>{state.spend.budgetMode=b.dataset.spbm;save();render();});const ow=document.querySelector('#spOwn');if(ow)ow.onchange=()=>{const v=spEval(ow.value);state.spend.ownBudget=isNaN(v)?0:Math.max(0,v);save();render();};document.querySelectorAll('[data-spmode]').forEach(b=>b.onclick=()=>{state.spend.startMode=b.dataset.spmode;save();render();});const d=document.querySelector('#spDay');if(d)d.onchange=()=>{state.spend.startDay=Number(d.value)||1;save();render();};
 const fv=document.querySelector('#spFruit');if(fv)fv.onchange=()=>{state.spend.fruitVal=Math.max(0,Number(fv.value)||0);save();render();};
 const dc=document.querySelector('#spDefCur');if(dc)dc.onchange=()=>{state.spend.defCur=dc.value===state.currency?'':dc.value;save();render();};
 [['#spTripFrom','from'],['#spTripTo','to'],['#spTripCur','cur']].forEach(([q,k])=>{const el=document.querySelector(q);if(el)el.onchange=()=>{state.spend.trip[k]=el.value;if(k==='from'&&state.spend.trip.to&&state.spend.trip.to<el.value)state.spend.trip.to=el.value;save();render();};});
 const tc=document.querySelector('#spTripClear');if(tc)tc.onclick=()=>{state.spend.trip={from:'',to:'',cur:''};save();render();};}
function spendEnterNow(){spendScroll=window.scrollY;spendOpen=true;spendView='main';spendDay=null;spendWeek=0;spendGrid=false;try{history.pushState({l:'sp'},'')}catch{}render();window.scrollTo(0,0);}
function openSpend(){
 if(document.querySelector('.sx-ov'))return;
 const K=spSky().kind,night=K==='night',r=spRng(7);let st='';
 if(night)for(let i=0;i<46;i++)st+=`<i class="sx-star" style="left:${(r()*98).toFixed(1)}%;top:${(r()*62).toFixed(1)}%;animation-delay:${(0.05+r()*0.8).toFixed(2)}s"></i>`;
 const ov=document.createElement('div');ov.className='sx-ov sx-'+K;ov.style.background=spSky().bg;
 ov.innerHTML=`${st}${night?'<div class="sx-moon"></div>':'<div class="sx-rays"></div><div class="sx-sun"></div><i class="sx-cloud c1"></i><i class="sx-cloud c2"></i>'}<div class="sx-hill h1"></div><div class="sx-hill h2"></div><div class="sx-txt">🍃 ${t('Opening spending…','جارٍ فتح المصروف…')}</div>`;
 document.body.appendChild(ov);
 setTimeout(spendEnterNow,1250);
 setTimeout(()=>ov.classList.add('out'),1300);
 setTimeout(()=>ov.remove(),1850);
}
function spRow(e,del){const c=spCat(e.cat);return `<div class="sp-row"><span class="sp-ic" style="${c[4]?'background:'+c[4]+'22':''}">${c[1]}</span><span class="sp-nm">${esc(spName(c))}${e.note?`<small>${esc(e.note)}</small>`:''}</span><b>${spM(e.amount)}${e.cur?`<small>${esc(String(e.orig))} ${esc(e.cur)}</small>`:''}</b>${del?`<button class="sp-x" data-spdel="${e.id}" aria-label="${t('Delete','حذف')}">✕</button>`:''}</div>`;}
const spMr=n=>`${(Math.round(n*100)/100).toLocaleString('en-US',{maximumFractionDigits:2})} ${state.currency}`;
function spReport(range){const today=todayISO();let from,to,label;
 if(range==='day'){from=to=today;label=t('Today','اليوم')+' · '+spFmt(today,{weekday:'long',day:'numeric',month:'long'});}
 else if(range==='week'){from=spAdd(spWeekStart(today),spendWeek*7);to=spAdd(from,6);label=t('Week','الأسبوع')+' · '+spFmt(from,{day:'numeric',month:'short'})+' – '+spFmt(to,{day:'numeric',month:'short'});}
 else{from=spStartFor(today);to=today;label=t('Month','الشهر')+' · '+spFmt(from,{day:'numeric',month:'short'})+' – '+spFmt(to,{day:'numeric',month:'short'});}
 const es=state.spend.entries.filter(e=>e.date>=from&&e.date<=to).sort((a,b)=>a.date===b.date?a.id-b.id:a.date<b.date?-1:1),total=es.reduce((a,e)=>a+e.amount,0),cats={},days={};
 es.forEach(e=>{cats[e.cat]=(cats[e.cat]||0)+e.amount;(days[e.date]=days[e.date]||[]).push(e);});
 return {range,from,to,label,es,total,cats:Object.entries(cats).sort((a,b)=>b[1]-a[1]),days:Object.keys(days).sort().map(d=>[d,days[d]])};}
const spLine=e=>{const c=spCat(e.cat);return `${spName(c)}${e.note?' ('+e.note+')':''}: ${spMr(e.amount)}${e.cur?` [${e.orig} ${e.cur}]`:''}`;};
function spReportText(r){const L=[`🍃 ${t('Bostan – Daily spending','بستان – المصروف اليومي')}`];if(state.userName)L.push(`👤 ${state.userName}`);L.push(`📅 ${r.label}`,`💰 ${t('Total','الإجمالي')}: ${spMr(r.total)}`);
 if(r.range==='month'){const b=spendable();L.push(`${t('Available to spend','المتاح للصرف')}: ${spMr(b)}`,`${t('Left','المتبقي')}: ${spMr(b-r.total)}`);}
 if(r.cats.length){L.push('',t('BY CATEGORY','حسب التصنيف')+':');r.cats.forEach(([k,v])=>L.push(`${spCat(k)[1]} ${spName(spCat(k))}: ${spMr(v)}`));}
 if(r.days.length){L.push('',t('DAYS','الأيام')+':');r.days.forEach(([d,es])=>{L.push(`${spFmt(d,{weekday:'short',day:'numeric',month:'short'})} · ${spMr(es.reduce((a,e)=>a+e.amount,0))}`);es.forEach(e=>L.push(`  • ${spCat(e.cat)[1]} ${spLine(e)}`));});}
 else L.push('',t('No expenses in this period.','لا مصروفات في هذه الفترة.'));return L.join('\n');}
function spReportPages(r){
 const ar=state.language==='ar',W=1240,H=1754,M=80,pages=[],fam='"IBM Plex Sans Arabic",Inter,"Noto Sans Arabic",Arial,sans-serif';let c,x,y;
 const newPage=()=>{c=document.createElement('canvas');c.width=W;c.height=H;x=c.getContext('2d');x.fillStyle='#ffffff';x.fillRect(0,0,W,H);x.direction=ar?'rtl':'ltr';y=M;pages.push(c);};
 const txt=(s,xx,al,size,weight,color,maxW)=>{x.font=`${weight} ${size}px ${fam}`;x.fillStyle=color;x.textAlign=al;x.textBaseline='alphabetic';if(maxW)x.fillText(String(s),xx,y,maxW);else x.fillText(String(s),xx,y);};
 const L=ar?W-M:M,R=ar?M:W-M,aL=ar?'right':'left',aR=ar?'left':'right';
 const row=(l,v,o={})=>{if(y>H-M-70)newPage();txt(l,L,aL,o.size||32,o.weight||400,o.color||'#24472b',W-2*M-380);txt(v,R,aR,o.size||32,o.weight||600,o.vcolor||'#24472b');x.strokeStyle='#e4f0da';x.lineWidth=2;x.beginPath();x.moveTo(M,y+20);x.lineTo(W-M,y+20);x.stroke();y+=o.h||56;};
 const head=(s,v)=>{if(y>H-M-190)newPage();y+=24;txt(s,L,aL,38,700,'#2f7a3a',W-2*M-380);txt(v,R,aR,34,700,'#2f7a3a');y+=18;x.fillStyle='#4aa84a';x.fillRect(M,y,W-2*M,6);y+=54;};
 newPage();x.fillStyle='#3f9b4a';x.fillRect(0,0,W,230);y=100;txt('Bostan',L,aL,64,700,'#ffffff');y=170;txt(t('Daily spending','المصروف اليومي')+(state.userName?'  ·  '+state.userName:''),L,aL,36,400,'#e6f5da');y=300;
 row(r.label,'',{size:34,weight:700,h:70});
 row(t('Total spent','إجمالي المصروف'),spMr(r.total),{size:44,weight:700,vcolor:'#d9622b',h:84});
 if(r.range==='month'){const b=spendable();row(t('Available to spend','المتاح للصرف'),spMr(b));row(t('Left','المتبقي'),spMr(b-r.total),{weight:700});}
 row(t('Expenses','عدد المصروفات'),String(r.es.length));
 if(r.cats.length){y+=10;head(t('By category','حسب التصنيف'),'');r.cats.forEach(([k,v])=>row(spName(spCat(k)),spMr(v),{weight:600}));}
 if(r.days.length){y+=10;head(t('Days','الأيام'),'');r.days.forEach(([d,es])=>{if(y>H-M-190)newPage();y+=10;txt(spFmt(d,{weekday:'long',day:'numeric',month:'short'}),L,aL,32,700,'#3d6b43');txt(spMr(es.reduce((a,e)=>a+e.amount,0)),R,aR,32,700,'#3d6b43');y+=50;es.forEach(e=>row('   '+spName(spCat(e.cat))+(e.note?'  –  '+e.note:''),spMr(e.amount)+(e.cur?`  (${e.orig} ${e.cur})`:''),{size:29,h:52,color:'#4c6b50'}));});}
 else{row(t('No expenses in this period.','لا مصروفات في هذه الفترة.'),'');}
 y=H-50;txt(`${t('Created on','تاريخ الإنشاء')} ${todayISO()}`,L,aL,24,400,'#839285');
 return pages.map(p=>({w:p.width,h:p.height,bytes:Uint8Array.from(atob(p.toDataURL('image/jpeg',0.92).split(',')[1]),ch=>ch.charCodeAt(0))}));}
async function spSharePdf(range){try{const pdf=makePdf(spReportPages(spReport(range))),name=`bostan-spending-${range}-${todayISO()}.pdf`;
  if(Capacitor.isNativePlatform()){const saved=await Filesystem.writeFile({path:name,data:bytesToBase64(pdf),directory:Directory.Cache});await Share.share({title:name,dialogTitle:t('Share spending report','مشاركة تقرير المصروف'),files:[saved.uri]});}
  else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));a.download=name;a.click();}
 }catch(error){console.error(error);if(/cancel/i.test(String(error?.message||error)))return;alert(`${t('PDF export failed','فشل إنشاء PDF')}: ${error?.message||error}`);}}
function spShareWa(range){window.open(`https://wa.me/?text=${encodeURIComponent(spReportText(spReport(range)))}`,'_blank','noopener');}
function renderOrchard(){
 const ar=state.language==='ar';document.documentElement.lang=ar?'ar':'en';document.documentElement.dir=ar?'rtl':'ltr';
 const app=document.querySelector('#app'),S=spStats(),SKY=spSky(),night=SKY.kind==='night',days=[];
 for(let d=S.start;d<=S.today;d=spAdd(d,1))days.push(d);
 const n=days.length,dayAt=k=>days[n-1-k],cum=d=>state.spend.entries.filter(e=>e.date>=S.start&&e.date<=d).reduce((a,e)=>a+e.amount,0);
 const es=d=>state.spend.entries.filter(e=>e.date===d).sort((a,b)=>a.id-b.id),tot=d=>es(d).reduce((a,e)=>a+e.amount,0);
 const W=window.innerWidth||390,H=window.innerHeight||844,hor=Math.round(H*.36),near=H-150,cx=W/2,F=2.2,RH=Math.min(84,W*.22),SX=Math.min(150,W*.385),TS=.8,TH=294;
 const sOf=r=>F/(F+Math.max(r,-1.2)),yOf=s=>hor+(near-hor)*s,sb=(H-hor)/(near-hor),rMin=F/sb-F;
 const cells=days.map((_,k)=>{const d=dayAt(k),side=k%2?1:-1;return `<div class="or-t" data-k="${k}"><div class="or-lab ${d===S.today?'today':''}" style="left:calc(50% + ${-side*112}px)"><b>${esc(spFmt(d,{day:'numeric'}))}</b><span>${esc(spFmt(d,{weekday:'short'}))}</span><em>${spM(tot(d))}</em></div><div class="or-tree"></div></div>`;}).join('');
 app.innerHTML=`<div class="or-page ${night?'night':''}" style="background:${SKY.bg};--hor:${hor}px">${SKY.html}<div class="or-hills h1"></div><div class="or-hills h2"></div><div class="or-ground"></div><div class="or-world" id="orWorld"><svg class="or-road" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path id="orBands" fill="rgba(0,0,0,.05)"/><path d="M${cx-1} ${hor}L${cx+1} ${hor}L${cx+RH*sb} ${H}L${cx-RH*sb} ${H}Z" fill="#dcc08a" stroke="#f3e6bd" stroke-width="3" stroke-linejoin="round"/><path id="orDash" fill="#fff8e0" opacity=".9"/></svg>${cells}<div class="or-farmer" id="orFarmer"><svg viewBox="0 0 80 130" aria-hidden="true"><ellipse cx="40" cy="124" rx="24" ry="4.5" fill="#000" opacity=".22"/><g class="fm-l"><rect x="26" y="76" width="13" height="40" rx="5" fill="#3d6fa8"/><rect x="25" y="110" width="15" height="12" rx="4.5" fill="#5a3a22"/></g><g class="fm-r"><rect x="41" y="76" width="13" height="40" rx="5" fill="#35639a"/><rect x="40" y="110" width="15" height="12" rx="4.5" fill="#4a2f1c"/></g><g class="fm-body"><g class="fm-al"><rect x="13" y="41" width="10" height="30" rx="5" fill="#5f9f43"/><circle cx="18" cy="73" r="5" fill="#e0a878"/></g><g class="fm-ar"><rect x="57" y="41" width="10" height="30" rx="5" fill="#5f9f43"/><circle cx="62" cy="73" r="5" fill="#e0a878"/></g><rect x="21" y="38" width="38" height="42" rx="9" fill="#6aaa4a"/><path d="M21 52h38M21 62h38" stroke="#5a9a3c" stroke-width="1.2" opacity=".6"/><rect x="21" y="64" width="38" height="16" rx="4" fill="#3d6fa8"/><path d="M27 38l9 28M53 38l-9 28" stroke="#3d6fa8" stroke-width="5" stroke-linecap="round"/><g><rect x="26" y="46" width="28" height="22" rx="5" fill="#c9955a" stroke="#9a6a35" stroke-width="1.2"/><path d="M26 53h28M26 60h28M33 46v22M40 46v22M47 46v22" stroke="#9a6a35" stroke-width=".9" opacity=".7"/><circle cx="32" cy="45" r="5" fill="#e53935"/><circle cx="40" cy="43" r="5" fill="#f2a33a"/><circle cx="48" cy="45" r="5" fill="#8bc34a"/></g><rect x="35" y="33" width="10" height="7" rx="3" fill="#e0a878"/><ellipse cx="40" cy="27" rx="10" ry="9" fill="#4a2f1c"/><ellipse cx="40" cy="19" rx="27" ry="7" fill="#e8c76a" stroke="#b8922f" stroke-width="1.2"/><path d="M24 18C24 3 56 3 56 18Z" fill="#f1d68a" stroke="#b8922f" stroke-width="1"/><rect x="25" y="13" width="30" height="4.5" fill="#b5532f"/></g></svg></div><div class="or-house" id="orHouse"><svg viewBox="0 0 150 130" aria-hidden="true"><ellipse cx="75" cy="124" rx="62" ry="6" fill="#000" opacity=".2"/><rect x="108" y="14" width="13" height="30" fill="#9a4a2a"/><rect x="25" y="55" width="100" height="66" fill="#f3e2bd" stroke="#c9a66b" stroke-width="2"/><polygon points="12,59 75,8 138,59" fill="#b5532f" stroke="#8d3d20" stroke-width="2" stroke-linejoin="round"/><rect x="36" y="74" width="22" height="20" rx="2" fill="#cfe8f7" stroke="#b08a50" stroke-width="2"/><path d="M47 74v20M36 84h22" stroke="#b08a50" stroke-width="1.5"/><rect x="95" y="74" width="22" height="20" rx="2" fill="#cfe8f7" stroke="#b08a50" stroke-width="2"/><path d="M106 74v20M95 84h22" stroke="#b08a50" stroke-width="1.5"/><rect x="60" y="80" width="30" height="41" rx="3" fill="#2d1a0e"/><g id="orDoor"><rect x="60" y="80" width="30" height="41" rx="3" fill="#8a5a33" stroke="#5e3a1c" stroke-width="2"/><circle cx="84" cy="102" r="2.4" fill="#f2c75c"/></g></svg></div></div><div class="or-hd"><button class="sp-back" id="orBack">${ar?'›':'‹'} ${t('Back','رجوع')}</button><div class="or-ttl"><b>🌳 ${t('My orchard','بستاني')}</b><small>${esc(spFmt(S.start,{day:'numeric',month:'short'}))} – ${esc(spFmt(S.today,{day:'numeric',month:'short'}))} · ${n} ${t('days','يوم')}</small></div></div><div class="or-hint" id="orHint">${t('Swipe up to walk forward','اسحب لأعلى للمشي للأمام')}</div><div class="or-pad" dir="ltr"><button class="or-arrow u" id="orF" aria-label="forward">▲</button><button class="or-arrow lf" id="orL" aria-label="left">◀</button><button class="or-arrow rt" id="orR" aria-label="right">▶</button><button class="or-arrow d" id="orB" aria-label="back">▼</button></div><div class="or-info" id="orInfo"><div class="or-ih" id="orIh"></div><div class="or-il" id="orIl" hidden></div></div></div>`;
 const q=s=>document.querySelector(s),world=q('#orWorld'),els=[...world.querySelectorAll('.or-t')],ih=q('#orIh'),il=q('#orIl'),dashEl=q('#orDash'),bandEl=q('#orBands');
 const clamp=v=>Math.max(0,Math.min(n-1,v)),built=new Set();
 const houseEl=q('#orHouse'),farmerEl=q('#orFarmer'),HR=1.6;
 let inside=false,busy=0,pend=0,lx=0,htm=[];
 const HX=s=>cx+(RH+64)*s,doorXY=()=>{const rh=(n-1+HR)-c,s=sOf(rh),sc=s;return {x:HX(s),y:yOf(s)-10*sc,sc};};
 const placeHouse=()=>{const rh=(n-1+HR)-c;if(rh>6.8||rh<-1.1){houseEl.style.visibility='hidden';return;}const s=sOf(rh),sc=s*1.05,y=yOf(s),op=rh>5.6?Math.max(0,(6.8-rh)/1.2):rh<-.15?Math.max(0,1+(rh+.15)/.7):1;houseEl.style.transform=`translate(${(HX(s)-75*sc).toFixed(1)}px,${(y-130*sc).toFixed(1)}px) scale(${sc.toFixed(3)})`;houseEl.style.opacity=op.toFixed(2);houseEl.style.zIndex=Math.round(2000-rh*100);houseEl.style.visibility='visible';};
 const later=(f,ms)=>htm.push(setTimeout(f,ms));
 const enterHouse=()=>{
  if(inside||busy)return;busy=1;
  const fr=farmerEl.getBoundingClientRect(),dr=doorXY(),dx=dr.x-(fr.left+fr.width/2),dy=dr.y-fr.bottom,k=Math.max(.14,dr.sc*.3);
  farmerEl.style.transformOrigin='50% 100%';
  world.classList.add('walking');
  farmerEl.animate([{transform:'translate(0,0) scale(1)',opacity:1},{transform:`translate(${dx}px,${dy}px) scale(${k})`,opacity:1,offset:.82},{transform:`translate(${dx}px,${dy}px) scale(${k*.8})`,opacity:0}],{duration:2600,easing:'ease-in-out',fill:'forwards'});
  later(()=>houseEl.classList.add('open'),1500);
  later(()=>world.classList.remove('walking'),2100);
  later(()=>houseEl.classList.remove('open'),3100);
  later(()=>{inside=true;busy=0;},3500);
 };
 const leaveHouse=()=>{
  htm.forEach(clearTimeout);htm=[];busy=0;pend=0;inside=false;
  farmerEl.getAnimations().forEach(a=>a.cancel());farmerEl.style.transformOrigin='';
  houseEl.classList.remove('open');world.classList.remove('walking');
 };
 const houseCheck=()=>{if(c>=n-1-.02&&!inside&&!busy&&!pend&&!drag){pend=1;later(()=>{pend=0;if(c>=n-1-.02&&!inside&&!busy&&!drag)enterHouse();},500);}else if(c<n-1-.3&&(inside||busy||pend))leaveHouse();};
 const stepSide=dir=>{if(inside||busy)return;lx=Math.max(-RH*.75,Math.min(RH*.75,lx+dir*RH*.4));farmerEl.style.marginLeft=(-40+lx)+'px';world.classList.add('walking');setTimeout(()=>{if(!inside&&!busy&&Math.abs(target-c)<.01)world.classList.remove('walking');},380);};
 
 let c=0,target=0,raf=0,drag=null,cur=null,open=false,hinted=true;
 const showDay=d=>{if(d===cur)return;cur=d;const list=es(d),tt=tot(d);ih.innerHTML=`<div><b>${esc(spFmt(d,{weekday:'long',day:'numeric',month:'long'}))}</b><small>${list.length?`${list.length} ${list.length===1?t('expense','مصروف'):t('expenses','مصروف')}`:t('No expenses — a full tree 🌳','لا مصروفات — شجرة مكتملة 🌳')}</small></div><strong>${spM(tt)}</strong>`;il.innerHTML=list.map(e=>spRow(e,false)).join('');if(open)il.hidden=!il.innerHTML;};
 const draw=()=>{
  let fk=Math.round(c);
  els.forEach((el,k)=>{
   const r=k-c;
   if(r<-1.1||r>6.8){if(el._v){el.style.visibility='hidden';el._v=0;}return;}
   if(!built.has(k)){el.querySelector('.or-tree').innerHTML=spTree(es(dayAt(k)),null,night,false,5,spFix(cum(dayAt(k)),S.budget,cum(dayAt(k)))).svg;built.add(k);}
   const s=sOf(r),sc=s*TS,side=k%2?1:-1,x=cx+side*SX*s,y=yOf(s);
   const op=r>5.6?Math.max(0,(6.8-r)/1.2):r<-.15?Math.max(0,1+(r+.15)/.7):1;
   el.style.transform=`translate(${(x-125*sc).toFixed(1)}px,${(y-TH*sc+8*sc).toFixed(1)}px) scale(${sc.toFixed(3)})`;
   el.style.opacity=op.toFixed(2);el.style.zIndex=Math.round(2000-r*100);el.style.visibility='visible';el._v=1;
   el.style.setProperty('--ls',Math.max(1,.52/sc).toFixed(2));
   el.classList.toggle('focus',k===fk);el.classList.toggle('far',r>3);
  });
  let d='',b='';
  for(let j=0;j<10;j++){const r0=(((j*.8-c)%8)+8)%8-.5,r1=r0+.35;if(r1<rMin)continue;const a=Math.max(r0,rMin),s0=sOf(a),s1=sOf(r1),y0=yOf(s0),y1=yOf(s1);d+=`M${cx-3.2*s0} ${y0}L${cx+3.2*s0} ${y0}L${cx+3.2*s1} ${y1}L${cx-3.2*s1} ${y1}Z`;}
  for(let j=0;j<5;j++){const r0=(((j*2-c)%10)+10)%10-.5,r1=r0+1;if(r1<rMin)continue;const y0=Math.min(H,yOf(sOf(Math.max(r0,rMin)))),y1=yOf(sOf(r1));b+=`M0 ${y0}H${W}V${y1}H0Z`;}
  dashEl.setAttribute('d',d);bandEl.setAttribute('d',b);
  placeHouse();houseCheck();
  showDay(dayAt(clamp(fk)));
 };
 const loop=()=>{raf=0;if(!drag){const dd=target-c;if(Math.abs(dd)<.003)c=target;else c+=dd*.14;}draw();if(drag||Math.abs(target-c)>.003)raf=requestAnimationFrame(loop);else world.classList.remove('walking');};
 const kick=()=>{if(hinted){hinted=false;q('#orHint').classList.add('off');}world.classList.add('walking');if(!raf)raf=requestAnimationFrame(loop);};
 const go=k=>{target=clamp(k);kick();};
 world.addEventListener('pointerdown',e=>{drag={y:e.clientY,c0:c,moved:false,ly:e.clientY,lt:performance.now(),vy:0};});
 world.addEventListener('pointermove',e=>{if(!drag)return;const dy=e.clientY-drag.y;if(Math.abs(dy)>7)drag.moved=true;if(!drag.moved)return;const now=performance.now(),dt=Math.max(1,now-drag.lt);drag.vy=(e.clientY-drag.ly)/dt;drag.ly=e.clientY;drag.lt=now;c=Math.max(-.3,Math.min(n-1+.3,drag.c0-dy/120));target=c;kick();});
 const end=e=>{if(!drag)return;const dr=drag;drag=null;if(dr.moved){go(Math.round(c-dr.vy*2));}else{const tEl=e.target.closest&&e.target.closest('.or-t');if(tEl)go(+tEl.dataset.k);}};
 world.addEventListener('pointerup',end);world.addEventListener('pointercancel',()=>{if(drag){drag=null;go(Math.round(c));}});
 world.addEventListener('wheel',e=>{e.preventDefault();go(Math.round(target)+(e.deltaY>0?-1:1));},{passive:false});
 q('#orF').onclick=()=>go(Math.round(target)+1);q('#orB').onclick=()=>go(Math.round(target)-1);q('#orL').onclick=()=>stepSide(-1);q('#orR').onclick=()=>stepSide(1);
 ih.onclick=()=>{open=!open;il.hidden=!open||!il.innerHTML;q('#orInfo').classList.toggle('open',open);q('.or-page').classList.toggle('io',open);};
 q('#orBack').onclick=()=>{try{history.back()}catch{spendView='main';render();}};
 draw();
}
function spTopSheet(){const S=spStats(),L=(state.spend.topups||[]).filter(x=>x.date>=S.start&&x.date<=S.today).slice().reverse();
 return `<div class="sp-sheet-bg" id="spBg"></div><div class="sp-sheet"><div class="sp-sh-h"><span class="sp-ic big">💰</span><b>${t('Add money to spend','أضف مبلغًا للصرف')}</b></div><div class="sp-amtrow"><input id="tpAmt" type="text" inputmode="decimal" placeholder="0" autocomplete="off"><span class="tp-cur">${esc(state.currency)}</span></div><div class="sp-conv" id="tpConv"></div><input id="tpNote" class="sp-note" type="text" maxlength="80" placeholder="${t('Note (optional)','ملاحظة (اختياري)')}"><div class="sp-sh-b"><button class="sp-cancel" id="spCancel">${t('Cancel','إلغاء')}</button><button class="sp-addbtn" id="tpOk">${t('Add','إضافة')}</button></div><p class="hint">${t('Added money counts in the current period only.','المبلغ المضاف يُحسب في الفترة الحالية فقط.')}</p>${L.length?`<div class="tp-list"><b>${t('Added this period','المضاف في هذه الفترة')}</b>${L.map(x=>`<div class="tp-row"><span>${esc(spFmt(x.date,{day:'numeric',month:'short'}))}${x.note?' · '+esc(x.note):''}</span><b>+${spM(x.amount)}</b><button data-tpdel="${x.id}" aria-label="delete">🗑</button></div>`).join('')}</div>`:''}</div>`;}
function spCfgSheet(){
 const sp=state.spend,all=spCatsAll(),hide=(sp.cats&&sp.cats.hide)||[],co=spCardOrder(),S=spStats(),U=spUnits(S.budget),
 CN={add:t('Add expense button','زر إضافة المصروف'),week:t('Week card','بطاقة الأسبوع'),total:t('Total until now','الإجمالي حتى الآن'),hist:t('History button','زر السجل')};
 return `<div class="sp-sheet-bg" id="spBg"></div><div class="sp-sheet sp-cfg"><div class="sp-sh-h"><span class="sp-ic big">⚙️</span><b>${t('Customize','تخصيص')}</b></div>
<div class="cfg-sec"><b>🌳 ${t('Tree values','قيم الشجرة')}</b><label>🍃 ${t('A leaf falls every','تسقط ورقة كل')}<span class="cfg-in"><input id="cfgLeaf" type="number" inputmode="decimal" min="0" step="any" value="${sp.leafVal?esc(String(sp.leafVal)):''}" placeholder="${Math.round(U.lu)}"> ${esc(state.currency)}</span></label><label>🍎 ${t('A fruit falls every','تسقط ثمرة كل')}<span class="cfg-in"><input id="cfgFruit" type="number" inputmode="decimal" min="0" step="any" value="${sp.fruitVal?esc(String(sp.fruitVal)):''}" placeholder="${Math.round(U.fu)}"> ${esc(state.currency)}</span></label><small class="hint">${t('Default: 100 per leaf and 500 per fruit, so every 500 you spend drops 5 leaves and a fruit. Leave empty for the default.','الافتراضي: 100 لكل ورقة و500 لكل ثمرة، فكل 500 تصرفها تُسقط 5 أوراق وثمرة. اتركه فارغًا للافتراضي.')}</small></div>
<div class="cfg-sec"><b>🧩 ${t('Arrange cards','ترتيب البطاقات')}</b>${co.map((k,i)=>`<div class="cfg-row"><span>${CN[k]}</span><span class="cfg-ar"><button data-cfgc="${i}" data-d="-1" ${i?'':'disabled'}>↑</button><button data-cfgc="${i}" data-d="1" ${i<co.length-1?'':'disabled'}>↓</button></span></div>`).join('')}</div>
<div class="cfg-sec"><b>🔣 ${t('Expense icons','أيقونات المصروفات')}</b><small class="hint">${t('Change the icon or name, move it, or remove it from the list (↺ brings it back).','غيّر الأيقونة أو الاسم، أو انقلها، أو احذفها من القائمة (↺ لإرجاعها).')}</small>${all.map((c,i)=>{const off=hide.includes(c[0]);return `<div class="cfg-row cat ${off?'off':''}"><input class="cfg-e" data-cfge="${c[0]}" maxlength="8" value="${esc(c[1])}"><input class="cfg-n" data-cfgn="${c[0]}" maxlength="24" value="${esc(spName(c))}"><span class="cfg-ar"><button data-cfgu="${i}" data-d="-1" ${i?'':'disabled'}>↑</button><button data-cfgu="${i}" data-d="1" ${i<all.length-1?'':'disabled'}>↓</button><button data-cfgh="${c[0]}">${off?'↺':'✕'}</button></span></div>`;}).join('')}<button class="sp-cancel" id="cfgReset">${t('Reset icons','إعادة الأيقونات')}</button></div>
<div class="sp-sh-b"><button class="sp-addbtn" id="cfgDone">${t('Done','تم')}</button></div></div>`;}
function bindSpCfg(){
 const sp=state.spend,rr=()=>{const sh=document.querySelector('.sp-sheet'),y=sh?sh.scrollTop:0;render();const s2=document.querySelector('.sp-sheet');if(s2)s2.scrollTop=y;},q=x=>document.querySelector(x),cf=()=>{sp.cats=sp.cats||{};sp.cats.ed=sp.cats.ed||{};sp.cats.hide=sp.cats.hide||[];return sp.cats;};
 q('#cfgLeaf').onchange=e=>{sp.leafVal=Math.max(0,Number(e.target.value)||0);save();rr();};
 q('#cfgFruit').onchange=e=>{sp.fruitVal=Math.max(0,Number(e.target.value)||0);save();rr();};
 document.querySelectorAll('[data-cfgc]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.cfgc),j=i+Number(b.dataset.d),o=spCardOrder();if(j<0||j>=o.length)return;[o[i],o[j]]=[o[j],o[i]];sp.cardOrder=o;save();rr();});
 document.querySelectorAll('[data-cfgu]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.cfgu),j=i+Number(b.dataset.d),o=spCatsAll().map(c=>c[0]);if(j<0||j>=o.length)return;[o[i],o[j]]=[o[j],o[i]];cf().order=o;save();rr();});
 document.querySelectorAll('[data-cfgh]').forEach(b=>b.onclick=()=>{const c=cf(),id=b.dataset.cfgh;c.hide=c.hide.includes(id)?c.hide.filter(x=>x!==id):c.hide.concat(id);save();rr();});
 document.querySelectorAll('[data-cfge]').forEach(inp=>inp.onchange=()=>{const c=cf(),id=inp.dataset.cfge;c.ed[id]=Object.assign({},c.ed[id],{e:inp.value.trim()});save();rr();});
 document.querySelectorAll('[data-cfgn]').forEach(inp=>inp.onchange=()=>{const c=cf(),id=inp.dataset.cfgn;c.ed[id]=Object.assign({},c.ed[id],{n:inp.value.trim()});save();rr();});
 q('#cfgReset').onclick=()=>{if(!confirm(t('Reset all expense icons, names and order?','إعادة كل الأيقونات والأسماء والترتيب؟')))return;sp.cats={};save();rr();};
 q('#cfgDone').onclick=q('#spBg').onclick=()=>{try{history.back()}catch{spendSheet=null;render();}};
}
function renderSpend(){
 const ar=state.language==='ar';document.documentElement.lang=ar?'ar':'en';document.documentElement.dir=ar?'rtl':'ltr';
 const app=document.querySelector('#app');
 if(spendView==='history'){
  const today=todayISO(),cs=spStartFor(today),groups={};state.spend.entries.forEach(e=>{if(e.date>=cs)return;const k=spStartFor(e.date);(groups[k]=groups[k]||[]).push(e);});
  const keys=Object.keys(groups).sort().reverse(),all=Object.keys(groups).concat([cs]).sort();
  const items=keys.map(k=>{const es=groups[k],tot=es.reduce((a,e)=>a+e.amount,0),nx=all[all.indexOf(k)+1],end=spAdd(nx,-1),open=spHistOpen.has(k),days={};es.forEach(e=>(days[e.date]=days[e.date]||[]).push(e));
   return `<section class="sp-card sp-hp"><button class="sp-hhead" data-sphk="${k}"><span><b>${esc(spFmt(k,{day:'numeric',month:'short'}))} – ${esc(spFmt(end,{day:'numeric',month:'short',year:'numeric'}))}</b><small>${es.length} ${t('expenses','مصروف')}</small></span><strong>${spM(tot)}</strong><i>${open?'▴':'▾'}</i></button>${open?`<div class="sp-det">${Object.keys(days).sort().reverse().map(d=>`<div class="sp-dh"><span>${esc(spFmt(d,{weekday:'short',day:'numeric',month:'short'}))}</span><b>${spM(days[d].reduce((a,e)=>a+e.amount,0))}</b></div>${days[d].map(e=>spRow(e,false)).join('')}`).join('')}</div>`:''}</section>`;}).join('');
  app.innerHTML=`<header class="sp-top sp-top-h"><div class="sp-hl"><button class="sp-back" id="spBack">${ar?'›':'‹'} ${t('Back','رجوع')}</button><strong>🕘 ${t('Previous month history','سجل الشهر السابق')}</strong></div></header><main class="sp-main">${items||`<p class="empty">${t('No past periods yet. Earlier periods will appear here.','لا توجد فترات سابقة بعد.')}</p>`}</main>`;
  document.querySelector('#spBack').onclick=()=>{try{history.back()}catch{spendView='main';render();}};
  document.querySelectorAll('[data-sphk]').forEach(b=>b.onclick=()=>{const k=b.dataset.sphk;spHistOpen.has(k)?spHistOpen.delete(k):spHistOpen.add(k);const y=window.scrollY;render();window.scrollTo(0,y);});
  return;}
 if(spendView==='orchard'){renderOrchard();return;}
 const S=spStats(),list=S.cur.slice().sort((a,b)=>a.date===b.date?a.id-b.id:a.date<b.date?-1:1),fruits=list.filter(e=>spCat(e.cat)[4]).length;
 const ws=spAdd(spWeekStart(S.today),spendWeek*7),wd=Array.from({length:7},(_,i)=>spAdd(ws,i)),sum=d=>state.spend.entries.filter(e=>e.date===d).reduce((a,e)=>a+e.amount,0),sums=wd.map(sum),wTot=sums.reduce((a,x)=>a+x,0),mx=Math.max(1,...sums);
 const det=spendDay&&wd.includes(spendDay)?state.spend.entries.filter(e=>e.date===spendDay).sort((a,b)=>a.id-b.id):null;
 const cats={};S.cur.forEach(e=>cats[e.cat]=(cats[e.cat]||0)+e.amount);const top=Object.entries(cats).sort((a,b)=>b[1]-a[1]).slice(0,4);
 const pct=S.budget>0?Math.min(100,S.total/S.budget*100):(S.total>0?100:0);
 const recentFor=(cat,cur)=>{const r=[];state.spend.entries.slice().reverse().forEach(e=>{if(e.cat!==cat)return;const ec=e.cur||state.currency;if(ec!==cur)return;const v=e.cur?e.orig:e.amount;if(!r.includes(v)&&r.length<3)r.push(v);});return r;};
 let sheet='';if(spendSheet&&spendSheet.cfg){sheet=spCfgSheet();}else if(spendSheet&&spendSheet.share){const rg=spendSheet.range,rr=spReport(rg);sheet=`<div class="sp-sheet-bg" id="spBg"></div><div class="sp-sheet"><div class="sp-sh-h"><span class="sp-ic big">📤</span><b>${t('Share report','مشاركة التقرير')}</b></div><div class="sp-days sp-rng">${[['day',t('Today','اليوم')],['week',t('Week','الأسبوع')],['month',t('Month','الشهر')]].map(([k,l])=>`<button class="sp-dp ${rg===k?'on':''}" data-sprng="${k}">${l}</button>`).join('')}</div><div class="sp-conv">${esc(rr.label)}<br><b>${spM(rr.total)}</b> · ${rr.es.length} ${t('expenses','مصروف')}</div><div class="sp-sh-b"><button class="sp-pdf" id="spShPdf">📄 PDF</button><button class="sp-wa" id="spShWa">WhatsApp</button></div><div class="sp-sh-b" style="margin-top:10px"><button class="sp-cancel" id="spCancel" style="flex:1">${t('Close','إغلاق')}</button></div></div>`;}else if(spendSheet&&spendSheet.top){sheet=spTopSheet();}else if(spendSheet){const c=spCat(spendSheet.cat),cur=spendSheet.cur||spDefCur(),q=recentFor(c[0],cur).concat([5,10,20,50,100]).filter((v,i,a)=>a.indexOf(v)===i).slice(0,5);
  sheet=`<div class="sp-sheet-bg" id="spBg"></div><div class="sp-sheet"><div class="sp-sh-h"><span class="sp-ic big" style="${c[4]?'background:'+c[4]+'22':''}">${c[1]}</span><b>${esc(spName(c))}</b>${spTripOn()?`<em class="sp-tripchip">✈️ ${t('Trip','رحلة')}</em>`:''}</div><div class="sp-amtrow"><input id="spAmt" type="text" inputmode="${uiGet('spcalc')?'none':'decimal'}" placeholder="0" autocomplete="off" value="${esc(spendSheet.amt||'')}"><select id="spCur" aria-label="${t('Currency','العملة')}">${spCurList().map(x=>`<option ${x===cur?'selected':''}>${x}</option>`).join('')}</select></div><div class="sp-conv" id="spConv"></div><button class="sp-calcbtn ${uiGet('spcalc')?'on':''}" id="spCalc">🧮 ${t('Calculator','آلة حاسبة')}</button>${uiGet('spcalc')?`<div class="sp-pad">${['7','8','9','÷','4','5','6','×','1','2','3','−','0','.','⌫','+'].map(k=>`<button data-pk="${k}" class="${/[÷×−+]/.test(k)?'op':''}">${k}</button>`).join('')}<button data-pk="C" class="clr">C</button><button data-pk="=" class="eq">=</button></div>`:''}<div class="sp-qs">${q.map(v=>`<button class="sp-q" data-spq="${v}">${v}</button>`).join('')}</div><input id="spNote" class="sp-note" type="text" maxlength="80" placeholder="${t('Add a note (optional)','أضف ملاحظة (اختياري)')}" value="${esc(spendSheet.note||'')}"><div class="sp-days"><button class="sp-dp ${spendSheet.date===S.today?'on':''}" data-spsd="0">${t('Today','اليوم')}</button><button class="sp-dp ${spendSheet.date===spAdd(S.today,-1)?'on':''}" data-spsd="1">${t('Yesterday','أمس')}</button>${spendSheet.cdate?`<button class="sp-dp ${spendSheet.date===spendSheet.cdate?'on':''}" data-spsd="2">${esc(spFmt(spendSheet.cdate,{weekday:'short',day:'numeric',month:'short'}))}</button>`:''}</div><div class="sp-sh-b"><button class="sp-cancel" id="spCancel">${t('Cancel','إلغاء')}</button><button class="sp-addbtn" id="spOk">${t('Add','إضافة')}</button></div></div>`;}
 const SKY=spSky(),ne=spendNew?state.spend.entries.find(e=>e.id===spendNew):null,FX=spFix(S.total,S.budget,S.total-(ne?ne.amount:0)),TR=spTree(list,spendNew,SKY.kind==='night',false,1,FX);
 const SPC={add:`<section class="sp-card sp-add"><button class="sp-addbtn" id="spAddBtn">${spendGrid?'✕':'＋'} ${t("Add today's expense",'أضف مصروف اليوم')}</button>${spTripOn()?`<div class="sp-trip">✈️ ${t('Trip mode','وضع الرحلة')}: ${esc(state.spend.trip.cur)} → ${esc(state.currency)}</div>`:''}${spendGrid?`<div class="sp-grid">${spCatsShown().map(c=>`<button class="sp-cat" data-spcat="${c[0]}"><i>${c[1]}</i><span>${esc(spName(c))}</span></button>`).join('')}</div>`:''}</section>`,week:`<section class="sp-card sp-week"><div class="sp-wh"><button class="sp-nav" id="spPrev" aria-label="prev">${ar?'›':'‹'}</button><div class="sp-wt"><b>${esc(spFmt(wd[0],{day:'numeric',month:'short'}))} – ${esc(spFmt(wd[6],{day:'numeric',month:'short'}))}</b><small>${spendWeek===0?t('This week','هذا الأسبوع'):''}</small></div><button class="sp-nav" id="spNext" ${spendWeek>=0?'disabled':''} aria-label="next">${ar?'‹':'›'}</button></div><div class="sp-wtot">${t('Week total','إجمالي الأسبوع')}<strong>${spM(wTot)}</strong></div><div class="sp-days7">${wd.map((d,i)=>`<button class="sp-day ${spendDay===d?'on':''} ${d===S.today?'today':''}" data-spd="${d}"><small>${esc(spFmt(d,{weekday:'short'}))}</small><span class="sp-bar"><i style="height:${Math.round(sums[i]/mx*32)+(sums[i]>0?4:0)}px"></i></span><b>${esc(spFmt(d,{day:'numeric'}))}</b></button>`).join('')}</div>${det?`<div class="sp-det in"><div class="sp-dh"><span>${esc(spFmt(spendDay,{weekday:'long',day:'numeric',month:'long'}))}</span><b>${spM(det.reduce((a,e)=>a+e.amount,0))}</b></div>${det.length?det.map(e=>spRow(e,true)).join(''):`<p class="empty">${t('No expenses this day.','لا مصروفات في هذا اليوم.')}</p>`}<button class="sp-addday" id="spAddDay">${spendDayGrid?'✕':'＋'} ${t('Add expense to','أضف مصروفًا إلى')} ${esc(spFmt(spendDay,{weekday:'long'}))}</button>${spendDayGrid?`<div class="sp-grid">${spCatsShown().map(c=>`<button class="sp-cat" data-spcat="${c[0]}" data-spdate="${spendDay}"><i>${c[1]}</i><span>${esc(spName(c))}</span></button>`).join('')}</div>`:''}</div>`:`<p class="hint sp-tap">${t('Tap a day to see its expenses.','اضغط على يوم لعرض مصروفاته.')}</p>`}</section>`,total:`<section class="sp-card sp-total"><div class="sp-th"><b>${t('Total until now','الإجمالي حتى الآن')}</b><small>${t('since','منذ')} ${esc(spFmt(S.start,{day:'numeric',month:'short'}))}</small></div><strong class="sp-big">${spM(S.total)}</strong><div class="sp-prog"><i class="${pct>85?'hot':''}" style="width:${pct.toFixed(0)}%"></i></div><div class="sp-3"><div><small>${t('Left','المتبقي')}</small><b class="${S.left<0?'neg':''}">${spM(S.left)}</b></div><div><small>${t('Per day','يوميًا')}</small><b>${spM(Math.round(S.avg))}</b></div><div><small>${t('Expenses','مصروفات')}</small><b>${list.length}</b></div></div>${top.length?`<div class="sp-tops">${top.map(([k,v])=>`<span class="sp-top1">${spCat(k)[1]} ${spM(v)}</span>`).join('')}</div>`:''}</section>`,hist:`<button class="sp-hist" id="spHist">🕘 ${t('Previous month history','سجل الشهر السابق')}</button>`};
 app.innerHTML=`<header class="sp-top sp-top-main ${SKY.kind==='night'?'night':''}" style="background:${SKY.bg}">${SKY.html}<div class="sp-hl"><div class="sp-toprow"><button class="sp-back" id="spBack">${ar?'›':'‹'} ${t('Back','رجوع')}</button><button class="sp-share" id="spShare" aria-label="${t('Share','مشاركة')}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4M8.6 13.4l6.8 4"/></svg></button><button class="sp-share" id="spCfg" aria-label="${t('Customize','تخصيص')}">${gearSvg}</button><button class="sp-share" id="spEye" aria-label="${state.hideAmounts?t('Show amounts','إظهار المبالغ'):t('Hide amounts','إخفاء المبالغ')}">${state.hideAmounts?eyeOffSvg:eyeSvg}</button></div><small>${t('LEFT TO SPEND','المتبقي للصرف')}</small><strong class="${S.left<0?'neg':''}">${spM(S.left)}</strong><span>${t('of','من')} ${spM(S.budget)} · ${t('spent','صُرف')} ${spM(S.total)}</span><button class="sp-topup" id="spTop">＋ ${t('Add money','أضف مبلغًا')}${S.added>0?` · ${spM(S.added)}`:''}</button></div><div class="sp-tree" id="spTreeBtn" role="button" tabindex="0">${TR.svg}<small class="sp-cnt">${state.hideAmounts?'•••• 🍃 · •• 🍎':`${TR.leavesLeft} 🍃 · ${TR.fruitsLeft} 🍎`}</small><span class="sp-walk">🚶 ${t('Walk through','تجوّل')} ›</span></div></header>
 <main class="sp-main">${svcBrand()}${svcNav('spend')}${spCardOrder().map(k=>SPC[k]).join('')}</main>${sheet}${spToast?`<div class="sp-toast">${esc(spToast)}</div>`:''}`;
 document.querySelector('#spBack').onclick=()=>{try{history.back()}catch{spendOpen=false;render();}};
 document.querySelector('#spAddBtn').onclick=()=>{spendGrid=!spendGrid;const y=window.scrollY;render();window.scrollTo(0,y);};
 document.querySelectorAll('[data-spcat]').forEach(b=>b.onclick=()=>{{const dd=b.dataset.spdate||S.today;spendSheet={cat:b.dataset.spcat,date:dd,cdate:(dd!==S.today&&dd!==spAdd(S.today,-1))?dd:'',cur:spDefCur(),amt:'',note:''};}try{history.pushState({l:'sps'},'')}catch{}render();const i=document.querySelector('#spAmt');if(i)i.focus();});
 document.querySelector('#spPrev').onclick=()=>{spendWeek--;spendDay=null;render();};
 document.querySelector('#spNext').onclick=()=>{if(spendWeek<0){spendWeek++;spendDay=null;render();}};
;{const ad=document.querySelector('#spAddDay');if(ad)ad.onclick=()=>{spendDayGrid=!spendDayGrid;const y=window.scrollY;render();window.scrollTo(0,y);};}
 document.querySelectorAll('[data-spd]').forEach(b=>b.onclick=()=>{const go=()=>{spendDay=spendDay===b.dataset.spd?null:b.dataset.spd;spendDayGrid=false;const y=window.scrollY;render();window.scrollTo(0,y);},old=document.querySelector('.sp-det');if(old){old.classList.add('out');setTimeout(go,170);}else go();});
 document.querySelectorAll('[data-spdel]').forEach(b=>b.onclick=()=>{const id=Number(b.dataset.spdel),e=state.spend.entries.find(x=>x.id===id);if(!e||!confirmDelete(spName(spCat(e.cat))))return;state.spend.entries=state.spend.entries.filter(x=>x.id!==id);save();const y=window.scrollY;render();window.scrollTo(0,y);});
 document.querySelector('#spCfg').onclick=()=>{spendSheet={cfg:true};try{history.pushState({l:'sps'},'')}catch{}render();};
 document.querySelector('#spEye').onclick=()=>{state.hideAmounts=!state.hideAmounts;save();const y=window.scrollY;render();window.scrollTo(0,y);};
 document.querySelector('#spTop').onclick=()=>{spendSheet={top:true};try{history.pushState({l:'sps'},'')}catch{}render();};
 document.querySelector('#spShare').onclick=()=>{spendSheet={share:true,range:'week'};try{history.pushState({l:'sps'},'')}catch{}render();};
 document.querySelector('#spTreeBtn').onclick=()=>{spendView='orchard';try{history.pushState({l:'spo'},'')}catch{}render();window.scrollTo(0,0);};
 document.querySelector('#spHist').onclick=()=>{spendView='history';try{history.pushState({l:'sph'},'')}catch{}render();window.scrollTo(0,0);};
 if(spendSheet&&spendSheet.cfg){bindSpCfg();}
 else if(spendSheet&&spendSheet.top){const sp=state.spend,i=document.querySelector('#tpAmt'),close=()=>{try{history.back()}catch{spendSheet=null;render();}};
  document.querySelector('#spCancel').onclick=document.querySelector('#spBg').onclick=close;
  i.oninput=()=>{const r=spEval(i.value),e=document.querySelector('#tpConv');e.textContent=spIsExpr(i.value)&&!isNaN(r)?`= ${r.toLocaleString('en-US',{maximumFractionDigits:2})}`:'';};
  document.querySelector('#tpOk').onclick=()=>{const v=spEval(i.value);if(!(v>0)){i.focus();return;}sp.topups=sp.topups||[];sp.topups.push({id:Date.now()+Math.random().toString(36).slice(2,5),date:todayISO(),amount:v,note:document.querySelector('#tpNote').value.trim().slice(0,80)});save();close();};
  document.querySelectorAll('[data-tpdel]').forEach(b=>b.onclick=()=>{sp.topups=(sp.topups||[]).filter(x=>String(x.id)!==b.dataset.tpdel);save();render();});}
 else if(spendSheet&&spendSheet.share){document.querySelectorAll('[data-sprng]').forEach(b=>b.onclick=()=>{spendSheet.range=b.dataset.sprng;render();});document.querySelector('#spShPdf').onclick=()=>spSharePdf(spendSheet.range);document.querySelector('#spShWa').onclick=()=>spShareWa(spendSheet.range);document.querySelector('#spCancel').onclick=document.querySelector('#spBg').onclick=()=>{try{history.back()}catch{spendSheet=null;render();}};}
 else if(spendSheet){const dt=()=>spendSheet.date,cu=()=>document.querySelector('#spCur').value,nt=()=>document.querySelector('#spNote').value;
  const conv=()=>{const raw=document.querySelector('#spAmt').value,ex=spIsExpr(raw),v=spEval(raw)||0,c=cu(),el=document.querySelector('#spConv');if(!el)return;const a=ex&&v?`= ${v.toLocaleString('en-US',{maximumFractionDigits:2})}`:'';const b=(c!==state.currency)?`≈ ${spM(fxConvert(v,c,state.currency))}  ·  1 ${c} = ${(fxConvert(1,c,state.currency)).toLocaleString('en-US',{maximumFractionDigits:4})} ${state.currency}`:'';el.textContent=[a,b].filter(Boolean).join('   ·   ');};
  document.querySelector('#spAmt').oninput=conv;conv();
  document.querySelector('#spCalc').onclick=()=>{spendSheet.amt=document.querySelector('#spAmt').value;spendSheet.note=nt();uiSet('spcalc',!uiGet('spcalc'));render();};
  document.querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>{const i=document.querySelector('#spAmt'),k=b.dataset.pk;let v=i.value;if(k==='C')v='';else if(k==='⌫')v=v.slice(0,-1);else if(k==='='){const r=spEval(v);if(!isNaN(r))v=String(r);}else{if(/[÷×−+]/.test(k)&&/[÷×−+*\/-]$/.test(v))v=v.slice(0,-1);v+=k;}i.value=v;conv();});
  document.querySelector('#spCur').onchange=()=>{const c=cu();if(spTripOn())state.spend.trip.cur=c;else state.spend.defCur=c===state.currency?'':c;save();spendSheet.amt=document.querySelector('#spAmt').value;spendSheet.note=nt();spendSheet.cur=c;render();const i=document.querySelector('#spAmt');if(i)i.focus();};
  document.querySelectorAll('[data-spq]').forEach(b=>b.onclick=()=>spSave(spendSheet.cat,Number(b.dataset.spq),dt(),cu(),nt()));
  document.querySelectorAll('[data-spsd]').forEach(b=>b.onclick=()=>{spendSheet.date=b.dataset.spsd==='2'?spendSheet.cdate:b.dataset.spsd==='1'?spAdd(S.today,-1):S.today;document.querySelectorAll('.sp-dp').forEach(x=>x.classList.toggle('on',x===b));});
  const ok=()=>{const v=spEval(document.querySelector('#spAmt').value);if(!(v>0)){document.querySelector('#spAmt').focus();return;}spSave(spendSheet.cat,v,dt(),cu(),nt());};
  document.querySelector('#spOk').onclick=ok;document.querySelector('#spAmt').onkeydown=e=>{if(e.key==='Enter'){const n=document.querySelector('#spNote');if(n)n.focus();}};document.querySelector('#spNote').onkeydown=e=>{if(e.key==='Enter')ok();};
  document.querySelector('#spCancel').onclick=document.querySelector('#spBg').onclick=()=>{try{history.back()}catch{spendSheet=null;render();}};}
}
function spEval(x){let s=String(x==null?'':x).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[×xX]/g,'*').replace(/÷/g,'/').replace(/[−–—]/g,'-').replace(/[,٫]/g,'.').replace(/\s+/g,'');if(!s)return NaN;if(!/^[0-9+\-*\/().]+$/.test(s)||/[*\/]{2}/.test(s))return NaN;s=s.replace(/[+\-*\/.]+$/,'');if(!s)return NaN;try{const v=Function('"use strict";return ('+s+')')();return isFinite(v)?Math.round(v*100)/100:NaN;}catch{return NaN;}}
function spIsExpr(x){return /[+\-*\/×÷xX−]/.test(String(x||'').replace(/^\s*-/,''))&&/[0-9]/.test(String(x||''));}
let planOpen=false,planScroll=0,settingsOpen=false,settingsScroll=0,sectionOpen=null,sectionScroll=0,pendingPop=false,afterPop=[],modalState=null;const planExpanded=new Set();
function billProjection(b){
 const out=[];if(!(num(b.annual)>0))return Array(12).fill(0);
 const f=billFreq(b),amt=billInstallment(b),first=b.firstDueDate||todayISO();let pays=[];
 for(let k=0;k<400;k++){const d=addMonths(first,k*f),m=monthsUntil(d);if(m>24)break;if(!(b.paid&&b.paid[d]))pays.push({d:m,a:amt});}
 let S=billSavedBase(b);
 for(let k=0;k<12;k++){
  if(k>0){pays=pays.filter(p=>{if(p.d<=k){S-=p.a;return false}return true});S=Math.max(0,S);}
  let cum=0,need=0;for(const p of pays.filter(p=>p.d-k<=12)){cum+=p.a;need=Math.max(need,(cum-S)/Math.max(1,p.d-k));}
  need=Math.max(0,need);const v=k===0?billReserve(b):need;out.push(v);S+=v;
 }
 return out;
}
function planProjection(){
 const rows=[];const bp=state.bills.map(b=>({b,v:billProjection(b)}));
 for(let k=0;k<12;k++){
  const bills=bp.map(x=>[x.b.name,x.v[k]]).filter(x=>x[1]>0);
  const inst=state.installments.map(x=>{const sch=installmentSchedule(x);const on=k===0?installmentReserve(x):(sch.some(r=>!r.paid&&monthsUntil(r.date)>=k)?instAmtApp(x)*instFactor(x):0);return [x.name,on];}).filter(x=>x[1]>0);
  const subs=(state.subscriptions||[]).map(x=>[x.name,(k===0?skipNow('subscription',x.id):isSkipped('subscription',x.id))?0:subReserveAt(x,k)]).filter(x=>x[1]>0);
  const debts=(state.debts||[]).map(x=>[x.name,k===0&&skipNow('debt',x.id)?0:debtReserveAt(x,k)]).filter(x=>x[1]>0);
  const em=k===0?emergencyMonthly():emergencyRaw(),ex=k===0?extraMonthly():extraRaw();
  const sum=a=>a.reduce((t0,x)=>t0+x[1],0);
  const d=new Date(new Date().getFullYear(),new Date().getMonth()+k,1);
  rows.push({k,label:d.toLocaleDateString(state.language==='ar'?'ar-u-ca-gregory-nu-latn':'en-US',{month:'long',year:'numeric'}),bills,inst,subs,debts,em,ex,tb:sum(bills),ti:sum(inst),ts:sum(subs),td:sum(debts),total:sum(bills)+sum(inst)+sum(subs)+sum(debts)+em+ex});
 }
 return rows;
}
function planRowHtml(r){
 const open=planExpanded.has(r.k);
 const items=(arr)=>arr.length?`<div class="plan-items">${arr.map(i=>`<span>${esc(i[0])}</span><b>${money(i[1])}</b>`).join('')}</div>`:'';
 const ln=(cls,label,val,arr)=>val>0?`<div class="breakdown-row"><span><i class="dot ${cls}"></i>${label}</span><b>${money(val)}</b></div>${arr?items(arr):''}`:'';
 return `<div class="plan-month ${open?'open':''} ${r.k===0?'now':''}"><button class="plan-head" data-planmonth="${r.k}" aria-expanded="${open}"><span class="plan-name">${esc(r.label)}${r.k===0?`<small>${t('This month','هذا الشهر')}</small>`:''}</span><span class="plan-total">${money(r.total)}</span><span class="fold-chev">${chevronSvg}</span></button>${open?`<div class="plan-body">${ln('bills',t('Bills reserve','مخصص الفواتير'),r.tb,r.bills)}${ln('installments',t('Installments','الأقساط'),r.ti,r.inst)}${ln('subscriptions',t('Subscriptions','الاشتراكات'),r.ts,r.subs)}${ln('debts',t('Debts','الديون'),r.td,r.debts)}${ln('emergency',t('Emergency fund','صندوق الطوارئ'),r.em)}${ln('extra',t('Extra savings','ادخار إضافي'),r.ex)}<div class="total-line"><span>${t('Total to transfer','إجمالي المبلغ للتحويل')}</span><strong>${money(r.total)}</strong></div></div>`:''}</div>`;
}
function renderPlan(){
 const ar=state.language==='ar';document.documentElement.lang=ar?'ar':'en';document.documentElement.dir=ar?'rtl':'ltr';
 const rows=planProjection(),sum=rows.reduce((a,r)=>a+r.total,0);
 document.querySelector('#app').innerHTML=`<header class="top plan-top"><button class="lang-toggle" id="planBack">${ar?'›':'‹'} ${t('Back','رجوع')}</button><div class="plan-title"><h1>📅 ${t('Next 12 months','الأشهر الـ 12 القادمة')}</h1></div></header><main><section class="hero"><div class="eyebrow">${t('TOTAL TO TRANSFER IN 12 MONTHS','إجمالي التحويل خلال 12 شهرًا')}</div><div class="hero-amount">${money(sum)}</div><p>${esc(rows[0].label)} – ${esc(rows[11].label)} · ${t('average','المتوسط')} ${money(sum/12)} ${t('per month','شهريًا')}</p></section><p class="hint plan-note-top">${t('Tap a month to see its breakdown. Future months assume you save each month as planned and pay every bill, installment and subscription on time.','اضغط على الشهر لعرض تفاصيله. الأشهر القادمة تفترض أنك تدّخر كل شهر كما هو مخطط وتسدد كل الفواتير والأقساط والاشتراكات في موعدها.')}</p><section class="panel plan-list">${rows.map(planRowHtml).join('')}</section></main>`;
 document.querySelector('#planBack').onclick=()=>{try{history.back()}catch{planOpen=false;render();}};
 document.querySelectorAll('[data-planmonth]').forEach(b=>b.onclick=()=>{const k=Number(b.dataset.planmonth);if(planExpanded.has(k))planExpanded.delete(k);else planExpanded.add(k);const y=window.scrollY;renderPlan();window.scrollTo(0,y);});
}
const vaultIconSvg=`<img src="${vaultUrl}" alt="" class="ic-img" draggable="false">`;
const gearSvg='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
function syncInfoText(){const at=Number(state.googleDriveLastSyncAt)||0;const when=at?new Date(at).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'}):(state.googleDriveLastSync||'');return when?`${t('Last sync','آخر مزامنة')}: ${when}`:t('Not synced yet','لم تتم المزامنة بعد');}
function heroSyncHtml(){return `<div class="hero-sync">${state.googleDriveConnected?`<button class="sync-link" id="heroSync">↻ ${t('Sync now','مزامنة الآن')}</button><span id="heroSyncInfo"> · ${esc(syncInfoText())}</span>`:`<button class="sync-link" id="heroSetupSync">☁ ${t('Set up Google Drive sync','إعداد مزامنة Google Drive')}</button>`}</div>`;}
function updateHeroSync(msg){const el=document.querySelector('#heroSyncInfo');if(el)el.textContent=' · '+(msg||syncInfoText());}
const SECTIONS=[['bills','🧾','Bills','الفواتير',()=>billsPanel(),()=>billMonthly()],['installments','💳','Installments','الأقساط',()=>installmentsPanel(),()=>installmentMonthly()],['subs','📱','Subscriptions','الاشتراكات',()=>subscriptionsPanel(),()=>subscriptionMonthly()],['debts','🤝','Debts','الديون',()=>debtsPanel(),()=>debtMonthly()],['emergency','🛟','Emergency','الطوارئ',()=>emergencyPanel(),()=>emergencyMonthly()],['extra','🎯','Extra goals','أهداف إضافية',()=>extraPanel(),()=>extraMonthly()]];
const numFmt=n=>Number(n||0).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:0});
const QUOTES=[["Small steps taken every day build a life you are proud of.", "الخطوات الصغيرة كل يوم تبني حياة تفخر بها."], ["Success is a habit you repeat, not a moment you wait for.", "النجاح عادة تكررها، لا لحظة تنتظرها."], ["Grow a little each day and the years will do the rest.", "انمُ قليلًا كل يوم وستتكفل السنوات بالباقي."], ["Good character is built in quiet choices no one sees.", "الشخصية الطيبة تُبنى في قرارات هادئة لا يراها أحد."], ["Patience turns effort into results.", "الصبر يحوّل الجهد إلى نتائج."], ["Be the person your future self thanks.", "كن الشخص الذي سيشكره مستقبلك."], ["A kind word costs nothing and can change a whole day.", "الكلمة الطيبة لا تكلف شيئًا وقد تغيّر يومًا كاملًا."], ["Mistakes are lessons that arrived early.", "الأخطاء دروس جاءت مبكرة."], ["Discipline is choosing what you want most over what you want now.", "الانضباط أن تختار ما تريده أكثر على ما تريده الآن."], ["Your habits plant the garden you will walk in tomorrow.", "عاداتك تزرع الحديقة التي ستمشي فيها غدًا."], ["Start where you stand; the road appears as you walk.", "ابدأ من حيث تقف؛ فالطريق يظهر وأنت تمشي."], ["Humility keeps the door to learning open.", "التواضع يُبقي باب التعلم مفتوحًا."], ["Honesty is the strongest foundation of trust.", "الصدق أقوى أساس للثقة."], ["Saving today is a gift to the person you will become.", "الادخار اليوم هدية للشخص الذي ستصبحه."], ["Courage is taking the next step while still afraid.", "الشجاعة أن تخطو الخطوة التالية وأنت ما زلت خائفًا."], ["Progress counts even when it is slow.", "التقدم يُحسب حتى وإن كان بطيئًا."], ["Gratitude turns enough into plenty.", "الامتنان يحوّل الكفاية إلى وفرة."], ["Listen more than you speak and you will learn twice as much.", "استمع أكثر مما تتكلم وستتعلم ضعف ما تتعلم."], ["A calm mind decides better than an anxious one.", "العقل الهادئ يقرر أفضل من العقل القلق."], ["Do the hard thing first and the day gets lighter.", "افعل الأصعب أولًا فيخفّ يومك."], ["Respect is earned in small moments of fairness.", "الاحترام يُكتسب في لحظات صغيرة من الإنصاف."], ["Dream big, plan small, act today.", "احلم كبيرًا، وخطط بتفصيل، وتحرك اليوم."], ["Generosity makes you richer than any balance.", "الكرم يجعلك أغنى من أي رصيد."], ["Every expert was once a beginner who kept going.", "كل خبير كان يومًا مبتدئًا واصل المسير."], ["Forgive quickly and carry only what helps you grow.", "سامح بسرعة، واحمل فقط ما يساعدك على النمو."], ["Wealth grows slowly for those who stay consistent.", "الثروة تنمو ببطء لمن يداوم."], ["Be punctual with your promises.", "كن دقيقًا في وعودك."], ["Focus is the quiet engine of success.", "التركيز هو المحرك الهادئ للنجاح."], ["Treat everyone as if they matter, because they do.", "عامل الجميع كأنهم مهمون، لأنهم كذلك."], ["Rest is part of the work, not the opposite of it.", "الراحة جزء من العمل وليست عكسه."], ["Today's effort is tomorrow's ease.", "جهد اليوم هو راحة الغد."], ["Keep learning something new until your last day.", "واصل تعلّم شيء جديد حتى آخر يوم في عمرك."], ["A good name is worth more than a full pocket.", "السمعة الطيبة أغلى من جيب ممتلئ."], ["Comparing yourself to others steals your own progress.", "مقارنة نفسك بالآخرين تسرق تقدمك."], ["Give every riyal a job before the month begins.", "امنح كل ريال مهمة قبل أن يبدأ الشهر."], ["Consistency beats intensity.", "الاستمرارية تتفوق على الحماسة المؤقتة."], ["Speak with kindness even when you disagree.", "تكلم بلطف حتى عندما تختلف."], ["Failure is only final if you stop.", "الفشل نهائي فقط إذا توقفت."], ["Do not wait for perfect conditions; begin and improve along the way.", "لا تنتظر الظروف المثالية؛ ابدأ وحسّن أثناء الطريق."], ["Strong people are gentle because they have nothing to prove.", "الأقوياء لطفاء لأنهم لا يحتاجون إلى إثبات شيء."], ["Own your mistakes and they lose their power over you.", "اعترف بأخطائك فتفقد سلطتها عليك."], ["Wisdom is knowing which battles to leave.", "الحكمة أن تعرف أي المعارك تتركها."], ["A clear goal makes a hard path simple.", "الهدف الواضح يجعل الطريق الصعب بسيطًا."], ["Show up even on the days you do not feel like it.", "احضر حتى في الأيام التي لا ترغب فيها."], ["Work with honesty and the rewards will follow.", "اعمل بأمانة وستأتي المكافآت."], ["Stay curious; questions open more doors than answers.", "ابقَ فضوليًا؛ فالأسئلة تفتح أبوابًا أكثر من الإجابات."], ["Your time is your real currency, so spend it wisely.", "وقتك هو عملتك الحقيقية فأنفقه بحكمة."], ["Lift others as you climb.", "ارفع الآخرين وأنت تصعد."], ["Small savings repeated become big security.", "المدخرات الصغيرة المتكررة تصبح أمانًا كبيرًا."], ["Peace of mind is the best return on any investment.", "راحة البال أفضل عائد على أي استثمار."], ["Choose growth over comfort when it matters.", "اختر النمو على الراحة حين يهم الأمر."], ["A steady heart handles every storm.", "القلب الثابت يتحمل كل عاصفة."], ["Be reliable and doors will open without knocking.", "كن موثوقًا وستُفتح لك الأبواب دون أن تطرق."], ["What you repeat, you become.", "ما تكرره تصبح عليه."], ["Let your actions speak first and loudest.", "دع أفعالك تتكلم أولًا وبأعلى صوت."], ["Learning never expires.", "التعلم لا تنتهي صلاحيته."], ["Praise in public, advise in private.", "امدح علنًا وانصح سرًا."], ["Waste less and appreciate more.", "أسرف أقل، وقدّر أكثر."], ["Every setback carries a hidden lesson.", "كل انتكاسة تحمل درسًا مخفيًا."], ["Be proud of how far you have come.", "افخر بالمسافة التي قطعتها."], ["Money is a tool; character decides how it is used.", "المال أداة، والشخصية هي التي تقرر كيف يُستخدم."], ["Keep your word even when it costs you.", "أوفِ بكلمتك حتى لو كلّفتك."], ["Slow growth is still growth.", "النمو البطيء يبقى نموًا."], ["Surround yourself with people who make you better.", "أحط نفسك بأشخاص يجعلونك أفضل."], ["A thankful heart finds something good everywhere.", "القلب الشاكر يجد خيرًا في كل مكان."], ["Decide with your values, not your mood.", "قرر بقيمك لا بمزاجك."], ["Ambition with kindness is unstoppable.", "الطموح مع اللطف لا يُقهر."], ["Finish what you start.", "أنهِ ما بدأته."], ["Your effort today is a deposit in tomorrow's success.", "جهدك اليوم وديعة في نجاح الغد."], ["Greatness is built from ordinary days done well.", "العظمة تُبنى من أيام عادية أُتقنت."], ["Teach what you know and you will learn it twice.", "علّم ما تعرف فستتعلمه مرتين."], ["A smile is the simplest form of generosity.", "الابتسامة أبسط صور الكرم."], ["Do not fear slow progress; fear standing still.", "لا تخف من البطء، بل خف من الوقوف."], ["Be the calm in someone else's day.", "كن الهدوء في يوم شخص آخر."], ["Plan for the rainy day while the sun is out.", "خطط ليوم المطر والشمس ساطعة."], ["Invest in skills; no one can take them away.", "استثمر في المهارات فلا يستطيع أحد أخذها منك."], ["Patience with others is patience with yourself.", "الصبر على الآخرين صبر على نفسك."], ["Choose effort over excuses.", "اختر الجهد على الأعذار."], ["Respect your body; it carries every dream.", "احترم جسدك فهو يحمل كل أحلامك."], ["The best answer to doubt is steady success.", "أفضل رد على الشك هو نجاح ثابت."], ["Keep learning from people younger and older than you.", "واصل التعلم ممن هم أصغر منك وأكبر."], ["Let your goals be bigger than your fears.", "اجعل أهدافك أكبر من مخاوفك."], ["Say thank you often and mean it.", "قل شكرًا كثيرًا وبصدق."], ["Budget with purpose and spend without guilt.", "ضع ميزانية بهدف وأنفق دون ذنب."], ["Good things come to those who prepare for them.", "الخير يأتي لمن استعد له."], ["A humble start does not limit a great finish.", "البداية المتواضعة لا تحدّ من النهاية العظيمة."], ["Choose peace over proving a point.", "اختر السلام على إثبات وجهة نظرك."], ["Today is a fresh page, so write it well.", "اليوم صفحة جديدة، فاكتبها جيدًا."], ["Keep your standards high and your heart soft.", "اجعل معاييرك عالية وقلبك لينًا."], ["Work hard in silence and let results introduce you.", "اعمل بجد في صمت ودع النتائج تعرّف بك."], ["Think long term; most good things take time.", "فكّر على المدى البعيد؛ فأغلب الخير يحتاج وقتًا."], ["Own your day before it owns you.", "امتلك يومك قبل أن يمتلكك."], ["Trust the process and keep moving.", "ثق بالرحلة وواصل المسير."], ["Be the kind of person you would want as a friend.", "كن الصديق الذي تتمنى أن يكون لك."], ["Doing your best is already a success.", "بذل أقصى ما عندك هو نجاح بحد ذاته."], ["Protect your energy and spend it on what grows you.", "احمِ طاقتك وأنفقها فيما يُنميك."], ["Every day you save is a day your future thanks you.", "كل يوم تدخر فيه يوم يشكرك عليه مستقبلك."], ["Stay teachable and you will never stop improving.", "ابقَ قابلًا للتعلم ولن تتوقف عن التحسن."], ["Integrity is doing right when no one is watching.", "النزاهة أن تفعل الصواب حين لا يراك أحد."], ["Believe in steady steps; they carry you farther than leaps.", "آمن بالخطوات الثابتة فهي تحملك أبعد من القفزات."]];
let quoteShift=0;
const quoteIdx=()=>{const [y,m,d]=todayISO().split("-").map(Number);return (((Math.floor(Date.UTC(y,m-1,d)/864e5)+quoteShift)%QUOTES.length)+QUOTES.length)%QUOTES.length;};
const quoteInner=()=>{const q=QUOTES[quoteIdx()];return `<small>${t("Quote of the day","اقتباس اليوم")}</small><p>${esc(state.language==='ar'?q[1]:q[0])}</p>`;};
const quoteCard=()=>`<section class="quote-card" id="quoteCard" role="button" tabindex="0">${quoteInner()}</section>`;
const ovTab=()=>uiGet('ovtab','commit')==='items'?'items':'commit';
function commitGrid(){return `<div class="commit-grid">${SECTIONS.map(x=>`<button class="commit-tile" data-opensec="${x[0]}"><i>${x[1]}</i><span>${t(x[2],x[3])}</span><b>${numFmt(x[5]())}</b></button>`).join('')}</div>`;}
function commitCard(){
 const tot=SECTIONS.reduce((a,x)=>a+x[5](),0);
 return `<section class="panel commit-card"><div class="section-head"><div><h2>${t('Commitments','الالتزامات')}</h2><p>${t('Tap an icon to open it','اضغط على أيقونة لفتحها')}</p></div><b class="commit-total">${money(tot)}</b></div><div class="commit-grid">${SECTIONS.map(x=>`<button class="commit-tile" data-opensec="${x[0]}"><i>${x[1]}</i><span>${t(x[2],x[3])}</span><b>${numFmt(x[5]())}</b></button>`).join('')}</div></section>`;
}
function openSection(key){
 const was=sectionOpen;if(!was)sectionScroll=window.scrollY;sectionOpen=key;uiSet('fold:'+key,true);
 if(!was){const go=()=>{try{history.pushState({l:'sec'},'')}catch{}};if(pendingPop)afterPop.push(go);else go();}
 if(!was)void autoFx();
 render();window.scrollTo(0,0);
}
function renderSection(){
 const ar=state.language==='ar',sec=SECTIONS.find(x=>x[0]===sectionOpen);if(!sec){sectionOpen=null;render();return;}
 document.documentElement.lang=ar?'ar':'en';document.documentElement.dir=ar?'rtl':'ltr';
 document.querySelector('#app').innerHTML=`<header class="top plan-top"><button class="lang-toggle" id="secBack">${ar?'›':'‹'} ${t('Back','رجوع')}</button><div class="plan-title"><h1>${sec[1]} ${t(sec[2],sec[3])}</h1><p class="sec-total">${money(sec[5]())}</p></div></header><main class="sect-page">${sec[4]()}</main>`;
 qs('#secBack').onclick=()=>{try{history.back()}catch{sectionOpen=null;render();}};
 bind();
}
let greetEdit=false;
function greetParts(){const h=new Date().getHours(),ar=state.language==='ar';let g,ic;if(h>=5&&h<12){g=t('Good morning','صباح الخير');ic='🌅';}else if(h>=12&&h<17){g=t('Good afternoon','طاب يومك');ic='☀️';}else if(h>=17&&h<21){g=t('Good evening','مساء الخير');ic='🌇';}else{g=t('Good night','ليلة سعيدة');ic='🌙';}return {g,ic};}
let wbAnim=true;
function waterCard(){
 const inc=incomeTotal(),S=spStats(),left=S.left,r=inc>0?Math.max(0,Math.min(1,left/inc)):0,hide=state.hideAmounts,low=r<.2,anim=wbAnim;wbAnim=false;
 const burst=wbSpark;wbSpark=false;const done=transferredNow(),al=totalTransfer(),ra=inc>0?Math.max(0,Math.min(1,al/inc)):0,pc=x=>x<10&&x>0?(Math.round(x*10)/10):Math.round(x);
 const c1=low?'#ffc58a':'#9fd2f5',c2=low?'#ee7a43':'#3f86cf';
 const yTop=32,yBot=189,yG=yBot-(yBot-yTop)*r,yB=yBot-(yBot-yTop)*ra,CX=46;
 const gHW=y=>36-.0723*(y-16),bHW=y=>y<=46?9:y>=84?29:9+(y-46)*(20/38);
 const bub=(x0,x1,n,sd)=>{const q=spRng(sd);let o='';for(let i=0;i<n;i++){const x=x0+q()*(x1-x0),y=4+q()*150,rr=.5+q()*1.1;o+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr.toFixed(2)}" fill="#fff" fill-opacity="${(.35+q()*.4).toFixed(2)}"/>`;}return o;};
 const water=(y,hw,id,ry,extra)=>`<g class="${anim?'wb-rise':''}" style="--d:${(yBot-y).toFixed(0)}px"><g transform="translate(0 ${y.toFixed(1)})"><rect x="0" y="0" width="120" height="220" fill="url(#${id})"/><rect x="0" y="0" width="120" height="220" fill="url(#wbSh)"/>${extra}<ellipse cx="${CX}" cy="0" rx="${hw.toFixed(1)}" ry="${ry}" fill="${c1}" stroke="#fff" stroke-opacity=".7" stroke-width=".8"/></g></g>`;
 const defs=`<linearGradient id="wbSh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#05304f" stop-opacity=".3"/><stop offset=".2" stop-color="#fff" stop-opacity=".14"/><stop offset=".7" stop-color="#05304f" stop-opacity="0"/><stop offset="1" stop-color="#05304f" stop-opacity=".32"/></linearGradient><linearGradient id="wbW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient><linearGradient id="wbBw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd2f5"/><stop offset="1" stop-color="#3f86cf"/></linearGradient><linearGradient id="wbBase" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef6fa"/><stop offset="1" stop-color="#b3cdd9"/></linearGradient><linearGradient id="wbCap" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#848b91"/><stop offset=".4" stop-color="#eef1f3"/><stop offset=".75" stop-color="#b9c0c5"/><stop offset="1" stop-color="#7a8187"/></linearGradient>`;
 const tk=(hw)=>[.75,.5,.25].map(f=>{const y=yBot-(yBot-yTop)*f,x=CX+hw(y)+5;return `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x+6).toFixed(1)}" y2="${y.toFixed(1)}" stroke="#9db8c4" stroke-width="1.2"/><text x="${(x+9).toFixed(1)}" y="${(y+3).toFixed(1)}" font-size="8" font-weight="600" fill="#9aa6aa">${Math.round(f*100)}</text>`;}).join('');
 const bodyD='M35 28 L57 28 L57 46 C57 60 77 62 77 86 L77 188 Q77 198 67 198 L25 198 Q15 198 15 188 L15 86 C15 62 35 60 35 46Z';
 const bottle=`<svg viewBox="0 0 120 210" class="wb-svg" role="img" aria-label="${t('Set aside','المحجوز')}"><defs>${defs}<clipPath id="wbBc"><path d="${bodyD}"/></clipPath></defs><path d="${bodyD}" fill="#eaf4fb" fill-opacity=".4"/><g clip-path="url(#wbBc)">${ra>0?water(yB,bHW(yB),'wbBw',2.8,bub(18,74,34,7)):''}<path d="M20 90 L20 182" stroke="#fff" stroke-opacity=".6" stroke-width="3.4" stroke-linecap="round"/><path d="M72 96 L72 176" stroke="#fff" stroke-opacity=".28" stroke-width="2" stroke-linecap="round"/><path d="M15 190 Q46 182 77 190 L77 198 L15 198Z" fill="#fff" fill-opacity=".35"/><path d="M30 198 Q34 190 46 191 Q58 190 62 198" stroke="#7d9fb0" stroke-opacity=".6" stroke-width="1.2" fill="none"/></g><path d="${bodyD}" fill="none" stroke="#8fb0bf" stroke-width="1.5"/><rect x="33" y="27" width="26" height="3.4" rx="1.4" fill="#eef2f4" stroke="#a9b6bd" stroke-width=".8"/><rect x="33" y="9" width="26" height="19" rx="3.5" fill="url(#wbCap)" stroke="#6f777d" stroke-width="1.1"/><path d="M38 11v15M42 11v15M46 11v15M50 11v15M54 11v15" stroke="#6f777d" stroke-width=".9" opacity=".45"/>${tk(bHW)}</svg>`;
 const inner='M10 16 L22 182 Q23 189 30 189 L62 189 Q69 189 70 182 L82 16Z';
 const facets=[30,38,46,54,62].map(x=>`<path d="M${x} 130 L${x} 186" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>`).join('');
 const glass=`<svg viewBox="0 0 120 210" class="wb-svg" role="img" aria-label="${t('Left to spend','المتبقي للصرف')}"><defs>${defs}<clipPath id="wbGc"><path d="${inner}"/></clipPath></defs><path d="${inner}" fill="#eaf4fb" fill-opacity=".42"/><g clip-path="url(#wbGc)">${r>0?water(yG,gHW(yG),'wbW',3.4,bub(24,68,30,11)):''}${facets}<path d="M24 118 Q46 108 68 118" stroke="#fff" stroke-opacity=".6" stroke-width="1.6" fill="none"/></g><path d="M22 189 L70 189 L71 194 Q70 200 62 200 L30 200 Q22 200 21 194Z" fill="url(#wbBase)" stroke="#9db8c4" stroke-width="1"/><path d="M28 195 L64 195" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/><path d="M6 16 L19 190 M86 16 L73 190" stroke="#8fb0bf" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M15 30 L24 166" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/><path d="M77 36 L71 150" stroke="#fff" stroke-opacity=".3" stroke-width="2" stroke-linecap="round"/><ellipse cx="46" cy="16" rx="40" ry="5.6" fill="#f2fafd" fill-opacity=".35" stroke="#8fb0bf" stroke-width="1.6"/><ellipse cx="46" cy="16" rx="36" ry="4.2" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width=".9"/>${tk(y=>gHW(y)+3)}</svg>`;
 const sideQ=state.sideCard==='quote',items=dueThisMonth(),pn=items.filter(i=>i.paid).length,dl=items.filter(i=>!i.paid).reduce((a,i)=>a+i.amount,0),nx=items.find(i=>!i.paid),C=163.4;
 const swap=`<button class="mc-swap" id="mcSwap" aria-label="${t('Switch card','تبديل البطاقة')}">⇄</button>`;
 const qq=QUOTES[quoteIdx()];
 const mini=sideQ?`<section class="mini-card mq" id="mqGo" role="button" tabindex="0">${swap}<b class="mc-h">💬 ${t('Quote of the day','اقتباس اليوم')}</b><p class="mq-p" id="mqP">${esc(state.language==='ar'?qq[1]:qq[0])}</p><small class="mc-s">${t('Tap for another','اضغط لاقتباس آخر')}</small></section>`:items.length?`<section class="mini-card" id="duGo" role="button" tabindex="0">${swap}<b class="mc-h">🗓 ${t('Due this month','المستحق هذا الشهر')}</b><div class="mc-ring"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="#e6ecdc" stroke-width="7"/>${pn?`<circle cx="32" cy="32" r="26" fill="none" stroke="#5cb04f" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(C*pn/items.length).toFixed(1)} ${C}" transform="rotate(-90 32 32)"/>`:''}</svg><span>${pn}/${items.length}</span></div><span class="mc-k">${t('Left to pay','المتبقي للدفع')}</span><b class="mc-n">${money(dl)}</b>${nx?`<small class="mc-s">${t('Next','التالي')}: ${esc(nx.name)}</small>`:`<small class="mc-s">✅ ${t('All paid','الكل مدفوع')}</small>`}</section>`:`<section class="mini-card" id="duGo" role="button" tabindex="0">${swap}<b class="mc-h">🍃 ${t('Today','اليوم')}</b><div class="mc-ring"><span style="position:static;font-size:30px">🍎</span></div><span class="mc-k">${t('Spent today','مصروف اليوم')}</span><b class="mc-n">${moneyH(state.spend.entries.filter(e=>e.date===todayISO()).reduce((a,e)=>a+e.amount,0))}</b><small class="mc-s">${t('Tap to open','اضغط للفتح')}</small></section>`;
 return `<div class="wb-row"><section class="wb-card" id="wbGo" role="button" tabindex="0"><b class="wb-t">💧 ${t('How much will you drink on this month\'s Bostan trip?','كم ستشرب في رحلة بستان هذا الشهر؟')}</b><div class="wb-grid"><div class="wb-col"><div class="wb-bw ${burst?'burst':''}">${bottle}${(burst||done)?(()=>{const q=spRng(burst?21:9);let o='';for(let i=0;i<(burst?14:6);i++)o+=`<i class="wb-sp" style="left:${(4+q()*84).toFixed(0)}%;top:${(q()*92).toFixed(0)}%;animation-delay:${(q()*1.8).toFixed(1)}s">✦</i>`;return o;})():''}</div><span class="wb-k">${t('Set aside','المحجوز')}</span><b>${moneyH(al)}</b><small>${hide?'••':pc(ra*100)+'%'}</small></div><div class="wb-col">${glass}<span class="wb-k">${t('Left to spend','المتبقي')}</span><b class="${left<0?'negative':''}">${moneyH(left)}</b><small>${hide?'••':pc(r*100)+'%'}</small></div></div></section>${mini}</div>`;
}
function greetHtml(){const {g,ic}=greetParts(),n=(state.userName||'').trim();
 if(greetEdit)return `<section class="greet editing"><input id="greetInput" type="text" maxlength="40" value="${esc(n)}" placeholder="${t('Your name','اسمك')}"><button class="primary" id="greetSave">${t('Save','حفظ')}</button></section>`;
 return `<section class="greet" id="greetCard" role="button" tabindex="0"><span class="greet-ic">${ic}</span><div class="greet-txt"><small>${g}</small><b>${n?esc(n):t('Tap to add your name','اضغط لإضافة اسمك')}</b></div></section>`;}
function bindGreet(){const c=document.querySelector('#greetCard');if(c)c.onclick=()=>{greetEdit=true;render();const i=document.querySelector('#greetInput');if(i)i.focus();};
 const sv=document.querySelector('#greetSave');if(sv){const done=()=>{state.userName=(document.querySelector('#greetInput').value||'').trim().slice(0,40);greetEdit=false;save();render();};sv.onclick=done;document.querySelector('#greetInput').onkeydown=e=>{if(e.key==='Enter')done();};}}
function namePanel(){return foldPanel('uname','👤',t('Your name','اسمك'),esc(state.userName||'—'),`<label>${t('Name shown in greeting, PDF and WhatsApp','الاسم في التحية وملف PDF والواتساب')}<input id="userNameInput" type="text" maxlength="40" value="${esc(state.userName||'')}"></label><button type="button" class="chip" id="obRerun">🧭 ${t('Setup guide','دليل الإعداد')}</button>`);}
const HOME_KEYS=['greet','hero','sum','water','quote','accounts','due','overview','history'];
const homeOrder=()=>{const o=(state.homeOrder||[]).filter(k=>HOME_KEYS.includes(k));HOME_KEYS.forEach(k=>{if(!o.includes(k))o.push(k);});return o;};
function homeArrangePanel(){const o=homeOrder(),N={greet:t('Greeting','التحية'),hero:t('Monthly transfer','التحويل الشهري'),sum:t('Available to spend & salary','المتاح للصرف والراتب'),water:t('Water card','بطاقة الماء'),quote:t('Quote of the day','اقتباس اليوم'),accounts:t('Account totals','إجمالي الحسابات'),due:t('Due this month','المستحق هذا الشهر'),overview:t('Transfer details','تفاصيل التحويل'),commit:t('Commitments','الالتزامات'),history:t('History','السجل')};
 return foldPanel('harrange','🧩',t('Arrange home cards','ترتيب بطاقات الرئيسية'),`${o.length} ${t('cards','بطاقات')}`,`<p class="hint">${t('Move cards up or down to set their position on the home screen.','حرّك البطاقات لأعلى أو لأسفل لتحديد مكانها في الشاشة الرئيسية.')}</p>${o.map((k,i)=>`<div class="cfg-row hrow"><span>${N[k]}</span><span class="cfg-ar"><button type="button" data-hup="${i}" data-d="-1" ${i?'':'disabled'}>↑</button><button type="button" data-hup="${i}" data-d="1" ${i<o.length-1?'':'disabled'}>↓</button></span></div>`).join('')}<button type="button" class="sp-cancel" id="hReset">${t('Reset order','إعادة الترتيب')}</button>`);}
function resetPanel(){return `<section class="panel reset-panel"><button class="danger-outline" id="reset">${t('Reset all app data','إعادة ضبط بيانات التطبيق')}</button></section>`;}
function aboutPanel(){return `<section class="panel about-panel"><div class="about-h">ℹ️ ${t('About','عن التطبيق')}</div><div class="about-r"><small>${t('Made by','صنع بواسطة')}</small><b>Abdelrahman Galhoum</b></div><div class="about-r"><small>${t('For contact','للتواصل')}</small><a href="mailto:galhoum21@gmail.com">galhoum21@gmail.com</a></div></section>`;}
function sidePanel(){const q=state.sideCard==='quote';return foldPanel('side','🧩',t('Home side card','البطاقة الجانبية'),q?t('Daily quote','اقتباس اليوم'):t('Due this month','المستحق هذا الشهر'),`<p class="hint">${t('Choose what appears next to the water card on the home screen.','اختر ما يظهر بجانب بطاقة الماء في الشاشة الرئيسية.')}</p><div class="chips"><button type="button" class="chip ${q?'':'on'}" data-side="due">🗓 ${t('Due this month','المستحق هذا الشهر')}</button><button type="button" class="chip ${q?'on':''}" data-side="quote">💬 ${t('Daily quote','اقتباس اليوم')}</button></div>`);}
const startPage=()=>['spend','vault','assets'].includes(state.startPage)&&!(state.svcOff||[]).includes(state.startPage)?state.startPage:'home';
const SVC=()=>[['home','🏠',t('Transfer','التحويل')],['spend','🍃',t('Spending','المصروف')],['vault','🔐',t('Vault','الخزنة')],['assets','🏛',t('Assets','الأصول')]].filter(x=>x[0]==='home'||!(state.svcOff||[]).includes(x[0]));
function svcBrand(){const ar=state.language==='ar';return `<div class="svc-brand art ${ar?'art-ar':''}" role="img" aria-label="Bostan Orchard Money Manager"><div class="svc-tree" style="background-image:url(${treeUrl})"></div>${ar?`<div class="svc-ar"><b>بستـان</b><i>BOSTAN</i><span>مدير الأموال</span></div>`:`<div class="svc-logo" style="background-image:url(${brandUrl})"></div>`}</div>`;}
function svcNav(cur){return `<nav class="svc-nav" aria-label="${t('Switch service','تبديل الخدمة')}">${SVC().map(x=>`<button type="button" data-svc="${x[0]}" class="${x[0]===cur?'on':''}"><i>${x[1]}</i>${x[2]}</button>`).join('')}</nav>`;}
function startPanel(){const sp=startPage(),nm=k=>{const x=SVC().find(y=>y[0]===k);return x[1]+' '+x[2];};return foldPanel('start','🚀',t('Start screen','شاشة البداية'),nm(sp),`<div class="seg-tabs start-opts">${SVC().map(x=>`<button type="button" data-start="${x[0]}" class="${sp===x[0]?'on':''}">${x[1]} ${x[2]}</button>`).join('')}</div><div class="hint">${t('Choose which screen opens when you start the app. You can switch between the services any time from the bar at the top of each one.','اختر الشاشة التي تفتح عند تشغيل التطبيق. ويمكنك التنقل بين الخدمات في أي وقت من الشريط أعلى كل شاشة.')}</div>`);}
function vaultEnter(){vaultScroll=0;vaultOpen=true;render();window.scrollTo(0,0);const v=V();if(v.tab==='gold'&&(!v.gold.spot.at||Date.now()-v.gold.spot.at>6*3600*1000))void vaultFetchGold(false);}
function goService(k){
 const cur=vaultOpen?'vault':assetsOpen?'assets':spendOpen?'spend':'home';if(k===cur)return;
 const was=vaultOpen||assetsOpen||spendOpen;vaultOpen=false;assetsOpen=false;spendOpen=false;spendSheet=null;
 if(k==='home'){render();window.scrollTo(0,0);return;}
 if(k==='vault'&&!was){openVault();return;}
 if(k==='spend'&&!was){openSpend();return;}
 if(k==='assets'&&!was){openAssets();return;}
 try{const st={l:k==='vault'?'v':k==='assets'?'as':'sp'};if(was)history.replaceState(st,'');else history.pushState(st,'');}catch{}
 if(k==='spend'){spendScroll=0;spendOpen=true;spendView='main';spendDay=null;spendWeek=0;spendGrid=false;render();window.scrollTo(0,0);}
 else if(k==='assets')assetsEnter();
 else vaultEnter();
}
document.addEventListener('click',e=>{const b=e.target&&e.target.closest?e.target.closest('[data-svc]'):null;if(b){e.preventDefault();goService(b.dataset.svc);}});
function renderSettings(){
 const ar=state.language==='ar';document.documentElement.lang=ar?'ar':'en';document.documentElement.dir=ar?'rtl':'ltr';
 document.querySelector('#app').innerHTML=`<header class="top plan-top"><button class="lang-toggle" id="setBack">${ar?'›':'‹'} ${t('Back','رجوع')}</button><div class="plan-title"><h1>⚙ ${t('Settings','الإعدادات')}</h1></div></header><main>${namePanel()}${acctPanel()}${startPanel()}${sidePanel()}${homeArrangePanel()}${modePanel()}${spendPanel()}${roundPanel()}${notifPanel()}${drivePanel()}${backupPanel()}${accountsPanel()}${resetPanel()}${aboutPanel()}</main>`;
 {const ni=qs('#userNameInput');ni.onchange=()=>{state.userName=ni.value.trim().slice(0,40);save();};const rb=document.querySelector('#obRerun');if(rb)rb.onclick=()=>{uiSet('onb',0);gateOnboard({use:{home:true,spend:!(state.svcOff||[]).includes('spend'),vault:!(state.svcOff||[]).includes('vault'),assets:!(state.svcOff||[]).includes('assets')}});};}
 bindSpendSettings();
 document.querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>{state.startPage=b.dataset.start;save();render();});
 document.querySelectorAll('[data-hup]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.hup),j=i+Number(b.dataset.d),o=homeOrder();if(j<0||j>=o.length)return;[o[i],o[j]]=[o[j],o[i]];state.homeOrder=o;uiSet('fold:harrange',true);save();render();});
 {const hr=document.querySelector('#hReset');if(hr)hr.onclick=()=>{state.homeOrder=null;uiSet('fold:harrange',true);save();render();};}
 document.querySelectorAll('[data-side]').forEach(b=>b.onclick=()=>{state.sideCard=b.dataset.side;save();render();});
 qs('#setBack').onclick=()=>{try{history.back()}catch{settingsOpen=false;render();}};
 bind();
}
function openModal(st){modalState=st;try{history.pushState({l:'m'},'')}catch{}showModal();}
function dismissModal(){if(modalState){try{history.back()}catch{closeModal()}}}
function closeModal(){modalState=null;const m=document.getElementById('mmmModal');if(m)m.remove();}
function mRateText(m){const cur=(m.querySelector('#mExtraCur')||{}).value||'SAR',amt=num((m.querySelector('#mExtraAmt')||{}).value);if(cur===state.currency)return fxInfo();return `1 ${cur} = ${fxConvert(1,cur,state.currency).toFixed(4)} ${state.currency}${amt>0?` · ${amt} ${cur} = ${money(fxConvert(amt,cur,state.currency))}`:''} · ${fxInfo()}`;}
function incomeModalBody(){
 const items=extraIncomeItems();
 return `<div class="modal-head"><h3>💰 ${isFree()?t('Add income','إضافة دخل'):t('Income','الدخل')}</h3><button class="modal-x" id="mClose" aria-label="${t('Close','إغلاق')}">×</button></div>
 ${isFree()?'':`<label>${t('Monthly salary','الراتب الشهري')} (${state.currency})<input id="mSalary" type="number" inputmode="decimal" min="0" step="0.01" value="${state.salary}"></label>`}
 <div class="modal-sec"><strong>${isFree()?t('Income this month','الدخل هذا الشهر'):t('Extra income this month','دخل إضافي هذا الشهر')}</strong><small>${monthName()}</small></div>
 <div class="two"><label>${t('Amount','المبلغ')}<input id="mExtraAmt" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0"></label><label>${t('Currency','العملة')}<select id="mExtraCur">${subCurrencies.map(c=>`<option ${c==='SAR'?'selected':''}>${c}</option>`).join('')}</select></label></div>
 <input id="mExtraNote" class="m-note" type="text" placeholder="${t('Note (optional)','ملاحظة (اختياري)')}">
 ${isFree()?'<div id="mPrev" class="fm-prev"></div>':''}
 <div class="hint rate-row" id="mRate"><span class="rate-text">${esc(fxInfo())}</span>${rateBtn()}</div>
 <p class="hint">${t('What is this amount?','ما هذا المبلغ؟')}</p>
 <div class="two inc-two"><button class="primary" id="mAddExtra">＋ ${isFree()?t('Add income','إضافة دخل'):t('Extra income','دخل إضافي')}<small>${t('Not a debt','ليس دينًا')}</small></button><button class="add" id="mAsDebt" type="button">🤝 ${t('Debt','دَين')}<small>${t('Borrowed money','مال مقترض')}</small></button></div>
 ${items.length?`<div class="history m-extra-list">${items.map(e=>`<div class="history-row"><span>${esc(e.note||(isFree()?t('Income','دخل'):t('Extra income','دخل إضافي')))}<small>${Number(num(e.amount)).toLocaleString('en-US',{maximumFractionDigits:0})} ${esc(e.currency||'SAR')}</small></span><span class="h-side"><b>${money(fxConvert(num(e.amount),e.currency||'SAR',state.currency))}</b><button class="remove" data-rm-extra="${e.id}" aria-label="${t('Remove','حذف')}">×</button></span></div>`).join('')}</div>`:''}
 <div class="total-line"><span>${t('Total income this month','إجمالي الدخل هذا الشهر')}</span><strong>${money(incomeTotal())}</strong></div>
 <button class="add wide" id="mDone">${t('Done','تم')}</button>`;
}
function acctSorted(items){const dk=new Set(dueThisMonth().map(d=>d.kind+':'+d.id)),a=items.filter(i=>dk.has(i[2]+':'+i[3])||i[4]),b=items.filter(i=>!(dk.has(i[2]+':'+i[3])||i[4]));return a.length&&b.length?[...a,'SEP',...b]:[...a,...b];}
function accountModalBody(key){
 const at=accountTotals(),e=key==='none'?at.none:at.rows.find(r=>String(r.account.id)===String(key));
 if(!e)return `<div class="modal-head"><h3>🏦</h3><button class="modal-x" id="mClose">×</button></div>`;
 const name=e.account?esc(e.account.name):t('Not assigned','غير محدد');
 return `<div class="modal-head"><h3>🏦 ${name}</h3><button class="modal-x" id="mClose" aria-label="${t('Close','إغلاق')}">×</button></div><p class="hint">${monthName()} · ${t('Tap an item to see its details','اضغط على أي بند لعرض تفاصيله')}</p>
 <table class="modal-table"><thead><tr><th>${t('Item','البند')}</th><th>${t('Amount','المبلغ')}</th></tr></thead><tbody>${e.items.length?acctSorted(e.items).map(i=>i==='SEP'?'<tr class="acct-sep"><td colspan="2"></td></tr>':`<tr class="tap-row ${i[4]?'row-paid':''}" data-item="${i[2]}:${i[3]}"><td>${esc(i[0])}${i[4]?` <span class="paid-tag">✓ ${t('Paid','مدفوع')} · ${esc(monthName().split(' ')[0])}</span>`:''}</td><td>${money(i[1])}<span class="row-chev">›</span></td></tr>`).join(''):`<tr><td colspan="2" class="empty">${t('Nothing to transfer','لا شيء للتحويل')}</td></tr>`}</tbody><tfoot><tr><td>${t('Total','الإجمالي')}</td><td>${money(e.total)}</td></tr></tfoot></table>
 <button class="add wide" id="mDone">${t('Close','إغلاق')}</button>`;
}
function showModal(){
 if(!modalState){closeModal();return;}
 let m=document.getElementById('mmmModal');
 if(!m){m=document.createElement('div');m.id='mmmModal';m.className='modal-back';document.body.appendChild(m);}
 m.dir=state.language==='ar'?'rtl':'ltr';
 m.innerHTML=`<div class="modal-sheet" role="dialog" aria-modal="true">${modalState.type==='income'?incomeModalBody():modalState.type==='account'?accountModalBody(modalState.key):modalState.type==='item'?itemModalBody():modalState.type==='addchoice'?addChoiceBody():addFormBody()}</div>`;
 m.onclick=e=>{if(e.target===m)dismissModal();};
 const q=sel=>m.querySelector(sel);
 const x=q('#mClose');if(x)x.onclick=dismissModal;const d=q('#mDone');if(d)d.onclick=dismissModal;
 if(modalState.type==='income'){
  {const ms=q('#mSalary');if(ms)ms.onchange=e=>{state.salary=num(e.target.value);save();render();showModal();};}
  if(isFree()){const upd=()=>{const box=q('#mPrev');if(!box)return;const X=fxConvert(num(q('#mExtraAmt').value),q('#mExtraCur').value||'SAR',state.currency);box.innerHTML=X>0?freePreviewHtml(freePreview(X)):'';};q('#mExtraAmt').addEventListener('input',upd);q('#mExtraCur').addEventListener('change',upd);upd();}
  const rate=()=>{const r=q('#mRate .rate-text');if(r)r.textContent=mRateText(m);};
  q('#mExtraAmt').oninput=rate;q('#mExtraCur').onchange=rate;rate();
  q('#mAsDebt').onclick=()=>{const amt=num(q('#mExtraAmt').value);if(!(amt>0)){q('#mExtraAmt').focus();return;}const note=(q('#mExtraNote').value||'').trim();modalState={type:'addform',kind:'debt',draft:{...newDraft('debt'),amount:String(amt),currency:q('#mExtraCur').value||'SAR',name:note}};showModal();const f=document.querySelector('#mmmModal #dName');if(f&&f.focus)f.focus();};
  q('#mAddExtra').onclick=()=>{const amt=num(q('#mExtraAmt').value);if(!(amt>0)){q('#mExtraAmt').focus();return;}state.extraIncome=state.extraIncome||[];const cu0=q('#mExtraCur').value||'SAR',al0=isFree()?freePreview(fxConvert(amt,cu0,state.currency)):null;state.extraIncome.push({id:state.nextId++,month:todayISO().slice(0,7),amount:amt,currency:cu0,note:(q('#mExtraNote').value||'').trim(),...(al0?{alloc:al0}:{})});save();render();showModal();};
  m.querySelectorAll('[data-rm-extra]').forEach(b=>b.onclick=()=>{const id=Number(b.dataset.rmExtra);state.extraIncome=(state.extraIncome||[]).filter(e=>e.id!==id);save();render();showModal();});
 }
 if(modalState.type==='account')m.querySelectorAll('[data-item]').forEach(tr=>tr.onclick=()=>{const [kind,id]=tr.dataset.item.split(':');if(kind==='emergency'||kind==='extra'){leaveModal();editRow(kind,0);return;}modalState={type:'item',kind,id:Number(id),from:modalState.key};showModal();});
 if(modalState.type==='item')bindItemModal(m);
 if(modalState.type==='addchoice')m.querySelectorAll('[data-choose]').forEach(b=>b.onclick=()=>{const kind=b.dataset.choose;if(kind==='expense'){goAddExpense();return;}modalState={type:'addform',kind,draft:newDraft(kind)};showModal();const f=document.querySelector('#mmmModal #dName');if(f&&f.focus)f.focus();});
 if(modalState.type==='addform')bindAddForm(m);
 if(['addform','income','item'].includes(modalState.type)&&!modalState._fx){const st=modalState;st._fx=1;autoFx().then(ok=>{const mm=document.getElementById('mmmModal');if(!ok||!mm||modalState!==st)return;if(st.type==='addform'){readDraft(mm);showModal();}else if(st.type==='income'){const c=mm.querySelector('#mExtraCur');if(c)c.dispatchEvent(new Event('change'));}else showModal();});}
}
const newDraft=kind=>kind==='bill'?{name:'',category:'other',annual:'',currency:'SAR',freq:'12',custom:'',first:todayISO(),balance:'',accountId:null}:kind==='debt'?{name:'',who:'',amount:'',currency:'SAR',type:'parts',freq:'1',over:'6',adj:'0',first:todayISO(),accountId:null}:kind==='installment'?{name:'',amount:'',currency:'SAR',months:'12',first:todayISO(),accountId:null}:{name:'',category:'streaming',amount:'',currency:'SAR',period:'monthly',renewMonth:String(new Date().getMonth()+1),cardId:null,accountId:null};
function addChoiceBody(){
 return `<div class="modal-head"><h3>＋ ${t('Add','إضافة')}</h3><button class="modal-x" id="mClose" aria-label="${t('Close','إغلاق')}">×</button></div><p class="hint">${t('What do you want to add?','ماذا تريد أن تضيف؟')}</p>
 <div class="choice-grid"><button class="choice" data-choose="expense"><i>🍃</i><span><b>${t('Daily expense','مصروف يومي')}</b><small>${t('Something you spent today','شيء صرفته اليوم')}</small></span></button><button class="choice" data-choose="bill"><i>🧾</i><span><b>${t('Bill','فاتورة')}</b><small>${t('A yearly total paid in parts','إجمالي سنوي يُدفع على دفعات')}</small></span></button><button class="choice" data-choose="installment"><i>💳</i><span><b>${t('Installment','قسط')}</b><small>${t('A fixed monthly payment for some months','دفعة شهرية ثابتة لعدة أشهر')}</small></span></button><button class="choice" data-choose="subscription"><i>📱</i><span><b>${t('Subscription','اشتراك')}</b><small>${t('Apps, streaming, programs…','تطبيقات، مشاهدة، برامج…')}</small></span></button><button class="choice" data-choose="debt"><i>🤝</i><span><b>${t('Debt','دين')}</b><small>${t('Money you owe someone','مبلغ تدين به لشخص')}</small></span></button></div>`;
}
function addFormBody(){
 const d=modalState.draft,k=modalState.kind,opt=(arr,cur,lab)=>arr.map(c=>`<option value="${c}" ${String(cur)===String(c)?'selected':''}>${lab?lab(c):c}</option>`).join('');
 const cur=`<label>${t('Currency','العملة')}<select id="dCur">${opt(subCurrencies,d.currency)}</select></label>`;
 const accts=state.accounts.length?`<div class="acct-pick"><small>${t('Transfer to account','التحويل إلى حساب')}</small><div class="chips">${state.accounts.map(a=>`<button type="button" class="chip ${a.id===d.accountId?'on':''}" data-dacct="${a.id}">🏦 ${esc(a.name)}</button>`).join('')}</div></div>`:`<div class="hint">${t('Add a bank account in Settings (⚙) to choose where this is transferred.','أضف حسابًا بنكيًا من الإعدادات (⚙) لاختيار جهة التحويل.')}</div>`;
 const title=k==='debt'?`🤝 ${t('New debt','دين جديد')}`:k==='bill'?`🧾 ${t('New bill','فاتورة جديدة')}`:k==='installment'?`💳 ${t('New installment','قسط جديد')}`:`📱 ${t('New subscription','اشتراك جديد')}`;
 let fields='';
 if(k==='bill')fields=`<label>${t('Category','التصنيف')}<select id="dCat">${opt(Object.keys(categories),d.category,c=>`${categories[c]} ${categoryLabel(c)}`)}</select></label>
  <div class="two"><label>${t('Total for the whole year','الإجمالي لمدة سنة كاملة')}<input id="dAmt" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(d.annual)}"></label>${cur}</div>
  <div class="two"><label>${t('Pay it every','أدفعها كل')}<select id="dFreq">${opt(['1','3','6','12','custom'],d.freq,c=>c==='1'?t('Month','شهر'):c==='3'?t('3 months','3 أشهر'):c==='6'?t('6 months','6 أشهر'):c==='12'?t('Year','سنة'):t('Custom','مخصص'))}</select></label><label id="dCustomWrap" style="${d.freq==='custom'?'':'display:none'}">${t('Custom months','عدد الأشهر المخصص')}<input id="dCustom" type="number" min="1" step="1" value="${esc(d.custom)}"></label></div>
  <label>${t('First payment date','تاريخ أول دفعة')}<input id="dFirst" type="date" value="${esc(d.first)}"></label>
  <label>${t('Already saved for this bill','المبلغ المدخر لهذه الفاتورة')} (${state.currency})<input id="dBal" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(d.balance)}"></label>${accts}`;
 else if(k==='debt')fields=`<label>${t('Owed to (who)','لمن الدين')}<input id="dWho" type="text" value="${esc(d.who)}"></label><div class="two"><label>${t('Total amount','إجمالي الدين')}<input id="dAmt" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(d.amount)}"></label>${cur}</div><label>${t('How to pay','طريقة السداد')}<select id="dType"><option value="parts" ${d.type!=='once'?'selected':''}>${t('In payments','على دفعات')}</option><option value="once" ${d.type==='once'?'selected':''}>${t('All at once','دفعة واحدة')}</option></select></label><div id="dPartsWrap" ${d.type==='once'?'style="display:none"':''}><div class="two"><label>${t('Pay over (months)','السداد خلال (أشهر)')}<input id="dOver" type="number" inputmode="numeric" min="1" step="1" value="${esc(d.over)}"></label><label>${t('Every (months)','كل (أشهر)')}<input id="dEvery" type="number" inputmode="numeric" min="1" step="1" value="${esc(d.freq)}"></label></div><label>${t('Payment amounts','مبالغ الدفعات')}<select id="dAdj"><option value="0" ${d.adj!=='1'?'selected':''}>${t('Equal payments','دفعات متساوية')}</option><option value="1" ${d.adj==='1'?'selected':''}>${t('Adjustable (set each payment)','قابلة للتعديل (حدد كل دفعة)')}</option></select></label><div class="hint">${t('For adjustable payments, set each amount after saving.','للدفعات القابلة للتعديل، حدد كل مبلغ بعد الحفظ.')}</div></div><label>${t('First payment date (for one payment: the payment date)','تاريخ أول دفعة (للدفعة الواحدة: تاريخ السداد)')}<input id="dFirst" type="date" value="${esc(d.first)}"></label>${accts}`;
 else if(k==='installment')fields=`<div class="two"><label>${t('Monthly payment','القسط الشهري')}<input id="dAmt" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(d.amount)}"></label>${cur}</div>
  <div class="two"><label>${t('Number of months','عدد الأشهر')}<input id="dMonths" type="number" inputmode="numeric" min="1" step="1" value="${esc(d.months)}"></label><label>${t('First payment date','تاريخ أول دفعة')}<input id="dFirst" type="date" value="${esc(d.first)}"></label></div>${accts}`;
 else fields=`<label>${t('Category','التصنيف')}<select id="dCat">${opt(Object.keys(subCategories),d.category,c=>`${subCategories[c]} ${subCategoryLabel(c)}`)}</select></label>
  <div class="two"><label>${t('Price','السعر')}<input id="dAmt" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(d.amount)}"></label>${cur}</div>
  <label>${t('Billed','يُدفع')}<select id="dPeriod"><option value="monthly" ${d.period!=='yearly'?'selected':''}>${t('Every month','كل شهر')}</option><option value="yearly" ${d.period==='yearly'?'selected':''}>${t('Every year','كل سنة')}</option></select></label>
  <label>${t('Payment month (if yearly)','شهر الدفع (إذا سنوي)')}<select id="dRenew">${renewOpts(d.renewMonth)}</select></label>
  ${(state.cards||[]).length?`<div class="acct-pick"><small>${t('Paid with card','مدفوع ببطاقة')}</small><div class="chips">${state.cards.map(c=>`<button type="button" class="chip ${c.id===d.cardId?'on':''}" data-dcard="${c.id}">💳 ${esc(c.name)}</button>`).join('')}</div></div>`:`<div class="hint">${t('Add your cards in the Subscriptions card to choose one here.','أضف بطاقاتك في بطاقة الاشتراكات لاختيار واحدة هنا.')}</div>`}${accts}`;
 return `<div class="modal-head"><h3>${title}</h3><button class="modal-x" id="mClose" aria-label="${t('Close','إغلاق')}">×</button></div>
 <label>${t('Name','الاسم')}<input id="dName" type="text" value="${esc(d.name)}" placeholder="${k==='bill'?t('e.g. Rent','مثل: الإيجار'):k==='installment'?t('e.g. Phone installment','مثل: قسط الجوال'):t('e.g. Netflix','مثل: نتفليكس')}"></label>${fields}<div class="hint rate-row" id="dRate"><span class="rate-text">${esc(fxInfo())}</span>${rateBtn()}</div>
 <div class="calc-box" id="dCalc"></div><button class="primary wide" id="dSave">💾 ${t('Save','حفظ')}</button><button class="add wide" id="mDone">${t('Cancel','إلغاء')}</button>`;
}
function readDraft(m){
 const d=modalState.draft,v=id=>{const e=m.querySelector(id);return e?e.value:undefined;};
 const set=(key,id)=>{const x=v(id);if(x!==undefined)d[key]=x;};
 set('name','#dName');set('currency','#dCur');
 if(modalState.kind==='bill'){set('category','#dCat');set('annual','#dAmt');set('freq','#dFreq');set('custom','#dCustom');set('first','#dFirst');set('balance','#dBal');}
 else if(modalState.kind==='debt'){set('who','#dWho');set('amount','#dAmt');set('type','#dType');set('over','#dOver');set('freq','#dEvery');set('adj','#dAdj');set('first','#dFirst');}
 else if(modalState.kind==='installment'){set('amount','#dAmt');set('months','#dMonths');set('first','#dFirst');}
 else{set('category','#dCat');set('amount','#dAmt');set('period','#dPeriod');set('renewMonth','#dRenew');}
 return d;
}
function calcAddText(d){
 const k=modalState.kind,cur=d.currency||'SAR',res=v=>`<b>${money(v)}</b>`;let big=0,sub='';
 if(k==='bill'){const f=d.freq==='custom'?Math.max(1,Math.floor(num(d.custom))||1):Number(d.freq)||12,tmp={id:-1,annual:num(d.annual),currency:cur,frequencyMonths:f,firstDueDate:d.first||todayISO(),balance:num(d.balance),paid:{},payments:[]};big=fxConvert(num(d.annual),cur,state.currency)/12;const each=fxConvert(num(d.annual),cur,state.currency)/Math.max(1,12/f),now=billReserveRaw(tmp);sub=num(d.annual)>0?`${t('Each payment','كل دفعة')}: ${money(each)} · ${t('every','كل')} ${f} ${t('months','أشهر')}${Math.round(now)!==Math.round(big)?`<br>${t('Save this month','ادخار هذا الشهر')}: ${money(now)}`:''}`:'';}
 else if(k==='installment'){const tmp={id:-1,amount:num(d.amount),currency:cur,months:Math.max(1,Math.floor(num(d.months))||1),firstDueDate:d.first||todayISO(),paid:{}};big=installmentRaw(tmp);const tot=fxConvert(num(d.amount),cur,state.currency)*tmp.months;sub=num(d.amount)>0?`${t('Total','الإجمالي')}: ${money(tot)} · ${tmp.months} ${t('months','أشهر')}`:'';}
 else if(k==='debt'){const once=d.type==='once',f=once?0:Math.max(1,Math.floor(num(d.freq))||1),ov=once?0:Math.max(1,Math.floor(num(d.over))||f),tmp={id:-1,amount:num(d.amount),currency:cur,freq:f,over:ov,count:once?1:Math.ceil(ov/f),adjust:false,amts:{},firstDueDate:d.first||todayISO(),paid:{}};try{big=debtReserveAt(tmp,0);}catch{big=0;}sub=num(d.amount)>0?`${t('Total','الإجمالي')}: ${money(fxConvert(num(d.amount),cur,state.currency))}`:'';}
 else{const tmp={id:-1,amount:num(d.amount),currency:cur,period:d.period==='yearly'?'yearly':'monthly',renewMonth:Number(d.renewMonth)||0};big=tmp.period==='yearly'?fxConvert(num(d.amount),cur,state.currency)/12:subscriptionRaw(tmp);const nowS=subReserveAt(tmp,0);sub=num(d.amount)>0?`${d.period==='yearly'?t('Every year','كل سنة'):t('Every month','كل شهر')}: ${money(fxConvert(num(d.amount),cur,state.currency))}${tmp.period==='yearly'&&Math.round(nowS)!==Math.round(big)?`<br>${t('Save this month','ادخار هذا الشهر')}: ${money(nowS)}`:''}`:'';}
 return `<small>${t('Save every month','ادخر كل شهر')}</small><strong>${money(big)}</strong>${sub?`<span>${sub}</span>`:''}`;
}
function bindAddForm(m){
 const q=sel=>m.querySelector(sel);
 const calc=()=>{try{const box=q('#dCalc');if(box)box.innerHTML=calcAddText(readDraft(m));}catch{}};
 m.addEventListener('input',calc);m.addEventListener('change',calc);setTimeout(calc,0);
 const rate=()=>{const d=readDraft(m),amt=num(d.annual!==undefined&&modalState.kind==='bill'?d.annual:d.amount),cur=d.currency||'SAR';const r=q('#dRate .rate-text');if(r)r.textContent=cur===state.currency?fxInfo():`1 ${cur} = ${fxConvert(1,cur,state.currency).toFixed(4)} ${state.currency}${amt>0?` · ${amt} ${cur} = ${money(fxConvert(amt,cur,state.currency))}`:''} · ${fxInfo()}`;};
 const a=q('#dAmt'),c=q('#dCur');if(a)a.oninput=rate;if(c)c.onchange=rate;rate();
 const fr=q('#dFreq');if(fr)fr.onchange=()=>{q('#dCustomWrap').style.display=fr.value==='custom'?'':'none';};
 const ty=q('#dType');if(ty)ty.onchange=()=>{const w=q('#dPartsWrap');if(w)w.style.display=ty.value==='once'?'none':'';};
 m.querySelectorAll('[data-dacct]').forEach(b=>b.onclick=()=>{const d=readDraft(m),id=Number(b.dataset.dacct);d.accountId=d.accountId===id?null:id;showModal();});
 m.querySelectorAll('[data-dcard]').forEach(b=>b.onclick=()=>{const d=readDraft(m),id=Number(b.dataset.dcard);d.cardId=d.cardId===id?null:id;showModal();});
 q('#dSave').onclick=()=>{
  const d=readDraft(m),k=modalState.kind,id=state.nextId++,cur=d.currency||'SAR';
  if(k==='bill'){const f=d.freq==='custom'?Math.max(1,Math.floor(num(d.custom))||1):Number(d.freq)||12;state.bills.unshift({id,name:(d.name||'').trim()||t('New bill','فاتورة جديدة'),category:d.category||'other',annual:num(d.annual),currency:cur,accountId:d.accountId??null,frequencyMonths:f,firstDueDate:d.first||todayISO(),balance:num(d.balance),paid:{},payments:[]});uiSet('list:bills',true);}
  else if(k==='debt'){const once=d.type==='once',f=once?0:Math.max(1,Math.floor(num(d.freq))||1),ov=once?0:Math.max(1,Math.floor(num(d.over))||f);(state.debts=state.debts||[]).unshift({id,name:(d.name||'').trim()||t('New debt','دين جديد'),who:(d.who||'').trim(),amount:num(d.amount),currency:cur,freq:f,over:ov,count:once?1:Math.ceil(ov/f),adjust:!once&&d.adj==='1',amts:{},firstDueDate:d.first||todayISO(),accountId:d.accountId??null,paid:{}});uiSet('fold:debts',true);uiSet('list:debts',true);}
  else if(k==='installment'){state.installments.unshift({id,name:(d.name||'').trim()||t('New installment','قسط جديد'),amount:num(d.amount),currency:cur,accountId:d.accountId??null,months:Math.max(1,Math.floor(num(d.months))||1),firstDueDate:d.first||todayISO(),paid:{}});uiSet('list:installments',true);}
  else{state.subscriptions.unshift({id,name:(d.name||'').trim()||t('New subscription','اشتراك جديد'),amount:num(d.amount),currency:cur,period:d.period==='yearly'?'yearly':'monthly',renewMonth:Number(d.renewMonth)||0,category:d.category||'other',cardId:d.cardId??null,accountId:d.accountId??null});uiSet('list:subs',true);}
  save();render();dismissModal();
 };
}
const rateBtn=()=>`<button type="button" class="rate-refresh" aria-label="${t('Update exchange rates','تحديث أسعار الصرف')}" title="${t('Update exchange rates','تحديث أسعار الصرف')}">↻</button>`;
const kindIcon=k=>k==='bill'?'🧾':k==='subscription'?'📱':k==='debt'?'🤝':'💳';
const kindLabel=k=>k==='bill'?t('Bill','فاتورة'):k==='subscription'?t('Subscription','اشتراك'):k==='debt'?t('Debt','دين'):t('Installment','قسط');
function toggleDebtPaid(d,date,checked,quiet){const row=debtSchedule(d).find(r=>r.date===date);if(!row)return;d.paid=d.paid||{};if(checked){d.paid[date]=true;logPayment('debt',d,date,Math.max(0,row.amount-partSum(d,date)));}else{delete d.paid[date];unlogPayment('debt',d,date);}if(quiet)return;const y=window.scrollY;save();render();window.scrollTo(0,y);}
function toggleSubscriptionPaid(x,mk,checked,quiet){x.paid=x.paid||{};if(checked){x.paid[mk]=true;logPayment('subscription',x,mk,Math.max(0,subscriptionRaw(x)-partSum(x,mk)));}else{delete x.paid[mk];unlogPayment('subscription',x,mk);}if(quiet)return;const y=window.scrollY;save();render();window.scrollTo(0,y);}
const confirmDelete=name=>confirm(`${t('Are you sure you want to delete','هل أنت متأكد من حذف')} ${name?'“'+name+'”':t('this item','هذا العنصر')}؟`.replace('؟',state.language==='ar'?'؟':'?'));
function cancelTransfer(id){
 const h=state.history.find(x=>x.id===id);if(!h)return;
 if(!confirm(`${t('Cancel this transfer? It will be removed from the history.','إلغاء هذا التحويل؟ سيتم حذفه من السجل.')} ${h.date}`))return;
 const a=h.allocation||{};
 ['bills','installments','emergency','extra'].forEach(k=>{state.balances[k]=Math.max(0,num(state.balances[k])-num(a[k]));});
 if(h.partial){(h.billParts||[]).forEach(pp=>{const b=state.bills.find(x=>x.id===pp.id);if(b)b.balance=Math.max(0,num(b.balance)-num(pp.a));});}else state.bills.forEach(b=>{if(b.lastRecordedMonth&&b.lastRecordedMonth===h.monthKey){b.balance=Math.max(0,num(b.balance)-num(b.lastRecordedAmount));b.lastRecordedMonth='';b.lastRecordedAmount=0;}});
 state.history=state.history.filter(x=>x.id!==id);editingHistory.delete(id);
 const y=window.scrollY;save();render();window.scrollTo(0,y);
}
function leaveModal(){const had=!!modalState;closeModal();if(had){try{history.back();pendingPop=true;}catch{}}}
function itemModalBody(){
 const {kind,id}=modalState;let icon='',name='',info=[],paid='';
 const row=(l,v)=>`<div class="info-row"><span>${l}</span><b>${v}</b></div>`;
 const sw=(on)=>`<span class="switch"><input type="checkbox" id="mPaid" ${on?'checked':''} aria-label="${t('Paid','تم السداد')}"><i></i></span>`;
 const scheduleCard=(rowsAll)=>{
  let date=modalState.date;if(!rowsAll.find(r=>r.date===date)){const nx=rowsAll.find(r=>!r.paid)||rowsAll[rowsAll.length-1];date=nx?nx.date:'';modalState.date=date;}
  const idx=rowsAll.findIndex(r=>r.date===date),r=rowsAll[idx];if(!r)return '';
  return `<div class="paid-card ${r.paid?'on':''}"><div class="paid-main"><b>${t('Paid','تم السداد')}</b><small>${t('Payment','الدفعة')} ${idx+1}/${rowsAll.length} · ${esc(r.date)} · ${money(r.amount)}</small>${r.paid?paidNote(modalState.id,r.date):overdueNote(r.date)}</div><div class="paid-nav"><button type="button" class="pn" data-pnav="-1" ${idx<=0?'disabled':''}>‹</button><button type="button" class="pn" data-pnav="1" ${idx>=rowsAll.length-1?'disabled':''}>›</button></div>${sw(r.paid)}</div>`;
 };
 if(kind==='bill'){
  const b=state.bills.find(x=>x.id===id);if(!b)return itemGone();
  icon=categories[b.category]||'📄';name=esc(b.name);
  info=[row(t('Category','التصنيف'),categoryLabel(b.category)),row(t('Yearly total','الإجمالي السنوي'),money(billAnnualApp(b))+nativeNote(b.annual,b.currency)),row(t('Each payment','كل دفعة'),money(billInstallment(b))),row(t('Paid every','تُدفع'),frequencyLabel(billFreq(b))),row(t('Save this month','ادخر هذا الشهر'),isSkipped('bill',b.id)?`<s>${money(billReserveRaw(b))}</s> · ${t('skipped','متخطى')}`:money(billReserveRaw(b))),row(t('Account','الحساب'),esc(acctName(b.accountId)||'—'))];
  paid=scheduleCard(billSchedule(b));
 }else if(kind==='installment'){
  const x=state.installments.find(y=>y.id===id);if(!x)return itemGone();
  icon='💳';name=esc(x.name);const rows=installmentSchedule(x);
  info=[row(t('Monthly payment','القسط الشهري'),money(instAmtApp(x))+nativeNote(x.amount,x.currency)),row(t('Total','الإجمالي'),money(instAmtApp(x)*rows.length)),row(t('Remaining','المتبقي'),money(rows.filter(r=>!r.paid).reduce((a,r)=>a+r.amount,0))),row(t('Payments','الدفعات'),`${rows.filter(r=>r.paid).length}/${rows.length} ${t('paid','مدفوعة')}`),row(t('Account','الحساب'),esc(acctName(x.accountId)||'—'))];
  paid=scheduleCard(rows);
 }else if(kind==='debt'){
  const x=(state.debts||[]).find(y=>y.id===id);if(!x)return itemGone();
  icon='🤝';name=esc(x.name);const rows=debtSchedule(x);
  info=[row(t('Owed to','لمن الدين'),esc(x.who||'—')),row(t('Total amount','إجمالي الدين'),money(debtAmtApp(x))+nativeNote(x.amount,x.currency)),row(t('Payment','طريقة السداد'),debtFreqLabel(Number(x.freq)||0)),row(t('Remaining','المتبقي'),money(rows.filter(r=>!r.paid).reduce((a,r)=>a+r.amount,0))),row(t('Save this month','ادخر هذا الشهر'),isSkipped('debt',x.id)?`<s>${money(debtReserveAt(x,0))}</s> · ${t('skipped','متخطى')}`:money(debtReserveAt(x,0))),row(t('Account','الحساب'),esc(acctName(x.accountId)||'—'))];
  paid=scheduleCard(rows);
 }else{
  const x=(state.subscriptions||[]).find(y=>y.id===id);if(!x)return itemGone();
  icon=subIcon(x.category);name=esc(x.name);const mk=todayISO().slice(0,7),on=!!(x.paid&&x.paid[mk]);
  info=[row(t('Category','التصنيف'),subCategoryLabel(x.category)),row(t('Price','السعر'),subNative(x)),row(t('Per month','شهريًا'),money(subscriptionRaw(x))),row(t('Card','البطاقة'),esc(cardName(x.cardId)||'—')),row(t('Account','الحساب'),esc(acctName(x.accountId)||'—'))];
  paid=`<div class="paid-card ${on?'on':''}"><div class="paid-main"><b>${t('Paid','تم السداد')}</b><small>${monthName()} · ${money(subscriptionRaw(x))}</small></div>${sw(on)}</div>`;
 }
 return `<div class="modal-head">${modalState.from!==undefined?`<button class="modal-x back" id="mBack" aria-label="${t('Back','رجوع')}">${state.language==='ar'?'›':'‹'}</button>`:''}<h3>${icon} ${name}</h3><span class="head-actions"><button class="modal-x pen" id="mEdit" aria-label="${t('Edit','تعديل')}">${pencilSvg}</button><button class="modal-x" id="mClose" aria-label="${t('Close','إغلاق')}">×</button></span></div>${paid}<div class="item-info">${info.join('')}</div>`;
}
const itemGone=()=>`<div class="modal-head"><h3>—</h3><button class="modal-x" id="mClose">×</button></div><p class="empty">${t('This item no longer exists.','هذا البند لم يعد موجودًا.')}</p>`;
function bindItemModal(m){
 const q=sel=>m.querySelector(sel),{kind,id}=modalState;
 const bk=q('#mBack');if(bk)bk.onclick=()=>{modalState={type:'account',key:modalState.from};showModal();};
 q('#mEdit').onclick=()=>{leaveModal();editRow(kind,id);};
 m.querySelectorAll('[data-pnav]').forEach(b=>b.onclick=()=>{const it=kind==='bill'?state.bills.find(x=>x.id===id):kind==='debt'?(state.debts||[]).find(x=>x.id===id):state.installments.find(x=>x.id===id);if(!it)return;const rows=kind==='bill'?billSchedule(it):kind==='debt'?debtSchedule(it):installmentSchedule(it),i=rows.findIndex(r=>r.date===modalState.date),n=Math.min(rows.length-1,Math.max(0,i+Number(b.dataset.pnav)));modalState.date=rows[n].date;showModal();});
 const pd=q('#mPaid');if(pd)pd.onchange=e=>{const on=e.target.checked;
  if(kind==='bill'){const b=state.bills.find(x=>x.id===id);if(b)toggleBillPaid(b,modalState.date,on);}
  else if(kind==='installment'){const x=state.installments.find(y=>y.id===id);if(x)toggleInstallmentPaid(x,modalState.date,on);}
  else if(kind==='debt'){const x=(state.debts||[]).find(y=>y.id===id);if(x)toggleDebtPaid(x,modalState.date,on);}
  else{const x=(state.subscriptions||[]).find(y=>y.id===id);if(x)toggleSubscriptionPaid(x,todayISO().slice(0,7),on);}
  showModal();};
}
document.addEventListener('click',e=>{
 const b=e.target&&e.target.closest?e.target.closest('.rate-refresh'):null;if(!b)return;e.preventDefault();e.stopPropagation();
 const m=document.getElementById('mmmModal');if(modalState&&modalState.type==='addform'&&m)readDraft(m);
 b.textContent='…';b.disabled=true;
 Promise.resolve(refreshFx(true)).then(()=>{if(modalState&&m){if(modalState.type==='addform')showModal();else{const c=m.querySelector('#mExtraCur');if(c&&c.dispatchEvent)c.dispatchEvent(new Event('change'));}}document.querySelectorAll('.rate-refresh').forEach(x=>{x.textContent='↻';x.disabled=false;});});
},true);

function enhanceCats(){document.querySelectorAll('select').forEach(sel=>{if(sel.dataset.cp||!sel.querySelector('option[value="streaming"]'))return;sel.dataset.cp='1';sel.style.setProperty('display','none','important');
 const wrap=document.createElement('div');wrap.className='catpick';const cur=document.createElement('button');cur.type='button';cur.className='catpick-cur';const list=document.createElement('div');list.className='catpick-list';list.hidden=true;
 const paint=()=>{cur.innerHTML=`${subIcon(sel.value)}<span>${subCategoryLabel(sel.value)}</span><i>▾</i>`;};
 Object.keys(subCategories).forEach(c=>{const b=document.createElement('button');b.type='button';b.className='catpick-opt'+(sel.value===c?' on':'');b.innerHTML=`${subIcon(c)}<span>${subCategoryLabel(c)}</span>`;b.onclick=e=>{e.preventDefault();e.stopPropagation();sel.value=c;list.hidden=true;paint();sel.dispatchEvent(new Event('change',{bubbles:true}));};list.appendChild(b);});
 cur.onclick=e=>{e.preventDefault();e.stopPropagation();const open=list.hidden;document.querySelectorAll('.catpick-list').forEach(l=>l.hidden=true);list.hidden=!open;};
 paint();wrap.append(cur,list);sel.after(wrap);});}
document.addEventListener('click',()=>document.querySelectorAll('.catpick-list').forEach(l=>l.hidden=true));
try{let raf=0;new MutationObserver(()=>{if(raf)return;raf=requestAnimationFrame(()=>{raf=0;enhanceCats();});}).observe(document.documentElement,{childList:true,subtree:true});}catch{}
try{const as=document.createElement('style');as.textContent='.art{background-image:url('+artEnUrl+')}.art-ar{background-image:url('+artBgUrl+')}header.top.main-top.art{background-image:url('+artEnUrl+')!important;background-size:cover!important;background-position:center bottom!important;background-repeat:no-repeat!important;background-color:#14502f!important;border-radius:0 0 26px 26px}header.top.main-top.art.art-ar{background-image:url('+artBgUrl+')!important}';(document.head||document.documentElement).appendChild(as);const bst=document.createElement('style');bst.textContent="\n/* BOSTAN ORCHARD premium orchard theme \u2014 visual-only refresh; existing layout and behavior retained */\n:root{--bo-forest:#073d27;--bo-green:#145b39;--bo-leaf:#21865b;--bo-gold:#c8a64a;--bo-cream:#fbf5e5;--bo-paper:#fffdf7;--bo-muted:#788579}\nbody{background:#f8f4e8;color:#173d2b}\nheader.top.plan-top.vault-top{position:relative;background:linear-gradient(115deg,#063923 0%,#0c5134 58%,#176543 100%)!important;color:#fffdf0;border-bottom:4px solid var(--bo-gold);box-shadow:0 7px 22px #092d1d30;padding-top:16px;padding-bottom:16px}\n.vault-top .lang-toggle{background:var(--bo-cream)!important;color:var(--bo-forest)!important;border:2px solid var(--bo-gold)!important;border-radius:15px;padding:10px 14px}\n.vault-top .plan-title h1{color:#fff8dd;font-size:19px;font-weight:800;letter-spacing:.1px}\n.vault-top select{background:#ffffff20!important;color:#fff!important;border:1.5px solid #d9c477!important;border-radius:24px!important}\n.vault-top select option{color:#173d2b;background:#fffdf7}\n.vault-page{background:linear-gradient(180deg,#f8f4e8 0%,#f4f6ee 55%,#f8f1dd 100%);padding:12px 14px 80px}\n.svc-brand{min-height:136px;margin:2px 0 12px;align-items:center}\n.svc-tree{width:65px;height:116px;filter:drop-shadow(0 4px 4px #173d2b18)}\n.svc-logo{width:min(190px,55vw);filter:drop-shadow(0 4px 4px #173d2b16)}\n.svc-ar{color:var(--bo-forest)}\n.svc-ar span{background:linear-gradient(90deg,#0b482e,#17663f);border:1px solid var(--bo-gold);color:#f8e8ad;box-shadow:0 3px 8px #173d2b20}\n.svc-nav{background:#fffaf0;border:1px solid #e8d9a8;border-radius:24px;padding:5px;gap:4px;box-shadow:0 5px 16px #193d2b16;margin-bottom:14px}\n.svc-nav button{color:var(--bo-forest);border-radius:19px;padding:11px 4px;font-weight:800}\n.svc-nav button.on{background:linear-gradient(135deg,#0b482e,#176b43);color:#fff4ce;border:1px solid var(--bo-gold);box-shadow:0 3px 9px #0b482e35}\n.v-total{background:linear-gradient(145deg,#fffdf7,#fbf3df)!important;color:var(--bo-forest)!important;border:1.5px solid #ead9a5!important;border-radius:28px!important;box-shadow:0 8px 22px #24432e18!important;padding:22px 17px!important}\n.v-total small{color:#758477!important;font-size:12px;letter-spacing:1.3px}\n.v-total strong{color:#0d5636!important;font-size:clamp(34px,8vw,43px)!important;font-weight:850;letter-spacing:-1px}\n.v-total span{color:#68776d!important;font-size:12.5px}\n.a-bar{height:11px;border-radius:999px;background:#e8e9d9;border:1px solid #e2dfc9;margin-top:16px}\n.v-share{justify-content:center;gap:10px;margin:14px 0 16px}\n.v-ic{min-width:94px;justify-content:center;padding:10px 15px;border-radius:999px;border:1.5px solid #d7c17b;box-shadow:0 4px 10px #163d2b20;font-size:13px}\n.v-ic.pdf{background:linear-gradient(135deg,#d84c46,#a92525)}\n.v-ic.xls{background:linear-gradient(135deg,#21834e,#0d4d31)}\n.v-ic.wa{background:linear-gradient(135deg,#25ad70,#087346)}\n.v-card{background:var(--bo-paper)!important;border:1px solid #eee3c4!important;border-radius:25px!important;padding:16px!important;box-shadow:0 6px 20px #173d2b13!important;margin-bottom:14px}\n.v-ch{color:var(--bo-forest)!important}\n.v-ch b{font-size:16px}\n.v-mini{background:#f7f2e3;border:1px solid #e3d29d;color:var(--bo-forest)}\n.v-mini.on{background:linear-gradient(135deg,#0c4a30,#176941);border-color:var(--bo-gold);color:#fff3c9}\n.a-cat{padding:13px 2px;border-top:1px solid #eee6d2}\n.a-cn b{color:#183d2c;font-size:15px}\n.a-cn small,.a-cat .v-amt small{color:#788579}\n.a-cat .v-amt b{color:#145638;font-size:16px}\n.a-item{border-top:1px solid #eee6d2;padding:13px 0}\n.a-nm b{color:#183d2c}\n.a-btns .v-mini{background:#f0f5ef;color:#145638;border:1px solid #e1e8d9}\n.v-w{border-radius:20px;box-shadow:0 4px 13px #173d2b10}\n.v-w .v-mini{border:1px solid #e3e8dc}\n.v-sum.tot{border-top:2px solid var(--bo-gold);color:var(--bo-forest)}\n.v-row{border-top:1px solid #eee6d2}\n.v-row b,.v-amt b{color:var(--bo-forest)}\n.v-lbl,.v-ch b{color:var(--bo-forest)}\n.v-tab.on{background:linear-gradient(135deg,#0b482e,#176b43);color:#fff3c9;border:1px solid var(--bo-gold)}\n.v-tab{background:#fffaf0;border:1px solid #e8d9a8;color:var(--bo-forest)}\n.v-seg button.on{background:#0c4d32;color:#fff3c9;border-color:var(--bo-gold)}\n.v-wt{background:#eef4ed;color:#145638}\n@media(max-width:430px){.svc-brand{min-height:120px}.svc-tree{width:54px;height:102px}.svc-logo{width:155px}.v-total{padding:19px 13px!important}.v-total strong{font-size:34px!important}.v-share{gap:7px}.v-ic{min-width:0;flex:1;padding:9px 8px}}\n";(document.head||document.documentElement).appendChild(bst);}catch{}
const bnIc={home:'<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M12 3 2.5 11.2h2.7V20h5.1v-5.6h3.4V20h5.1v-8.8h2.7z"/></svg>',plan:'<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M5 20V10h3.4v10zm5.3 0V4h3.4v16zm5.3 0v-7H19v7z"/></svg>',set:'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',inf:'<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1.2 15h-2.4v-6.4h2.4zM12 9.1a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8z"/></svg>'};
function applyInsets(){try{if(window.BostanInsets){const r=document.documentElement;r.style.setProperty('--sat',window.BostanInsets.top()+'px');r.style.setProperty('--sab',window.BostanInsets.bottom()+'px');}}catch{}}
function bnavGo(k){
 try{if(modalState)closeModal();}catch{}
 if(k==='add'){openModal({type:'addchoice'});return;}
 vaultOpen=false;assetsOpen=false;spendOpen=false;spendSheet=null;sectionOpen=null;
 if(k==='home'){settingsOpen=false;planOpen=false;render();window.scrollTo(0,0);return;}
 if(k==='plan'){settingsOpen=false;planScroll=window.scrollY;planOpen=true;try{history.pushState({l:'p'},'')}catch{}render();window.scrollTo(0,0);return;}
 planOpen=false;if(!settingsOpen){settingsScroll=window.scrollY;settingsOpen=true;try{history.pushState({l:'s'},'')}catch{}}
 render();window.scrollTo(0,0);
 if(k==='about')setTimeout(()=>{const el=document.querySelector('.about-panel');if(el)el.scrollIntoView({behavior:'smooth',block:'center'});},120);
}
function pageKey(){return vaultOpen?'v':assetsOpen?'as':spendOpen?(spendView==='main'?'sp':'sp:'+spendView):settingsOpen?'s':sectionOpen?'sec:'+sectionOpen:planOpen?'p':'h';}
function ensureBnav(){try{if(authLocked||document.body.classList.contains('gate-open'))return;const b=document.querySelector('#bnav');
 if(!b||!b.isConnected||b.style.display==='none'||!b.querySelector('.bn-add')||getComputedStyle(b).display==='none')updateBnav(pageKey());}catch{}}
setInterval(ensureBnav,1200);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(ensureBnav,250);});
function updateBnav(key){
 applyInsets();
 let b=document.querySelector('#bnav');
 if(!b){b=document.createElement('nav');b.id='bnav';document.body.appendChild(b);b.onclick=e=>{const x=e.target.closest&&e.target.closest('[data-bn]');if(x)bnavGo(x.dataset.bn);};}
 const on=key==='h'?'home':key==='p'?'plan':key==='s'?'set':'';
 b.innerHTML=`<button data-bn="home" class="${on==='home'?'on':''}">${bnIc.home}<span>${t('Home','الرئيسية')}</span></button><button data-bn="plan" class="${on==='plan'?'on':''}">${bnIc.plan}<span>${t('Plan','الخطة')}</span></button><button data-bn="add" class="bn-add" aria-label="${t('Add','إضافة')}"><i>＋</i></button><button data-bn="set" class="${on==='set'?'on':''}">${bnIc.set}<span>${t('Settings','الإعدادات')}</span></button><button data-bn="about">${bnIc.inf}<span>${t('About','عن التطبيق')}</span></button>`;
 b.dir=state.language==='ar'?'rtl':'ltr';
 b.style.display=authLocked?'none':'flex';document.body.classList.toggle('has-bnav',!authLocked);
}
function injectCss(){try{if(document.getElementById('mmm-extra-css'))return;try{const lk=document.createElement('link');lk.rel='stylesheet';lk.href='https://fonts.googleapis.com/css2?family=Cinzel+Decorative:wght@700&family=Cinzel:wght@500;600&family=Aref+Ruqaa:wght@700&family=IBM+Plex+Sans+Arabic:wght@400;500;700&display=swap';(document.head||document.documentElement).appendChild(lk);}catch{}const st=document.createElement('style');st.id='mmm-extra-css';st.textContent=EXTRA_CSS;(document.head||document.documentElement).appendChild(st);}catch{}}
const EXTRA_CSS=`
.main-top{position:relative;display:block!important;text-align:center;padding:26px 16px 52px!important;overflow:visible!important}
html,body{overflow-x:hidden;max-width:100%}
.banner-clip{position:absolute;inset:0;overflow:hidden;pointer-events:none;border-radius:inherit}
.banner-mark{position:absolute;right:-22px;top:-8px;width:150px;height:150px;opacity:.16;pointer-events:none}
[dir=rtl] .banner-mark{right:auto;left:-22px}
.banner-mark svg{width:100%;height:100%}
.brand-center{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px}
.main-top .logo{width:56px!important;height:56px!important;flex:0 0 56px!important;border-radius:18px!important;background:#ffffff26!important;box-shadow:inset 0 0 0 1.5px #ffffff4d;padding:4px!important;display:grid;place-items:center;margin-bottom:4px}
.main-top .logo svg{width:100%;height:100%}
.main-top h1{font-family:'Fredoka','Tajawal',system-ui,sans-serif!important;font-weight:600!important;font-size:clamp(26px,8.4vw,36px)!important;line-height:1.1;white-space:nowrap;margin:2px 0 0!important;color:#fff;letter-spacing:.2px;text-shadow:0 3px 12px #1b1f6a55}
[dir=rtl] .main-top h1{font-family:'Tajawal','Fredoka',system-ui,sans-serif!important;font-weight:800!important;font-size:clamp(28px,9vw,38px)!important;letter-spacing:0}
.main-top .brand-center p{font-size:13px;color:#f4ecd0;margin:2px 0 0}
.main-top .top-tools{position:absolute;left:50%;transform:translateX(-50%);bottom:-24px;display:flex;gap:6px;align-items:center;background:#fff;border-radius:18px;padding:6px;box-shadow:0 8px 22px #2b3a8a33,0 0 0 1px #edece2;z-index:5;white-space:nowrap}
.main-top .top-tools .icon-btn,.main-top .top-tools .lang-toggle,.main-top .top-tools select{background:#f3f2e8!important;color:#12402a!important;border:1px solid #ebe5c2!important;border-radius:12px!important;height:38px;font-size:13px!important;font-weight:650;margin:0;width:auto!important}
.main-top .top-tools .icon-btn{display:inline-flex;align-items:center;gap:6px;padding:0 12px!important;width:auto}
.main-top .top-tools .icon-btn svg{width:17px;height:17px}
.main-top .top-tools .lang-toggle{padding:0 12px!important}
.main-top .top-tools select{padding:0 10px!important;min-width:64px}
.wb-row{display:grid;grid-template-columns:1.45fr 1fr;gap:10px;margin:14px 0;direction:ltr}
.wb-card,.mini-card{background:#fffdf6;border:1.5px solid #e4d6a5;border-radius:22px;padding:11px 9px 10px;box-shadow:0 6px 16px #6b4a2210;cursor:pointer;min-width:0}
.wb-t{display:block;font-size:11.5px;line-height:1.3;color:#14502f;padding:0 3px 2px;direction:ltr;text-align:start}
[dir=rtl] .wb-t,[dir=rtl] .mini-card{direction:rtl}
.wb-grid{display:grid;grid-template-columns:1fr 1fr;gap:0;direction:ltr}
.wb-col{display:flex;flex-direction:column;align-items:center;text-align:center;gap:0;min-width:0}
.wb-svg{width:100%;max-width:104px;height:auto;display:block;overflow:visible}
.wb-k{font-size:9.5px;font-weight:700;color:#9aa4a8;margin-top:2px}.wb-col b{font-size:12px;font-weight:700;color:#7d878b}.wb-col b.negative{color:#c0392b}.wb-col small{font-size:9.5px;font-weight:600;color:#a7b0b3}
.wb-rise{animation:wbRise 1.3s cubic-bezier(.2,.7,.2,1)}
@keyframes wbRise{from{transform:translateY(var(--d))}to{transform:translateY(0)}}
.mini-card{display:flex;flex-direction:column;align-items:center;text-align:center;gap:3px}
.mc-h{font-size:11.5px;color:#14502f;line-height:1.25}
.mc-ring{position:relative;width:86px;height:86px;margin:6px 0 2px}.mc-ring svg{width:100%;height:100%}
.mc-ring span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:17px;color:#14502f}
.mc-k{font-size:9.5px;font-weight:700;color:#9aa4a8}.mc-n{font-size:14px;font-weight:800;color:#6f7b80}.mc-s{font-size:10px;color:#9aa4a8;font-weight:600;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.or-farmer{position:absolute;left:50%;bottom:150px;width:80px;height:128px;margin-left:-40px;z-index:3000;pointer-events:none}
.or-farmer svg{width:100%;height:100%;display:block;overflow:visible}
.fm-l{transform-origin:32px 78px}.fm-r{transform-origin:48px 78px}.fm-al{transform-origin:18px 43px}.fm-ar{transform-origin:62px 43px}
.or-world.walking .fm-l,.or-world.walking .fm-ar{animation:fmSw .56s ease-in-out infinite}
.or-world.walking .fm-r,.or-world.walking .fm-al{animation:fmSw .56s ease-in-out infinite;animation-delay:-.28s}
.or-world.walking .fm-body{animation:fmUp .28s ease-in-out infinite alternate}
@keyframes fmSw{0%,100%{transform:rotate(-24deg)}50%{transform:rotate(24deg)}}
@keyframes fmUp{from{transform:translateY(0)}to{transform:translateY(-2.5px)}}
.mc-swap{position:absolute;bottom:7px;inset-inline-end:8px;border:0;background:#f1ead2;color:#8a7a4a;border-radius:99px;width:24px;height:24px;font-size:13px;font-weight:800;line-height:1;padding:0}
.mini-card{position:relative}
.mq{justify-content:flex-start}.mq-p{margin:8px 2px 4px;font-size:12.5px;line-height:1.45;color:#5d6a60;font-weight:600;display:-webkit-box;-webkit-line-clamp:8;-webkit-box-orient:vertical;overflow:hidden}
#fabs{position:fixed;inset-inline-end:16px;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);display:none;gap:12px;z-index:60;direction:ltr}
.fab{position:relative;width:56px;height:56px;border-radius:50%;border:0;display:flex;align-items:center;justify-content:center;color:#fff;box-shadow:0 8px 18px #0a3a2455,0 2px 5px #0003;padding:0;transition:transform .15s}
.fab:active{transform:scale(.92)}
.fab-sp{background:linear-gradient(145deg,#5cb04f,#2f8a43)}
.fab-add{background:linear-gradient(145deg,#d9b650,#b8902f);color:#fffdf2}
.fab i{position:absolute;top:-6px;inset-inline-end:-4px;font-style:normal;font-size:14px;background:#fffdf3;border-radius:50%;width:24px;height:24px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 5px #0003}
body.fab-on #app>main{padding-bottom:100px}
.sp-cfg{max-height:88vh;overflow-y:auto;-webkit-overflow-scrolling:touch}
.cfg-sec{display:flex;flex-direction:column;gap:8px;margin:12px 0;padding-top:10px;border-top:1px solid #e9ecd8}.cfg-sec>b{font-size:14.5px;color:#1f5d3a}
.cfg-sec label{display:flex;flex-direction:column;gap:4px;font-weight:700;font-size:13px;color:#4d6a55}
.cfg-in{display:flex;align-items:center;gap:8px;font-weight:700}.cfg-in input{flex:1;min-width:0}
.cfg-row{display:flex;align-items:center;gap:8px;justify-content:space-between;font-weight:700;color:#37503f;font-size:13.5px}
.cfg-row.cat{gap:6px}.cfg-row.off{opacity:.45}
.cfg-e{width:50px!important;flex:0 0 50px;text-align:center;font-size:20px;padding:6px 2px!important}.cfg-n{flex:1;min-width:0;padding:8px 10px!important}
.cfg-ar{display:flex;gap:5px}.cfg-ar button{width:32px;height:32px;border-radius:10px;border:0;background:#edf3e3;color:#2f7a3a;font-weight:800;font-size:15px;padding:0}.cfg-ar button:disabled{opacity:.3}
.sp-top-main{grid-template-columns:minmax(0,1fr) 138px;grid-template-rows:auto auto auto 1fr;column-gap:6px}
.sp-top-main .sp-hl{display:contents}
.sp-top-main .sp-toprow{grid-column:1/-1;grid-row:1;margin-bottom:8px}
.sp-top-main .sp-hl>small{grid-column:1;grid-row:2}
.sp-top-main .sp-hl>strong{grid-column:1;grid-row:3;margin:4px 0}
.sp-top-main .sp-hl>span{grid-column:1;grid-row:4;line-height:1.4}
.sp-top-main .sp-tree{grid-column:2;grid-row:2/span 3;align-self:end;min-width:0}
.sp-top-main .sp-tree svg{width:138px;height:163px}
.sp-tree .sp-cnt{font-size:12px!important;white-space:nowrap}
.sp-tree .sp-walk{display:inline-block!important;margin-top:6px!important;padding:6px 11px;background:#fff;border-radius:14px;box-shadow:0 3px 8px #0002;color:#2f7a3a!important;font-size:12px!important;font-weight:800;white-space:nowrap}
.wb-bw{position:relative;width:100%}.wb-bw .wb-svg{margin:0 auto}
.wb-sp{position:absolute;color:#f2b632;font-style:normal;font-size:11px;pointer-events:none;opacity:0;animation:wbTw 1.9s ease-in-out infinite;text-shadow:0 0 6px #ffe08a}
.wb-bw.burst .wb-sp{font-size:16px;animation-duration:1.1s}
@keyframes wbTw{0%,100%{opacity:0;transform:scale(.3) rotate(0)}50%{opacity:1;transform:scale(1.2) rotate(35deg)}}
.cele{position:fixed;inset:0;z-index:9999;background:#0009;display:flex;align-items:center;justify-content:center;animation:celeIn .25s ease}
.cele-card{background:#fffdf6;border:2px solid #e4d6a5;border-radius:28px;padding:26px 22px 22px;text-align:center;width:min(86vw,340px);box-shadow:0 18px 50px #0005}
.cele-emo{font-size:54px;animation:celePop .7s cubic-bezier(.2,1.6,.4,1)}
.cele-card h2{margin:6px 0 0;font-size:26px;color:#24602c}.cele-card h3{margin:2px 0 10px;font-size:18px;color:#14502f}
.cele-card p{margin:0;color:#7d878b;font-size:14px}.cele-card strong{display:block;font-size:30px;color:#16845f;margin:4px 0 16px}
.cele-card button{width:100%}
@keyframes celeIn{from{opacity:0}to{opacity:1}}@keyframes celePop{from{transform:scale(.2)}to{transform:scale(1)}}
.hero-done{display:flex;flex-direction:column;align-items:center;gap:2px;margin:2px 0 6px;animation:celePop .7s cubic-bezier(.2,1.6,.4,1)}
.hero-done .hd-emo{font-size:34px}.hero-done b{font-size:17px;color:#24602c}.hero-done small{font-size:13px;color:#16845f;font-weight:700}
.sp-addday{display:block;width:100%;margin-top:10px;padding:12px;border-radius:16px;border:1.5px dashed #6bb26a;background:#f1f9ea;color:#2f7a3a;font-weight:800;font-size:14.5px}
.sp-det .sp-grid{margin-top:10px}
.about-panel{text-align:center}.about-h{font-weight:800;color:#14502f;font-size:16px;margin-bottom:8px}.about-r{display:flex;flex-direction:column;gap:2px;margin:8px 0}.about-r small{color:#8a948e;font-size:12px}.about-r b{font-size:17px;color:#24602c}.about-r a{color:#16845f;font-weight:700;font-size:15px;text-decoration:underline}
.paid-tag{display:inline-block;margin-inline-start:6px;padding:1px 8px;border-radius:10px;background:#e3f4df;color:#2f7a3a;font-size:11px;font-weight:800;white-space:nowrap}.row-paid td:first-child{color:#2f7a3a}
.paid-on{display:block;font-size:11px;color:#6b8a72;font-weight:600;margin-top:1px}.late{font-style:normal;color:#c0392b;font-weight:800;margin-inline-start:4px;white-space:nowrap}
.hist-sep{height:5px;background:#14502f;border-radius:3px;margin:12px 0}.to-top{display:block;margin:0 auto 14px;padding:12px 26px;border-radius:26px;border:2px solid #14502f;background:#fff;color:#14502f;font-weight:800;font-size:15px}.reset-panel{padding:14px}.reset-panel .danger-outline{width:100%}
.acct-sep td{padding:0!important;height:5px;background:#14502f;border:0}
.notif-sec{padding:12px 0;border-top:1px solid #e3dcc0}.notif-sec:first-child{border-top:0;padding-top:0}.notif-sec h4{margin:0 0 8px;color:#14502f;font-size:15px}
.ov-month{text-align:center;margin:2px 0 10px}.ov-month span{display:inline-block;padding:5px 18px;border-radius:999px;background:#14502f;color:#f6e7b0;font-weight:800;font-size:13.5px;letter-spacing:.3px}
#mAsDebt{margin-top:8px}
#mAsDebt{margin-top:0}.inc-two button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:12px 6px;line-height:1.2}.inc-two button small{font-size:11px;font-weight:600;opacity:.8}
.or-house{position:absolute;left:0;top:0;width:150px;height:130px;transform-origin:0 0;pointer-events:none;will-change:transform}
.or-house svg{width:100%;height:100%;display:block;overflow:visible}
#orDoor{transform-origin:60px 80px;transition:transform .55s ease-in-out;transform-box:view-box}
.or-house.open #orDoor{transform:scaleX(.12)}
.or-farmer{transition:margin-left .35s ease}
.or-pad{position:absolute;right:12px;bottom:96px;width:132px;height:132px;z-index:5;transition:opacity .25s}
.or-page.io .or-pad{opacity:0;pointer-events:none}
.or-pad .or-arrow{width:44px;height:44px;font-size:20px;display:flex;align-items:center;justify-content:center;padding:0;left:auto;right:auto;bottom:auto;top:auto}
.or-pad .or-arrow.u{left:44px;top:0}.or-pad .or-arrow.d{left:44px;bottom:0}.or-pad .or-arrow.lf{left:0;top:44px}.or-pad .or-arrow.rt{right:0;top:44px}
.or-info{left:12px!important;right:12px!important}
.or-hint{left:12px;transform:none;bottom:104px;white-space:normal;max-width:190px;text-align:center}
.vault-btn{padding:0!important;width:42px;min-width:42px;justify-content:center}.vault-btn span{display:none}
.vt-ov{position:fixed;inset:0;z-index:99999;background:radial-gradient(circle at 50% 45%,#2c5a43,#0e2218 70%);display:flex;flex-direction:column;align-items:center;justify-content:center;animation:vtIn .3s ease both;transition:opacity .55s ease}
.vt-ov.out{opacity:0}
.vt-body{position:relative;width:min(82vw,340px);height:min(82vw,340px);border-radius:24px;border:3px solid #c9a640;background:radial-gradient(circle at 15px 15px,#f1d98a 0 4px,#8a6a1c 5px,transparent 6px),radial-gradient(circle at calc(100% - 15px) 15px,#f1d98a 0 4px,#8a6a1c 5px,transparent 6px),radial-gradient(circle at 15px calc(100% - 15px),#f1d98a 0 4px,#8a6a1c 5px,transparent 6px),radial-gradient(circle at calc(100% - 15px) calc(100% - 15px),#f1d98a 0 4px,#8a6a1c 5px,transparent 6px),linear-gradient(145deg,#3d6f53,#1d3d2e 55%,#12281d);box-shadow:0 22px 50px #000c,inset 0 0 0 6px #11291d,inset 0 0 0 8px #c9a64055;perspective:1000px;transform-origin:50% 50%;transition:transform .45s cubic-bezier(.55,0,.85,.35)}
.vt-hole{position:absolute;left:11%;top:11%;width:78%;height:78%;border-radius:50%;overflow:hidden;background:#000;box-shadow:0 0 0 4px #0b1a12,0 0 0 7px #c9a640,inset 0 0 26px #000}
.vt-in-svg{width:100%;height:100%;display:block}
.vt-glow{position:absolute;inset:0;background:radial-gradient(circle,#fff4b8d0,transparent 62%);opacity:0;transition:opacity .5s ease}
.vt-ov.open .vt-glow{opacity:.75}
.vt-tw{transform-box:fill-box;transform-origin:center;animation:vtTw 1.1s ease-in-out infinite}
.vt-hinge{position:absolute;left:calc(11% - 8px);width:13px;height:24px;border-radius:3px;background:linear-gradient(90deg,#8a6a1c,#f1d98a,#b9962f);border:1px solid #6b5214;z-index:4}
.vt-door{position:absolute;left:11%;top:11%;width:78%;height:78%;transform-origin:left center;transform-style:preserve-3d;transition:transform .5s cubic-bezier(.5,0,.25,1);z-index:3}
.vt-df{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden}
.vt-db{position:absolute;inset:0;border-radius:50%;transform:rotateY(180deg);backface-visibility:hidden;-webkit-backface-visibility:hidden;background:radial-gradient(circle at 60% 40%,#4a5e53,#1b2a23);box-shadow:inset 0 0 0 5px #c9a64066}
.vt-ov.open .vt-door{transform:rotateY(-115deg)}
.vt-ov.zoom .vt-body{transform:scale(3.4)}
.vt-svg{width:100%;height:100%;display:block}
.vt-handle{transform-origin:100px 100px;transform-box:view-box;animation:vtSpin .5s cubic-bezier(.45,.05,.2,1) .1s both}
.vt-txt{margin-top:26px;color:#f1d98a;font-weight:800;letter-spacing:.5px;font-size:15px;transition:opacity .3s}
.vt-ov.zoom .vt-txt{opacity:0}
@keyframes vtTw{0%,100%{transform:scale(.4);opacity:.3}50%{transform:scale(1.15);opacity:1}}
@keyframes vtIn{from{opacity:0}to{opacity:1}}
@keyframes vtSpin{from{transform:rotate(0)}to{transform:rotate(-900deg)}}
.vault-top select{margin-inline-start:auto;max-width:120px;border-radius:14px;padding:8px;font-weight:700;border:2px solid #d8c98f;background:#fffaf0;color:#14502f}
.vault-page{padding:12px 14px 80px}
.v-total{background:linear-gradient(160deg,#1d4a33,#0f2a1d);border:3px solid #c9a640;border-radius:24px;padding:18px;text-align:center;color:#f6e7b0;box-shadow:0 8px 22px #0003;margin-bottom:12px}
.v-total small{display:block;font-weight:700;opacity:.85;letter-spacing:1px;text-transform:uppercase;font-size:12px}.v-total strong{display:block;font-size:34px;margin:6px 0;color:#fff7d6}.v-total span{font-size:12px;opacity:.75}
.v-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px}
.v-tab{display:flex;flex-direction:column;align-items:center;gap:2px;padding:10px 4px;border-radius:18px;border:2px solid #e3dcc0;background:#fffaf0;color:#14502f}
.v-tab i{font-style:normal;font-size:24px}.v-tab b{font-size:14px}.v-tab span{font-size:11.5px;font-weight:700;opacity:.8}
.v-tab.on{background:#14502f;color:#f6e7b0;border-color:#c9a640}
.v-card{background:#fff;border:2px solid #e8dfb8;border-radius:22px;padding:14px;margin-bottom:12px;box-shadow:0 4px 12px #0001}
.v-ch{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;color:#14502f}.v-ch b{font-size:16px}.v-ch small{color:#7a8a80;font-weight:600;font-size:12px;margin-inline-start:4px}
.v-btns{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.v-mini{padding:8px 12px;border-radius:14px;border:2px solid #d8c98f;background:#fffaf0;color:#14502f;font-weight:800;font-size:13px}.v-mini.on{background:#14502f;color:#f6e7b0;border-color:#14502f}
.v-seg{display:flex;gap:6px;margin:6px 0 10px}.v-seg button{flex:1;padding:9px 6px;border-radius:14px;border:2px solid #e3dcc0;background:#fffaf0;color:#14502f;font-weight:800;font-size:13px}.v-seg button.on{background:#14502f;color:#f6e7b0;border-color:#c9a640}
.v-prices{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.v-prices label{font-size:12px;font-weight:800;color:#14502f}.v-prices label small{display:block;font-weight:600;color:#7a8a80}.v-prices input{width:100%;margin-top:4px}
.v-row{display:flex;align-items:center;gap:8px;padding:10px 0;border-top:1px solid #efe8cc}.v-row>div:first-child{flex:1;min-width:0}.v-row b{display:block;color:#1f3a2c;font-size:14px}.v-row small{color:#7a8a80;font-size:12px}
.v-row.sm b{font-size:13px}.v-amt{text-align:end}.v-amt b{color:#14502f}.v-amt.neg b{color:#c0392b}.v-amt.pos b{color:#2f7a3a}
.v-del{border:0;background:#f7ecec;border-radius:12px;width:34px;height:34px;color:#c0392b;font-size:15px}
.v-sum{display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-top:1px solid #efe8cc;color:#33473b;font-weight:700;font-size:14px}.v-sum b{color:#14502f}.v-sum.sel{background:#fbf5dc;border-radius:10px;padding-inline:8px}.v-sum.tot{border-top:2px solid #c9a640;font-size:15.5px}.v-sum.gain b{color:#2f7a3a}.v-sum.loss b{color:#c0392b}
.v-sub{margin-top:8px;font-weight:800;color:#14502f;font-size:13px;opacity:.8}
.v-bal{font-size:26px;font-weight:800;color:#14502f;margin:2px 0}.v-eq{display:block;color:#7a8a80;font-weight:700;margin-bottom:6px}
.v-three{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:6px 0}.v-three label{font-size:12px;font-weight:800;color:#14502f}.v-three input{width:100%;margin-top:4px}
.v-hist{margin-top:6px}.v-mh{display:flex;justify-content:space-between;align-items:center;margin:14px 0 4px;padding:7px 12px;border-radius:12px;background:#ffffff;box-shadow:0 1px 4px #0001;font-size:13px}.v-mh b{opacity:.85}.v-mh .pos{color:#1d7a46;font-weight:800}.v-mh .neg{color:#c0392b;font-weight:800}.v-empty{text-align:center;padding:20px}
.two-seg{margin-top:0}
.v-ch{flex-wrap:wrap}.vault-top select{max-width:90px}
.v-mini.out{border-color:#e2b3ad;color:#b03a2e;background:#fff6f4}.v-lbl{margin:10px 0 4px;font-weight:800;color:#14502f;font-size:13px}#vbankBox select,#vbankBox input,#vpayPick select{width:100%;margin-bottom:6px}.v-accts{margin:4px 0 8px}.v-accts .v-sum{padding:6px 0}
#vSheet [hidden]{display:none!important}
.v-share{display:flex;justify-content:flex-end;gap:8px;margin-bottom:8px}.v-ic{display:flex;align-items:center;gap:5px;padding:6px 11px;border-radius:999px;border:0;color:#fff;font-weight:800;font-size:12px;box-shadow:0 2px 6px #0002}.v-ic small{font-size:11.5px}.v-ic.pdf{background:#b94a4a}.v-ic.xls{background:#2f7a3a}.v-ic.wa{background:#25a15a}.v-ic svg{display:block}
/* vault fresh clean */
.vault-page{background:#f4f7f5;min-height:100vh}
.v-share{justify-content:center;margin:0 0 12px}
.v-total{background:#fff;color:#14502f;border:0;box-shadow:0 6px 24px #14502f14;border-radius:26px}
.v-total small,.v-total span{color:#7a8a80;opacity:1}.v-total strong{color:#14502f;font-size:38px}
.v-tabs{background:#e6ede9;border-radius:18px;padding:4px;gap:4px}
.v-tab{background:transparent;border:0;border-radius:14px;padding:8px 2px}.v-tab.on{background:#fff;color:#14502f;box-shadow:0 2px 8px #0002}
.v-card{border:0;box-shadow:0 4px 18px #14502f12;border-radius:24px}
.v-wh{text-align:center}.v-whrow{display:flex;justify-content:center;align-items:center;gap:8px;flex-wrap:wrap}.v-whrow+.v-whrow{margin-top:8px}
.v-wt{border:0;background:#eef3f0;color:#14502f;font-weight:800;font-size:15px;padding:9px 14px;border-radius:14px}.v-wt i{font-style:normal;font-size:11px;margin-inline-start:4px}
.v-mini.sm{padding:5px 11px;font-size:12px;border-radius:12px;border:0;background:#eef3f0}
.v-w{--wc:#14502f;--wb:#eaf4ee;background:var(--wb);border:1.5px solid color-mix(in srgb,var(--wc) 22%,transparent)}
.v-w .v-ch b,.v-w .v-bal{color:var(--wc)}.v-bal{font-size:32px}
.v-w .v-btns{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}
.v-w .v-mini{width:100%;height:44px;padding:0 4px;display:flex;align-items:center;justify-content:center;border-radius:14px;font-size:14px;white-space:nowrap;border:0;background:#fff;color:var(--wc);box-shadow:0 1px 4px #0001}
.v-w .v-mini.on{background:var(--wc);color:#fff}.v-w .v-mini.out{background:#fff;color:#c0392b}
.v-del{width:38px;height:38px;padding:0;display:flex;align-items:center;justify-content:center;border-radius:12px;background:#fff;line-height:1;font-size:17px;box-shadow:0 1px 4px #0001}
.svc-nav{display:flex;gap:4px;margin:0 0 12px;padding:4px;border-radius:18px;background:#e6ede9}
.svc-nav button{flex:1;display:flex;align-items:center;justify-content:center;gap:5px;padding:9px 4px;border:0;border-radius:14px;background:transparent;color:#14502f;font-weight:800;font-size:13px;white-space:nowrap}
.svc-nav i{font-style:normal}.svc-nav button.on{background:#14502f;color:#f6e7b0;box-shadow:0 2px 8px #0002}
.start-opts button{font-size:13px}
.main-top .top-tools .vault-btn svg,.vault-btn svg{width:32px!important;height:32px!important;display:block;flex:none}.vault-btn{overflow:visible}.main-top .top-tools .vault-btn{width:42px!important;min-width:42px!important;padding:0!important;justify-content:center}
.svc-brand{position:relative;display:flex;justify-content:center;align-items:flex-end;margin:2px 0 8px;min-height:100px}
.svc-tree{position:absolute;left:0;bottom:0;width:52px;height:100px;background-repeat:no-repeat;background-position:left bottom;background-size:contain}
.svc-logo{width:158px;aspect-ratio:520/356;background-repeat:no-repeat;background-position:center;background-size:100% 100%}
.svc-ar{display:flex;flex-direction:column;align-items:center;gap:2px;padding-bottom:10px;color:#14502f}.svc-ar b{font-size:34px;line-height:1.1}.svc-ar i{font-style:normal;font-weight:800;letter-spacing:3px;font-size:13px}.svc-ar span{margin-top:4px;padding:3px 18px;border-radius:8px;background:#14502f;color:#f6e7b0;font-weight:800;font-size:14px}
.v-sell{border:0;background:#e6f5da;color:#2f7a3a;border-radius:12px;min-width:46px;height:38px;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.05;padding:0 6px;box-shadow:0 1px 4px #0001}.v-sell i{font-style:normal;font-size:16px}.v-sell small{font-size:10.5px;font-weight:800;color:#2f7a3a}
.a-bar{display:flex;height:10px;border-radius:5px;overflow:hidden;margin-top:14px;background:#e6ede9}.a-bar i{display:block;height:100%}
.a-cat{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid #efe8cc}.a-cat:first-child{border-top:0}.a-dot{width:10px;height:10px;border-radius:50%;flex:none}.a-cn{flex:1;min-width:0}.a-cn b{display:block;font-size:14px;color:#1f3a2c}.a-cn small{color:#7a8a80;font-size:12px}.a-cat .v-amt small{display:block;font-size:12px;color:#7a8a80}
.a-item{padding:10px 0;border-top:1px solid #efe8cc}.a-top{display:flex;align-items:flex-start;gap:8px}.a-nm{flex:1;min-width:0}.a-nm b{display:block;font-size:14.5px;color:#1f3a2c}.a-nm small{color:#7a8a80;font-size:12px}
.a-top .v-amt small{display:block;font-size:12px;font-weight:700}.a-top .v-amt.pos small{color:#2f7a3a}.a-top .v-amt.neg small{color:#c0392b}
.a-btns{display:grid;grid-template-columns:1.2fr 1fr 1fr .7fr;gap:6px;margin-top:8px}.a-btns .v-mini{padding:8px 2px;font-size:12.5px;white-space:nowrap;display:flex;align-items:center;justify-content:center;border:0;background:#eef3f0}.a-btns .v-mini.out{background:#fdecea}
.svc-nav button{font-size:12.5px;padding:9px 2px;gap:3px}.start-opts{flex-wrap:wrap}.start-opts button{flex:1 1 45%}
.sp-calcbtn{display:block;margin:6px auto 0;border:1.5px solid #cfe8bf;background:#f3faee;color:#24602c;font-weight:800;font-size:13px;border-radius:999px;padding:6px 14px}
.sp-calcbtn.on{background:#24602c;color:#fff;border-color:#24602c}
.sp-pad{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px}
.sp-pad button{border:0;border-radius:12px;background:#f3faee;color:#1f4f26;font-size:20px;font-weight:800;padding:11px 0}
.sp-pad button.op{background:#e3f1d6;color:#24602c}
.sp-pad button.clr{background:#fdeaea;color:#b3261e}
.sp-pad button.eq{background:#24602c;color:#fff;grid-column:span 3}
.sp-pad button:active{filter:brightness(.93)}
.calc-wrap{margin:-4px 0 8px}
.calc-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
.calc-top .sp-calcbtn{margin:4px 0 0}
.calc-res{font-weight:800;color:#24602c;font-size:15px}
.sp-topup{margin-top:10px;border:0;border-radius:999px;padding:7px 14px;font-weight:800;font-size:13px;background:rgba(255,255,255,.85);color:#24602c;box-shadow:0 2px 8px rgba(0,0,0,.12)}
.tp-cur{display:flex;align-items:center;justify-content:center;min-width:76px;font-weight:800;color:#24602c;background:#f3faee;border-radius:16px;border:2px solid #cfe8bf}
.tp-list{margin-top:10px;display:flex;flex-direction:column;gap:6px}
.tp-row{display:flex;align-items:center;gap:8px;font-size:14px}.tp-row span{flex:1;color:#4b5b4b}.tp-row b{color:#24602c}.tp-row button{border:0;background:none;font-size:16px}
#authGate{position:fixed;inset:0;z-index:100000;background:linear-gradient(180deg,#f3faee,#dfeecf);overflow:auto;display:flex;justify-content:center;font-family:inherit;color:#1f4f26}
.ag-in{width:100%;max-width:420px;margin:auto;padding:calc(env(safe-area-inset-top,0px) + 26px) 24px 30px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px}
.ag-in h2{margin:6px 0 0;font-size:24px}.ag-sub{margin:0 0 6px;color:#5b6d5b;font-size:14px;line-height:1.5}.ag-ic{font-size:46px}
.ag-in .svc-brand{margin-bottom:0;width:100%;justify-content:center}
.ag-g,.ag-b{width:100%;border:0;border-radius:16px;padding:15px 18px;font-size:16px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:10px}
.ag-g{background:#fff;color:#2b2b2b;box-shadow:0 2px 10px rgba(0,0,0,.14)}.ag-b{background:linear-gradient(135deg,#4caf50,#2e7d32);color:#fff;box-shadow:0 6px 16px rgba(46,125,50,.35)}
.ag-g:disabled{opacity:.6}.ag-or{width:100%;display:flex;align-items:center;gap:10px;color:#8a9a8a;font-size:13px}.ag-or:before,.ag-or:after{content:"";flex:1;height:1px;background:#c9dcc0}
.ag-link{border:0;background:none;color:#2e7d32;font-weight:800;font-size:14px;padding:8px}.ag-note{margin:8px 0 0;font-size:12.5px;color:#6b7c6b;line-height:1.5}
.ag-l{width:100%;text-align:start;font-weight:800;font-size:13px;display:flex;flex-direction:column;gap:6px}.ag-l input{border:2px solid #cfe8bf;border-radius:14px;padding:13px 14px;font-size:17px;background:#fff;color:#1f4f26}
.ag-chk{width:100%;display:flex;align-items:center;gap:10px;text-align:start;font-weight:700;font-size:14px}.ag-chk input{width:20px;height:20px}
.ag-err{min-height:20px;color:#b3261e;font-weight:800;font-size:13.5px}
.ag-dots{display:flex;gap:12px;margin:6px 0}.ag-dots i{width:15px;height:15px;border-radius:50%;border:2px solid #2e7d32;background:transparent}.ag-dots i.on{background:#2e7d32}
.ag-dots.shake{animation:agshake .35s}@keyframes agshake{20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}
.ag-pad{display:grid;grid-template-columns:repeat(3,76px);gap:12px;justify-content:center}.ag-k{width:76px;height:62px;border:0;border-radius:18px;background:#fff;color:#1f4f26;font-size:24px;font-weight:800;box-shadow:0 2px 8px rgba(0,0,0,.1)}.ag-k:active{background:#e3f1d6}.ag-k.bio{font-size:26px;background:#e3f1d6}
.ag-av{width:72px;height:72px;border-radius:50%;object-fit:cover;background:#2e7d32;color:#fff;font-style:normal;font-weight:800;font-size:30px;display:flex;align-items:center;justify-content:center}
.acct-card{display:flex;align-items:center;gap:12px;margin-bottom:8px}.acct-card .ag-av{width:48px;height:48px;font-size:20px}.acct-card b{display:block}.acct-card small{color:#6b7c6b}
.due-part{flex:none;width:34px;height:34px;border-radius:50%;border:1.5px solid #cfe8bf;background:#f3faee;color:#24602c;font-weight:800;font-size:16px;margin-inline-start:6px;padding:0}
.due-part-note{display:block;color:#a8741a;font-weight:700;font-size:11.5px}
#partSheet{position:fixed;inset:0;z-index:9000}.pt-bg{position:absolute;inset:0;background:rgba(0,0,0,.45)}
.pt-sheet{position:absolute;left:0;right:0;bottom:0;background:#fffdf6;border-radius:26px 26px 0 0;padding:20px 18px calc(env(safe-area-inset-bottom,0px) + 20px);box-shadow:0 -8px 30px rgba(0,0,0,.25);max-height:88vh;overflow:auto;color:#1f4f26}
.pt-sheet h3{margin:0 0 6px;font-size:20px}.pt-sub{margin:0 0 8px;color:#5b6d5b;font-size:14px}.pt-left{font-size:16px;margin:6px 0}.pt-note{color:#a8741a;font-weight:700;font-size:13.5px}
.pt-l{display:flex;flex-direction:column;gap:6px;font-weight:800;font-size:13px;margin-top:8px}.pt-l input{border:2px solid #cfe8bf;border-radius:14px;padding:13px 14px;font-size:22px;font-weight:800;background:#fff;color:#1f4f26}
.pt-chips{display:flex;gap:8px;margin:10px 0}.pt-chips button{flex:1;border:1.5px solid #cfe8bf;background:#f3faee;color:#24602c;font-weight:800;font-size:15px;border-radius:12px;padding:9px 0}
.pt-err{min-height:18px;color:#b3261e;font-weight:800;font-size:13px}.pt-btns{display:flex;gap:10px;margin-top:6px}.pt-btns button{flex:1;border:0;border-radius:14px;padding:14px;font-size:16px;font-weight:800}
.pt-cancel{background:#eef3e8;color:#24602c}.pt-ok{background:linear-gradient(135deg,#4caf50,#2e7d32);color:#fff}
.pt-list{margin-top:14px;display:flex;flex-direction:column;gap:6px}.pt-row{display:flex;align-items:center;gap:10px;font-size:14px}.pt-row span{flex:1;color:#5b6d5b}.pt-row button{border:0;background:none;font-size:16px}
.hero-part{flex:none;height:44px;border-radius:22px;border:1.5px solid #d9bd6a;background:#faf3dc;color:#12402a;font-weight:800;font-size:14px;padding:0 14px;margin-inline-start:8px;white-space:nowrap}
.hero-partnote{color:#a8741a;font-weight:800;font-size:13.5px;text-align:center;margin:2px 0 4px}
.due-row{gap:6px!important}
.due-row .due-ico{flex:0 0 22px!important;font-size:19px!important}
.due-row .due-name *{white-space:normal!important;overflow-wrap:anywhere}
.due-row .due-amt{font-size:13.5px!important;flex:none}
.due-row .due-part{width:28px!important;height:28px!important;font-size:14px!important;margin-inline-start:0!important;flex:0 0 28px!important}
.due-row .due-part-note{font-size:11px}
.ic-img{width:30px;height:30px;object-fit:contain;display:block;pointer-events:none}
.h-missed{background:#fff3e6;border-radius:12px;padding:8px 10px!important}.h-missed .h-main small{color:#b3541e;font-weight:700}
.hero.hero-free{padding:8px 14px;min-height:0}.hero-free .hero-sync{margin:0}
.mode-opt{display:flex;gap:10px;align-items:flex-start;padding:12px;border:1.5px solid #e6dcb4;border-radius:14px;margin:8px 0;background:#fffdf6}.mode-opt.on{border-color:#4caf50;background:#f1f9ec}.mode-opt input{margin-top:4px;width:20px;height:20px;flex:none}.mode-opt b{display:block;font-size:15px}.mode-opt small{display:block;color:#5b6d5b;font-weight:600;font-size:12.5px;margin-top:2px}
.fr-list{margin-top:10px}.fr-row{padding:9px 0;border-top:1px solid #efe6c8}.fr-h{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:14.5px;font-weight:700}
.fr-full{background:#e3f4df;color:#2a7a32;border-radius:10px;padding:2px 9px;font-size:12px}.fr-left{background:#fff0d6;color:#8a5600;border-radius:10px;padding:2px 9px;font-size:12px}.fr-na{color:#7a8a7a}
.fr-bar{height:8px;border-radius:5px;background:#e8efe0;overflow:hidden;margin-top:6px}.fr-bar i{display:block;height:100%;border-radius:5px}
.fr-cap{display:block;color:#5b6d5b;font-size:12px;font-weight:600;margin-top:3px}
.fm-prev{margin:8px 0;background:#f1f9ec;border-radius:12px;padding:8px 12px}.fm-prevh{font-size:12px;font-weight:700;color:#5b6d5b;margin-bottom:4px}.fm-pv{display:flex;justify-content:space-between;font-size:14px;padding:3px 0}
.safe-alert{margin:10px 0 0;background:#fff0d6;color:#8a5600;border-radius:12px;padding:10px 12px;font-weight:700;font-size:13.5px}
.v-pick{background:rgba(120,140,100,.08);border-radius:12px;padding:8px 10px;margin:8px 0}.v-pks{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}.v-pk{display:inline-flex;align-items:center;gap:5px;border:1px solid rgba(120,120,100,.35);border-radius:999px;padding:5px 11px;font-size:13px}.v-pk.on{background:rgba(111,155,86,.18);border-color:rgba(80,130,60,.6);font-weight:600}.v-pk input{display:none}.v-pound{display:flex;justify-content:space-between;align-items:center;border:1px dashed rgba(120,120,100,.4);border-radius:12px;padding:8px 12px;margin-top:8px;font-size:14px;grid-column:1/-1}
/* ===== new design ===== */
.art{background-size:cover;background-position:center bottom;background-repeat:no-repeat;background-color:#14502f}
header.top.main-top.art{display:block!important;position:relative;aspect-ratio:836/335;padding:0!important;margin:0 0 4px;overflow:visible!important;border-bottom:0!important;box-shadow:none!important;color:#fff!important}
.main-top.art .tree-art,.main-top.art .vault-btn,.main-top.art .brand-center p{display:none!important}
.main-top.art .brand-center{display:none!important}
.main-top.art.art-ar .brand-center{display:flex!important;position:absolute;left:50%;top:14px;transform:translateX(-50%);padding:0;gap:2px}
.art-ar .ar-title{color:#fff!important;font-size:42px;line-height:1.1;text-shadow:0 2px 6px #0004}.art-ar .ar-en,.art-ar .orn{display:none!important}
.art-ar .ar-banner{border:1.5px solid #e6b84a;color:#f6e7b0;border-radius:999px;padding:2px 18px;background:#0b3a22aa}
.main-top.art .top-tools{position:absolute!important;left:10px!important;right:10px!important;top:10px!important;bottom:auto!important;transform:none!important;background:transparent!important;box-shadow:none!important;border:0!important;padding:0!important;display:flex!important;align-items:center;gap:6px;border-radius:0!important;z-index:4}
.main-top.art .top-tools select{margin-inline-start:auto;min-width:0!important;width:66px;padding:0 6px!important}
.main-top.art .top-tools #openSettings{width:34px;padding:0!important;justify-content:center}.main-top.art .top-tools #openSettings span{display:none!important}
.main-top.art .top-tools .lang-toggle{font-size:11.5px;padding:0 9px!important}
.main-top.art .top-tools .icon-btn,.main-top.art .top-tools .lang-toggle,.main-top.art .top-tools select{background:#ffffffee!important;border:1px solid #ffffff!important;height:34px!important;min-height:34px;border-radius:999px!important;font-size:12.5px;box-shadow:0 2px 8px #0003}
.main-top.art .svc-nav{position:absolute;left:10px;right:10px;bottom:-30px;margin:0}
.svc-brand.art{min-height:0;aspect-ratio:836/335;border-radius:22px;margin:0;overflow:hidden;position:relative;box-shadow:0 6px 20px rgba(20,60,40,.14)}
.svc-brand.art>*{display:none!important}
.svc-brand.art.art-ar .svc-ar{display:flex!important;flex-direction:column;align-items:center;position:absolute;left:50%;top:14px;transform:translateX(-50%)}
.svc-brand.art.art-ar .svc-ar b{color:#fff;font-size:40px;line-height:1.1}.svc-brand.art.art-ar .svc-ar i{display:none}.svc-brand.art.art-ar .svc-ar span{border:1.5px solid #e6b84a;color:#f6e7b0;border-radius:999px;padding:2px 16px;font-size:14px}
.svc-brand.art+.svc-nav{margin:-28px 8px 14px}
.svc-nav{background:#fff;border-radius:22px;padding:6px;gap:2px;box-shadow:0 8px 24px rgba(20,60,40,.16);position:relative;z-index:3}
.svc-nav button{flex-direction:column;gap:1px;font-size:12px;padding:8px 2px 7px;border-radius:16px;color:#2b4a39;font-weight:700}
.svc-nav button i{font-size:21px}
.svc-nav button.on{background:#14502f;color:#fff;box-shadow:inset 0 -3px 0 #d9b24c}
#fabs{display:none!important}
#bnav{position:fixed;left:0;right:0;bottom:0;z-index:60;align-items:flex-end;justify-content:space-around;background:#fff;border-radius:24px 24px 0 0;box-shadow:0 -6px 22px rgba(20,60,40,.14);padding:8px 6px calc(8px + env(safe-area-inset-bottom,0px))}
#bnav button{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;background:none;border:0;color:#7d8c83;font-weight:700;font-size:11.5px;padding:4px 0;font-family:inherit}
#bnav button.on{color:#14502f;border-bottom:3px solid #14502f;border-radius:0;padding-bottom:3px}
#bnav .bn-add{flex:0 0 66px;margin-top:-34px;padding:0}
#bnav .bn-add i{display:grid;place-items:center;width:62px;height:62px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#3f9459,#14502f);color:#fff;font-style:normal;font-size:36px;line-height:1;box-shadow:0 6px 16px rgba(20,80,47,.4),0 0 0 4px #fff}
body.has-bnav{padding-bottom:96px}
.modal-back{z-index:200!important}

/* ===== edge-to-edge ===== */
:root{--sat:0px;--sab:0px}
header.top.main-top.art{aspect-ratio:auto!important;height:calc(100vw*0.4008 + var(--sat))!important;background-size:100% auto!important;background-color:#11492a!important}
header.top.main-top.art.art-ar{background-size:100% auto!important}
.main-top.art .top-tools{top:calc(10px + var(--sat))!important}
.main-top.art.art-ar .brand-center{top:calc(14px + var(--sat))!important}
header.top.plan-top.vault-top{position:absolute!important;left:0;right:0;top:0;z-index:6;background:transparent!important;border:0!important;box-shadow:none!important;padding:calc(var(--sat) + 10px) 12px 0!important}
.vault-top .plan-title{display:none!important}
.vault-top .lang-toggle,.vault-top select{background:#ffffffee!important;color:#12402a!important;border:1px solid #fff!important;border-radius:999px!important;height:34px;min-height:34px;padding:0 14px!important;font-size:12.5px;box-shadow:0 2px 8px #0003}
.vault-page{padding-top:0!important}
.vault-page .svc-brand.art{margin:0 -14px 0!important;height:calc(100vw*0.4008 + var(--sat))!important;aspect-ratio:auto!important;border-radius:0 0 26px 26px!important;background-size:100% auto!important;background-color:#11492a}
.vault-page .svc-brand.art.art-ar .svc-ar{top:calc(14px + var(--sat))!important}
header.top.plan-top:not(.vault-top){padding-top:calc(var(--sat) + 15px)!important}
.sp-top{padding-top:calc(var(--sat) + 14px)!important}.sp-top-main{padding-top:calc(var(--sat) + 64px)!important}
#bnav{padding-bottom:calc(8px + var(--sab))!important}
body.has-bnav{padding-bottom:calc(96px + var(--sab))!important}
.modal-back{padding-bottom:var(--sab)}
#authGate{padding-top:var(--sat);padding-bottom:var(--sab)}
body.gate-open::before{content:'';position:fixed;top:0;left:0;right:0;height:var(--sat);background:#14502f;z-index:100001}

/* ===== spending sun/moon and palace transitions ===== */
.sx-ov{position:fixed;inset:0;z-index:99999;overflow:hidden;transition:opacity .45s ease;animation:vtIn .3s ease both}
.sx-ov.out{opacity:0}
.sx-hill{position:absolute;left:-10%;right:-10%;border-radius:50% 50% 0 0}
.sx-hill.h1{bottom:-14vh;height:34vh;background:#5fae57;box-shadow:inset 0 14px 30px #ffffff22}
.sx-hill.h2{bottom:-20vh;height:34vh;left:-40%;right:20%;background:#3f8f4b}
.sx-night .sx-hill.h1{background:#14402f}.sx-night .sx-hill.h2{background:#0d2f24}
.sx-dusk .sx-hill.h1,.sx-dawn .sx-hill.h1{background:#6d9b4a}.sx-dusk .sx-hill.h2,.sx-dawn .sx-hill.h2{background:#4b7d3d}
.sx-sun{position:absolute;left:50%;top:40%;width:116px;height:116px;margin-left:-58px;border-radius:50%;background:radial-gradient(circle at 38% 36%,#fffbd0,#ffd54a 56%,#ffb300);box-shadow:0 0 0 14px #ffd54a30,0 0 70px 30px #ffd54a77,0 0 160px 80px #ffe9a044;opacity:0;transform:translateY(62vh) scale(.7);animation:sxRise 1.1s cubic-bezier(.18,.72,.2,1) .05s forwards}
.sx-dusk .sx-sun,.sx-dawn .sx-sun{background:radial-gradient(circle at 38% 36%,#fff0c0,#ffa94a 58%,#ef6a2e);box-shadow:0 0 0 14px #ff9a4a30,0 0 70px 30px #ff9a4a77,0 0 160px 80px #ffb36a44}
@keyframes sxRise{0%{opacity:0;transform:translateY(62vh) scale(.7)}30%{opacity:1}100%{opacity:1;transform:translateY(-4vh) scale(1)}}
.sx-rays{position:absolute;left:50%;top:40%;width:150vmax;height:150vmax;margin:-75vmax 0 0 -75vmax;background:repeating-conic-gradient(from 0deg,#ffffff00 0 9deg,#fff6c455 9deg 18deg);border-radius:50%;opacity:0;animation:sxRays 1.3s ease .25s forwards;-webkit-mask-image:radial-gradient(circle,#000 0,#0000 38%);mask-image:radial-gradient(circle,#000 0,#0000 38%);transform:translateY(8vh)}
@keyframes sxRays{from{opacity:0;transform:translateY(8vh) rotate(0)}to{opacity:.75;transform:translateY(8vh) rotate(24deg)}}
.sx-cloud{position:absolute;width:110px;height:34px;border-radius:30px;background:#ffffffcc;filter:blur(.4px);opacity:0;animation:sxCloud 1.4s ease .15s forwards}
.sx-cloud:before{content:'';position:absolute;left:18px;top:-16px;width:46px;height:40px;border-radius:50%;background:inherit}
.sx-cloud.c1{top:22%;left:8%}.sx-cloud.c2{top:30%;right:6%;transform:scale(.8)}
@keyframes sxCloud{from{opacity:0;margin-left:-30px}to{opacity:.95;margin-left:20px}}
.sx-moon{position:absolute;left:50%;top:26%;width:104px;height:104px;margin-left:-52px;border-radius:50%;background:radial-gradient(circle at 36% 34%,#fff,#eef1f8 60%,#c8d3e6);box-shadow:0 0 0 12px #ffffff14,0 0 60px 24px #cfe0ff55,0 0 140px 60px #9ec0ff22,inset -16px -10px 0 -4px #d5ddeb;opacity:0;transform:scale(.55);animation:sxMoon 1.05s ease .1s forwards}
@keyframes sxMoon{0%{opacity:0;transform:scale(.55) translateY(18px)}100%{opacity:1;transform:scale(1) translateY(0)}}
.sx-star{position:absolute;width:3px;height:3px;border-radius:50%;background:#fff;opacity:0;animation:sxStar 1.3s ease forwards}
@keyframes sxStar{0%{opacity:0;transform:scale(.3)}60%{opacity:1}100%{opacity:.85;transform:scale(1)}}
.sx-txt{position:absolute;left:0;right:0;bottom:11vh;text-align:center;color:#fff;font-weight:800;font-size:15px;letter-spacing:.4px;text-shadow:0 2px 8px #0006}
.pl-ov{position:fixed;inset:0;z-index:99999;overflow:hidden;background:linear-gradient(180deg,#0f1f4a 0%,#2b3f7a 38%,#c98a5a 78%,#f2c27a 100%);display:flex;align-items:flex-end;justify-content:center;transition:opacity .7s ease;animation:vtIn .3s ease both}
.pl-ov.out{opacity:0}
.pl-star{position:absolute;width:2.6px;height:2.6px;border-radius:50%;background:#fff;opacity:.2;animation:spTwinkle 2.4s ease-in-out infinite}
.pl-moon{position:absolute;top:9%;right:14%;width:46px;height:46px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff,#e9eef7 60%,#c5d0e2);box-shadow:0 0 30px 10px #cfe0ff44}
.pl-body{width:min(112vw,520px);margin-bottom:12vh;transform-origin:50% 86%;transform:scale(.95);transition:transform 1.2s cubic-bezier(.4,.1,.3,1)}
.pl-ov.go .pl-body{transform:scale(1.22)}
.pl-ov.zoom .pl-body{transform:scale(7.5);transition:transform .6s cubic-bezier(.6,0,.9,.6)}
.pl-svg{width:100%;display:block;overflow:visible;filter:drop-shadow(0 10px 18px #00000055)}
.pl-light{opacity:.55;transition:opacity 1s}
.pl-ov.open .pl-light{opacity:1;filter:brightness(1.25)}
.pl-dl,.pl-dr{transition:transform .55s cubic-bezier(.5,0,.3,1);transform-box:fill-box}
.pl-dl{transform-origin:0 50%}.pl-dr{transform-origin:100% 50%}
.pl-ov.open .pl-dl,.pl-ov.open .pl-dr{transform:scaleX(.08)}
.pl-flash{position:absolute;inset:0;background:radial-gradient(circle at 50% 78%,#fffbe3,#ffe08a 45%,#ffe08a00 75%);opacity:0;transition:opacity .9s ease .1s;pointer-events:none}
.pl-ov.zoom .pl-flash{opacity:1}
.pl-txt{position:absolute;left:0;right:0;top:9vh;text-align:center;color:#f6e3a1;font-weight:800;font-size:15px;letter-spacing:.5px;transition:opacity .3s;text-shadow:0 2px 8px #0008}
.pl-ov.zoom .pl-txt{opacity:0}
.vt-ov{background:#14181c!important}
.vt-room{position:absolute;inset:0;z-index:0;transition:transform .7s ease}
.vt-room svg{width:100%;height:100%;display:block}
.vt-ov .vt-body,.vt-ov .vt-txt{position:relative;z-index:2}
.vt-ov.zoom .vt-room{transform:scale(1.25)}
.vr-led{animation:vrBlink 1.2s steps(2,end) infinite}
@keyframes vrBlink{50%{opacity:.15}}
.vr-lamp{animation:vrFlick 2.4s ease-in-out infinite}
@keyframes vrFlick{0%,100%{opacity:1}48%{opacity:.85}52%{opacity:1}}
.pl-ov::after{content:'';position:absolute;left:0;right:0;bottom:0;height:13.5vh;background:linear-gradient(#1f5a33,#12351f);z-index:0}.pl-ov .pl-body{position:relative;z-index:1}
.ob-dots{display:flex;gap:6px;justify-content:center;margin-bottom:6px}.ob-dots i{width:8px;height:8px;border-radius:99px;background:#cfe0c6;transition:.3s}.ob-dots i.on{width:24px;background:#2e7d32}.ob-dots i.done{background:#8fd19e}
.ob-hero{font-size:64px;line-height:1;margin:10px 0 2px;filter:drop-shadow(0 6px 10px rgba(0,0,0,.25))}
.ob-opts{width:100%;display:flex;flex-direction:column;gap:10px;margin:6px 0}
.ob-opt{width:100%;display:flex;align-items:center;gap:12px;text-align:start;border:2px solid #d5e6c9;background:#fff;color:#1f4f26;border-radius:16px;padding:12px 14px}
.ob-opt i{font-style:normal;font-size:26px}.ob-opt span{flex:1;display:flex;flex-direction:column}.ob-opt b{font-size:15px}.ob-opt small{opacity:.75;font-size:12px}
.ob-opt em{font-style:normal;width:24px;height:24px;border-radius:50%;border:2px solid #b9d3aa;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:900}
.ob-opt.on{border-color:#2e7d32;background:#eaf6e2}.ob-opt.on em{background:#2e7d32;border-color:#2e7d32;color:#fff}.ob-sal select{border:2px solid #cfe8bf;border-radius:14px;padding:13px 14px;font-size:16px;background:#fff;color:#1f4f26}
.ob-sal{width:100%;display:flex;flex-direction:column;gap:8px}
.hero-tightbtn{margin:8px auto 2px;border:1.5px dashed #b8923a;background:#fff8e2;color:#7a5a12;border-radius:999px;padding:8px 14px;font-weight:800;font-size:13px;display:block}
.hero-tight{margin:8px 0;padding:10px 12px;border-radius:14px;background:#fff3cf;border:1.5px solid #e0b64a;color:#6b4d0e;text-align:start;font-size:13px;line-height:1.5;display:flex;flex-direction:column;gap:4px}
.hero-tight button{align-self:flex-start;border:0;background:#14502f;color:#fff;border-radius:999px;padding:6px 12px;font-weight:800;font-size:12.5px}
body:not(.gate-open) #bnav{display:flex!important}
.main-top+main{padding-top:44px}
.sc-spend{display:block;cursor:pointer;padding-inline-end:48px}
.sc-go{display:inline-flex;margin-top:8px;padding:5px 12px;border-radius:999px;background:#e6f5da;color:#2f7a3a;font-weight:800;font-size:13px;font-style:normal}
@keyframes appIn{from{opacity:0;transform:scale(.93) translateY(26px)}to{opacity:1;transform:none}}
#app.app-in{animation:appIn .44s cubic-bezier(.2,.85,.3,1) both}
@keyframes spFade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes spUp{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
@keyframes sproutPop{0%{transform:scale(0)}60%{transform:scale(1.4)}100%{transform:scale(1)}}
body.sp-on{background:#f1faea!important}
.sp-app{background:#f1faea;min-height:100vh;color:#24472b}
.sp-pop,.pop-l{transform-box:fill-box;transform-origin:0% 50%;animation:sproutPop .8s ease-out}
.pop-f{transform-box:fill-box;transform-origin:50% 50%;animation:sproutPop .8s ease-out}
.sp-top{display:grid;grid-template-columns:1fr 150px;gap:4px;padding:calc(env(safe-area-inset-top,0px) + 14px) 16px 4px;background:linear-gradient(180deg,#d6efc6 0%,#f1faea 100%)}
.sp-top-h{grid-template-columns:1fr}
.sp-hl{display:flex;flex-direction:column;gap:5px;justify-content:center;align-items:flex-start}
.sp-hl small{color:#5d8a5a;font-weight:800;letter-spacing:.5px;font-size:12px}
.sp-hl strong{font-size:33px;line-height:1.05;color:#24602c;font-weight:800}
.sp-hl strong.neg,.sp-3 b.neg{color:#d9534f}
.sp-hl span{font-size:13px;color:#6b8f68}
.sp-back{border:0;background:#fff;color:#2f7a3a;font-weight:800;border-radius:14px;padding:8px 14px;box-shadow:0 2px 8px #3f9b4a26;font-size:15px}
.sp-tree{display:flex;flex-direction:column;align-items:center}
.sp-tree svg{width:150px;height:174px;overflow:visible}
.sp-tree small{font-size:12px;color:#5d8a5a;font-weight:700}
.sp-main{padding:6px 14px 40px}
.sp-card{background:#fff;border-radius:26px;padding:16px;margin:12px 0;box-shadow:0 8px 22px #3f9b4a1a;border:1.5px solid #e2f1d6}
.sp-addbtn{width:100%;border:0;border-radius:18px;padding:14px;font-size:18px;font-weight:800;color:#fff;background:linear-gradient(135deg,#5cbc56,#3f9b4a);box-shadow:0 6px 14px #3f9b4a40}
.sp-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:14px;animation:spFade .25s}
.sp-cat{border:0;background:#f3faed;border-radius:16px;padding:10px 2px 8px;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:11px;color:#3d6b43;font-weight:700;font-family:inherit}
.sp-cat i{font-style:normal;font-size:27px;line-height:1}
.sp-cat:active{background:#d9f0c9}
.sp-wh{display:flex;align-items:center;justify-content:space-between;gap:8px}
.sp-wt{text-align:center;display:flex;flex-direction:column}
.sp-wt small{color:#f08a3c;font-weight:800}
.sp-nav{width:38px;height:38px;border-radius:50%;border:0;background:#eaf6df;color:#2f7a3a;font-size:22px;font-weight:800}
.sp-nav:disabled{opacity:.35}
.sp-wtot{display:flex;justify-content:space-between;align-items:center;margin:10px 2px;color:#6b8f68;font-weight:700}
.sp-wtot strong{font-size:22px;color:#24602c}
.sp-days7{display:grid;grid-template-columns:repeat(7,1fr);gap:5px}
.sp-day{border:2px solid transparent;border-radius:14px;background:#f3faed;padding:6px 0 7px;display:flex;flex-direction:column;align-items:center;gap:3px;font-family:inherit;color:#3d6b43}
.sp-day small{font-size:10.5px;font-weight:700}
.sp-day b{font-size:14px}
.sp-bar{height:36px;display:flex;align-items:flex-end}
.sp-bar i{display:block;width:9px;border-radius:6px;background:linear-gradient(180deg,#f7b25a,#f08a3c);min-height:3px;opacity:.95}
.sp-day.today{border-color:#9ad47f}
.sp-day.on{background:#4aa84a;color:#fff;border-color:#4aa84a}
.sp-det{margin-top:12px;animation:spFade .26s}
.sp-det.out{opacity:0;transform:translateY(-6px);transition:.16s}
.sp-dh{display:flex;justify-content:space-between;font-weight:800;color:#2f7a3a;padding:4px 0}
.sp-row{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #edf5e6}
.sp-ic{width:36px;height:36px;border-radius:12px;background:#eef7e6;display:flex;align-items:center;justify-content:center;font-size:20px;flex:0 0 36px}
.sp-ic.big{width:50px;height:50px;font-size:28px;border-radius:16px}
.sp-nm{flex:1;font-weight:700}
.sp-x{border:0;background:#f6efe6;color:#b05a3a;border-radius:10px;width:28px;height:28px;font-size:13px}
.sp-tap{text-align:center;margin:12px 0 2px}
.sp-th{display:flex;justify-content:space-between;align-items:baseline}
.sp-th small{color:#6b8f68;font-weight:700}
.sp-big{display:block;font-size:34px;color:#24602c;margin:4px 0 8px}
.sp-prog{height:11px;border-radius:8px;background:#e3f2d7;overflow:hidden}
.sp-prog i{display:block;height:100%;border-radius:8px;background:linear-gradient(90deg,#6fcf5f,#3f9b4a);transition:width .5s}
.sp-prog i.hot{background:linear-gradient(90deg,#f7b25a,#e8574f)}
.sp-3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}
.sp-3 div{background:#f3faed;border-radius:14px;padding:8px;display:flex;flex-direction:column;gap:2px}
.sp-3 small{color:#6b8f68;font-weight:700;font-size:11.5px}
.sp-3 b{font-size:15px;color:#24602c}
.sp-tops{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.sp-top1{background:#fff3e2;color:#a8601f;border-radius:999px;padding:5px 11px;font-weight:700;font-size:13px}
.sp-hist{width:100%;border:2px dashed #b9dfa3;background:transparent;color:#2f7a3a;border-radius:20px;padding:14px;font-weight:800;font-size:16px;font-family:inherit;margin-top:4px}
.sp-hhead{width:100%;display:flex;align-items:center;gap:10px;border:0;background:none;font-family:inherit;color:inherit;text-align:start;padding:0}
.sp-hhead span{flex:1;display:flex;flex-direction:column}
.sp-hhead small{color:#6b8f68;font-weight:600}
.sp-hhead strong{color:#24602c;font-size:18px}
.sp-sheet-bg{position:fixed;inset:0;background:#1d3b2170;z-index:80;animation:spFade .2s}
.sp-sheet{position:fixed;left:0;right:0;bottom:0;background:#fff;border-radius:28px 28px 0 0;padding:18px 16px calc(env(safe-area-inset-bottom,0px) + 18px);z-index:81;animation:spUp .27s cubic-bezier(.22,.8,.3,1);box-shadow:0 -10px 30px #1d3b2133}
.sp-sh-h{display:flex;align-items:center;gap:12px;font-size:20px;font-weight:800;color:#24602c;margin-bottom:12px}
#spAmt{width:100%;font-size:32px;text-align:center;font-weight:800;color:#24602c;border:2px solid #cfe8bf;border-radius:18px;padding:10px;background:#fbfef8;box-sizing:border-box}
#spAmt:focus{outline:none;border-color:#4aa84a}
#spAmt::-webkit-outer-spin-button,#spAmt::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
#spAmt{-moz-appearance:textfield}
.fold-body #spDay{display:block;width:100%;margin-top:6px;padding:10px 12px;border-radius:12px;border:1.5px solid #e1d3a0;background:#fff;font:inherit;font-size:16px;color:#12402a}
.sp-amtrow{display:grid;grid-template-columns:1fr 96px;gap:8px}
#spCur,#spDefCur,#spTripCur{font:inherit;font-weight:800;font-size:17px;color:#24602c;border:2px solid #cfe8bf;border-radius:16px;background:#fbfef8;padding:0 6px}
#spDefCur,#spTripCur{display:block;width:100%;margin-top:6px;padding:10px 12px;font-size:16px;color:#12402a;border:1.5px solid #e1d3a0;border-radius:12px;background:#fff}
.sp-conv{text-align:center;color:#6b8f68;font-size:13px;font-weight:700;min-height:18px;margin-top:6px}
.sp-note{width:100%;box-sizing:border-box;border:1.5px solid #dcebd0;border-radius:14px;padding:10px 12px;font:inherit;font-size:15px;background:#fbfef8;margin-bottom:10px}
.sp-trip,.sp-tripchip{margin-top:10px;background:#fff3e2;color:#a8601f;border-radius:999px;padding:6px 12px;font-weight:800;font-size:13px;text-align:center;font-style:normal}
.sp-tripchip{margin:0 0 0 auto;padding:4px 10px}
.sp-nm small,.sp-row b small{display:block;font-size:11.5px;color:#7a977a;font-weight:600}
.sp-row b{text-align:end}
.sp-set-sec{margin-top:14px;padding-top:10px;border-top:1px dashed #e1d3a0}
.sp-set-sec .two{margin-top:6px}
.sp-set-sec .two input{min-width:0;width:100%;box-sizing:border-box}
.sp-sheet{max-height:calc(100vh - 16px);overflow-y:auto}
.sp-q{padding:8px 15px!important;font-size:16px!important}
.sp-toprow{display:flex;align-items:center;gap:8px}.sp-toprow .sp-back{white-space:nowrap;flex:none}.sp-toprow .sp-share{flex:none}
.sp-share{width:40px;height:40px;border-radius:14px;border:0;background:#fff;color:#2f7a3a;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px #3f9b4a26}
.sp-rng .sp-dp{flex:1;max-width:120px;text-align:center}
.sp-pdf,.sp-wa{flex:1;border:0;border-radius:18px;padding:14px;font-weight:800;font-size:17px;color:#fff;font-family:inherit}
.sp-pdf{background:#d9534f}
.sp-wa{background:#2fa65a}
.sp-top-main{position:relative;overflow:hidden;border-radius:0 0 30px 30px;grid-template-columns:1fr 168px;padding-bottom:12px;margin-bottom:4px}
.sp-top-main>*{position:relative;z-index:1}
.sp-top-main{padding-top:calc(env(safe-area-inset-top,0px) + 64px)}
.sp-top-main .sp-hl strong{font-size:29px}
.sp-top-main>.sp-sky{position:absolute;inset:0;z-index:0;pointer-events:none}
.sp-top-main .sp-tree svg{width:168px;height:198px}
.sp-sun{position:absolute;width:48px;height:48px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fffbd0,#ffd54a 55%,#ffb300);box-shadow:0 0 0 10px #ffd54a30,0 0 46px 20px #ffd54a55}
.sp-moon{position:absolute;width:42px;height:42px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff,#e9eef7 60%,#c5d0e2);box-shadow:0 0 0 8px #ffffff18,0 0 34px 12px #cfe0ff44,inset -7px -5px 0 -2px #d5ddeb}
.sp-moon::before{content:'';position:absolute;left:11px;top:12px;width:8px;height:8px;border-radius:50%;background:#c9d3e4;box-shadow:14px 9px 0 -1px #c9d3e4,4px 18px 0 -2px #d2dbe9}
.sp-star{position:absolute;width:2.5px;height:2.5px;border-radius:50%;background:#fff;animation:spTwinkle 3s ease-in-out infinite}
@keyframes spTwinkle{0%,100%{opacity:.25}50%{opacity:1}}
.sp-cloud{position:absolute;width:58px;height:16px;border-radius:16px;background:#fff;opacity:.85;animation:spDrift 46s linear infinite}
.sp-cloud::before,.sp-cloud::after{content:'';position:absolute;background:#fff;border-radius:50%}
.sp-cloud::before{width:24px;height:24px;left:9px;top:-12px}
.sp-cloud::after{width:18px;height:18px;left:28px;top:-8px}
.sp-cloud.c1{top:70px;left:-70px}
.sp-cloud.c2{top:28px;left:-160px;transform:scale(.7);animation-duration:64s;animation-delay:-20s}
@keyframes spDrift{from{translate:0}to{translate:620px}}
.sp-top-main.night .sp-hl strong{color:#fff}
.sp-top-main.night .sp-hl small{color:#b9d3e6}
.sp-top-main.night .sp-hl span,.sp-top-main.night .sp-tree small{color:#a9c6da}
.sp-top-main.night .sp-hl strong.neg{color:#ff8a80}
.sp-fall{animation:spFall 1.4s cubic-bezier(.45,0,.75,.6) both}
@keyframes spFall{0%{transform:translate(var(--fx),var(--fy))}30%{transform:translate(calc(var(--fx)*.55 + 12px),calc(var(--fy)*.65))}60%{transform:translate(calc(var(--fx)*.2 - 10px),calc(var(--fy)*.3))}88%{transform:translate(0,0)}94%{transform:translate(0,-3px)}100%{transform:translate(0,0)}}
.or-page{position:fixed;inset:0;overflow:hidden;z-index:5}
.or-page .sp-sky{position:absolute;inset:0;pointer-events:none}
.or-page .sp-sun,.or-page .sp-moon{margin-top:70px}
.or-page .sp-cloud.c1{margin-top:60px}.or-page .sp-cloud.c2{margin-top:100px}
.or-hd{position:absolute;top:calc(env(safe-area-inset-top,0px) + 12px);left:12px;right:12px;display:flex;align-items:center;gap:12px;z-index:6}
.or-ttl{display:flex;flex-direction:column;color:#24602c}
.or-ttl b{font-size:21px}
.or-ttl small{font-weight:700;opacity:.8}
.or-page.night .or-ttl{color:#fff}
.or-hills{position:absolute;left:0;right:0;background-repeat:repeat-x;background-size:auto 100%}
.or-hills.h1{top:calc(var(--hor) - 118px);height:140px;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='120' viewBox='0 0 600 120'><path d='M0 120 L0 70 C100 28 200 28 300 70 C400 112 500 112 600 70 L600 120Z' fill='%23bfe3b0'/></svg>");opacity:.9}
.or-hills.h2{top:calc(var(--hor) - 74px);height:100px;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='460' height='100' viewBox='0 0 460 100'><path d='M0 100 L0 60 C80 18 150 18 230 60 C300 96 380 96 460 60 L460 100Z' fill='%2399d284'/></svg>")}
.or-page.night .or-hills{filter:brightness(.35) saturate(.8)}
.or-ground{position:absolute;left:0;right:0;top:var(--hor);bottom:0;background:linear-gradient(180deg,#b4e08f 0%,#86c768 35%,#62ad50 100%)}
.or-page.night .or-ground,.or-page.night .or-road{filter:brightness(.45)}
.or-world{position:absolute;inset:0;z-index:1;touch-action:none;user-select:none;-webkit-user-select:none}
.or-world.walking{animation:orSway .42s ease-in-out infinite}
@keyframes orSway{0%,100%{transform:translateY(0)}50%{transform:translateY(3px)}}
.or-road{position:absolute;left:0;top:0;pointer-events:none}
.or-t{position:absolute;left:0;top:0;width:250px;height:294px;transform-origin:0 0;visibility:hidden;will-change:transform,opacity}
.or-tree svg{width:250px;height:294px;display:block;overflow:visible;pointer-events:none}
.or-lab{position:absolute;bottom:-6px;transform:translateX(-50%) scale(var(--ls,1));transform-origin:50% 100%;display:flex;flex-direction:column;align-items:center;background:#fffdf3;border:2px solid #d9c58a;border-radius:16px;padding:4px 14px 5px;box-shadow:0 4px 10px #0003;line-height:1.15;white-space:nowrap}
.or-lab b{font-size:26px;color:#6b4a22}
.or-lab span{font-size:12px;font-weight:800;color:#9a7a3a;letter-spacing:.5px;text-transform:uppercase}
.or-lab em{font-style:normal;font-size:12px;font-weight:800;color:#d9622b}
.or-lab.today{background:#fff3c2;border-color:#f2b632}
.or-t.far .or-lab span,.or-t.far .or-lab em{display:none}
.or-t.far .or-lab{padding:2px 12px}
.or-t.focus .or-lab{border-color:#2f9e44;box-shadow:0 0 0 3px #2f9e4455,0 4px 10px #0003}
.or-hint{position:absolute;left:50%;bottom:84px;transform:translateX(-50%);background:#0000008c;color:#fff;font-weight:800;font-size:12.5px;padding:6px 14px;border-radius:99px;z-index:6;white-space:nowrap;transition:opacity .4s;pointer-events:none}
.or-hint.off{opacity:0}
.or-arrow{position:absolute;bottom:22px;width:46px;height:46px;border-radius:50%;border:0;background:#ffffffd9;color:#2f7a3a;font-size:26px;font-weight:800;z-index:5;box-shadow:0 3px 10px #0003}
.or-arrow.l{left:12px}.or-arrow.r{right:12px}
.or-info{position:absolute;left:64px;right:64px;bottom:12px;background:#ffffffee;border-radius:20px;z-index:6;box-shadow:0 6px 16px #0003;max-height:34vh;overflow:hidden;display:flex;flex-direction:column}
.or-ih{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 14px}
.or-ih div{display:flex;flex-direction:column;min-width:0}
.or-ih b{font-size:14px;color:#24602c}
.or-ih small{font-size:11.5px;color:#6b8f68;font-weight:700}
.or-ih strong{font-size:16px;color:#d9622b;white-space:nowrap}
.or-il{padding:0 12px 8px;overflow-y:auto;max-height:24vh}
.sp-walk{display:block;margin-top:2px;font-weight:800;color:#2f7a3a!important}
.sp-tree{cursor:pointer}
.sp-qs{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;justify-content:center}
.sp-q{border:0;background:#eaf6df;color:#2f7a3a;border-radius:999px;padding:9px 18px;font-size:17px;font-weight:800;font-family:inherit}
.sp-days{display:flex;gap:8px;justify-content:center;margin-bottom:12px}
.sp-dp{border:2px solid #d4ecc4;background:#fff;color:#4c7a50;border-radius:999px;padding:6px 16px;font-weight:700;font-family:inherit}
.sp-dp.on{background:#4aa84a;border-color:#4aa84a;color:#fff}
.sp-sh-b{display:flex;gap:10px}
.sp-cancel{border:0;background:#f1f1ea;color:#6b6b5a;border-radius:18px;padding:14px 18px;font-weight:700;font-size:16px;font-family:inherit}
.sp-sh-b .sp-addbtn{flex:1}
.sp-toast{position:fixed;bottom:26px;left:50%;transform:translateX(-50%);background:#24602c;color:#fff;padding:11px 20px;border-radius:22px;font-weight:800;z-index:90;animation:spUp .25s;box-shadow:0 8px 20px #1d3b2150}

@keyframes pageIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
#app.page-in{animation:pageIn .32s cubic-bezier(.22,.8,.3,1) both}
@media (prefers-reduced-motion:reduce){#app.page-in{animation:none}}
.greet{display:flex;align-items:center;justify-content:center;gap:12px;margin:2px auto 14px;padding:10px 18px;border-radius:18px;background:#fffdf5;border:1.5px solid #e6dcb2;width:fit-content;max-width:100%;cursor:pointer}
.greet-ic{font-size:30px}
.greet-txt{display:flex;flex-direction:column;align-items:flex-start}
.greet-txt small{font-size:13px;color:#8a7a3a;font-weight:600;letter-spacing:.3px}
.greet-txt b{font-size:21px;color:#0f4a2f;font-weight:800;line-height:1.2}
.greet.editing{gap:8px;cursor:default;width:auto}
.greet.editing input{flex:1;min-width:0}
.goal-card{border:1.5px solid #e6dcb2;border-radius:16px;padding:12px;margin:10px 0;background:#fffdf5}
.goal-head{display:flex;gap:8px;align-items:center;margin-bottom:8px}
.goal-name{flex:1;font-weight:700}
.goal-del{border:0;background:#f4ecd0;border-radius:12px;width:40px;height:40px;font-size:18px}
.subico{width:1.15em;height:1.15em;vertical-align:-.2em;display:inline-block}
.bill-icon .subico{width:26px;height:26px;vertical-align:middle}
.catpick{position:relative;margin-top:4px}
.catpick-cur{width:100%;display:flex!important;align-items:center;gap:10px;padding:11px 12px;border-radius:12px;border:1.5px solid #e1d3a0!important;background:#fff!important;font:inherit;font-size:16px;color:#12402a!important;text-align:start}
.catpick-cur i{margin-inline-start:auto;font-style:normal;color:#6b7a6e}
.catpick-list{position:absolute;z-index:60;left:0;right:0;top:100%;margin-top:4px;background:#fff;border:1.5px solid #e1d3a0;border-radius:12px;max-height:250px;overflow:auto;box-shadow:0 10px 24px #0f4a2f26}
.catpick-list[hidden]{display:none}
.catpick-opt{display:flex!important;align-items:center;gap:10px;width:100%;padding:10px 12px;border:0!important;background:transparent!important;font:inherit;font-size:15px;color:#12402a!important;text-align:start;border-radius:0!important}
.catpick-opt.on,.catpick-opt:active{background:#faf3dc!important}
.due-panel .due-grp{margin-top:6px!important;padding-top:0!important;border-top-width:2px!important}
.due-panel .due-gh{gap:8px!important;padding:5px 0!important}
.due-panel .due-gname{gap:0!important}
.due-panel .due-gname b{font-size:16px!important;font-weight:700!important}
.due-panel .due-gname small{font-size:11px!important}
.due-panel .switch,.due-panel .due-allrow .switch,.due-panel .due-gh .switch,.due-panel .due-row .switch{width:36px!important;height:21px!important;flex:0 0 36px!important}
.due-panel .switch i::after{width:15px!important;height:15px!important;top:3px!important;left:3px!important}
.due-panel .switch input:checked+i::after{transform:translateX(15px)!important}
[dir=rtl] .due-panel .switch i::after{left:auto!important;right:3px!important}
[dir=rtl] .due-panel .switch input:checked+i::after{transform:translateX(-15px)!important}
.due-panel .due-chev{width:26px!important;height:26px!important;flex:0 0 26px!important}
.due-panel .due-allrow{padding:0 2px 2px!important;font-size:13px!important}
.due-panel .due-row{padding-top:4px!important;padding-bottom:4px!important;font-size:14px!important}

.ar-title{font-family:'Aref Ruqaa',serif!important;font-weight:700;font-size:clamp(72px,23vw,92px);line-height:1.1;color:#0f4a2f;text-shadow:2px 2px 0 #e3d08a}
.ar-en{font-family:'Cinzel',Georgia,serif!important;font-weight:600;letter-spacing:5px;color:#0f4a2f;font-size:16px;direction:ltr;margin-top:-2px}
.main-top .orn{display:flex;align-items:center;gap:6px;justify-content:center;width:100%}
.main-top .orn i{height:1.5px;background:#c9a94e;flex:1;max-width:44px}
.main-top .orn b{width:14px;height:14px;border-radius:50%;background:#e6b84a;box-shadow:inset 0 0 0 2px #c9a94e}
.ar-banner{display:inline-block;background:#0f4a2f;border:1.5px solid #c9a94e;border-radius:9px;padding:4px 22px;color:#f3e6b0;font-size:19px;font-weight:700;outline:1px solid #0f4a2f;outline-offset:2px;margin:4px 0 2px}
[dir=rtl] .main-top .brand-center p{font-style:normal;font-size:12.5px}
[dir=rtl],[dir=rtl] body,[dir=rtl] button,[dir=rtl] input,[dir=rtl] select,[dir=rtl] textarea,[dir=rtl] h1,[dir=rtl] h2,[dir=rtl] h3,[dir=rtl] .fold-title,[dir=rtl] .hero-amount{font-family:'IBM Plex Sans Arabic','Noto Sans Arabic',Inter,system-ui,sans-serif!important}
html[dir=rtl] body{font-family:'IBM Plex Sans Arabic','Noto Sans Arabic',Inter,system-ui,sans-serif!important}
.quote-card{position:relative;margin:14px 0;padding:16px 20px 16px 52px;border-radius:20px;background:#fbf5df;border:1.5px solid #d9bd6a;cursor:pointer;text-align:start}
.quote-card::before{content:'\\201C';position:absolute;left:14px;top:-2px;font-family:Georgia,serif;font-size:62px;line-height:1;color:#c9a94e}
[dir=rtl] .quote-card{padding:16px 52px 16px 20px}[dir=rtl] .quote-card::before{left:auto;right:14px}
.quote-card small{display:block;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#8a6410;font-weight:800;margin-bottom:4px}
.quote-card p{margin:0;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:17px;line-height:1.45;color:#0f4a2f}
[dir=rtl] .quote-card p{font-family:'IBM Plex Sans Arabic','Noto Sans Arabic',system-ui,sans-serif!important;font-style:normal;font-size:18px;font-weight:700}
.calc-box{display:flex;flex-direction:column;align-items:center;gap:2px;text-align:center;margin:14px 0 10px;padding:12px 10px;border-radius:16px;background:#f4ecd0;border:1.5px solid #d9bd6a}
.calc-box small{font-size:12px;letter-spacing:.4px;color:#7a5f14;font-weight:700}
.calc-box strong{font-size:28px;color:#8a6410;font-weight:800;line-height:1.1}
.calc-box span{font-size:12px;color:#5b6a5f}
.top.plan-top{background:#0f4a2f!important;color:#f3e6b0!important;border-bottom:3px solid #c9a94e;box-shadow:0 6px 16px #0f4a2f33!important}
.plan-top h1,.plan-top p{color:#f3e6b0!important}
.plan-top .lang-toggle{background:#fbfaf4!important;color:#0f4a2f!important;border:1.5px solid #c9a94e!important}
.eyebrow{font-size:12px!important;letter-spacing:1.6px!important}
.due-head{align-items:flex-start!important;gap:10px}
.due-all{display:flex!important;flex-direction:column;align-items:center;gap:6px;margin:0!important;font-size:11px;font-weight:650;color:#3a5a45;cursor:pointer}
.due-list{margin-top:6px}
.due-grp{border-top:3px solid #0f4a2f;margin-top:14px;padding-top:4px}
.due-grp.g-installment{border-top-color:#f59e0b}.due-grp.g-subscription{border-top-color:#16845f}.due-grp.g-debt{border-top-color:#d6455d}
.due-gh{display:flex;align-items:center;gap:12px;padding:10px 0}
.due-gname{flex:1;min-width:0;background:transparent!important;border:none!important;padding:0!important;text-align:start;color:inherit!important;display:flex!important;flex-direction:column;align-items:flex-start;gap:3px;font:inherit}
.due-gname b{font-size:21px;font-weight:800;color:#12402a}
.due-gname small{font-size:12px;color:#728174;font-weight:500}
.due-gh .switch{width:46px!important;height:26px!important;flex:0 0 46px!important}
.due-chev{width:34px;height:34px;flex:0 0 34px;border-radius:50%!important;border:1px solid #ede7c4!important;background:#f8f7ed!important;color:#3a5a45!important;display:flex!important;align-items:center;justify-content:center;padding:0!important}
.due-chev svg{transition:transform .15s}.due-chev.open svg{transform:rotate(180deg)}
.due-det{padding:0 0 6px 6px;border-top:1px solid #f2f1e7}
.due-allrow{display:flex;justify-content:space-between;align-items:center;padding:6px 2px 8px;font-size:14px;font-weight:650;color:#3a5a45}
.due-allrow .switch{width:46px!important;height:26px!important;flex:0 0 46px!important}
.share-row{display:flex;gap:10px;margin-top:12px}
.share-btn{flex:1 1 0;display:flex!important;align-items:center;justify-content:center;gap:8px;min-height:52px;padding:0 10px!important;border-radius:14px!important;border:none!important;color:#fff!important;font-weight:700;font-size:15px;text-align:center}
.share-btn.wa{background:#2f9e63!important}
.share-btn.pdf{background:#c8434f!important}
.seg-tabs{display:flex;gap:8px;margin:4px 0 10px}
.seg-tabs button{flex:1;padding:9px 12px!important;border-radius:20px!important;border:1px solid #e7e1be!important;background:#fff!important;color:#12402a!important;font-weight:650;font-size:14px}
.seg-tabs button.on{background:#f4ecd0!important;border-color:#d9bd6a!important;color:#0f4a2f!important}
.commit-card .section-head{align-items:center}
.commit-total{font-size:15px;color:#12402a;white-space:nowrap}
.commit-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:10px}
.commit-tile{display:flex!important;flex-direction:column;align-items:center;gap:4px;background:#f7f6ec!important;border:1px solid #ecebe1!important;border-radius:16px!important;padding:14px 4px 10px!important;color:#12402a!important;font:inherit;cursor:pointer}
.commit-tile i{font-style:normal;font-size:30px;line-height:1}
.commit-tile span{font-size:12px;color:#728174;font-weight:600;text-align:center}
.commit-tile b{font-size:13px;color:#12402a}
.sect-page>.fold{border:none;box-shadow:none;background:transparent;padding:0}
.sect-page>.fold>summary{display:none!important}
.sect-page>.fold>.fold-body{display:block!important;padding:0!important}
.sec-total{margin:2px 0 0;font-size:13px;opacity:.9}
.sum-card{position:relative;background:#fff;border:1px solid #ecebe1;border-radius:22px;padding:16px 18px;margin:14px 0;box-shadow:0 6px 18px rgba(30,40,80,.06);cursor:pointer}
.sum-card .eye-btn{position:absolute;top:12px;right:12px;width:38px;height:38px;border-radius:50%;border:1px solid #ede7c4;background:#f8f7ed;color:#3a5a45;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer}
[dir=rtl] .sum-card .eye-btn{right:auto;left:12px}
.sc-k{display:block;font-size:13px;color:#728174;font-weight:600}
.sc-big{display:block;font-size:30px;font-weight:800;margin:2px 0;letter-spacing:.2px}
.sc-big.positive{color:#16845f}.sc-big.negative{color:#c0392b}
.sc-s{display:block;font-size:12px;color:#839285}
.sc-row{display:flex;justify-content:space-between;align-items:center;margin-top:12px;padding-top:12px;border-top:1px solid #f2f1e7;font-size:14px;color:#3a5a45;margin-bottom:6px}
.sc-row b{font-size:16px;color:#12402a}
.sc-row span{display:inline-flex;align-items:center;gap:6px}
.due-note{font-size:12px;color:#9a6a00;margin:10px 2px 0}
.due-all .switch,.due-row .switch{width:46px!important;height:26px!important;flex:0 0 46px!important;display:inline-block!important}
.due-all .switch i,.due-row .switch i{border-radius:26px!important}
.due-group{display:flex;justify-content:space-between;align-items:center;margin:14px 0 2px;padding:8px 2px 6px;border-top:4px solid #0f4a2f;font-size:13px;font-weight:800;color:#12402a}
.due-group:first-child{margin-top:6px}
.due-group.g-installment{border-top-color:#f59e0b}
.due-group.g-debt{border-top-color:#d6455d}
.dot.debts{background:#c9a94e}
.adj-list{display:grid;gap:8px;margin:6px 0}
.adj-row{display:flex!important;align-items:center;justify-content:space-between;gap:10px;font-size:13px}
.adj-row input{width:120px!important;flex:0 0 120px}
.warn-text{color:#b45309}
.due-group.g-subscription{border-top-color:#16845f}
.due-group b{font-size:13px;color:#3a5a45}

.due-row{display:flex;align-items:center;gap:10px;padding:11px 2px;border-bottom:1px solid #f2f1e7}
.due-row:last-child{border-bottom:none}
.due-ico{font-size:22px;flex:0 0 28px;text-align:center}
.due-name{flex:1;min-width:0;background:transparent!important;border:none!important;padding:0!important;text-align:start;color:inherit!important;display:flex!important;flex-direction:column;align-items:flex-start;gap:2px;font:inherit}
.due-name b{font-size:15px;font-weight:650;overflow-wrap:anywhere;color:#12402a}
.due-name small{font-size:12px;color:#728174;font-weight:500}
.due-amt{font-size:14px;white-space:nowrap}
.due-row.is-paid .due-name b,.due-row.is-paid .due-amt{text-decoration:line-through;color:#92a194}


.modal-back{position:fixed;inset:0;background:#0b122066;display:flex;align-items:flex-end;justify-content:center;z-index:1000}
.modal-sheet{background:#fff;width:100%;max-width:560px;border-radius:22px 22px 0 0;padding:0 18px 24px;max-height:90vh;overflow-y:auto;box-shadow:0 -10px 40px #0b122040;font-size:15px;color:#12402a}
.modal-head{position:sticky;top:0;z-index:3;background:#fff;display:flex;align-items:center;gap:10px;padding:18px 0 10px;margin:0 0 4px}
.modal-head h3{margin:0;font-size:19px;flex:1;min-width:0;overflow-wrap:anywhere}
.head-actions{display:flex;gap:8px;align-items:center}
.modal-x{background:#f2f1e7!important;color:#3a5a45!important;border:none;border-radius:50%;width:36px;height:36px;font-size:20px;padding:0!important;display:grid;place-items:center;line-height:1;flex:0 0 36px}
.modal-x.pen svg{width:17px;height:17px}
.modal-sheet .hint{font-size:12.5px;color:#728174;margin:6px 0}
.modal-sheet label{display:block!important;font-size:12.5px;font-weight:650;color:#3a5a45;margin:14px 0 0!important}
.modal-sheet input:not([type=checkbox]),.modal-sheet select{display:block!important;width:100%!important;margin-top:7px!important;border:1px solid #e9e3c0!important;border-radius:13px!important;padding:13px 14px!important;font:inherit!important;font-size:16px!important;font-weight:500!important;color:#12402a!important;background-color:#fff!important;min-width:0;box-shadow:none!important;-webkit-appearance:none;appearance:none;height:auto}
.modal-sheet select{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23788498' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")!important;background-repeat:no-repeat!important;background-position:right 13px center!important;padding-right:38px!important}
[dir=rtl] .modal-sheet select{background-position:left 13px center!important;padding-right:14px!important;padding-left:38px!important}
.modal-sheet input:focus,.modal-sheet select:focus{outline:2px solid #7acbb0;outline-offset:1px}
.modal-sheet .two{display:grid!important;grid-template-columns:1fr 1fr;gap:12px;align-items:start}
.modal-sheet .two label{margin-top:14px!important}
.modal-sheet .acct-pick{margin-top:16px}.modal-sheet .acct-pick small{display:block;font-size:12.5px;font-weight:650;color:#3a5a45;margin-bottom:8px}
.modal-sheet .chips{display:flex;flex-wrap:wrap;gap:8px}
.modal-sheet .chip{background:#f2f1e7!important;color:#3a5a45!important;border:1px solid #e9e3c0!important;border-radius:999px;padding:8px 14px!important;font-size:13px!important;font-weight:600}
.modal-sheet .chip.on{background:#16845f!important;color:#fff!important;border-color:#16845f!important}
.modal-sheet .wide{display:block!important;width:100%!important;margin-top:12px!important;padding:14px!important;font-size:15px!important;border-radius:14px!important;text-align:center}
.modal-sheet button.add.wide{background:#efeee4!important;color:#16845f!important}
.modal-sec{display:flex;align-items:baseline;justify-content:space-between;margin:20px 0 4px}.modal-sec strong{font-size:15px}.modal-sec small{color:#728174;font-size:12.5px}
.m-note{margin-top:10px!important}
.choice-grid{display:grid;gap:12px;margin:10px 0 6px}
.choice{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:16px;text-align:start!important;background:#f8f7ed!important;border:1.5px solid #e9e8de!important;border-radius:18px!important;padding:16px 18px!important;color:#12402a!important;width:100%;white-space:normal!important;font-size:15px}
.choice i{font-style:normal;font-size:30px;flex:0 0 40px;text-align:center;line-height:1}
.choice span{display:flex!important;flex-direction:column;align-items:flex-start;gap:4px;text-align:start;min-width:0;flex:1}
.choice b{display:block;font-size:17px;font-weight:750;color:#12402a;line-height:1.2}
.choice small{display:block;font-size:13px;font-weight:500;color:#728174;line-height:1.35}
.choice:active{background:#eeede3!important;border-color:#1e9b75!important}
.modal-table{width:100%;border-collapse:collapse;margin:8px 0 6px;font-size:14.5px}
.modal-table th{text-align:start;font-size:12px;color:#728174;font-weight:650;padding:8px 8px;border-bottom:1px solid #eae9df}
.modal-table th:last-child,.modal-table td:last-child{text-align:end;white-space:nowrap}
.modal-table td{padding:12px 8px;border-bottom:1px solid #f2f1e7}
.modal-table tbody tr:nth-child(even){background:#f7f9fc}
.modal-table tr.tap-row{cursor:pointer}.modal-table tr.tap-row:active{background:#eeede3}
.row-chev{color:#92a194;margin-inline-start:8px;font-weight:400}
.modal-table tfoot td{font-weight:800;border-top:2px solid #ded8b5;border-bottom:none;color:#1d6f55;padding-top:14px}
.info-row{display:flex;justify-content:space-between;align-items:baseline;gap:14px;padding:12px 2px;border-bottom:1px solid #f2f1e7;font-size:14.5px}
.info-row span{color:#728174;flex:0 0 auto}.info-row b{text-align:end;font-weight:650;overflow-wrap:anywhere}
.native-amt{color:#728174;font-weight:500;font-size:11.5px}
.paid-card{display:flex;align-items:center;gap:12px;background:#f8f7ed;border:1.5px solid #e9e8de;border-radius:18px;padding:14px 16px;margin:10px 0 6px}
.paid-card.on{background:#eeede3;border-color:#16845f}
.paid-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}.paid-main b{font-size:16px}.paid-main small{font-size:12.5px;color:#728174}
.paid-nav{display:flex;gap:4px}.pn{background:#fff!important;color:#3a5a45!important;border:1px solid #e9e3c0!important;border-radius:10px;width:32px;height:32px;padding:0!important;font-size:18px;line-height:1}.pn:disabled{opacity:.35}
.rate-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.rate-refresh{background:transparent!important;border:none!important;color:#92a194!important;font-size:15px!important;font-weight:500!important;padding:2px 7px!important;min-height:0;line-height:1;border-radius:8px;box-shadow:none!important}
.rate-refresh:active{background:#f2f1e7!important}
.history-row{flex-wrap:wrap}.h-cancel-row{flex:0 0 100%;margin-top:8px}
.h-cancel{width:100%;background:#fff!important;color:#b4344a!important;border:1.5px solid #e9b8c0!important;border-radius:12px;padding:10px 12px!important;font-size:13px!important;font-weight:700}
:root{background:#fbfaf4!important}
html,body{background:#fbfaf4!important}
body{color:#12402a}
.top.main-top{background:#fbfaf4!important;color:#12402a!important;box-shadow:none!important;border-bottom:2px solid #c9a94e;padding:0 12px 0!important;display:grid!important;grid-template-columns:minmax(0,32%) minmax(0,1fr);gap:6px;align-items:end;text-align:center}
.main-top .tree-art{grid-column:1;width:100%;aspect-ratio:370/716;background-repeat:no-repeat;background-position:left bottom;background-size:100% 100%;margin-left:-12px;width:calc(100% + 12px);pointer-events:none}
.main-top .brand-center{grid-column:2;align-self:center;display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 0 30px}
.main-top .brand-img{width:100%;max-width:250px;aspect-ratio:520/356;background-repeat:no-repeat;background-position:center;background-size:100% 100%}
[dir=rtl] .main-top .tree-art{transform:scaleX(-1);margin-left:0;margin-right:-12px}
.main-top .top-tools{grid-column:1/-1}
.main-top .brand-center p{font-size:12px;font-style:italic;color:#12402a!important;margin:0;line-height:1.35}
.main-top .top-tools{background:#fff!important;border:1px solid #e6dcae;box-shadow:0 4px 14px #0f4a2f1a!important}
.main-top .top-tools .icon-btn,.main-top .top-tools .lang-toggle,.main-top .top-tools select{background:#faf3dc!important;color:#12402a!important;border:1.5px solid #d9bd6a!important}
.hero{background:#fbfaf4!important;color:#12402a!important;border:2px solid #c9a94e;box-shadow:inset 0 0 0 5px #fbfaf4,inset 0 0 0 6.5px #c9a94e,0 8px 22px #0f4a2f1f!important;padding:10px 12px 16px!important;overflow:hidden}
.hero .eyebrow{background:#0f4a2f;color:#c9a94e!important;margin:6px -2px 12px;padding:12px 8px;border-radius:12px 12px 0 0;letter-spacing:1.6px!important}
.hero-amount{color:#0f4a2f}
.hero p{color:#12402a!important}
.hero .primary,.primary{background:#0f4a2f!important;color:#fbfaf4!important}
.hero .date-pick{background:#faf3dc!important;border:1.5px solid #d9bd6a!important;color:#12402a!important}
.hero .date-pick input{color:#12402a!important}
.hero-sync,.hero-sync *{color:#3a5a45!important}
.panel,.sum-card{background:#fff!important;border:1.5px solid #e1d3a0!important;box-shadow:0 6px 18px #0f4a2f12!important}
.sum-card .eye-btn,.expand-btn,.due-chev{background:#f4ecd0!important;border-color:#e1d3a0!important;color:#3a5a45!important}
.fold-title,.section-head h2,.due-gname b,.commit-total,.commit-tile b{color:#0f4a2f!important}
.commit-tile{background:#faf6e6!important;border-color:#e6dcae!important}
.seg-tabs button{border-color:#e1d3a0!important;background:#fffdf4!important;color:#3a5a45!important}
.seg-tabs button.on{background:#0f4a2f!important;border-color:#0f4a2f!important;color:#f3e6b0!important}
.pill.active,.chip.active{background:#0f4a2f!important;color:#f3e6b0!important}
.add{background:#eef3e3!important;color:#0f4a2f!important;border:1px solid #cfdcb7!important}
.due-grp{border-top-color:#c9a94e}
.main-top+main{padding-top:44px}
`;
injectCss();
function tightHtml(){const mk=todayISO().slice(0,7);if(transferredNow()||partialDoneFor(mk)>0)return '';
 if(tightOn())return `<div class="hero-tight on"><b>🪙 ${t('Tight month','شهر ضيّق')}</b><span>${t('Transferring only what is due this month. Saved amount not set aside now','يتم تحويل المستحق هذا الشهر فقط. المبلغ غير المدّخر الآن')}: <b>${money(tightDeferred())}</b> ${t('will be spread over the coming months automatically.','سيُوزَّع على الأشهر القادمة تلقائياً.')}</span><button type="button" id="tightOff">${t('Back to full plan','العودة للخطة الكاملة')}</button></div>`;
 return `<button type="button" class="hero-tightbtn" id="tightOn">🪙 ${t('Short of money this month?','المبلغ لا يكفي هذا الشهر؟')}</button>`;}
function dueThisMonth(){
 const mk=todayISO().slice(0,7),out=[];
 state.bills.forEach(b=>{if(!(num(b.annual)>0))return;billSchedule(b).forEach(r=>{if(r.date.slice(0,7)===mk)out.push({kind:'bill',id:b.id,name:b.name,icon:categories[b.category]||'📄',date:r.date,amount:r.amount,paid:!!r.paid});});});
 state.installments.forEach(x=>{installmentSchedule(x).forEach(r=>{if(r.date.slice(0,7)===mk)out.push({kind:'installment',id:x.id,name:x.name,icon:'💳',date:r.date,amount:r.amount,paid:!!r.paid});});});
 (state.debts||[]).forEach(x=>{if(isSkipped('debt',x.id))return;debtSchedule(x).forEach(r=>{if(r.date.slice(0,7)===mk)out.push({kind:'debt',id:x.id,name:x.name,icon:'🤝',date:r.date,amount:r.amount,paid:!!r.paid});});});
 const ord={bill:0,installment:1,debt:2};out.sort((a,b)=>(ord[a.kind]-ord[b.kind])||(a.date<b.date?-1:a.date>b.date?1:0));
 (state.subscriptions||[]).forEach(x=>{if(isSkipped('subscription',x.id)||!(num(x.amount)>0))return;const yr=x.period==='yearly';if(yr&&Number(x.renewMonth)!==new Date().getMonth()+1)return;out.push({kind:'subscription',id:x.id,name:x.name,icon:subIcon(x.category),date:'',yearly:yr,amount:yr?fxConvert(num(x.amount),x.currency||'SAR',state.currency):subscriptionRaw(x),paid:!!(x.paid&&x.paid[mk])});});
 out.forEach(i=>{const it=i.kind==='bill'?state.bills.find(x=>x.id===i.id):i.kind==='installment'?state.installments.find(x=>x.id===i.id):i.kind==='debt'?(state.debts||[]).find(x=>x.id===i.id):(state.subscriptions||[]).find(x=>x.id===i.id);i.key=i.date||mk;i.full=i.amount;i.part=it?partSum(it,i.key):0;if(!i.paid&&i.part>0)i.amount=Math.max(0,i.full-i.part);});
 return out;
}
function dueCardHtml(){
 const items=dueThisMonth();if(!items.length)return '';
 const noMonth=(state.subscriptions||[]).filter(x=>x.period==='yearly'&&!x.renewMonth&&!isSkipped('subscription',x.id)).length;
 const paidN=items.filter(i=>i.paid).length,left=items.filter(i=>!i.paid).reduce((a,i)=>a+i.amount,0);
 const gl={bill:['🧾',t('Bills','الفواتير')],installment:['💳',t('Installments','الأقساط')],debt:['🤝',t('Debts','الديون')],subscription:['📱',t('Subscriptions','الاشتراكات')]};
 const rowHtml=(i,n)=>`<div class="due-row ${i.paid?'is-paid':''}"><span class="due-ico">${i.icon}</span><button class="due-name" data-dueopen="${n}"><b>${esc(i.name)}</b><small>${i.date?esc(i.date):i.yearly?t('Yearly','سنوي'):t('Monthly','شهري')}</small>${i.paid?paidNote(i.id,i.date||todayISO().slice(0,7)):(i.date?overdueNote(i.date):'')}${!i.paid&&i.part>0?`<small class="due-part-note">💰 ${t('Paid','دُفع')} ${money(i.part)} ${t('of','من')} ${money(i.full)}</small>`:''}</button><b class="due-amt">${money(i.amount)}</b>${i.paid?'':`<button class="due-part" data-duepart="${n}" aria-label="${t('Partial payment','دفع جزئي')}">½</button>`}<span class="switch"><input type="checkbox" data-duesw="${n}" ${i.paid?'checked':''} aria-label="${t('Paid','تم السداد')}"><i></i></span></div>`;
 const rows=[...new Set(items.map(i=>i.kind))].map(kind=>{const g=items.map((i,n)=>[i,n]).filter(z=>z[0].kind===kind),open=uiGet('duegrp:'+kind,false),allPaid=g.every(z=>z[0].paid),paidC=g.filter(z=>z[0].paid).length,sum=g.reduce((a,z)=>a+z[0].amount,0);
  return `<div class="due-grp g-${kind}"><div class="due-gh"><button class="due-gname" data-duetoggle="${kind}"><b>${gl[kind][0]} ${gl[kind][1]}</b><small>${paidC}/${g.length} · ${money(sum)}</small></button><span class="switch"><input type="checkbox" data-duegrp="${kind}" ${allPaid?'checked':''} aria-label="${t('Mark all as paid','تحديد الكل كمدفوع')}"><i></i></span><button class="due-chev ${open?'open':''}" data-duetoggle="${kind}" aria-expanded="${open}" aria-label="${t('Show details','عرض التفاصيل')}">${chevronSvg}</button></div>${open?`<div class="due-det">${g.map(z=>rowHtml(z[0],z[1])).join('')}</div>`:''}</div>`;}).join('');
 const sw=`<div class="due-allrow"><span>${t('All paid','الكل مدفوع')}</span><span class="switch"><input type="checkbox" id="dueAll" ${paidN===items.length?'checked':''} aria-label="${t('Mark all as paid','تحديد الكل كمدفوع')}"><i></i></span></div>`;
 if(uiGet('fold:due',undefined)===undefined)uiSet('fold:due',true);
 return foldPanel('due','🗓',t('Due this month','المستحق هذا الشهر'),`${paidN}/${items.length} · ${money(left)}`,`${sw}<div class="due-list">${rows}</div>${noMonth?`<p class="due-note">⚠️ ${noMonth} ${t('yearly subscription(s) have no payment month - edit them to set it.','اشتراك سنوي بدون شهر دفع - عدّلها لتحديد الشهر.')}</p>`:''}`,'due-panel');
}

const FM=()=>{const f=state.free=state.free||{};const c=(v,d)=>{v=Number(v);return Number.isFinite(v)?Math.max(0,Math.min(100,v)):d;};f.emPct=c(f.emPct,10);f.svPct=c(f.svPct,5);return f;};
const fr2=v=>Math.round(v*100)/100;
const FB=['fixed','annual','emerg','save','daily'];
const entAlloc=e=>e.alloc||{daily:fxConvert(num(e.amount),e.currency||'SAR',state.currency)};
function freeFilled(){const a={fixed:0,annual:0,emerg:0,save:0,daily:0};let run=0;extraIncomeItems().forEach(e=>{const X=fxConvert(num(e.amount),e.currency||'SAR',state.currency);run+=X;if(e.alloc){FB.forEach(k=>{a[k]+=num(e.alloc[k]);});return;}const tg=freeTargets(run);let rem=X;['fixed','annual','emerg','save'].forEach(k=>{const need=Math.max(0,tg[k]-a[k]),v=fr2(Math.min(rem,need));a[k]+=v;rem=fr2(rem-v);});a.daily+=Math.max(0,rem);});return a;}
function freeIsAnnual(i){const it=partItem(i);if(!it)return false;return i.kind==='bill'?billFreq(it)>1:i.kind==='subscription'?it.period==='yearly':false;}
const freeFixedTarget=()=>dueThisMonth().filter(i=>!freeIsAnnual(i)).reduce((a,i)=>a+num(i.full),0);
const freeAnnualTarget=()=>state.bills.filter(b=>billFreq(b)>1).reduce((a,b)=>a+billAnnualApp(b)/12,0)+(state.subscriptions||[]).filter(x=>x.period==='yearly').reduce((a,x)=>a+subMonthlyIn(x,state.currency),0);
const freeTargets=inc=>({fixed:freeFixedTarget(),annual:freeAnnualTarget(),emerg:FM().emPct/100*inc,save:FM().svPct/100*inc});
function freePreview(X){
 const inc=incomeTotal()+X,tg=freeTargets(inc),fl=freeFilled();let rem=X;const out={};
 ['fixed','annual','emerg','save'].forEach(k=>{const need=Math.max(0,tg[k]-fl[k]),a=fr2(Math.min(rem,need));out[k]=a;rem=fr2(rem-a);});
 out.daily=fr2(Math.max(0,X-out.fixed-out.annual-out.emerg-out.save));return out;
}
const FNAME=()=>({fixed:t('Monthly obligations','الالتزامات الشهرية'),annual:t('Annual obligations','الالتزامات السنوية'),emerg:t('Emergency fund','صندوق الطوارئ'),save:t('Savings and goals','المدخرات والأهداف'),daily:t('Daily living, free to spend','المعيشة اليومية، حر للصرف')});
function freePreviewHtml(al){const n=FNAME();return `<div class="fm-prevh">${t('This payment goes to','هذه الدفعة تذهب إلى')}</div>`+FB.filter(k=>num(al[k])>0.004).map(k=>`<div class="fm-pv"><span>${n[k]}</span><b>+${money(al[k])}</b></div>`).join('');}
function freeAnnualSaved(){
 const ents=(state.extraIncome||[]).filter(e=>e.alloc),first=ents.map(e=>e.month).sort()[0];if(!first)return 0;
 let s=ents.reduce((a,e)=>a+num(e.alloc.annual),0);
 (state.paymentLog||[]).forEach(l=>{if(l.paidOn<`${first}-01`)return;const it=l.kind==='bill'?state.bills.find(x=>x.id===l.itemId):l.kind==='subscription'?(state.subscriptions||[]).find(x=>x.id===l.itemId):null;if(it&&(l.kind==='bill'?billFreq(it)>1:it.period==='yearly'))s-=num(l.amount);});
 return Math.max(0,s);
}
function freeShort(){
 const items=dueThisMonth().filter(i=>!freeIsAnnual(i)),fl=freeFilled();let paid=0;
 items.forEach(i=>{paid+=i.paid?num(i.full):num(i.part);});
 const avail=fl.fixed-paid;let cum=0;
 const un=items.filter(i=>!i.paid).sort((a,b)=>String(a.date||'9999').localeCompare(String(b.date||'9999')));
 for(const i of un){cum+=num(i.amount);if(cum>avail+0.005)return {date:i.date||todayISO(),name:i.name,amount:Math.min(num(i.amount),cum-avail)};}
 return null;
}
const fmtDay=iso=>new Date(`${iso}T12:00:00`).toLocaleDateString(state.language==='ar'?'ar-u-ca-gregory-nu-latn':'en-GB',{day:'numeric',month:'short',year:'numeric'});
function freeCardHtml(){
 const ar=state.language==='ar',inc=incomeTotal(),tg=freeTargets(inc),fl=freeFilled(),n=FNAME(),sh=freeShort();
 const row=(ico,col,k,extra)=>{const target=tg[k],filled=fl[k],left=Math.max(0,target-filled),pct=target>0?Math.min(100,filled/target*100):100;return `<div class="fr-row"><div class="fr-h"><span>${ico} ${n[k]}</span>${target<=0.004?`<small class="fr-na">${t('Nothing needed','لا شيء مطلوب')}</small>`:left<0.005?`<span class="fr-full">${t('Full','مكتمل')}</span>`:`<span class="fr-left">${moneyH(left)} ${t('left','متبقي')}</span>`}</div><div class="fr-bar"><i style="width:${pct.toFixed(1)}%;background:${col}"></i></div><small class="fr-cap">${moneyH(filled)} ${t('of','من')} ${moneyH(target)}${extra||''}</small></div>`;};
 return `<section class="sum-card free-card" id="openIncome" role="button" tabindex="0"><button class="eye-btn" id="toggleHide" aria-label="${state.hideAmounts?t('Show amounts','إظهار المبالغ'):t('Hide amounts','إخفاء المبالغ')}">${state.hideAmounts?eyeOffSvg:eyeSvg}</button><div class="sc-spend" id="openSpend" role="button" tabindex="0"><span class="sc-k">${t('Available to spend','المتاح للصرف')}</span><strong class="sc-big positive">${moneyH(spendable())}</strong><small class="sc-s">${t('Daily living, after all accounts are full','المعيشة اليومية، بعد اكتمال الحسابات')}</small><em class="sc-go">🍃 ${t('Daily spending','المصروف اليومي')} ${ar?'‹':'›'}</em></div><div class="sc-row"><span class="sc-addinc">＋ ${t('Add income','إضافة دخل')}</span><b>${moneyH(extraIncomeTotal())}</b></div><small class="sc-s">${t('Income this month','الدخل هذا الشهر')} · ${monthName()}</small><div class="fr-list">${row('🏠','#378ADD','fixed')}${row('📅','#639922','annual',` · ${t('saved so far','المدخر حتى الآن')} ${moneyH(freeAnnualSaved())}`)}${row('🛡️','#7F77DD','emerg')}${row('🐷','#D4537E','save')}</div>${sh?`<div class="safe-alert">⚠️ ${t('Short','ناقص')} ${moneyH(sh.amount)} ${t('on','في')} ${fmtDay(sh.date)} · ${esc(sh.name)} · ${t('add income','أضف دخلًا')}</div>`:''}</section>`;
}
function modePanel(){
 const f=FM(),free=isFree();
 return foldPanel('mode','🔀',t('Mode','النمط'),free?t('Free mode','وضع العمل الحر'):t('Regular salary','راتب ثابت'),`<label class="mode-opt ${free?'':'on'}"><input type="radio" name="appMode" value="salary" ${free?'':'checked'}><span><b>${t('Regular salary','راتب ثابت')}</b><small>${t('Monthly salary, transfer card, record transfer','راتب شهري، بطاقة التحويل، تسجيل التحويل')}</small></span></label><label class="mode-opt ${free?'on':''}"><input type="radio" name="appMode" value="free" ${free?'checked':''}><span><b>${t('Free mode','وضع العمل الحر')}</b><small>${t('Income per job, no salary and no transfer record. Every income fills monthly obligations, annual obligations, emergency and savings, then the rest is free to spend.','دخل لكل عمل، بدون راتب وبدون تسجيل تحويل. كل دخل يملأ الالتزامات الشهرية ثم السنوية ثم الطوارئ والمدخرات، والباقي حر للصرف.')}</small></span></label>${free?`<div class="two"><label>${t('Emergency % of income','نسبة الطوارئ من الدخل')}<input id="fmEm" type="number" inputmode="decimal" min="0" max="100" step="1" value="${f.emPct}"></label><label>${t('Savings % of income','نسبة الادخار من الدخل')}<input id="fmSv" type="number" inputmode="decimal" min="0" max="100" step="1" value="${f.svPct}"></label></div>`:''}`);
}
document.addEventListener('change',e=>{const el=e.target;if(!el)return;
 if(el.name==='appMode'){state.mode=el.value==='free'?'free':'salary';save();render();}
 else if(el.id==='fmEm'||el.id==='fmSv'){const v=Math.max(0,Math.min(100,num(el.value)));FM()[el.id==='fmEm'?'emPct':'svPct']=v;save();render();}
});
function partItem(it){return it.kind==='bill'?state.bills.find(x=>x.id===it.id):it.kind==='installment'?state.installments.find(x=>x.id===it.id):it.kind==='debt'?(state.debts||[]).find(x=>x.id===it.id):(state.subscriptions||[]).find(x=>x.id===it.id);}
function partApply(kind,item,amt,sign){
 if(kind==='bill'){item.balance=sign>0?Math.max(0,num(item.balance)-amt):num(item.balance)+amt;state.balances.bills=sign>0?Math.max(0,num(state.balances.bills)-amt):num(state.balances.bills)+amt;}
 else if(kind==='installment'){state.balances.installments=sign>0?Math.max(0,num(state.balances.installments)-amt):num(state.balances.installments)+amt;}
}
function openPartSheet(it){
 const item=partItem(it);if(!item)return;const key=it.key||it.date||todayISO().slice(0,7);
 const close=()=>{const e=document.querySelector('#partSheet');if(e)e.remove();};
 const redraw=()=>{const y=window.scrollY;save();render();window.scrollTo(0,y);draw();};
 const draw=()=>{const cur=dueThisMonth().find(z=>z.kind===it.kind&&z.id===it.id&&z.key===key);if(!cur){close();return;}
  const rem=cur.paid?0:cur.amount,list=partList(item,key);
  let host=document.querySelector('#partSheet');if(!host){host=document.createElement('div');host.id='partSheet';document.body.appendChild(host);}
  host.dir=state.language==='ar'?'rtl':'ltr';
  host.innerHTML=`<div class="pt-bg" id="ptBg"></div><div class="pt-sheet"><h3>½ ${t('Partial payment','دفع جزئي')}</h3><p class="pt-sub"><b>${esc(cur.name)}</b> · ${t('Due','المستحق')} ${money(cur.full)}${cur.part>0?` · ${t('Paid so far','المدفوع')} ${money(cur.part)}`:''}</p>${cur.paid?`<p class="pt-note">${t('This item is fully paid. Switch it off first to add or change partial payments.','هذا البند مدفوع بالكامل. أوقفه أولاً لتعديل الدفعات الجزئية.')}</p>`:`<div class="pt-left">${t('Left to pay','المتبقي')}: <b>${money(rem)}</b></div><label class="pt-l">${t('Amount to pay now','المبلغ المدفوع الآن')} (${esc(state.currency)})<input id="ptAmt" type="text" inputmode="decimal" placeholder="0" autocomplete="off"></label><div class="pt-chips"><button type="button" data-pf="0.25">¼</button><button type="button" data-pf="0.5">½</button><button type="button" data-pf="1">${t('All left','المتبقي كله')}</button></div><div class="pt-err" id="ptErr"></div><div class="pt-btns"><button class="pt-cancel" id="ptX">${t('Close','إغلاق')}</button><button class="pt-ok" id="ptOk">${t('Pay','دفع')}</button></div>`}${list.length?`<div class="pt-list"><b>${t('Partial payments','الدفعات الجزئية')}</b>${list.map((p,i)=>`<div class="pt-row"><span>${esc(p.on)}</span><b>${money(p.a)}</b>${cur.paid?'':`<button data-ptdel="${i}" aria-label="delete">🗑</button>`}</div>`).join('')}</div>`:''}${cur.paid?`<div class="pt-btns"><button class="pt-cancel" id="ptX">${t('Close','إغلاق')}</button></div>`:''}</div>`;
  host.querySelector('#ptBg').onclick=close;const xb=host.querySelector('#ptX');if(xb)xb.onclick=close;
  const amt=host.querySelector('#ptAmt');
  host.querySelectorAll('[data-pf]').forEach(b=>b.onclick=()=>{amt.value=String(Math.round(rem*Number(b.dataset.pf)*100)/100);});
  const ok=host.querySelector('#ptOk');if(ok)ok.onclick=()=>{const v=spEval(amt.value);if(!(v>0)){host.querySelector('#ptErr').textContent=t('Enter an amount','أدخل مبلغًا');return;}
   if(v>=rem-0.005){close();applyDue(cur,true,false);return;}
   item.part=item.part||{};(item.part[key]=item.part[key]||[]).push({on:todayISO(),a:v});partApply(it.kind,item,v,1);logPayment(it.kind,item,key,v,true);redraw();};
  host.querySelectorAll('[data-ptdel]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.ptdel),pp=(item.part&&item.part[key]||[])[i];if(!pp)return;item.part[key].splice(i,1);if(!item.part[key].length)delete item.part[key];partApply(it.kind,item,pp.a,-1);unlogPartial(it.kind,item,key,pp.a);redraw();});
 };
 draw();
}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-duepart]');if(!b)return;const it=dueThisMonth()[Number(b.dataset.duepart)];if(it)openPartSheet(it);});
function applyDue(it,on,quiet){
 if(it.kind==='bill'){const b=state.bills.find(x=>x.id===it.id);if(b)toggleBillPaid(b,it.date,on,quiet);}
 else if(it.kind==='installment'){const x=state.installments.find(y=>y.id===it.id);if(x)toggleInstallmentPaid(x,it.date,on,quiet);}
 else if(it.kind==='debt'){const x=(state.debts||[]).find(y=>y.id===it.id);if(x)toggleDebtPaid(x,it.date,on,quiet);}
 else{const x=(state.subscriptions||[]).find(y=>y.id===it.id);if(x)toggleSubscriptionPaid(x,todayISO().slice(0,7),on,quiet);}
}
function line(label,value,kind){return `<div class="breakdown-row"><span><i class="dot ${kind.toLowerCase()}"></i>${label}</span><b>${money(value)}</b></div>`;}
function bind(){
 document.querySelectorAll('[data-hcancel]').forEach(b=>b.onclick=()=>cancelTransfer(Number(b.dataset.hcancel)));
 {const dueItems=dueThisMonth();
  document.querySelectorAll('[data-duesw]').forEach(el=>el.onchange=e=>{const it=dueItems[Number(el.dataset.duesw)];if(it)applyDue(it,e.target.checked,false);});
  document.querySelectorAll('[data-duegrp]').forEach(el=>el.onchange=e=>{const on=e.target.checked;dueItems.filter(i=>i.kind===el.dataset.duegrp).forEach(it=>{if(it.paid!==on)applyDue(it,on,true);});const y=window.scrollY;save();render();window.scrollTo(0,y);});
  document.querySelectorAll('[data-duetoggle]').forEach(b=>b.onclick=()=>{const k='duegrp:'+b.dataset.duetoggle;uiSet(k,!uiGet(k,false));const y=window.scrollY;render();window.scrollTo(0,y);});
  qs('#dueAll').onchange=e=>{const on=e.target.checked;dueItems.forEach(it=>{if(it.paid!==on)applyDue(it,on,true);});const y=window.scrollY;save();render();window.scrollTo(0,y);};
  document.querySelectorAll('[data-dueopen]').forEach(b=>b.onclick=()=>{const it=dueItems[Number(b.dataset.dueopen)];if(it)openModal({type:'item',kind:it.kind,id:it.id,date:it.date||undefined});});}
 qs('#openSettings').onclick=()=>{settingsScroll=window.scrollY;settingsOpen=true;try{history.pushState({l:'s'},'')}catch{}render();window.scrollTo(0,0);};
 qs('#openVault').onclick=openVault;qs('#openAssets').onclick=openAssets;
 qs('#openIncome').onclick=()=>openModal({type:'income'});
 {const os=document.querySelector('#openSpend');if(os)os.onclick=e=>{e.stopPropagation();openSpend();};const wg=document.querySelector('#wbGo');if(wg)wg.onclick=()=>openSpend();const sw=document.querySelector('#mcSwap');if(sw)sw.onclick=e=>{e.stopPropagation();state.sideCard=state.sideCard==='quote'?'due':'quote';save();render();};const mq=document.querySelector('#mqGo');if(mq)mq.onclick=()=>{quoteShift++;const q=QUOTES[quoteIdx()],pp=document.querySelector('#mqP');if(pp)pp.textContent=state.language==='ar'?q[1]:q[0];};const dg=document.querySelector('#duGo');if(dg)dg.onclick=()=>{const el=document.querySelector('.due-panel');if(el)el.scrollIntoView({behavior:'smooth',block:'start'});else openSpend();};}
 document.querySelectorAll('[data-opensec]').forEach(b=>b.onclick=()=>openSection(b.dataset.opensec));
 qs('#toggleHide').onclick=e=>{e.stopPropagation();state.hideAmounts=!state.hideAmounts;save();render();};
 document.querySelectorAll('[data-acctdetail]').forEach(el=>el.onclick=()=>openModal({type:'account',key:el.dataset.acctdetail}));
 qs('#heroSync').onclick=()=>{Promise.resolve(syncGoogleDrive(true)).finally(()=>updateHeroSync());};
 qs('#heroSetupSync').onclick=()=>{settingsScroll=window.scrollY;settingsOpen=true;try{history.pushState({l:'s'},'')}catch{}uiSet('fold:drive',true);render();window.scrollTo(0,0);};
 qs('#currency').onchange=e=>{state.currency=e.target.value;save();render()};
 qs('#languageToggle').onclick=()=>{state.language=state.language==='en'?'ar':'en';save();render()};
 ['emergencyMonthly','emergencyYearly'].forEach(id=>qs('#'+id).onchange=e=>{state[id]=num(e.target.value);save();render()});
 const addBill=()=>{const id=state.nextId++;state.bills.unshift({id,name:t('New bill','فاتورة جديدة'),category:'other',annual:0,currency:'SAR',accountId:null,frequencyMonths:12,firstDueDate:todayISO(),balance:0,paid:{},payments:[]});uiSet('fold:bills',true);uiSet('list:bills',true);editingBills.add(id);save();render();focusNew(id);};
 qs('#addBill').onclick=addBill;qs('#overviewAdd').onclick=()=>openModal({type:'addchoice'});
 document.querySelectorAll('[data-histab]').forEach(b=>b.onclick=()=>{uiSet('histab',b.dataset.histab);const y=window.scrollY;render();window.scrollTo(0,y);});
 document.querySelectorAll('[data-ovtab]').forEach(b=>b.onclick=()=>{uiSet('ovtab',b.dataset.ovtab);const y=window.scrollY;render();window.scrollTo(0,y);});
 qs('#addInstallment').onclick=addInstallment;
 document.querySelectorAll('.entry[data-type="bill"]').forEach(el=>{const id=Number(el.dataset.id),item=state.bills.find(x=>x.id===id);if(!item)return;
  el.querySelector('.name').onchange=e=>{item.name=e.target.value;save();render()};el.querySelector('.category').onchange=e=>{item.category=e.target.value;save();render()};
  const hint=el.querySelector('.bill-hint');
  el.querySelector('.bcur').onchange=e=>{item.currency=e.target.value;save();render()};
  el.querySelector('.annual').oninput=e=>{item.annual=num(e.target.value);hint.innerHTML=billHint(item)};
  el.querySelector('.annual').onchange=e=>{item.annual=num(e.target.value);save();render()};
  el.querySelector('.due-date').onchange=e=>{item.firstDueDate=e.target.value||todayISO();save();render()};
  el.querySelector('.bill-balance').onchange=e=>{item.balance=num(e.target.value);state.balances.bills=state.bills.reduce((a,x)=>a+num(x.balance),0);save();render()};
  const freq=el.querySelector('.frequency'),custom=el.querySelector('.custom-wrap');
  freq.onchange=e=>{if(e.target.value==='custom'){custom.style.display='block';el.querySelector('.custom-frequency').focus();}else{item.frequencyMonths=Number(e.target.value);save();render()}};
  el.querySelector('.custom-frequency').onchange=e=>{item.frequencyMonths=Math.max(1,Math.floor(num(e.target.value))||1);save();render()};
  el.querySelector('[data-save-bill]').onclick=()=>{editingBills.delete(id);save();render()};
  el.querySelectorAll('[data-acct-pick]').forEach(b=>b.onclick=()=>{const aid=Number(b.dataset.acctPick);item.accountId=item.accountId===aid?null:aid;const y=window.scrollY;save();render();window.scrollTo(0,y);});
 });
 document.querySelectorAll('.entry[data-type="bill-view"]').forEach(el=>{const id=Number(el.dataset.id),item=state.bills.find(x=>x.id===id);if(!item)return;
  el.querySelector('[data-edit]').onclick=()=>{editingBills.add(id);render()};wireExpand(el,id);
  el.querySelectorAll('[data-paid-toggle]').forEach(cb=>cb.onchange=e=>toggleBillPaid(item,cb.dataset.paidToggle,e.target.checked));
 });
 document.querySelectorAll('.entry[data-type="installment"]').forEach(el=>{const id=Number(el.dataset.id),item=state.installments.find(x=>x.id===id);if(!item)return;
  const hint=el.querySelector('.inst-hint');
  el.querySelector('.name').onchange=e=>{item.name=e.target.value;save();render()};
  el.querySelector('.icur').onchange=e=>{item.currency=e.target.value;save();render()};
  const evSel=el.querySelector('.every');if(evSel)evSel.onchange=e=>{item.every=e.target.value;save();render()};
  el.querySelector('.everyon').onchange=e=>{item.every=e.target.checked?'week':'month';save();render()};
  el.querySelector('.amount').oninput=e=>{item.amount=num(e.target.value);hint.innerHTML=installmentHint(item)};
  el.querySelector('.amount').onchange=e=>{item.amount=num(e.target.value);save();render()};
  el.querySelector('.months').oninput=e=>{item.months=Math.max(0,Math.floor(num(e.target.value)));hint.innerHTML=installmentHint(item)};
  el.querySelector('.months').onchange=e=>{item.months=Math.max(1,Math.floor(num(e.target.value))||1);save();render()};
  el.querySelector('.due-date').onchange=e=>{item.firstDueDate=e.target.value||todayISO();save();render()};
  el.querySelector('[data-save-installment]').onclick=()=>{editingBills.delete(id);save();render()};
  el.querySelectorAll('[data-acct-pick]').forEach(b=>b.onclick=()=>{const aid=Number(b.dataset.acctPick);item.accountId=item.accountId===aid?null:aid;const y=window.scrollY;save();render();window.scrollTo(0,y);});
 });
 document.querySelectorAll('.entry[data-type="installment-view"]').forEach(el=>{const id=Number(el.dataset.id),item=state.installments.find(x=>x.id===id);if(!item)return;
  el.querySelector('[data-edit]').onclick=()=>{editingBills.add(id);render()};wireExpand(el,id);
  el.querySelectorAll('[data-paid-toggle]').forEach(cb=>cb.onchange=e=>toggleInstallmentPaid(item,cb.dataset.paidToggle,e.target.checked));
 });
 document.querySelectorAll('[data-rowmenu]').forEach(b=>b.onclick=e=>{e.stopPropagation();const k=b.dataset.rowmenu;openRowMenu=openRowMenu===k?null:k;const y=window.scrollY;render();window.scrollTo(0,y);});
 document.querySelectorAll('[data-rowaction]').forEach(b=>b.onclick=e=>{e.stopPropagation();const kind=b.dataset.kind,id=(kind==='emergency'||kind==='extra')?0:Number(b.dataset.id);openRowMenu=null;
  if(b.dataset.rowaction==='skip'){setSkipped(kind,id,!isSkipped(kind,id));save();const y=window.scrollY;render();window.scrollTo(0,y);}else{editRow(kind,id);}
 });
 if(!window.__rowMenuBound){window.__rowMenuBound=true;document.addEventListener('click',()=>{if(openRowMenu){openRowMenu=null;const y=window.scrollY;render();window.scrollTo(0,y);}});}
 document.querySelectorAll('[data-hfilter]').forEach(b=>b.onclick=()=>{historyFilter=b.dataset.hfilter;const y=window.scrollY;render();window.scrollTo(0,y);});
 document.querySelectorAll('[data-remove]').forEach(btn=>btn.onclick=()=>{const key=btn.dataset.remove==='bill'?'bills':'installments';{const it=state[key].find(x=>x.id===Number(btn.dataset.id));if(!confirmDelete(it&&it.name))return;}if(key==='bills'){const removed=state.bills.find(x=>x.id===Number(btn.dataset.id));state.balances.bills=Math.max(0,num(state.balances.bills)-num(removed?.balance));}state[key]=state[key].filter(x=>x.id!==Number(btn.dataset.id));save();render()});
{const on=document.querySelector('#tightOn'),off=document.querySelector('#tightOff'),mk=todayISO().slice(0,7);
  if(on)on.onclick=()=>{const d=tightDeferred();if(!confirm(t(`Transfer only what is due this month and skip annual savings, emergency and extra savings now? About ${Math.round(d).toLocaleString('en-US')} ${state.currency} will not be set aside this month. Annual bills will be re-spread over the months that are left.`,`تحويل المستحق هذا الشهر فقط وتأجيل ادخار الفواتير السنوية والطوارئ والادخار الإضافي؟ حوالي ${Math.round(d).toLocaleString('en-US')} ${state.currency} لن تُدّخر هذا الشهر، وستُوزَّع الفواتير السنوية على الأشهر المتبقية.`)))return;state.tight=state.tight||{};state.tight[mk]=true;save();render();};
  if(off)off.onclick=()=>{if(state.tight)delete state.tight[mk];save();render();};}
 ['recordTransfer','recordTransfer2'].forEach(id=>{const e0=document.querySelector('#'+id);if(e0)e0.onclick=record;});
 const ptb=document.querySelector('#partTransfer');if(ptb)ptb.onclick=openTransferPart;
 {const td=document.querySelector('#transferDate');if(td)td.onchange=e=>{transferDateValue=e.target.value||todayISO()};}
 document.querySelectorAll('[data-listtoggle]').forEach(b=>b.onclick=()=>{const k=b.dataset.listtoggle,def=b.dataset.def==='true';uiSet('list:'+k,!listOpen(k,def));const y=window.scrollY;render();window.scrollTo(0,y);});
 document.querySelectorAll('details[data-fold]').forEach(d=>d.addEventListener('toggle',()=>uiSet('fold:'+d.dataset.fold,d.open)));
 document.querySelectorAll('[data-hedit]').forEach(b=>b.onclick=()=>{const id=Number(b.dataset.hedit);if(editingHistory.has(id))editingHistory.delete(id);else editingHistory.add(id);const y=window.scrollY;render();window.scrollTo(0,y);});
 document.querySelectorAll('[data-hdate]').forEach(inp=>inp.onchange=e=>{const id=Number(inp.dataset.hdate),h=state.history.find(x=>x.id===id);if(!h)return;const d=e.target.value;if(d){const old=h.monthKey;h.date=d;h.monthKey=d.slice(0,7);state.bills.forEach(b=>{if(b.lastRecordedMonth===old)b.lastRecordedMonth=h.monthKey;});}editingHistory.delete(id);const y=window.scrollY;save();render();window.scrollTo(0,y);});
 const pickAcct=(sel,key)=>document.querySelectorAll(sel).forEach(b=>b.onclick=()=>{const id=Number(b.dataset[key]);state[key==='acctEmergency'?'emergencyAccountId':'extraAccountId']=(state[key==='acctEmergency'?'emergencyAccountId':'extraAccountId']===id)?null:id;const y=window.scrollY;save();render();window.scrollTo(0,y);});
 pickAcct('[data-acct-emergency]','acctEmergency');
 const aG=qs('#addGoal');if(aG)aG.onclick=()=>{state.goals=state.goals||[];state.goals.push({id:'g'+(state.nextId++),name:'',monthly:0,yearly:0,accountId:null});uiSet('fold:extra',true);save();render();setTimeout(()=>{const l=document.querySelectorAll('.goal-name');if(l.length)l[l.length-1].focus();},60);};
 document.querySelectorAll('[data-gf]').forEach(inp=>inp.onchange=()=>{const g=(state.goals||[]).find(x=>String(x.id)===inp.dataset.gid);if(!g)return;const f=inp.dataset.gf;g[f]=f==='name'?inp.value.trim():Math.max(0,num(inp.value));save();render();});
 document.querySelectorAll('[data-gdel]').forEach(b=>b.onclick=()=>{const g=(state.goals||[]).find(x=>String(x.id)===b.dataset.gdel);if(!g||!confirmDelete(g.name||t('this goal','هذا الهدف')))return;state.goals=state.goals.filter(x=>x!==g);save();render();});
 document.querySelectorAll('[data-gacct]').forEach(b=>b.onclick=()=>{const w=b.closest('[data-gwrap]'),g=(state.goals||[]).find(x=>String(x.id)===(w&&w.dataset.gwrap));if(!g)return;const id=Number(b.dataset.gacct);g.accountId=g.accountId===id?null:id;save();render();});
 const addAccount=()=>{const inp=qs('#newAccountName'),name=(inp.value||'').trim();if(!name)return;state.accounts.push({id:state.nextId++,name});save();render();};
 qs('#addAccount').onclick=addAccount;qs('#newAccountName').onkeydown=e=>{if(e.key==='Enter')addAccount();};
 document.querySelectorAll('.acct-name').forEach(inp=>inp.onchange=e=>{const a=state.accounts.find(x=>x.id===Number(inp.dataset.acct));if(a){a.name=(e.target.value||'').trim()||a.name;save();render();}});
 document.querySelectorAll('[data-remove-account]').forEach(b=>b.onclick=()=>{const id=Number(b.dataset.removeAccount),a=state.accounts.find(x=>x.id===id);if(!a)return;if(!confirm(`${t('Remove this account?','حذف هذا الحساب؟')} ${a.name}`))return;state.accounts=state.accounts.filter(x=>x.id!==id);state.bills.forEach(x=>{if(x.accountId===id)x.accountId=null});state.installments.forEach(x=>{if(x.accountId===id)x.accountId=null});state.subscriptions.forEach(x=>{if(x.accountId===id)x.accountId=null});if(state.emergencyAccountId===id)state.emergencyAccountId=null;if(state.extraAccountId===id)state.extraAccountId=null;save();render();});

 qs('#openPlan').onclick=()=>{planScroll=window.scrollY;planOpen=true;try{history.pushState({l:'p'},'')}catch{}render();window.scrollTo(0,0);};
 bindGreet();qs('#addSub').onclick=addSubscription;{const ad=qs('#addDebt');if(ad)ad.onclick=()=>{modalState={type:'addform',kind:'debt',draft:newDraft('debt')};showModal();};}qs('#refreshFx').onclick=()=>refreshFx(true);
 const addCard=()=>{const inp=qs('#newCardName'),name=(inp.value||'').trim();if(!name)return;state.cards.push({id:state.nextId++,name});uiSet('fold:subs',true);save();render();};
 qs('#addCard').onclick=addCard;qs('#newCardName').onkeydown=e=>{if(e.key==='Enter')addCard();};
 document.querySelectorAll('.card-name').forEach(inp=>inp.onchange=e=>{const c=state.cards.find(x=>x.id===Number(inp.dataset.card));if(c){c.name=(e.target.value||'').trim()||c.name;save();render();}});
 document.querySelectorAll('[data-remove-card]').forEach(b=>b.onclick=()=>{const id=Number(b.dataset.removeCard),c=state.cards.find(x=>x.id===id);if(!c||!confirm(`${t('Remove this card?','حذف هذه البطاقة؟')} ${c.name}`))return;state.cards=state.cards.filter(x=>x.id!==id);state.subscriptions.forEach(x=>{if(x.cardId===id)x.cardId=null});save();render();});
 document.querySelectorAll('[data-remove-sub]').forEach(b=>b.onclick=()=>{const id=Number(b.dataset.removeSub);{const it=state.subscriptions.find(x=>x.id===id);if(!confirmDelete(it&&it.name))return;}state.subscriptions=state.subscriptions.filter(x=>x.id!==id);editingBills.delete(id);save();render();});
 document.querySelectorAll('.entry[data-type="sub"]').forEach(el=>{const id=Number(el.dataset.id),item=state.subscriptions.find(x=>x.id===id);if(!item)return;
  const hint=el.querySelector('.sub-hint');
  el.querySelector('.name').onchange=e=>{item.name=e.target.value;save();render()};
  el.querySelector('.category').onchange=e=>{item.category=e.target.value;save();render()};
  el.querySelector('.amount').onchange=e=>{item.amount=num(e.target.value);save();render()};
  el.querySelector('.currency').onchange=e=>{item.currency=e.target.value;save();render()};
  el.querySelector('.period').onchange=e=>{item.period=e.target.value;if(item.period==='yearly'&&!item.renewMonth)item.renewMonth=new Date().getMonth()+1;save();render()};
  if(el.querySelector('.renew'))el.querySelector('.renew').onchange=e=>{item.renewMonth=Number(e.target.value)||0;save();render()};
  el.querySelector('[data-save-sub]').onclick=()=>{editingBills.delete(id);save();render()};
  el.querySelectorAll('[data-card-pick]').forEach(b=>b.onclick=()=>{const cid=Number(b.dataset.cardPick);item.cardId=item.cardId===cid?null:cid;const y=window.scrollY;save();render();window.scrollTo(0,y);});
  el.querySelectorAll('[data-acct-pick]').forEach(b=>b.onclick=()=>{const aid=Number(b.dataset.acctPick);item.accountId=item.accountId===aid?null:aid;const y=window.scrollY;save();render();window.scrollTo(0,y);});
 });
document.querySelectorAll('.entry[data-type="debt-view"]').forEach(el=>{const id=Number(el.dataset.id),item=(state.debts||[]).find(x=>x.id===id);if(!item)return;el.querySelector('[data-edit]').onclick=()=>{editingBills.add(id);render()};el.querySelectorAll('[data-debt-pay]').forEach(sw=>{sw.onchange=e=>toggleDebtPaid(item,sw.dataset.debtPay,e.target.checked);});});
 document.querySelectorAll('.entry[data-type="debt"]').forEach(el=>{const id=Number(el.dataset.id),item=(state.debts||[]).find(x=>x.id===id);if(!item)return;
  const on=(sel,fn)=>{const n=el.querySelector(sel);if(n)n.onchange=fn;};
  on('.name',e=>{item.name=e.target.value;save();render()});
  on('.who',e=>{item.who=e.target.value;save();render()});
  on('.amount',e=>{item.amount=num(e.target.value);save();render()});
  on('.currency',e=>{item.currency=e.target.value;save();render()});
  on('.ptype',e=>{if(e.target.value==='once'){item.freq=0;item.count=1;item.adjust=false;}else{item.freq=1;item.over=Math.max(2,Math.floor(num(item.over))||6);item.count=item.over;}save();render()});
  on('.over',e=>{item.over=Math.max(1,Math.floor(num(e.target.value))||1);item.count=Math.ceil(item.over/Math.max(1,item.freq));save();render()});
  on('.every',e=>{item.freq=Math.max(1,Math.floor(num(e.target.value))||1);item.count=Math.ceil(Math.max(1,num(item.over))/item.freq);save();render()});
  on('.adjust',e=>{item.adjust=e.target.value==='1';if(!item.adjust)item.amts={};save();render()});
  el.querySelectorAll('.adj-amt').forEach(i=>i.onchange=e=>{item.amts=item.amts||{};item.amts[i.dataset.k]=e.target.value===''?'':num(e.target.value);save();render()});
  on('.due-date',e=>{item.firstDueDate=e.target.value||todayISO();save();render()});
  const sv=el.querySelector('[data-save-debt]');if(sv)sv.onclick=()=>{editingBills.delete(id);save();render()};
  el.querySelectorAll('[data-debt-acct]').forEach(b=>b.onclick=()=>{const aid=Number(b.dataset.debtAcct);item.accountId=item.accountId===aid?null:aid;const y=window.scrollY;save();render();window.scrollTo(0,y);});
 });
 document.querySelectorAll('[data-remove-debt]').forEach(b=>b.onclick=()=>{const id=Number(b.dataset.removeDebt);{const it=(state.debts||[]).find(x=>x.id===id);if(!confirmDelete(it&&it.name))return;}state.debts=(state.debts||[]).filter(x=>x.id!==id);editingBills.delete(id);save();render();});
 document.querySelectorAll('.entry[data-type="sub-view"]').forEach(el=>{const id=Number(el.dataset.id);el.querySelector('[data-edit]').onclick=()=>{editingBills.add(id);render()};});
 qs('#shareWhatsApp').onclick=shareWhatsApp;
 qs('#sharePdf').onclick=sharePdf;
 
 qs('#googleDriveClientId').onchange=e=>{state.googleDriveClientId=e.target.value.trim();localStorage.setItem(KEY,JSON.stringify(state));};
 qs('#connectGoogleDrive').onclick=connectGoogleDrive;
 qs('#syncGoogleDrive').onclick=()=>syncGoogleDrive(true);
 const disconnectButton=qs('#disconnectGoogleDrive');if(disconnectButton)disconnectButton.onclick=disconnectGoogleDrive;
 {const qc=document.querySelector('#quoteCard');if(qc)qc.onclick=()=>{quoteShift++;qc.innerHTML=quoteInner();};}
 document.querySelectorAll('[data-round]').forEach(b=>b.onclick=()=>{state.roundStep=Number(b.dataset.round);save();render();});
 qs('#monthlyReminderEnabled').onchange=e=>{state.monthlyReminderEnabled=e.target.checked;save();if(state.monthlyReminderEnabled)void syncMonthlyReminder(true);};
 qs('#monthlyReminderTime').onchange=e=>{state.monthlyReminderTime=e.target.value||'09:00';save()};
 {const qa=document.querySelector('#qaEnabled');if(qa)qa.onchange=async()=>{state.quickNotif=qa.checked;save();const r=await syncQuickNotif(true,true);if(qa.checked&&r==='denied')alert(t('Notifications are blocked for this app. Open your phone Settings → Apps → Bostan → Notifications and allow them.','الإشعارات محظورة لهذا التطبيق. افتح إعدادات الهاتف ← التطبيقات ← بستان ← الإشعارات وفعّلها.'));else if(qa.checked&&r==='error')alert(t('Could not show the notification. Please try again.','تعذّر عرض الإشعار. حاول مرة أخرى.'));};}
 {const de=document.querySelector('#dnEnabled');if(de)de.onchange=()=>{state.dueNotif=de.checked;save();void syncDueReminders(true);};const dt=document.querySelector('#dnTime');if(dt)dt.onchange=()=>{state.dueNotifTime=dt.value||'09:00';save();void syncDueReminders(true);};}
 {const qe=document.querySelector('#qnEnabled');if(qe)qe.onchange=()=>{state.quoteNotif=qe.checked;save();void syncQuoteReminder(true);};document.querySelectorAll('[data-qnc]').forEach(b=>b.onclick=()=>{const n=Number(b.dataset.qnc);state.quoteNotifCount=n;state.quoteNotifTimes=QN_PRE[n].slice();save();void syncQuoteReminder(true);uiSet('fold:notifs',true);render();});document.querySelectorAll('.qnTime').forEach(inp=>inp.onchange=()=>{const a=qnTimes();a[Number(inp.dataset.qn)]=inp.value||a[Number(inp.dataset.qn)];state.quoteNotifTimes=a;save();void syncQuoteReminder(true);});}
 qs('#exportData').onclick=exportBackup;qs('#exportExcel').onclick=exportExcel;qs('#exportPdf').onclick=exportPdf;qs('#importButton').onclick=()=>qs('#importFile').click();qs('#importFile').onchange=importBackup;
 qs('#toTop').onclick=()=>window.scrollTo({top:0,behavior:'smooth'});
 qs('#reset').onclick=()=>{if(confirm(t('Delete all saved bills, goals, balances and transfer history from this device?','هل تريد حذف جميع الفواتير والأهداف والأرصدة وسجل التحويلات من هذا الجهاز؟'))){state=migrate();save();render()}};
}
function toggleBillPaid(b,date,checked,quiet){const row=billSchedule(b).find(r=>r.date===date);if(!row)return;b.paid=b.paid||{};const eff=Math.max(0,row.amount-partSum(b,date));
 if(checked){b.paid[date]=true;b.balance=Math.max(0,num(b.balance)-eff);state.balances.bills=Math.max(0,num(state.balances.bills)-eff);logPayment('bill',b,date,eff);}
 else{delete b.paid[date];b.balance=num(b.balance)+eff;state.balances.bills=num(state.balances.bills)+eff;unlogPayment('bill',b,date);}
 if(quiet)return;const y=window.scrollY;save();render();window.scrollTo(0,y);}
function toggleInstallmentPaid(x,date,checked,quiet){const row=installmentSchedule(x).find(r=>r.date===date);if(!row)return;x.paid=x.paid||{};const eff=Math.max(0,row.amount-partSum(x,date));
 if(checked){x.paid[date]=true;state.balances.installments=Math.max(0,num(state.balances.installments)-eff);logPayment('installment',x,date,eff);}
 else{delete x.paid[date];state.balances.installments=num(state.balances.installments)+eff;unlogPayment('installment',x,date);}
 if(quiet)return;const y=window.scrollY;save();render();window.scrollTo(0,y);}
function record(){const date=transferDateValue||todayISO(),monthKey=date.slice(0,7);if(state.history.some(h=>!h.partial&&h.monthKey===monthKey)){alert(t('A monthly transfer has already been recorded for this calendar month.','تم تسجيل تحويل هذا الشهر بالفعل.'));return;}if(spendable()<0){alert(t('Your allocations exceed your salary. Adjust them before recording a transfer.','المخصصات أعلى من الراتب. عدّلها قبل تسجيل التحويل.'));return;}const pl=monthPlan(monthKey),pts=state.history.filter(h=>h.partial&&h.monthKey===monthKey),usedA=k=>pts.reduce((a,h)=>a+num((h.allocation||{})[k]),0);let reserves,total,allocation;
if(pl){reserves=state.bills.map(b=>{const pp=(pl.bills||[]).find(x=>x.id===b.id),used=pts.reduce((a,h)=>a+((h.billParts||[]).filter(z=>z.id===b.id).reduce((q,z)=>q+num(z.a),0)),0);return Math.max(0,(pp?pp.a:0)-used);});total=Math.max(0,pl.total-partialDoneFor(monthKey));allocation={bills:reserves.reduce((a,x)=>a+x,0),installments:Math.max(0,pl.alloc.installments-usedA('installments')),subscriptions:Math.max(0,pl.alloc.subscriptions-usedA('subscriptions')),emergency:Math.max(0,pl.alloc.emergency-usedA('emergency')),extra:Math.max(0,pl.alloc.extra-usedA('extra'))};}
else{reserves=state.bills.map(b=>billReserve(b));total=totalTransfer();allocation={bills:reserves.reduce((a,x)=>a+x,0),installments:installmentMonthly(),subscriptions:subscriptionMonthly(),emergency:emergencyMonthly(),extra:extraMonthly()};}state.bills.forEach((b,i)=>{b.balance=num(b.balance)+reserves[i];b.lastRecordedMonth=monthKey;b.lastRecordedAmount=reserves[i];});state.balances.bills+=allocation.bills;state.balances.installments+=allocation.installments;state.balances.emergency+=allocation.emergency;state.balances.extra+=allocation.extra;state.history.push({id:Date.now(),date,monthKey,total,allocation});transferDateValue=todayISO();save();render();celebrate(total+partialDoneFor(monthKey));}
function partialTransfer(amt){
 const date=transferDateValue||todayISO(),monthKey=date.slice(0,7);
 if(state.history.some(h=>!h.partial&&h.monthKey===monthKey)){alert(t('A monthly transfer has already been recorded for this calendar month.','تم تسجيل تحويل هذا الشهر بالفعل.'));return false;}
 if(spendable()<0){alert(t('Your allocations exceed your salary. Adjust them before recording a transfer.','المخصصات أعلى من الراتب. عدّلها قبل تسجيل التحويل.'));return false;}
 let pl=monthPlan(monthKey);if(!pl){const bl=state.bills.map(b=>({id:b.id,a:billReserve(b)}));pl={total:totalTransfer(),bills:bl,alloc:{installments:installmentMonthly(),subscriptions:subscriptionMonthly(),emergency:emergencyMonthly(),extra:extraMonthly()}};}
 if(!(pl.total>0))return false;const f=amt/pl.total;
 const parts=(pl.bills||[]).map(x=>({id:x.id,a:x.a*f})),allocation={bills:parts.reduce((a,x)=>a+x.a,0),installments:pl.alloc.installments*f,subscriptions:pl.alloc.subscriptions*f,emergency:pl.alloc.emergency*f,extra:pl.alloc.extra*f};
 parts.forEach(pp=>{const b=state.bills.find(x=>x.id===pp.id);if(b)b.balance=num(b.balance)+pp.a;});
 state.balances.bills+=allocation.bills;state.balances.installments+=allocation.installments;state.balances.emergency+=allocation.emergency;state.balances.extra+=allocation.extra;
 state.history.push({id:Date.now(),date,monthKey,total:amt,allocation,partial:true,billParts:parts,plan:pl});
 save();render();return true;
}
function openTransferPart(){
 const mk=(transferDateValue||todayISO()).slice(0,7);
 const close=()=>{const e=document.querySelector('#partSheet');if(e)e.remove();};
 const draw=()=>{
  const full=planTotal(mk,totalTransfer()),done=partialDoneFor(mk),left=Math.max(0,full-done),list=state.history.filter(h=>h.partial&&h.monthKey===mk);
  let host=document.querySelector('#partSheet');if(!host){host=document.createElement('div');host.id='partSheet';document.body.appendChild(host);}
  host.dir=state.language==='ar'?'rtl':'ltr';
  host.innerHTML=`<div class="pt-bg" id="ptBg"></div><div class="pt-sheet"><h3>½ ${t('Partial transfer','تحويل جزئي')}</h3><p class="pt-sub">${t('This month','هذا الشهر')}: ${money(full)}${done>0?` · ${t('Transferred so far','تم تحويل')} ${money(done)}`:''}</p><div class="pt-left">${t('Left to transfer','المتبقي للتحويل')}: <b>${money(left)}</b></div><label class="pt-l">${t('Amount to transfer now','المبلغ المحوّل الآن')} (${esc(state.currency)})<input id="ptAmt" type="text" inputmode="decimal" placeholder="0" autocomplete="off"></label><div class="pt-chips"><button type="button" data-pf="0.25">¼</button><button type="button" data-pf="0.5">½</button><button type="button" data-pf="1">${t('All left','المتبقي كله')}</button></div><div class="pt-err" id="ptErr"></div><div class="pt-btns"><button class="pt-cancel" id="ptX">${t('Close','إغلاق')}</button><button class="pt-ok" id="ptOk">${t('Transfer','تحويل')}</button></div>${list.length?`<div class="pt-list"><b>${t('Partial transfers','التحويلات الجزئية')}</b>${list.map(h=>`<div class="pt-row"><span>${esc(h.date)}</span><b>${money(h.total)}</b><button data-ptdel="${h.id}" aria-label="delete">🗑</button></div>`).join('')}</div>`:''}</div>`;
  host.querySelector('#ptBg').onclick=close;host.querySelector('#ptX').onclick=close;
  const amt=host.querySelector('#ptAmt');
  host.querySelectorAll('[data-pf]').forEach(b=>b.onclick=()=>{amt.value=String(Math.round(left*Number(b.dataset.pf)*100)/100);});
  host.querySelector('#ptOk').onclick=()=>{const v=spEval(amt.value);if(!(v>0)){host.querySelector('#ptErr').textContent=t('Enter an amount','أدخل مبلغًا');return;}
   if(v>=left-0.005){close();record();return;}
   if(partialTransfer(v))draw();};
  host.querySelectorAll('[data-ptdel]').forEach(b=>b.onclick=()=>{cancelTransfer(Number(b.dataset.ptdel));draw();});
 };
 draw();
}
function celebrate(total){const o=document.createElement('div');o.className='cele';o.innerHTML=`<div class="cele-card"><div class="cele-emo">🎉</div><h2>${t('Good job!','أحسنت!')}</h2><h3>${t('Transfer completed','تم التحويل')}</h3><p>${t('You transferred','لقد حوّلت')}</p><strong>${money(total)}</strong><button class="primary" id="celeOk">${t('Done','تم')}</button></div>`;document.body.appendChild(o);o.querySelector('#celeOk').onclick=()=>{o.remove();wbSpark=true;render();};}
function monthlyMessage(){return withReveal(monthlyMessageRaw);}
function monthlyMessageRaw(){const lines=[t('MY MONTHLY MONEY PLAN','خطة مصروفاتي الشهرية')].concat(state.userName?[`👤 ${state.userName}`]:[]).concat([`${t('Salary','الراتب')}: ${money(state.salary)}`,`${t('Bills','الفواتير')} (${state.bills.length}):`]);state.bills.forEach(b=>lines.push(`• ${categories[b.category]||'📄'} ${b.name}: ${money(billReserve(b))} ${t('per month','شهريًا')} (${frequencyLabel(b.frequencyMonths)})`));lines.push(`${t('Installments','الأقساط')}: ${money(installmentMonthly())}`,`${t('Subscriptions','الاشتراكات')}: ${money(subscriptionMonthly())}`,`${t('Debts','الديون')}: ${money(debtMonthly())}`,`${t('Emergency fund','صندوق الطوارئ')}: ${money(emergencyMonthly())}`,`${t('Extra savings','الادخار الإضافي')}: ${money(extraMonthly())}`,`${t('TOTAL TO TRANSFER','إجمالي التحويل')}: ${money(totalTransfer())}`,`${t('Available to spend','المتاح للصرف')}: ${money(spendable())}`);const at=accountTotals();if(state.accounts.length){lines.push('',t('TRANSFER TO EACH ACCOUNT','التحويل لكل حساب')+':');at.rows.concat(at.none.total>0?[at.none]:[]).forEach(e=>{if(e.total>0)lines.push(`• ${e.account?e.account.name:t('Not assigned','غير محدد')}: ${money(e.total)}`)});}return lines.join('\n');}
function buildPlanPages(){
 const ar=state.language==='ar',W=1240,H=1754,M=80,pages=[],fam='"IBM Plex Sans Arabic",Inter,"Noto Sans Arabic",Arial,sans-serif';
 let c,x,y;
 const newPage=()=>{c=document.createElement('canvas');c.width=W;c.height=H;x=c.getContext('2d');x.fillStyle='#ffffff';x.fillRect(0,0,W,H);x.direction=ar?'rtl':'ltr';y=M;pages.push(c);};
 const txt=(s,xx,align,size,weight,color,maxW)=>{x.font=`${weight} ${size}px ${fam}`;x.fillStyle=color;x.textAlign=align;x.textBaseline='alphabetic';if(maxW)x.fillText(String(s),xx,y,maxW);else x.fillText(String(s),xx,y);};
 const L=ar?W-M:M,R=ar?M:W-M,aL=ar?'right':'left',aR=ar?'left':'right';
 const row=(l,v,o={})=>{if(y>H-M-70)newPage();txt(l,L,aL,o.size||32,o.weight||400,o.color||'#12402a',W-2*M-380);txt(v,R,aR,o.size||32,o.weight||600,o.vcolor||'#12402a');x.strokeStyle='#ecebe1';x.lineWidth=2;x.beginPath();x.moveTo(M,y+20);x.lineTo(W-M,y+20);x.stroke();y+=o.h||58;};
 const head=(s,v,color)=>{if(y>H-M-190)newPage();y+=26;txt(s,L,aL,38,700,color,W-2*M-380);txt(v,R,aR,34,700,color);y+=18;x.fillStyle=color;x.fillRect(M,y,W-2*M,6);y+=56;};
 newPage();
 x.fillStyle='#0f4a2f';x.fillRect(0,0,W,230);y=100;txt('Bostan Orchard',L,aL,64,700,'#f3e6b0');y=170;txt(monthName()+(state.userName?'  ·  '+state.userName:''),L,aL,36,400,'#e6c96a');y=300;
 row(t('Total to transfer','إجمالي المبلغ للتحويل'),money(totalTransfer()),{size:44,weight:700,vcolor:'#16845f',h:84});
 row(t('Monthly salary','الراتب الشهري'),money(state.salary));row(t('Available to spend','المتاح للصرف'),money(spendable()));
 y+=10;head(t('Breakdown','التفاصيل'),'','#0f4a2f');
 [[t('Bills reserve','مخصص الفواتير'),billMonthly()],[t('Installments','الأقساط'),installmentMonthly()],[t('Subscriptions','الاشتراكات'),subscriptionMonthly()],[t('Debts','الديون'),debtMonthly()],[t('Emergency fund','صندوق الطوارئ'),emergencyMonthly()],[t('Extra savings','ادخار إضافي'),extraMonthly()]].forEach(r=>{if(r[1]>0||true)row(r[0],money(r[1]));});
 const at=accountTotals(),accRows=at.rows.concat(at.none.total>0?[at.none]:[]).filter(e=>e.total>0);
 if(accRows.length){head(t('Transfer to each account','التحويل لكل حساب'),'','#16845f');accRows.forEach(e=>row(`${e.account?e.account.name:t('Not assigned','غير محدد')}`,money(e.total),{weight:600}));}
 const grp=[[t('Bills','الفواتير'),state.bills.map(b=>[b.name,billReserve(b)]),'#0f4a2f'],[t('Installments','الأقساط'),state.installments.map(b=>[b.name,installmentReserve(b)]),'#d9a441'],[t('Subscriptions','الاشتراكات'),(state.subscriptions||[]).map(b=>[b.name,subscriptionReserve(b)]),'#cf5f7f'],[t('Debts','الديون'),(state.debts||[]).map(b=>[b.name,debtReserve(b)]),'#c9a94e']];
 grp.forEach(g=>{const it=g[1].filter(z=>z[1]>0);if(!it.length)return;head(g[0],money(it.reduce((a,z)=>a+z[1],0)),g[2]);it.forEach(z=>row(z[0],money(z[1]),{size:30,h:54}));});
 y=H-50;txt(`${t('Created on','تاريخ الإنشاء')} ${todayISO()}`,L,aL,24,400,'#839285');
 return pages.map(p=>({w:p.width,h:p.height,bytes:Uint8Array.from(atob(p.toDataURL('image/jpeg',0.92).split(',')[1]),ch=>ch.charCodeAt(0))}));
}
function makePdf(imgs){
 const enc=new TextEncoder(),parts=[],offs=[];let len=0;
 const push=b=>{const u=typeof b==='string'?enc.encode(b):b;parts.push(u);len+=u.length;};
 const n=imgs.length;push('%PDF-1.4\n');
 offs[1]=len;push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
 offs[2]=len;push(`2 0 obj\n<< /Type /Pages /Count ${n} /Kids [${imgs.map((_,k)=>`${3+3*k} 0 R`).join(' ')}] >>\nendobj\n`);
 imgs.forEach((im,k)=>{const pg=3+3*k,ct=pg+1,ig=pg+2,cs='q\n595 0 0 842 0 0 cm\n/Im0 Do\nQ\n';
  offs[pg]=len;push(`${pg} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${ig} 0 R >> >> /Contents ${ct} 0 R >>\nendobj\n`);
  offs[ct]=len;push(`${ct} 0 obj\n<< /Length ${cs.length} >>\nstream\n${cs}endstream\nendobj\n`);
  offs[ig]=len;push(`${ig} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>\nstream\n`);push(im.bytes);push('\nendstream\nendobj\n');});
 const total=3+3*n,xr=len;let xs=`xref\n0 ${total}\n0000000000 65535 f \n`;
 for(let k=1;k<total;k++)xs+=String(offs[k]).padStart(10,'0')+' 00000 n \n';
 push(xs+`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
 const out=new Uint8Array(len);let o=0;parts.forEach(u=>{out.set(u,o);o+=u.length;});return out;
}
const bytesToBase64=u=>{let s='';for(let k=0;k<u.length;k+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(k,k+0x8000));return btoa(s);};
async function sharePdf(){
 try{
  const pdf=makePdf(buildPlanPages()),name=`bostan-plan-${todayISO()}.pdf`;
  if(Capacitor.isNativePlatform()){
   const saved=await Filesystem.writeFile({path:name,data:bytesToBase64(pdf),directory:Directory.Cache});
   await Share.share({title:name,dialogTitle:t('Share the monthly plan','مشاركة خطة الشهر'),files:[saved.uri]});
  }else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));a.download=name;a.click();}
 }catch(error){console.error(error);if(/cancel/i.test(String(error?.message||error)))return;alert(`${t('PDF export failed','فشل إنشاء PDF')}: ${error?.message||error}`);}
}
function shareWhatsApp(){const url=`https://wa.me/?text=${encodeURIComponent(monthlyMessage())}`;window.open(url,'_blank','noopener');}
async function shareDriveBackup(){await exportBackup();}

const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.appdata';
const DRIVE_FILE_NAME='my-money-manager-sync.json';
function scheduleDriveSync(){
 if(!state.googleDriveConnected||!state.googleDriveClientId||!navigator.onLine)return;
 clearTimeout(driveSyncTimer);driveSyncTimer=setTimeout(()=>{void syncGoogleDrive(false);},1800);
}
function cloudPayload(){
 const {googleDriveClientId,googleDriveConnected,googleDriveEmail,googleDriveFileId,googleDriveLastSync,googleDriveStatus,auth,...data}=state;
 return {schemaVersion:1,updatedAt:Number(state._updatedAt)||0,deviceId:getDeviceId(),data};
}
async function initializeGoogleAuth(){
 if(!state.googleDriveClientId)throw new Error(t('Enter your Google Web OAuth Client ID first.','أدخل معرّف OAuth للويب من Google أولاً.'));
 GoogleAuth.initialize({clientId:state.googleDriveClientId,scopes:['profile','email',DRIVE_SCOPE],grantOfflineAccess:false});
}
let lastGoogleUser=null;
async function connectGoogleDrive(){
 const input=document.querySelector('#googleDriveClientId');state.googleDriveClientId=(input?.value||state.googleDriveClientId||DEFAULT_GOOGLE_CLIENT_ID).trim();
 if(!state.googleDriveClientId){alert(t('Enter your Google Web OAuth Client ID first.','أدخل معرّف OAuth للويب من Google أولاً.'));return;}
 try{
  await initializeGoogleAuth();
  const user=await GoogleAuth.signIn();lastGoogleUser=user;
  driveAccessToken=user?.authentication?.accessToken||user?.accessToken||'';
  if(!driveAccessToken)throw new Error(t('Google did not return a Drive access token. Check the Drive appData scope and OAuth setup.','لم تُرجع Google رمز وصول إلى Drive. تحقق من نطاق appData وإعداد OAuth.'));
  state.googleDriveConnected=true;state.googleDriveEmail=user.email||user.name||'';state.googleDriveStatus='connected';localStorage.setItem(KEY,JSON.stringify(state));render();
  await syncGoogleDrive(true);
  return true;
 }catch(error){console.error(error);
  const code=error?.code!==undefined&&error?.code!==null?String(error.code):'';const raw=String(error?.message||error)+(code?` (code ${code})`:'');
  const hint=/(^|\D)(10|12500)(\D|$)/.test(code||raw)?`\n\n${t('Google rejected this app build. The Android OAuth client SHA-1 must match the key that signed this APK.','رفضت Google نسخة التطبيق هذه. يجب أن تطابق بصمة SHA-1 في عميل Android مفتاح توقيع هذا الـ APK.')}`:'';
  alert(`${t('Google Drive connection failed','فشل الاتصال بـ Google Drive')}: ${raw}${hint}`);return false;}
}
async function disconnectGoogleDrive(){
 try{await GoogleAuth.signOut();}catch{}
 driveAccessToken='';state.googleDriveConnected=false;state.googleDriveEmail='';state.googleDriveFileId='';state.googleDriveStatus='disconnected';localStorage.setItem(KEY,JSON.stringify(state));render();
}
async function getDriveAccessToken(forceRefresh=false){
 if(driveAccessToken&&!forceRefresh)return driveAccessToken;
 driveAccessToken='';
 await initializeGoogleAuth();
 try{const refreshed=await GoogleAuth.refresh();driveAccessToken=refreshed?.authentication?.accessToken||refreshed?.accessToken||'';}catch{}
 if(!driveAccessToken){
  try{const user=await GoogleAuth.signIn();driveAccessToken=user?.authentication?.accessToken||user?.accessToken||'';}catch{}
 }
 if(!driveAccessToken)throw new Error(t('Google session expired. Tap Connect Google Drive again.','انتهت جلسة Google. اضغط ربط Google Drive مرة أخرى.'));
 return driveAccessToken;
}
async function authFetch(url,options={}){
 let token=await getDriveAccessToken();
 const run=()=>fetch(url,{...options,headers:{...(options.headers||{}),Authorization:`Bearer ${token}`}});
 let response=await run();
 if(response.status===401){token=await getDriveAccessToken(true);response=await run();}
 return response;
}
async function driveRequest(url,options={}){
 const response=await authFetch(url,options);
 if(!response.ok){let detail='';try{detail=(await response.json()).error?.message||'';}catch{}throw new Error(detail||`Google Drive API error (${response.status})`);}
 return response.status===204?null:response.json();
}
async function findDriveSyncFile(){
 const q=encodeURIComponent(`name='${DRIVE_FILE_NAME}' and trashed=false`);
 const result=await driveRequest(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,name,modifiedTime)`);
 return result.files?.[0]||null;
}
async function createDriveSyncFile(payload){
 const boundary='-------MyMoneyManagerV4Boundary';
 const metadata={name:DRIVE_FILE_NAME,mimeType:'application/json',parents:['appDataFolder']};
 const body=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(payload)}\r\n--${boundary}--`;
 return driveRequest('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime',{method:'POST',headers:{'Content-Type':`multipart/related; boundary=${boundary}`},body});
}
async function updateDriveSyncFile(fileId,payload){
 return driveRequest(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
}
async function readDriveSyncFile(fileId){
 const response=await authFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`);
 if(!response.ok)throw new Error(`Unable to download Drive data (${response.status})`);
 return response.json();
}
async function syncGoogleDrive(showResult=false){
 if(driveSyncBusy||!state.googleDriveConnected||!navigator.onLine)return;
 driveSyncBusy=true;state.googleDriveStatus='syncing';
 const info=document.querySelector('#driveSyncInfo');if(info)info.textContent=t('Synchronizing…','جارٍ إجراء المزامنة…');updateHeroSync(t('Synchronizing…','جارٍ إجراء المزامنة…'));
 try{
  const file=await findDriveSyncFile();
  const local=cloudPayload();
  if(!file){const created=await createDriveSyncFile({...local,updatedAt:local.updatedAt||Date.now()});state.googleDriveFileId=created.id;}
  else{
   state.googleDriveFileId=file.id;
   const remote=await readDriveSyncFile(file.id);
   if(!remote||remote.schemaVersion!==1||!remote.data)throw new Error(t('The cloud sync file is not a valid Bostan Orchard backup.','ملف المزامنة السحابي ليس نسخة صالحة من مدير أموالي.'));
   const localTime=Number(local.updatedAt)||0,remoteTime=Number(remote.updatedAt)||0;
   const lastSyncAt=Number(state.googleDriveLastSyncAt)||0;
   const changedOnBothDevices=lastSyncAt>0&&localTime>lastSyncAt&&remoteTime>lastSyncAt;
   const chooseCloud=remoteTime>localTime||(changedOnBothDevices&&confirm(t('Both this phone and Google Drive changed since the last sync. Press OK to use the cloud copy, or Cancel to keep this phone and upload its copy.','تم تعديل البيانات على هذا الهاتف وفي Google Drive منذ آخر مزامنة. اضغط موافق لاستخدام نسخة السحابة، أو إلغاء للاحتفاظ بنسخة الهاتف ورفعها.')));
   if(chooseCloud){
    const cloud=migrate(remote.data);
    const connection={auth:state.auth,googleDriveClientId:state.googleDriveClientId,googleDriveConnected:true,googleDriveEmail:state.googleDriveEmail,googleDriveFileId:file.id,googleDriveLastSync:'',googleDriveLastSyncAt:0,googleDriveStatus:'syncing'};
    state={...cloud,...connection,_updatedAt:remoteTime};
    localStorage.setItem(KEY,JSON.stringify(state));
    render();
   }else if(localTime>remoteTime||changedOnBothDevices){await updateDriveSyncFile(file.id,local);}
  }
  state.googleDriveStatus='synced';state.googleDriveLastSync=new Date().toLocaleString('en-US');state.googleDriveLastSyncAt=Date.now();
  localStorage.setItem(KEY,JSON.stringify(state));
  const updated=document.querySelector('#driveSyncInfo');if(updated)updated.textContent=`${t('Last successful sync','آخر مزامنة ناجحة')}: ${state.googleDriveLastSync}`;updateHeroSync();
  if(showResult)alert(t('Google Drive sync completed. Your latest data is backed up.','اكتملت المزامنة مع Google Drive وتم حفظ أحدث بياناتك.'));
 }catch(error){
  state.googleDriveStatus='error';const updated=document.querySelector('#driveSyncInfo');if(updated)updated.textContent=`${t('Sync failed','فشلت المزامنة')}: ${error?.message||error}`;updateHeroSync(t('Sync failed','فشلت المزامنة'));
  if(showResult)alert(`${t('Google Drive sync failed','فشلت المزامنة مع Google Drive')}: ${error?.message||error}`);
 }finally{driveSyncBusy=false;}
}

async function exportExcel(){const o=moneyReveal;moneyReveal=true;try{return await exportExcelRaw();}finally{moneyReveal=o;}}
async function exportExcelRaw(){
 try{
  const XLSX=await import('xlsx');
  const cur=state.currency,r2=n=>Math.round((Number(n)||0)*100)/100,wb=XLSX.utils.book_new();
  const sheet=(name,rows,widths)=>{const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=widths.map(w=>({wch:w}));Object.keys(ws).forEach(a=>{if(a[0]!=='!'&&ws[a]&&ws[a].t==='n'){ws[a].v=rnd(ws[a].v);ws[a].z='#,##0';}});XLSX.utils.book_append_sheet(wb,ws,name);};
  sheet(t('Summary','الملخص'),[
   [t('Bostan Orchard','بستان'),''],
   ...(state.userName?[[t('Name','الاسم'),state.userName]]:[]),
   [t('Export date','تاريخ التصدير'),todayISO()],
   [`${t('Monthly salary','الراتب الشهري')} (${cur})`,r2(state.salary)],
   [`${t('Extra income this month','دخل إضافي هذا الشهر')} (${cur})`,r2(extraIncomeTotal())],
   [`${t('Bills reserve (monthly)','مخصص الفواتير (شهريًا)')} (${cur})`,r2(billMonthly())],
   [`${t('Installments (monthly)','الأقساط (شهريًا)')} (${cur})`,r2(installmentMonthly())],
   [`${t('Subscriptions (monthly)','الاشتراكات (شهريًا)')} (${cur})`,r2(subscriptionMonthly())],
   [`${t('Debts (monthly)','الديون (شهريًا)')} (${cur})`,r2(debtMonthly())],
   [`${t('Emergency fund (monthly)','صندوق الطوارئ (شهريًا)')} (${cur})`,r2(emergencyMonthly())],
   [`${t('Extra savings (monthly)','ادخار إضافي (شهريًا)')} (${cur})`,r2(extraMonthly())],
   [`${t('TOTAL MONTHLY TRANSFER','إجمالي التحويل الشهري')} (${cur})`,r2(totalTransfer())],
   [`${t('Available to spend','المتاح للصرف')} (${cur})`,r2(spendable())],
  ],[38,18]);
  sheet(t('Bills','الفواتير'),[
   [t('Bill','الفاتورة'),t('Category','التصنيف'),`${t('Yearly total','الإجمالي السنوي')} (${cur})`,t('Pay every (months)','تُدفع كل (أشهر)'),`${t('Each payment','كل دفعة')} (${cur})`,`${t('Save this month','ادخر هذا الشهر')} (${cur})`,t('First payment date','تاريخ أول دفعة'),`${t('Saved so far','المدخر حتى الآن')} (${cur})`,t('Paid','المدفوع')],
   ...state.bills.map(b=>{const rows=billSchedule(b);return [b.name,categoryLabel(b.category),r2(billAnnualApp(b)),billFreq(b),r2(billInstallment(b)),r2(billReserve(b)),b.firstDueDate,r2(b.balance),`${rows.filter(x=>x.paid).length}/${rows.length}`];})
  ],[24,18,18,16,18,18,18,18,10]);
  sheet(t('Schedule','جدول السداد'),[
   [t('Type','النوع'),t('Name','الاسم'),t('Due date','تاريخ الاستحقاق'),`${t('Amount','المبلغ')} (${cur})`,t('Paid?','مدفوعة؟')],
   ...state.bills.flatMap(b=>billSchedule(b).map(r=>[t('Bill','فاتورة'),b.name,r.date,r2(r.amount),r.paid?t('Yes','نعم'):t('No','لا')])),
   ...state.installments.flatMap(x=>installmentSchedule(x).map(r=>[t('Installment','قسط'),x.name,r.date,r2(r.amount),r.paid?t('Yes','نعم'):t('No','لا')]))
  ],[14,24,16,16,10]);
  sheet(t('Installments','الأقساط'),[
   [t('Installment','القسط'),`${t('Monthly payment','القسط الشهري')} (${cur})`,t('Total months','إجمالي الأشهر'),t('Paid','المدفوع'),`${t('Remaining total','إجمالي المتبقي')} (${cur})`,t('First payment date','تاريخ أول دفعة')],
   ...state.installments.map(x=>{const rows=installmentSchedule(x);return [x.name,r2(instAmtApp(x)),rows.length,`${rows.filter(r=>r.paid).length}/${rows.length}`,r2(rows.filter(r=>!r.paid).reduce((a,r)=>a+r.amount,0)),x.firstDueDate];})
  ],[24,18,14,10,20,18]);
  {const at=accountTotals(),rowsA=[];at.rows.concat(at.none.items.length?[at.none]:[]).forEach(e=>{const nm=e.account?e.account.name:t('Not assigned','غير محدد');e.items.forEach(([l,a])=>rowsA.push([nm,l,r2(a)]));rowsA.push([nm,t('TOTAL','الإجمالي'),r2(e.total)]);});
  sheet(t('Accounts','الحسابات'),[[t('Account','الحساب'),t('Item','البند'),`${t('Monthly amount','المبلغ الشهري')} (${cur})`],...rowsA],[24,28,18]);}
  sheet(t('Subscriptions','الاشتراكات'),[
   [t('Name','الاسم'),t('Category','التصنيف'),t('Price','السعر'),t('Currency','العملة'),t('Billed','الدورة'),`${t('Per month','شهريًا')} (${cur})`,`${t('Per year','سنويًا')} (${cur})`,t('Card','البطاقة'),t('Account','الحساب')],
   ...(state.subscriptions||[]).map(x=>[x.name,subCategoryLabel(x.category),r2(x.amount),x.currency,x.period==='yearly'?t('Yearly','سنوي'):t('Monthly','شهري'),r2(subscriptionRaw(x)),r2(subscriptionRaw(x)*12),cardName(x.cardId),acctName(x.accountId)])
  ],[22,22,12,10,12,16,16,18,18]);
  sheet(t('Debts','الديون'),[
   [t('Name','الاسم'),t('Owed to','لمن الدين'),t('Total','الإجمالي'),t('Currency','العملة'),t('Payment','طريقة السداد'),t('Payments','الدفعات'),`${t('Remaining','المتبقي')} (${cur})`,t('Account','الحساب')],
   ...(state.debts||[]).map(d=>{const rows=debtSchedule(d);return [d.name,d.who,r2(d.amount),d.currency,debtFreqLabel(Number(d.freq)||0),`${rows.filter(r=>r.paid).length}/${rows.length}`,r2(rows.filter(r=>!r.paid).reduce((a,r)=>a+r.amount,0)),acctName(d.accountId)];})
  ],[22,20,14,10,18,12,18,18]);
  {const pr=planProjection();sheet(t('Next 12 months','الأشهر الـ 12 القادمة'),[[t('Month','الشهر'),`${t('Bills','الفواتير')} (${cur})`,`${t('Installments','الأقساط')} (${cur})`,`${t('Subscriptions','الاشتراكات')} (${cur})`,`${t('Debts','الديون')} (${cur})`,`${t('Emergency','الطوارئ')} (${cur})`,`${t('Extra','إضافي')} (${cur})`,`${t('Total','الإجمالي')} (${cur})`],...pr.map(r=>[r.label,r2(r.tb),r2(r.ti),r2(r.ts),r2(r.td),r2(r.em),r2(r.ex),r2(r.total)]),[t('TOTAL','الإجمالي'),r2(pr.reduce((a,r)=>a+r.tb,0)),r2(pr.reduce((a,r)=>a+r.ti,0)),r2(pr.reduce((a,r)=>a+r.ts,0)),r2(pr.reduce((a,r)=>a+r.td,0)),r2(pr.reduce((a,r)=>a+r.em,0)),r2(pr.reduce((a,r)=>a+r.ex,0)),r2(pr.reduce((a,r)=>a+r.total,0))]],[18,16,16,18,16,16,18]);}
  sheet(t('Transfers','التحويلات'),[
   [t('Date','التاريخ'),t('Type','النوع'),`${t('Total','الإجمالي')} (${cur})`,t('Bills','الفواتير'),t('Installments','الأقساط'),t('Emergency','الطوارئ'),t('Extra','إضافي')],
   ...state.history.map(h=>{const a=h.allocation||{};return [h.date,h.type==='bill-payment'?`${t('Bill payment','سداد فاتورة')}: ${h.name||''}`:h.partial?t('Partial transfer','تحويل جزئي'):t('Monthly transfer','تحويل شهري'),r2(h.total),r2(a.bills),r2(a.installments),r2(a.emergency),r2(a.extra)];})
  ],[14,28,16,14,14,14,14]);
  sheet(t('Payments history','سجل المدفوعات'),[
   [t('Paid on','تاريخ السداد'),t('Type','النوع'),t('Name','الاسم'),t('Due date','تاريخ الاستحقاق'),`${t('Amount','المبلغ')} (${cur})`],
   ...(state.paymentLog||[]).map(x=>[x.paidOn,kindLabel(x.kind),x.name,x.dueDate,r2(x.amount)])
  ],[14,14,24,16,16]);
  sheet(t('Vault','الخزنة'),vaultRows(),[26,14,14,16,16,16,16]);
  const fileName=`bostan-orchard-${todayISO()}.xlsx`;
  if(Capacitor.isNativePlatform()){
   const data=XLSX.write(wb,{bookType:'xlsx',type:'base64'});
   const saved=await Filesystem.writeFile({path:fileName,data,directory:Directory.Cache});
   await Share.share({title:fileName,dialogTitle:t('Save or open the Excel file','احفظ ملف Excel أو افتحه'),files:[saved.uri]});
  }else{XLSX.writeFile(wb,fileName);}
 }catch(error){console.error(error);if(/cancel/i.test(String(error?.message||error)))return;alert(`${t('Excel export failed','فشل تصدير Excel')}: ${error?.message||error}`);}
}
async function exportPdf(){const o=moneyReveal;moneyReveal=true;try{await exportPdfRaw();}finally{moneyReveal=o;}}
async function exportPdfRaw(){
 try{
  const ar=state.language==='ar',W=1240,H=1754,M=84,L=ar?W-M:M,R=ar?M:W-M,aS=ar?'right':'left',aE=ar?'left':'right',cur=state.currency;
  const FONT='"Noto Sans Arabic","Segoe UI",Roboto,"Noto Sans",Arial,sans-serif',pages=[];
  let cv,x,y;
  const newPage=()=>{cv=document.createElement('canvas');cv.width=W;cv.height=H;x=cv.getContext('2d');x.fillStyle='#ffffff';x.fillRect(0,0,W,H);x.direction=ar?'rtl':'ltr';x.textBaseline='alphabetic';y=M;pages.push(cv);};
  const need=h=>{if(y+h>H-M-40)newPage();};
  const font=(sz,b)=>{x.font=`${b?700:400} ${sz}px ${FONT}`;};
  const fit=(s,maxW)=>{s=String(s==null?'':s);if(x.measureText(s).width<=maxW)return s;while(s.length>1&&x.measureText(s+'…').width>maxW)s=s.slice(0,-1);return s+'…';};
  const title=s=>{need(110);y+=24;font(32,true);x.fillStyle='#14502f';x.textAlign=aS;x.fillText(s,L,y+30);y+=46;x.fillStyle='#c9b36b';x.fillRect(M,y,W-2*M,3);y+=20;};
  const line=(l,r,o={})=>{const sz=o.sz||25,ind=o.ind||0;need(sz*1.5+(o.sub?sz:0)+6);font(sz,o.bold);x.textAlign=aE;x.fillStyle=o.rcolor||'#14502f';x.fillText(r==null?'':String(r),R,y+sz);const rw=x.measureText(String(r==null?'':r)).width;x.textAlign=aS;x.fillStyle=o.color||'#1f3a2c';x.fillText(fit(l,W-2*M-rw-50-ind),L+(ar?-ind:ind),y+sz);y+=sz*1.45;if(o.sub){font(sz-6,false);x.textAlign=aS;x.fillStyle=o.subColor||'#7a8a80';x.fillText(fit(o.sub,W-2*M-ind),L+(ar?-ind:ind),y+sz-6);y+=(sz-6)*1.5;}y+=4;};
  const rule=(w,col)=>{need(24);y+=6;x.fillStyle=col||'#e3dcc0';x.fillRect(M,y,W-2*M,w);y+=w+12;};
  const r2=n=>Math.round((Number(n)||0)*100)/100,mk=todayISO().slice(0,7);
  newPage();
  font(46,true);x.fillStyle='#14502f';x.textAlign=aS;x.fillText(t('Bostan Orchard · Money Manager','بستان · مدير الأموال'),L,y+44);y+=66;
  font(26,false);x.fillStyle='#7a8a80';x.fillText(`${monthName()} · ${t('Exported','تاريخ التصدير')} ${todayISO()}${state.userName?' · '+state.userName:''}`,L,y+24);y+=40;
  title(t('Summary','الملخص'));
  [[t('Monthly salary','الراتب الشهري'),state.salary],[t('Extra income this month','دخل إضافي هذا الشهر'),extraIncomeTotal()],[t('Bills reserve (monthly)','مخصص الفواتير (شهريًا)'),billMonthly()],[t('Installments (monthly)','الأقساط (شهريًا)'),installmentMonthly()],[t('Subscriptions (monthly)','الاشتراكات (شهريًا)'),subscriptionMonthly()],[t('Debts (monthly)','الديون (شهريًا)'),debtMonthly()],[t('Emergency fund (monthly)','صندوق الطوارئ (شهريًا)'),emergencyMonthly()],[t('Extra savings (monthly)','ادخار إضافي (شهريًا)'),extraMonthly()]].forEach(a=>line(a[0],money(r2(a[1]))));
  rule(3,'#14502f');line(t('TOTAL MONTHLY TRANSFER','إجمالي التحويل الشهري'),money(totalTransfer()),{bold:true,sz:28});line(t('Available to spend','المتاح للصرف'),money(spendable()),{bold:true,sz:28,rcolor:'#16845f'});
  title(t('Total to transfer to each account','إجمالي التحويل لكل حساب'));
  {const at=accountTotals(),rows=at.rows.concat(at.none.items.length?[at.none]:[]);
   rows.forEach((e,k)=>{if(k)rule(1);line(`${e.account?e.account.name:t('Not assigned','غير محدد')}`,money(e.total),{bold:true,sz:27});e.items.forEach(i=>line(i[0],money(i[1]),{sz:23,ind:30,color:i[4]?'#2f7a3a':'#33473b',sub:i[4]?`✓ ${t('Paid','مدفوع')} · ${monthName().split(' ')[0]}`:'',subColor:'#2f7a3a'}));});}
  title(`${t('Due this month','المستحق هذا الشهر')} · ${monthName()}`);
  {const dues=dueThisMonth().slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)));
   if(!dues.length)line(t('Nothing due this month.','لا شيء مستحق هذا الشهر.'),'');
   dues.forEach(d=>{const po=d.paid?paidOnOf(d.id,d.date||mk):'',late=d.paid?dayDiff(d.date,po):Math.max(0,dayDiff(d.date,todayISO()));let sub=`${kindLabel(d.kind)} · ${d.date||t('Monthly','شهري')}`;if(d.paid)sub+=` · ✓ ${t('Paid on','دُفع في')} ${po}`+(late>0?` · ${late} ${t('days late','أيام تأخير')}`:'');else sub+=late>0?` · ${t('Overdue','متأخرة')} ${late} ${t('days','أيام')}`:` · ${t('Not paid yet','لم يُدفع بعد')}`;line(d.name,money(d.amount),{sz:24,sub,subColor:late>0?'#c0392b':(d.paid?'#2f7a3a':'#7a8a80')});});}
  title(t('Payments history','سجل المدفوعات'));
  {const all=(state.paymentLog||[]).slice().reverse().slice(0,120),cu=all.filter(p=>String(p.dueDate).slice(0,7)===mk),rest=all.filter(p=>String(p.dueDate).slice(0,7)!==mk);
   if(!all.length)line(t('No payments recorded yet.','لا توجد مدفوعات مسجلة بعد.'),'');
   const row=p=>{const lt=dayDiff(p.dueDate,p.paidOn);line(p.name,money(p.amount),{sz:23,sub:`${kindLabel(p.kind)} · ${t('due','الاستحقاق')} ${p.dueDate} · ${t('paid on','دُفعت في')} ${p.paidOn}${lt>0?` · ${lt} ${t('days late','أيام تأخير')}`:''}`,subColor:lt>0?'#c0392b':'#7a8a80'});};
   cu.forEach(row);if(cu.length&&rest.length)rule(5,'#14502f');rest.forEach(row);}
  pages.forEach((p,i)=>{const g=p.getContext('2d');g.font=`400 22px ${FONT}`;g.fillStyle='#9aa59d';g.textAlign='center';g.direction='ltr';g.fillText(`${i+1} / ${pages.length}`,W/2,H-50);});
  const jpgs=pages.map(p=>{const bin=atob(p.toDataURL('image/jpeg',.9).split(',')[1]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return {data:u,w:W,h:H};});
  const bytes=pdfFromJpegs(jpgs),fileName=`bostan-orchard-${todayISO()}.pdf`;
  if(Capacitor.isNativePlatform()){let s='';for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000));const saved=await Filesystem.writeFile({path:fileName,data:btoa(s),directory:Directory.Cache});await Share.share({title:fileName,dialogTitle:t('Save or open the PDF file','احفظ ملف PDF أو افتحه'),files:[saved.uri]});}
  else{const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));const a=document.createElement('a');a.href=url;a.download=fileName;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);}
 }catch(error){console.error(error);if(/cancel/i.test(String(error?.message||error)))return;alert(`${t('PDF export failed','فشل تصدير PDF')}: ${error?.message||error}`);}
}
function pdfFromJpegs(jpgs){
 const enc=new TextEncoder(),chunks=[],offs=[];let len=0;
 const push=u=>{chunks.push(u);len+=u.length;},str=s=>push(enc.encode(s));
 const obj=(id,fn)=>{offs[id]=len;str(`${id} 0 obj\n`);fn();str('\nendobj\n');};
 const n=jpgs.length;
 str('%PDF-1.4\n');
 obj(1,()=>str('<< /Type /Catalog /Pages 2 0 R >>'));
 obj(2,()=>str(`<< /Type /Pages /Count ${n} /Kids [${jpgs.map((_,i)=>`${3+3*i} 0 R`).join(' ')}] >>`));
 jpgs.forEach((j,i)=>{const p=3+3*i,c=p+1,im=p+2,cs='q 595 0 0 842 0 0 cm /Im0 Do Q';
  obj(p,()=>str(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${c} 0 R >>`));
  obj(c,()=>str(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
  obj(im,()=>{str(`<< /Type /XObject /Subtype /Image /Width ${j.w} /Height ${j.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.data.length} >>\nstream\n`);push(j.data);str('\nendstream');});});
 const xr=len,total=3*n+3;str(`xref\n0 ${total}\n0000000000 65535 f \n`);
 for(let id=1;id<total;id++)str(String(offs[id]).padStart(10,'0')+' 00000 n \n');
 str(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
 const out=new Uint8Array(len);let p=0;chunks.forEach(u=>{out.set(u,p);p+=u.length;});return out;
}
async function saveAndShareFile(fileName,data,title){
 const saved=await Filesystem.writeFile({path:fileName,data,directory:Directory.Cache,encoding:Encoding.UTF8});
 await Share.share({title:fileName,dialogTitle:title,files:[saved.uri]});
}
async function exportBackup(){
 const json=JSON.stringify(state,null,2),name=`bostan-orchard-backup-${todayISO()}.json`;
 try{
  if(Capacitor.isNativePlatform()){await saveAndShareFile(name,json,t('Save the backup file','احفظ ملف النسخة الاحتياطية'));}
  else{const blob=new Blob([json],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
 }catch(error){console.error(error);if(/cancel/i.test(String(error?.message||error)))return;alert(`${t('Backup export failed','فشل تصدير النسخة الاحتياطية')}: ${error?.message||error}`);}
}
function importBackup(e){const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const imported=migrate(JSON.parse(reader.result));if(!confirm(t('Replace the current app data with this backup?','استبدال بيانات التطبيق الحالية بهذه النسخة الاحتياطية؟')))return;state=imported;save();render();alert(t('Backup restored successfully.','تمت استعادة النسخة الاحتياطية بنجاح.'));}catch{alert(t('This backup file is not valid.','ملف النسخة الاحتياطية غير صالح.'));}};reader.readAsText(file);e.target.value='';}
async function syncMonthlyReminder(requestPermission=false){
 if(!Capacitor.isNativePlatform())return;
 try{
  const permission=await LocalNotifications.checkPermissions();
  let display=permission.display;
  if(display!=='granted'&&requestPermission){const asked=await LocalNotifications.requestPermissions();display=asked.display;}
  if(display!=='granted'){
   if(requestPermission&&state.monthlyReminderEnabled){state.monthlyReminderEnabled=false;localStorage.setItem(KEY,JSON.stringify(state));alert(t('Notifications are not enabled. Allow notifications in Android settings to receive the monthly transfer reminder.','الإشعارات غير مفعّلة. اسمح بالإشعارات من إعدادات Android لاستلام تذكير التحويل الشهري.'));}
   return;
  }
  const id=11001;
  if(!state.monthlyReminderEnabled){await LocalNotifications.cancel({notifications:[{id}]});return;}
  try{await LocalNotifications.createChannel({id:'monthly-money-reminder',name:t('Monthly money reminder','تذكير التحويل الشهري'),description:t('Reminder to transfer your monthly savings amount','تذكير بتحويل مبلغ الادخار الشهري'),importance:4});}catch{}
  const [hour,minute]=String(state.monthlyReminderTime||'09:00').split(':').map(Number);
  const title=t('Monthly transfer reminder','تذكير التحويل الشهري');
  const body=state.language==='ar'?`حوّل ${money(totalTransfer())} إلى حسابك المنفصل لهذا الشهر.`:`Transfer ${money(totalTransfer())} to your separate account for this month.
`;
  await LocalNotifications.cancel({notifications:[{id}]});
  await LocalNotifications.schedule({notifications:[{id,title,body,channelId:'monthly-money-reminder',schedule:{on:{day:1,hour:Number.isFinite(hour)?hour:9,minute:Number.isFinite(minute)?minute:0},repeats:true},extra:{kind:'monthly-transfer-reminder'}}]});
 }catch(error){console.warn('Monthly reminder could not be scheduled',error);}
}
const QN_IDS=Array.from({length:14*5},(_,i)=>12000+i);
const QN_PRE={1:['08:00'],2:['08:00','20:00'],3:['08:00','14:00','20:00'],4:['08:00','12:00','16:00','20:00'],5:['08:00','11:00','14:00','17:00','20:00']};
const qnCount=()=>Math.max(1,Math.min(5,Number(state.quoteNotifCount)||3));
const qnTimes=()=>{const n=qnCount(),a=Array.isArray(state.quoteNotifTimes)?state.quoteNotifTimes:[];return a.length===n?a.slice():QN_PRE[n].slice();};
function goAddChoice(){if(modalState)closeModal();vaultOpen=false;assetsOpen=false;spendOpen=false;spendSheet=null;sectionOpen=null;settingsOpen=false;planOpen=false;render();window.scrollTo(0,0);setTimeout(()=>openModal({type:'addchoice'}),150);}
function goAddExpense(){if(modalState)closeModal();sectionOpen=null;settingsOpen=false;planOpen=false;spendSheet=null;openSpendAdd();}
function goDue(){if(modalState)closeModal();vaultOpen=false;assetsOpen=false;sectionOpen=null;settingsOpen=false;planOpen=false;spendOpen=false;spendSheet=null;render();window.scrollTo(0,0);setTimeout(()=>{const el=document.querySelector('.due-panel');if(el)el.scrollIntoView({behavior:'smooth',block:'start'});},350);}
async function syncQuoteReminder(requestPermission=false){
 if(!Capacitor.isNativePlatform())return;
 try{
  const permission=await LocalNotifications.checkPermissions();
  let display=permission.display;
  if(display!=='granted'&&requestPermission&&state.quoteNotif!==false){const asked=await LocalNotifications.requestPermissions();display=asked.display;}
  if(display!=='granted')return;
  await LocalNotifications.cancel({notifications:QN_IDS.map(id=>({id}))});
  if(state.quoteNotif===false)return;
  try{await LocalNotifications.createChannel({id:'daily-quote',name:t('Daily quote','اقتباس اليوم'),description:t('A quote each day with quick actions','اقتباس كل يوم مع إجراءات سريعة'),importance:4});}catch{}
  try{await LocalNotifications.registerActionTypes({types:[{id:'QUOTE_ACTIONS',actions:[{id:'add',title:t('Add expense','إضافة مصروف'),foreground:true},{id:'due',title:t('Due payments','المستحقات'),foreground:true}]}]});}catch{}
  const times=qnTimes().map(x=>{const [h,m]=String(x).split(':').map(Number);return [Number.isFinite(h)?h:8,Number.isFinite(m)?m:0];}),now=new Date(),list=[];
  for(let i=0;i<14;i++)times.forEach(([hour,minute],j)=>{const at=new Date(now.getFullYear(),now.getMonth(),now.getDate()+i,hour,minute,0);if(at<=now)return;const k=(((Math.floor(Date.UTC(at.getFullYear(),at.getMonth(),at.getDate())/864e5)+j)%QUOTES.length)+QUOTES.length)%QUOTES.length;
   list.push({id:QN_IDS[i*5+j],title:'💬 '+t('Quote of the day','اقتباس اليوم'),body:state.language==='ar'?QUOTES[k][1]:QUOTES[k][0],channelId:'daily-quote',actionTypeId:'QUOTE_ACTIONS',schedule:{at,allowWhileIdle:true},extra:{kind:'daily-quote'}});});
  if(list.length)await LocalNotifications.schedule({notifications:list});
 }catch(error){console.warn('Quote reminder could not be scheduled',error);}
}
const DN_IDS=Array.from({length:150},(_,i)=>13000+i);
function dueEvents(){
 const today=todayISO(),horizon=addMonths(today,3),out=[];
 const add=(kind,name,date,amount)=>{if(date>=today&&date<=horizon)out.push({kind,name,date,amount});};
 state.bills.forEach(b=>{if(!(num(b.annual)>0))return;billSchedule(b).forEach(r=>{if(!r.paid)add('bill',b.name,r.date,r.amount);});});
 state.installments.forEach(x=>installmentSchedule(x).forEach(r=>{if(!r.paid)add('installment',x.name,r.date,r.amount);}));
 (state.debts||[]).forEach(x=>{if(isSkipped('debt',x.id))return;debtSchedule(x).forEach(r=>{if(!r.paid)add('debt',x.name,r.date,r.amount);});});
 (state.subscriptions||[]).forEach(x=>{if(isSkipped('subscription',x.id)||!(num(x.amount)>0))return;const yr=x.period==='yearly',amt=yr?fxConvert(num(x.amount),x.currency||'SAR',state.currency):subscriptionRaw(x);
  for(let k=0;k<4;k++){const d=addMonths(today.slice(0,7)+'-01',k),mk=d.slice(0,7);if(yr&&Number(x.renewMonth)!==Number(mk.slice(5,7)))continue;if(x.paid&&x.paid[mk])continue;add('subscription',x.name,d,amt);}});
 return out.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
}
const QUICK_NID=777001;
async function syncQuickNotif(requestPermission=false,force=false){
 if(!Capacitor.isNativePlatform())return 'web';
 try{
  if(state.quickNotif===false){try{await LocalNotifications.cancel({notifications:[{id:QUICK_NID}]});}catch{}return 'off';}
  let p=await LocalNotifications.checkPermissions();if(p.display!=='granted'&&requestPermission)p=await LocalNotifications.requestPermissions();if(p.display!=='granted')return 'denied';
  if(!force){try{const d=await LocalNotifications.getDeliveredNotifications();if((d.notifications||[]).some(n=>n.id===QUICK_NID))return 'ok';}catch{}}
  try{await LocalNotifications.createChannel({id:'quick-actions',name:t('Quick actions','إجراءات سريعة'),description:t('Always-on buttons: add expense, pay, vault','أزرار دائمة: إضافة مصروف ودفع والخزنة'),importance:2});}catch{}
  try{await LocalNotifications.registerActionTypes({types:[{id:'QUICK_ACTIONS',actions:[{id:'add',title:t('➕ Add','➕ إضافة'),foreground:true},{id:'due',title:t('💳 Pay','💳 دفع'),foreground:true},{id:'vault',title:t('🔐 Vault','🔐 الخزنة'),foreground:true}]}]});}catch{}
  try{await LocalNotifications.cancel({notifications:[{id:QUICK_NID}]});}catch{}
  await LocalNotifications.schedule({notifications:[{id:QUICK_NID,title:'🌳 '+t('Bostan Orchard','بستان'),body:t('Quick actions: add (expense, bill, installment, subscription), pay, or open your vault','إجراءات سريعة: إضافة (مصروف أو فاتورة أو قسط أو اشتراك) أو دفع أو فتح الخزنة'),channelId:'quick-actions',actionTypeId:'QUICK_ACTIONS',ongoing:true,autoCancel:false,extra:{kind:'quick-actions'}}]});
  return 'ok';
 }catch(e){console.error(e);return 'error';}
}
async function syncDueReminders(requestPermission=false){
 if(!Capacitor.isNativePlatform())return;
 try{
  const permission=await LocalNotifications.checkPermissions();
  let display=permission.display;
  if(display!=='granted'&&requestPermission&&state.dueNotif!==false){const asked=await LocalNotifications.requestPermissions();display=asked.display;}
  if(display!=='granted')return;
  await LocalNotifications.cancel({notifications:DN_IDS.map(id=>({id}))});
  if(state.dueNotif===false)return;
  try{await LocalNotifications.createChannel({id:'due-payments',name:t('Due payments','المستحقات'),description:t('Reminders when a payment is due','تذكير عند استحقاق دفعة'),importance:4});}catch{}
  const [h,m]=String(state.dueNotifTime||'09:00').split(':').map(Number),hour=Number.isFinite(h)?h:9,minute=Number.isFinite(m)?m:0,now=new Date(),list=[];let n=0;
  const icon={bill:'🧾',installment:'💳',debt:'🤝',subscription:'📱'};
  for(const ev of dueEvents()){
   const [Y,M,D]=ev.date.split('-').map(Number);
   [[0,t('is due today','مستحق اليوم')],[1,t('is due tomorrow','مستحق غدًا')]].forEach(([before,txt])=>{
    if(n>=DN_IDS.length)return;const at=new Date(Y,M-1,D-before,hour,minute,0);if(at<=now)return;
    list.push({id:DN_IDS[n++],title:`${icon[ev.kind]||'💰'} ${ev.name} ${txt}`,body:`${kindLabel(ev.kind)} · ${money(ev.amount)}`,channelId:'due-payments',schedule:{at,allowWhileIdle:true},extra:{kind:'due-reminder'}});});
  }
  if(list.length)await LocalNotifications.schedule({notifications:list});
 }catch(error){console.warn('Due reminders could not be scheduled',error);}
}
let dueSyncTimer=null;const syncDueSoon=()=>{clearTimeout(dueSyncTimer);dueSyncTimer=setTimeout(()=>void syncDueReminders(false),1500);};
function dueBody(){const on=state.dueNotif!==false;return `<label class="reminder-setting"><span>${t('Notify me when a bill, installment, debt or subscription is due','نبهني عند استحقاق فاتورة أو قسط أو دين أو اشتراك')}</span><input id="dnEnabled" type="checkbox" ${on?'checked':''}></label><label>${t('Notification time (phone local time)','وقت الإشعار (حسب توقيت الهاتف)')}<input id="dnTime" type="time" value="${state.dueNotifTime||'09:00'}"></label><p class="hint">${t('You get one reminder the day before and one on the due day. Paid items are skipped. Subscriptions are reminded on the 1st of their month.','يصلك تذكير قبل يوم من الاستحقاق وآخر في يوم الاستحقاق. البنود المدفوعة لا يصلها تذكير. الاشتراكات تُذكَّر في أول الشهر.')}</p>`;}
function notifPanel(){
 const sm=state.monthlyReminderEnabled,sq=state.quoteNotif!==false,sd=state.dueNotif!==false,n=[sm,sq,sd].filter(Boolean).length;
 const sec=(ic,ti,b)=>`<div class="notif-sec"><h4>${ic} ${ti}</h4>${b}</div>`;
 return foldPanel('notifs','🔔',t('Notifications','الإشعارات'),`${n+(state.quickNotif!==false?1:0)}/4 ${t('on','مفعلة')}`,sec('📌',t('Quick actions (always shown)','الإجراءات السريعة (دائمة)'),`<label class="reminder-setting"><span>${t('Keep a notification with Add expense, Pay and Vault buttons','إبقاء إشعار دائم بأزرار إضافة مصروف ودفع والخزنة')}</span><input id="qaEnabled" type="checkbox" ${state.quickNotif!==false?'checked':''}></label><p class="hint">${t('It stays in your notification bar. On newer Android versions you can swipe it away; it comes back when you open the app.','يبقى في شريط الإشعارات. في إصدارات أندرويد الأحدث يمكنك إزالته بالسحب، ويعود عند فتح التطبيق.')}</p>`)+sec('⏰',t('Due-date notifications','إشعارات مواعيد الاستحقاق'),dueBody())+sec('🗓',t('Monthly transfer reminder','تذكير التحويل الشهري'),reminderBody())+sec('💬',t('Daily quote notification','إشعار اقتباس اليوم'),quoteBody()));
}
function quoteBody(){const on=state.quoteNotif!==false,tm=qnTimes();return `<label class="reminder-setting"><span>${t('Send quotes every day','إرسال الاقتباس كل يوم')}</span><input id="qnEnabled" type="checkbox" ${on?'checked':''}></label><p class="hint">${t('How many times per day?','كم مرة في اليوم؟')}</p><div class="chips">${[1,2,3,4,5].map(n=>`<button type="button" class="chip ${tm.length===n?'on':''}" data-qnc="${n}">${n}×</button>`).join('')}</div>${tm.map((x,i)=>`<label>${t('Notification','الإشعار')} ${i+1} (${t('phone local time','توقيت الهاتف')})<input class="qnTime" data-qn="${i}" type="time" value="${esc(x)}"></label>`).join('')}<div class="hint">${t('Each notification has two buttons: Add expense (opens the add-expense screen) and Due payments (opens what is due this month). Scheduled for the next 14 days and refreshed each time you open the app.','في كل إشعار زرّان: إضافة مصروف (يفتح شاشة إضافة المصروف) والمستحقات (يفتح المستحق هذا الشهر). مجدول لـ 14 يومًا ويتجدد كلما فتحت التطبيق.')}</div>`;}
/* ===== Account, Google sign-in and fingerprint / face lock ===== */
let authLocked=false,gateEl=null,pinFails=0,pinBlockUntil=0;
const AUTH_GRACE=2*60*60*1000,PIN_LEN=6,LA_KEY='bostan-last-active',BIO_FLAG='bostan-bio-pending';
const touchActive=()=>{try{localStorage.setItem(LA_KEY,String(Date.now()));}catch{}};
const lastActive=()=>{try{return Number(localStorage.getItem(LA_KEY))||0;}catch{return 0;}};
const bioGuard=async fn=>{try{localStorage.setItem(BIO_FLAG,'1');}catch{}try{return await fn();}finally{try{localStorage.removeItem(BIO_FLAG);}catch{}}};
const AU=()=>{const a=state.auth&&typeof state.auth==='object'?state.auth:{};state.auth={setup:!!a.setup,mode:a.mode==='google'?'google':a.mode==='local'?'local':'',name:String(a.name||''),email:String(a.email||''),photo:String(a.photo||''),salt:String(a.salt||''),pin:String(a.pin||''),bio:!!a.bio};return state.auth;};
const gOn=()=>{const a=AU();return a.setup&&(a.mode==='local'||(a.mode==='google'&&a.bio));};
async function pinHash(pin,salt){try{const b=new TextEncoder().encode(salt+':'+pin),h=await crypto.subtle.digest('SHA-256',b);return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('');}catch{let h=5381;const s=salt+':'+pin;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;return 'x'+h;}}
const newSalt=()=>Math.random().toString(36).slice(2)+Date.now().toString(36);
async function bioAvail(){return bioGuard(async()=>{try{const r=await BiometricAuth.checkBiometry();return !!(r&&(r.isAvailable||r.deviceIsSecure));}catch{return false;}});}
async function bioPrompt(){return bioGuard(async()=>{try{await BiometricAuth.authenticate({reason:t('Unlock Bostan Orchard','فتح بستان'),cancelTitle:t('Cancel','إلغاء'),allowDeviceCredential:true,androidTitle:t('Bostan Orchard','بستان'),androidSubtitle:t('Use your fingerprint, face or phone lock','استخدم بصمتك أو وجهك أو قفل الهاتف')});return true;}catch{return false;}});}
const gLogo='<svg viewBox="0 0 48 48" width="22" height="22"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.5-4.1 7-10.2 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
function gateShell(inner){document.body.classList.add('gate-open');if(!gateEl){gateEl=document.createElement('div');gateEl.id='authGate';document.body.appendChild(gateEl);}gateEl.dir=state.language==='ar'?'rtl':'ltr';gateEl.innerHTML=`<div class="ag-in">${inner}</div>`;}
function gateClose(){document.body.classList.remove('gate-open');if(gateEl){gateEl.remove();gateEl=null;}authLocked=false;touchActive();try{updateBnav(pageKey());}catch{}}
const agAvatar=a=>a.photo?`<img class="ag-av" src="${esc(a.photo)}" alt="">`:`<i class="ag-av">${esc((a.name||'?').trim().charAt(0).toUpperCase()||'?')}</i>`;
function gateWelcome(){authLocked=true;
 gateShell(`${svcBrand()}<h2>${t('Welcome','أهلاً بك')}</h2><p class="ag-sub">${t('Sign in to protect your money and keep it synced.','سجّل الدخول لحماية أموالك ومزامنتها.')}</p><button class="ag-g" id="agG">${gLogo}<span>${t('Continue with Google','المتابعة بحساب Google')}</span></button><div class="ag-or"><span>${t('or','أو')}</span></div><button class="ag-b" id="agC">${t('Create account','إنشاء حساب')}</button><p class="ag-note">${t('Google sign-in also backs up your data to your Google Drive and restores it on a new phone.','تسجيل الدخول بـ Google ينسخ بياناتك إلى Google Drive ويستعيدها على هاتف جديد.')}</p>`);
 const g=gateEl.querySelector('#agG');
 g.onclick=async()=>{g.disabled=true;const ok=await connectGoogleDrive();g.disabled=false;if(!ok)return;const u=lastGoogleUser||{},a=AU();Object.assign(a,{setup:true,mode:'google',name:u.givenName||u.name||'',email:u.email||state.googleDriveEmail||'',photo:u.imageUrl||'',salt:'',pin:'',bio:false});if(!state.userName&&a.name)state.userName=a.name;save();if(await bioAvail())gateBioAsk();else afterAuth();};
 gateEl.querySelector('#agC').onclick=()=>gateCreate({});}
function afterAuth(){if(uiGet('onb',0)||(state.bills||[]).length||(state.history||[]).length||(state.spend.entries||[]).length){gateClose();return;}gateOnboard({});}
function gateOnboard(o){authLocked=true;
 const ar=state.language==='ar',ob=Object.assign({step:0,name:state.userName||(AU().name||''),use:{home:true,spend:true,vault:true,assets:true},mode:state.mode==='free'?'free':'salary',salary:state.salary&&state.salary!==10000?String(state.salary):'',cur:state.currency||'SAR'},o);
 const INFO=[['🏦',t('Set aside every month','ادّخر كل شهر'),t('Add your bills, installments, subscriptions and debts. The app tells you exactly how much to transfer to a separate account on payday, so the rest is safe to spend.','أضف فواتيرك وأقساطك واشتراكاتك وديونك. يخبرك التطبيق بالمبلغ الذي تحوّله إلى حساب منفصل يوم الراتب، والباقي آمن للصرف.')],
  ['🍃',t('Daily spending','المصروف اليومي'),t('Log what you spend each day in seconds. A little tree shows how much is left, with reports you can share as PDF or WhatsApp.','سجّل مصروفك اليومي في ثوانٍ. شجرة صغيرة توضح المتبقي، مع تقارير تشاركها PDF أو واتساب.')],
  ['🔐',t('Vault','الخزنة'),t('Keep your wallets, cash, gold and stocks in one place, with live gold prices for Saudi, Egypt, Kuwait and the world.','احتفظ بمحافظك ونقودك وذهبك وأسهمك في مكان واحد، مع أسعار الذهب لحظياً للسعودية ومصر والكويت والعالم.')],
  ['🏛',t('Assets','الأصول'),t('Track what you own and owe, such as property, cars and investments, and see your net worth grow.','تابع ما تملكه وما عليك، مثل العقارات والسيارات والاستثمارات، وشاهد صافي ثروتك ينمو.')]];
 const N=INFO.length+3,dots=()=>`<div class="ob-dots">${Array.from({length:N},(_,i)=>`<i class="${i===ob.step?'on':i<ob.step?'done':''}"></i>`).join('')}</div>`;
 const go=n=>{ob.step=n;gateOnboard(ob);};
 const fin=()=>{const nm=ob.name.trim();if(nm){state.userName=nm.slice(0,40);AU().name=AU().name||nm;}
  state.svcOff=['spend','vault','assets'].filter(k=>!ob.use[k]);
  state.mode=ob.mode==='free'?'free':'salary';if(ob.mode!=='free'){const v=num(ob.salary);if(v>0)state.salary=v;}
  state.currency=ob.cur;if(!ob.use.home&&ob.use.spend)state.startPage='spend';
  uiSet('onb',1);save();gateClose();render();window.scrollTo(0,0);};
 let body,next=t('Next','التالي');
 if(ob.step<INFO.length){const I=INFO[ob.step];body=`<div class="ob-hero">${I[0]}</div><h2>${I[1]}</h2><p class="ag-sub">${I[2]}</p>`;}
 else if(ob.step===INFO.length){body=`<div class="ob-hero">👤</div><h2>${t('What should we call you?','بماذا نناديك؟')}</h2><p class="ag-sub">${t('Your name appears in the greeting and in reports.','يظهر اسمك في التحية والتقارير.')}</p><label class="ag-l"><input id="obN" maxlength="40" autocomplete="off" value="${esc(ob.name)}" placeholder="${t('Your name','اسمك')}"></label>`;}
 else if(ob.step===INFO.length+1){const U=[['home','🏦',t('Set aside (monthly transfer)','الادخار والتحويل الشهري'),t('Bills, installments and savings','الفواتير والأقساط والادخار')],['spend','🍃',t('Daily expenses','المصروف اليومي'),t('Log and track each day','سجّل وتابع كل يوم')],['vault','🔐',t('Vault for wallets and gold','خزنة للمحافظ والذهب'),t('Cash, wallets, gold, stocks','نقد ومحافظ وذهب وأسهم')],['assets','🏛',t('Assets','الأصول'),t('Property, cars and investments','عقارات وسيارات واستثمارات')]];
  body=`<h2>${t('What will you use it for?','لأي غرض ستستخدمه؟')}</h2><p class="ag-sub">${t('Pick everything you need. You can change this later in Settings.','اختر كل ما تحتاجه. ويمكنك التغيير لاحقاً من الإعدادات.')}</p><div class="ob-opts">${U.map(u=>`<button type="button" class="ob-opt ${ob.use[u[0]]?'on':''}" data-use="${u[0]}"><i>${u[1]}</i><span><b>${u[2]}</b><small>${u[3]}</small></span><em>${ob.use[u[0]]?'✓':''}</em></button>`).join('')}</div><div class="ag-err" id="obE"></div>`;}
 else{next=t('Start','ابدأ');body=`<h2>${t('Do you have a salary?','هل لديك راتب؟')}</h2><p class="ag-sub">${t('This sets up your monthly plan.','هذا يجهّز خطتك الشهرية.')}</p><div class="ob-opts"><button type="button" class="ob-opt ${ob.mode==='salary'?'on':''}" data-mode="salary"><i>💵</i><span><b>${t('Yes, a fixed salary','نعم، راتب ثابت')}</b><small>${t('Same amount every month','مبلغ ثابت كل شهر')}</small></span><em>${ob.mode==='salary'?'✓':''}</em></button><button type="button" class="ob-opt ${ob.mode==='free'?'on':''}" data-mode="free"><i>🧑‍💼</i><span><b>${t('No, I work freelance','لا، عمل حر')}</b><small>${t('Income changes. Add each payment as it comes','الدخل يتغير. أضف كل دفعة عند وصولها')}</small></span><em>${ob.mode==='free'?'✓':''}</em></button></div>${ob.mode==='salary'?`<div class="ob-sal"><label class="ag-l">${t('Monthly salary','الراتب الشهري')}<input id="obS" type="text" inputmode="decimal" placeholder="0" value="${esc(ob.salary)}"></label><label class="ag-l">${t('Currency','العملة')}<select id="obC">${spCurList().map(x=>`<option ${x===ob.cur?'selected':''}>${x}</option>`).join('')}</select></label></div>`:`<div class="ob-sal"><label class="ag-l">${t('Currency','العملة')}<select id="obC">${spCurList().map(x=>`<option ${x===ob.cur?'selected':''}>${x}</option>`).join('')}</select></label></div>`}<div class="ag-err" id="obE"></div>`;}
 gateShell(`${dots()}${body}<button class="ag-b" id="obNext">${next}</button>${ob.step>0?`<button class="ag-link" id="obBack">${t('Back','رجوع')}</button>`:''}${ob.step<INFO.length?`<button class="ag-link" id="obSkip">${t('Skip intro','تخطي التعريف')}</button>`:''}`);
 const E=gateEl,sv=()=>{const n=E.querySelector('#obN');if(n)ob.name=n.value;const sl=E.querySelector('#obS');if(sl)ob.salary=sl.value;const c=E.querySelector('#obC');if(c)ob.cur=c.value;};
 const bk=E.querySelector('#obBack');if(bk)bk.onclick=()=>{sv();go(ob.step-1);};
 const sk=E.querySelector('#obSkip');if(sk)sk.onclick=()=>go(INFO.length);
 E.querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>{ob.use[b.dataset.use]=!ob.use[b.dataset.use];gateOnboard(ob);});
 E.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{sv();ob.mode=b.dataset.mode;gateOnboard(ob);});
 E.querySelector('#obNext').onclick=()=>{sv();
  if(ob.step===INFO.length&&!ob.name.trim()){ob.name=ob.name.trim();}
  if(ob.step===INFO.length+1&&!Object.values(ob.use).some(Boolean)){E.querySelector('#obE').textContent=t('Pick at least one.','اختر واحداً على الأقل.');return;}
  if(ob.step===N-1){if(ob.mode==='salary'&&!(num(ob.salary)>0)){E.querySelector('#obE').textContent=t('Enter your monthly salary, or choose freelance.','أدخل راتبك الشهري أو اختر العمل الحر.');return;}fin();return;}
  go(ob.step+1);};
}
async function gateBioAsk(){authLocked=true;
 gateShell(`<div class="ag-ic">👆</div><h2>${t('Unlock with fingerprint or face?','القفل ببصمة الإصبع أو الوجه؟')}</h2><p class="ag-sub">${t('Ask for it every time the app opens. Your phone lock works as a backup.','يُطلب في كل مرة يُفتح التطبيق. وقفل الهاتف يعمل كبديل.')}</p><button class="ag-b" id="agY">${t('Turn on','تفعيل')}</button><button class="ag-link" id="agN">${t('Not now','ليس الآن')}</button>`);
 gateEl.querySelector('#agY').onclick=async()=>{if(await bioPrompt()){AU().bio=true;save();afterAuth();}};
 gateEl.querySelector('#agN').onclick=()=>afterAuth();}
async function gateCreate(c){authLocked=true;const ok=await bioAvail();
 gateShell(`<div class="ag-ic">🌳</div><h2>${t('Create account','إنشاء حساب')}</h2><p class="ag-sub">${t('Your account is saved on this phone and protects the app with a PIN.','حسابك محفوظ على هذا الهاتف ويحمي التطبيق برمز سري.')}</p><label class="ag-l">${t('Your name','اسمك')}<input id="agN" maxlength="40" autocomplete="off" value="${esc(c.name||state.userName||'')}"></label>${ok?`<label class="ag-chk"><input type="checkbox" id="agB" ${c.bio===false?'':'checked'}><span>👆 ${t('Use fingerprint / face to unlock','استخدام البصمة / الوجه للفتح')}</span></label>`:''}<div class="ag-err" id="agE"></div><button class="ag-b" id="agNext">${t('Next','التالي')}</button><button class="ag-link" id="agBack">${t('Back','رجوع')}</button>`);
 gateEl.querySelector('#agBack').onclick=gateWelcome;
 gateEl.querySelector('#agNext').onclick=()=>{const name=gateEl.querySelector('#agN').value.trim(),bio=ok&&gateEl.querySelector('#agB').checked;if(!name){gateEl.querySelector('#agE').textContent=t('Please enter your name.','أدخل اسمك من فضلك.');return;}
  gatePin({title:t('Choose a PIN','اختر رمزًا سريًا'),sub:t('6 digits you will remember','6 أرقام تتذكرها'),onCancel:()=>gateCreate({name,bio}),onDone:async p1=>{gatePin({title:t('Confirm your PIN','أكّد الرمز السري'),sub:t('Enter the same PIN again','أدخل الرمز نفسه مرة أخرى'),onCancel:()=>gateCreate({name,bio}),onDone:async p2=>{if(p2!==p1)return t('PINs do not match','الرمزان غير متطابقين');
    let b=bio;if(b&&!(await bioPrompt()))b=false;const a=AU(),salt=newSalt();Object.assign(a,{setup:true,mode:'local',name,email:'',photo:'',salt,pin:await pinHash(p1,salt),bio:b});if(!state.userName)state.userName=name;save();afterAuth();return true;}});return true;}});};}
function gatePin(o){let v='';
 const pad=['1','2','3','4','5','6','7','8','9',o.bio?'bio':'','0','⌫'];
 gateShell(`${o.head||''}<h2>${o.title}</h2><p class="ag-sub">${o.sub||''}</p><div class="ag-dots" id="agD">${'<i></i>'.repeat(PIN_LEN)}</div><div class="ag-err" id="agE"></div><div class="ag-pad">${pad.map(k=>k==='bio'?`<button type="button" data-k="bio" class="ag-k bio">👆</button>`:k?`<button type="button" data-k="${k}" class="ag-k">${k}</button>`:'<span></span>').join('')}</div>${o.onCancel?`<button class="ag-link" id="agX">${t('Cancel','إلغاء')}</button>`:''}${o.extra||''}`);
 const dots=()=>{gateEl.querySelectorAll('#agD i').forEach((d,i)=>d.classList.toggle('on',i<v.length));},err=m=>{const e=gateEl&&gateEl.querySelector('#agE');if(e)e.textContent=m||'';};
 if(o.onCancel)gateEl.querySelector('#agX').onclick=o.onCancel;
 gateEl.querySelectorAll('.ag-k').forEach(b=>b.onclick=async()=>{const k=b.dataset.k;if(k==='bio'){if(o.onBio)o.onBio();return;}
  if(Date.now()<pinBlockUntil){err(t('Too many tries. Wait a moment.','محاولات كثيرة. انتظر قليلاً.'));return;}
  if(k==='⌫')v=v.slice(0,-1);else if(v.length<PIN_LEN)v+=k;dots();err('');
  if(v.length===PIN_LEN){const pin=v,r=await o.onDone(pin);if(r===true)return;v='';dots();err(typeof r==='string'?r:'');const d=gateEl&&gateEl.querySelector('#agD');if(d){d.classList.remove('shake');void d.offsetWidth;d.classList.add('shake');}}});}
async function showUnlock(){const a=AU();if(!gOn())return;authLocked=true;const ok=a.bio?await bioAvail():false;
 const doBio=async()=>{if(await bioPrompt())gateClose();};
 if(a.mode==='google'){if(!ok){gateClose();return;}
  gateShell(`${agAvatar(a)}<h2>${t('Welcome back','أهلاً بعودتك')}${a.name?`, ${esc(a.name)}`:''}</h2><p class="ag-sub">${esc(a.email||'')}</p><button class="ag-b" id="agU">👆 ${t('Unlock','فتح')}</button>`);
  gateEl.querySelector('#agU').onclick=doBio;setTimeout(doBio,700);return;}
 gatePin({head:agAvatar(a),title:`${t('Welcome back','أهلاً بعودتك')}${a.name?`, ${esc(a.name)}`:''}`,sub:t('Enter your PIN','أدخل الرمز السري'),bio:ok&&a.bio,onBio:doBio,
  onDone:async pin=>{if((await pinHash(pin,a.salt))===a.pin){pinFails=0;gateClose();return true;}
   pinFails++;if(pinFails>=5){pinFails=0;pinBlockUntil=Date.now()+30000;return t('Too many tries. Wait 30 seconds.','محاولات كثيرة. انتظر 30 ثانية.');}return t('Wrong PIN','الرمز غير صحيح');}});
 if(ok&&a.bio)setTimeout(doBio,700);}
function authVerify(){return new Promise(async res=>{const a=AU();
 if(a.mode==='local'){gatePin({title:t('Enter your PIN','أدخل الرمز السري'),sub:'',onCancel:()=>{gateClose();res(false);},onDone:async pin=>{if((await pinHash(pin,a.salt))===a.pin){gateClose();res(true);return true;}return t('Wrong PIN','الرمز غير صحيح');}});}
 else if(a.mode==='google'&&a.bio){res(await bioPrompt());}
 else res(true);});}
function changePin(){const a=AU();gatePin({title:t('Current PIN','الرمز الحالي'),sub:'',onCancel:gateClose,onDone:async old=>{if((await pinHash(old,a.salt))!==a.pin)return t('Wrong PIN','الرمز غير صحيح');
 gatePin({title:t('New PIN','الرمز الجديد'),sub:'',onCancel:gateClose,onDone:async p1=>{gatePin({title:t('Confirm new PIN','أكّد الرمز الجديد'),sub:'',onCancel:gateClose,onDone:async p2=>{if(p2!==p1)return t('PINs do not match','الرمزان غير متطابقين');const s=newSalt();a.salt=s;a.pin=await pinHash(p1,s);save();gateClose();render();return true;}});return true;}});return true;}});}
function acctPanel(){const a=AU();if(!a.setup)return '';
 return foldPanel('acct','🔐',t('Account & security','الحساب والأمان'),esc(a.name||a.email||''),`<div class="acct-card">${agAvatar(a)}<div><b>${esc(a.name||'—')}</b><small>${a.mode==='google'?'Google · ':t('On this phone · ','على هذا الهاتف · ')}${esc(a.email||'')}</small></div></div><div class="chips"><button type="button" class="chip ${a.bio?'on':''}" data-acct="bio">👆 ${t('Fingerprint / face unlock','القفل بالبصمة / الوجه')}: ${a.bio?t('On','يعمل'):t('Off','متوقف')}</button></div><div class="chips">${a.mode==='local'?`<button type="button" class="chip" data-acct="pin">🔢 ${t('Change PIN','تغيير الرمز')}</button>`:''}<button type="button" class="chip" data-acct="lock">🔒 ${t('Lock now','قفل الآن')}</button><button type="button" class="chip" data-acct="out">↩ ${t('Sign out','تسجيل الخروج')}</button></div><p class="hint">${a.mode==='google'?t('Your data is backed up to your Google Drive.','بياناتك محفوظة في Google Drive.'):t('Tip: connect Google Drive in Settings to back up your data.','نصيحة: اربط Google Drive من الإعدادات لنسخ بياناتك احتياطيًا.')}</p>`);}
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-acct]');if(!b)return;const k=b.dataset.acct,a=AU();
 if(k==='bio'){if(a.bio){a.bio=false;save();render();return;}if(!(await bioAvail())){alert(t('No fingerprint, face or phone lock is set up on this phone.','لا توجد بصمة أو وجه أو قفل مضبوط على هذا الهاتف.'));return;}if(await bioPrompt()){a.bio=true;save();render();}}
 else if(k==='pin')changePin();
 else if(k==='lock'){if(gOn())void showUnlock();else alert(t('Turn on fingerprint / face unlock first.','فعّل القفل بالبصمة / الوجه أولاً.'));}
 else if(k==='out'){if(!confirm(t('Sign out? Your data stays on this phone, but you will need to sign in again.','تسجيل الخروج؟ بياناتك تبقى على الهاتف لكنك ستحتاج لتسجيل الدخول مرة أخرى.')))return;if(!(await authVerify()))return;const was=a.mode;state.auth=undefined;AU();save();if(was==='google'){try{await disconnectGoogleDrive();}catch{}}gateWelcome();}});
function authBoot(){const a=AU();let crashed=false;try{crashed=localStorage.getItem(BIO_FLAG)==='1';localStorage.removeItem(BIO_FLAG);}catch{}
 if(crashed&&a.bio){a.bio=false;save();setTimeout(()=>{try{alert(t('The app closed while asking for your fingerprint, so fingerprint / face unlock was turned off. You can turn it on again in Settings.','أُغلق التطبيق أثناء طلب البصمة، لذلك تم إيقاف القفل بالبصمة / الوجه. يمكنك تفعيله من الإعدادات.'));}catch{}},900);}
 if(!a.setup)gateWelcome();else if(gOn()){if(Date.now()-lastActive()<AUTH_GRACE)touchActive();else void showUnlock();}}
try{CapApp.addListener('appStateChange',({isActive})=>{if(!isActive){if(!authLocked)touchActive();}else if(gOn()&&!authLocked&&Date.now()-lastActive()>AUTH_GRACE)void showUnlock();});}catch{}
setInterval(()=>{if(!authLocked&&gOn()&&document.visibilityState==='visible')touchActive();},30000);
authBoot();
render();
{const sp0=startPage();if(sp0==='spend')spendEnterNow();else if(sp0==='vault'){try{history.pushState({l:'v'},'')}catch{}vaultEnter();}else if(sp0==='assets'){try{history.pushState({l:'as'},'')}catch{}assetsEnter();}}
function handleDeepLink(url){try{const u=String(url||'');if(!/^bostan:\/\//i.test(u))return;const k=u.replace(/^bostan:\/\//i,'').replace(/[\/?#].*$/,'').toLowerCase();
 if(k==='add'){vaultOpen=false;assetsOpen=false;goAddExpense();}else if(k==='pay')goDue();else if(k==='vault'){if(vaultOpen)return;goService('vault');}}catch(e){console.error(e);}}
try{CapApp.addListener('appUrlOpen',e=>handleDeepLink(e&&e.url));CapApp.getLaunchUrl().then(r=>{if(r&&r.url)setTimeout(()=>handleDeepLink(r.url),500);}).catch(()=>{});}catch{}
void autoFx();
void syncMonthlyReminder(true).then(()=>syncQuoteReminder(false)).then(()=>syncDueReminders(true));
setTimeout(()=>{const f=uiGet('qnv',0)!==2;if(f)uiSet('qnv',2);void syncQuickNotif(true,f);},1500);
try{CapApp.addListener('appStateChange',({isActive})=>{if(isActive)setTimeout(()=>{void syncQuickNotif(false);},600);});}catch{}
try{if(Capacitor.isNativePlatform())LocalNotifications.addListener('localNotificationActionPerformed',ev=>{const a=ev&&ev.actionId,ty=ev&&ev.notification&&ev.notification.actionTypeId;if(a==='add'&&ty==='QUICK_ACTIONS')goAddChoice();else if(a==='add')goAddExpense();else if(a==='due')goDue();else if(a==='vault'){if(!vaultOpen)goService('vault');}});}catch{}
if(state.googleDriveConnected&&state.googleDriveClientId){void initializeGoogleAuth().then(()=>syncGoogleDrive(false)).catch(()=>{});}
function inAppBack(){
 if(authLocked){try{CapApp.exitApp()}catch{}return;}
 if(!(modalState||vaultOpen||assetsOpen||spendOpen||sectionOpen||settingsOpen||planOpen)){try{CapApp.exitApp()}catch{}return;}
 const was=[modalState,vaultOpen,assetsOpen,vSheetEl?1:0,spendOpen,spendView,!!spendSheet,sectionOpen,settingsOpen,planOpen].join('|');
 try{history.back()}catch{}
 setTimeout(()=>{if([modalState,vaultOpen,assetsOpen,vSheetEl?1:0,spendOpen,spendView,!!spendSheet,sectionOpen,settingsOpen,planOpen].join('|')!==was)return;
  if(modalState){closeModal();}else if(vSheetEl){closeVSheet();if(vaultOpen||assetsOpen)render();}else if(vaultOpen){vaultOpen=false;render();window.scrollTo(0,vaultScroll);}else if(assetsOpen){assetsOpen=false;render();window.scrollTo(0,assetsScroll);}else if(spendSheet){spendSheet=null;render();}else if(spendOpen&&spendView!=='main'){spendView='main';render();}else if(spendOpen){spendOpen=false;render();window.scrollTo(0,spendScroll);}else if(sectionOpen){sectionOpen=null;render();window.scrollTo(0,sectionScroll);}else if(settingsOpen){settingsOpen=false;render();window.scrollTo(0,settingsScroll);}else if(planOpen){planOpen=false;render();window.scrollTo(0,planScroll);}},250);
}
try{if(Capacitor.isNativePlatform())CapApp.addListener('backButton',()=>inAppBack());}catch{}
window.addEventListener('popstate',()=>{
 if(pendingPop){pendingPop=false;const f=afterPop;afterPop=[];f.forEach(g=>g());return;}
 if(vSheetEl){closeVSheet();if(vaultOpen||assetsOpen)render();return;}
 if(modalState){closeModal();return;}
 if(vaultOpen){vaultOpen=false;render();window.scrollTo(0,vaultScroll);return;}
 if(assetsOpen){assetsOpen=false;render();window.scrollTo(0,assetsScroll);return;}
 if(spendSheet){spendSheet=null;render();return;}
 if(spendOpen&&spendView!=='main'){spendView='main';render();return;}
 if(spendOpen){spendOpen=false;render();window.scrollTo(0,spendScroll);return;}
 if(sectionOpen){sectionOpen=null;render();window.scrollTo(0,sectionScroll);return;}
 if(settingsOpen){settingsOpen=false;render();window.scrollTo(0,settingsScroll);return;}
 if(planOpen){planOpen=false;render();window.scrollTo(0,planScroll);}
});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){void autoFx();void syncQuoteReminder(false);void syncDueReminders(false);if(state.googleDriveConnected)void syncGoogleDrive(false);}});
window.addEventListener('focus',()=>{if(state.googleDriveConnected)void syncGoogleDrive(false);});
window.addEventListener('online',()=>{if(state.googleDriveConnected)void syncGoogleDrive(false);});
