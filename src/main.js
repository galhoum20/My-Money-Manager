import './style.css';

const KEY = 'my-money-manager-v2';
const oldKey = 'my-money-manager-v1';
const todayISO = () => new Date().toISOString().slice(0,10);
const addMonths = (iso, months) => { const d = new Date(`${iso}T12:00:00`); const day=d.getDate(); d.setDate(1); d.setMonth(d.getMonth()+months); const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate(); d.setDate(Math.min(day,last)); return d.toISOString().slice(0,10); };
const defaults = {
  salary: 10000, currency: 'SAR',
  bills: [], installments: [],
  emergencyMonthly: 0, emergencyYearly: 0,
  extraMonthly: 0, extraYearly: 0,
  balances: { bills:0, installments:0, emergency:0, extra:0 },
  history: [], nextId:1
};
function migrate(raw={}) {
  const s={...structuredClone(defaults),...raw};
  s.balances={...defaults.balances,...(raw.balances||{})};
  s.bills=(raw.bills||[]).map(b=>({id:b.id??Date.now()+Math.random(),name:b.name||'Bill',amount:Number(b.amount)||0,frequencyMonths:Number(b.frequencyMonths)||12,nextDueDate:b.nextDueDate||todayISO(),balance:Number(b.balance)||0,lastReserveMonth:b.lastReserveMonth||'',payments:Array.isArray(b.payments)?b.payments:[]}));
  s.installments=(raw.installments||[]).map(x=>({...x,months:Math.max(0,Math.floor(Number(x.months)||0)),amount:Number(x.amount)||0}));
  s.nextId=Math.max(Number(s.nextId)||1,...s.bills.map(x=>Number(x.id)+1),...s.installments.map(x=>Number(x.id)+1));
  return s;
}
function load(){
  try { const current=localStorage.getItem(KEY); if(current) return migrate(JSON.parse(current)); const old=localStorage.getItem(oldKey); if(old){const s=migrate(JSON.parse(old));saveState(s);return s;} return migrate(); }
  catch { return migrate(); }
}
let state=load();
function saveState(s){localStorage.setItem(KEY,JSON.stringify(s));}
function save(){saveState(state);}
const num=v=>Math.max(0,Number(v)||0);
const money=n=>`${Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})} ${state.currency}`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const monthsUntilDue=iso=>Math.max(1,Math.ceil((new Date(`${iso}T12:00:00`)-new Date(`${todayISO()}T12:00:00`))/(1000*60*60*24*30.4375)));
const billReserve=b=>{const months=Math.max(1,monthsUntilDue(b.nextDueDate)-(b.lastReserveMonth===new Date().toISOString().slice(0,7)?1:0));return Math.max(0,num(b.amount)-num(b.balance))/months;};
const billMonthly=()=>state.bills.reduce((a,b)=>a+billReserve(b),0);
const installmentMonthly=()=>state.installments.reduce((a,b)=>a+(num(b.months)>0?num(b.amount):0),0);
const emergencyMonthly=()=>num(state.emergencyMonthly)+num(state.emergencyYearly)/12;
const extraMonthly=()=>num(state.extraMonthly)+num(state.extraYearly)/12;
const totalTransfer=()=>billMonthly()+installmentMonthly()+emergencyMonthly()+extraMonthly();
const spendable=()=>num(state.salary)-totalTransfer();
const frequencyLabel=n=>n===1?'Every month':n===3?'Every 3 months':n===6?'Every 6 months':n===12?'Once yearly':`Every ${n} months`;
function render(){
 const total=totalTransfer();
 document.querySelector('#app').innerHTML=`
 <header class="top"><div class="brand"><div class="logo">₿</div><div><h1>My Money Manager</h1><p>Plan your salary. Protect your money.</p></div></div><select id="currency" aria-label="Currency"><option ${state.currency==='SAR'?'selected':''}>SAR</option><option ${state.currency==='OMR'?'selected':''}>OMR</option><option ${state.currency==='EGP'?'selected':''}>EGP</option><option ${state.currency==='USD'?'selected':''}>USD</option></select></header>
 <main>
  <section class="hero"><div class="eyebrow">YOUR ONE MONTHLY TRANSFER</div><div class="hero-amount">${money(total)}</div><p>Transfer this amount to your separate account every payday.</p><div class="hero-actions"><button class="primary" id="recordTransfer">✓ Record this month's transfer</button><button class="ghost" id="editSalary">Edit salary</button></div></section>
  <section class="summary-grid"><article class="metric"><span>Monthly salary</span><strong>${money(state.salary)}</strong><small>Income</small></article><article class="metric"><span>Available to spend</span><strong class="${spendable()<0?'negative':'positive'}">${money(spendable())}</strong><small>After all allocations</small></article></section>
  ${spendable()<0?'<div class="warning">Your planned allocations are higher than your salary. Reduce savings or commitments.</div>':''}
  <section class="panel"><div class="section-head"><div><h2>Monthly transfer breakdown</h2><p>Everything is combined into the single transfer above.</p></div></div>
   ${line('Bills reserve',billMonthly(),'Bills')}${line('Installments',installmentMonthly(),'Installments')}${line('Emergency fund',emergencyMonthly(),'Emergency')}${line('Extra savings',extraMonthly(),'Extra')}
   <div class="total-line"><span>Total to transfer</span><strong>${money(total)}</strong></div>
  </section>
  <section class="panel"><div class="section-head"><div><h2>1. Monthly salary</h2><p>Your take-home salary after deductions.</p></div></div><label>Monthly salary (${state.currency})<input id="salary" type="number" min="0" step="0.01" value="${state.salary}"></label></section>
  <section class="panel"><div class="section-head"><div><h2>2. Bills & payment schedule</h2><p>Add the amount due each time and how often it is paid. Existing bill-fund money reduces the amount you need to reserve.</p></div><button class="add" id="addBill">＋ Add bill</button></div>
   <div id="billList">${state.bills.map(b=>billCard(b)).join('')||'<p class="empty">No bills added yet.</p>'}</div>
  </section>
  <section class="panel"><div class="section-head"><div><h2>3. Monthly installments</h2><p>Enter the monthly payment and remaining months. Completed installments stop being included.</p></div><button class="add" id="addInstallment">＋ Add installment</button></div>
   <div id="installmentList">${state.installments.map(b=>`<div class="entry" data-id="${b.id}" data-type="installment"><div class="entry-title"><input class="name" aria-label="Installment name" value="${esc(b.name)}"><button class="remove" data-remove="installment" data-id="${b.id}" aria-label="Remove installment">×</button></div><div class="two"><label>Monthly payment (${state.currency})<input class="amount" type="number" min="0" value="${b.amount}"></label><label>Months remaining<input class="months" type="number" min="0" step="1" value="${b.months}"></label></div><div class="hint">Remaining commitment: <b>${money(num(b.amount)*num(b.months))}</b> ${num(b.months)===0?'<span class="done">Completed</span>':''}</div></div>`).join('')||'<p class="empty">No installments added yet.</p>'}</div>
  </section>
  <section class="panel"><div class="section-head"><div><h2>4. Emergency savings</h2><p>Build a safety fund for unexpected expenses.</p></div></div><div class="two"><label>Save every month (${state.currency})<input id="emergencyMonthly" type="number" min="0" value="${state.emergencyMonthly}"></label><label>Yearly savings contribution (${state.currency})<input id="emergencyYearly" type="number" min="0" value="${state.emergencyYearly}"></label></div><div class="hint">Emergency fund monthly allocation: <b>${money(emergencyMonthly())}</b></div></section>
  <section class="panel"><div class="section-head"><div><h2>5. Extra savings goals</h2><p>For travel, a car, a home or any personal goal.</p></div></div><div class="two"><label>Save every month (${state.currency})<input id="extraMonthly" type="number" min="0" value="${state.extraMonthly}"></label><label>Yearly savings contribution (${state.currency})<input id="extraYearly" type="number" min="0" value="${state.extraYearly}"></label></div><div class="hint">Extra savings monthly allocation: <b>${money(extraMonthly())}</b></div></section>
  <section class="panel"><div class="section-head"><div><h2>6. Separate fund balances</h2><p>Update these balances to match your real account. These are tracking figures, not live bank balances.</p></div></div>
   ${balanceDisplay('Bills fund',state.balances.bills)}${balanceInput('Installments fund','installments')}${balanceInput('Emergency fund','emergency')}${balanceInput('Extra savings','extra')}
   <div class="total-line"><span>Total tracked balance</span><strong>${money(Object.values(state.balances).reduce((a,b)=>a+num(b),0))}</strong></div>
  </section>
  <section class="panel"><div class="section-head"><div><h2>7. Transfer history</h2><p>Keep a simple record of the monthly transfers you confirm.</p></div></div>${state.history.length?`<div class="history">${state.history.slice().reverse().map(h=>`<div class="history-row"><span>${esc(h.date)}<small>${h.type==='bill-payment'?`Bill payment: ${esc(h.name)}`:'Recorded monthly transfer'}</small></span><b>${money(h.total)}</b></div>`).join('')}</div>`:'<p class="empty">No transfers recorded yet.</p>'}</section>
  <section class="panel"><div class="section-head"><div><h2>8. Backup & restore</h2><p>Export a backup file or restore your saved data on another phone.</p></div></div><div class="hero-actions"><button class="add" id="exportData">↓ Export backup</button><button class="add" id="importButton">↑ Import backup</button><input id="importFile" type="file" accept="application/json,.json" hidden></div></section>
  <section class="footer-actions"><button class="primary wide" id="recordTransfer2">✓ Record this month's transfer</button><button class="danger-outline" id="reset">Reset all app data</button><p>Your information is saved locally on this device. No bank connection or automatic transfer is made.</p></section>
 </main>`;
 bind();
}
function billCard(b){
 const freq=Number(b.frequencyMonths)||12, remaining=Math.max(0,num(b.amount)-num(b.balance)), dueMonths=monthsUntilDue(b.nextDueDate);
 return `<div class="entry" data-id="${b.id}" data-type="bill">
  <div class="entry-title"><input class="name" aria-label="Bill name" value="${esc(b.name)}"><button class="remove" data-remove="bill" data-id="${b.id}" aria-label="Remove bill">×</button></div>
  <label>Amount due each payment (${state.currency})<input class="amount" type="number" min="0" step="0.01" value="${b.amount}"></label>
  <div class="two"><label>Payment frequency<select class="frequency"><option value="1" ${freq===1?'selected':''}>Every month</option><option value="3" ${freq===3?'selected':''}>Every 3 months</option><option value="6" ${freq===6?'selected':''}>Every 6 months</option><option value="12" ${freq===12?'selected':''}>Once yearly</option><option value="custom" ${![1,3,6,12].includes(freq)?'selected':''}>Custom</option></select></label><label class="custom-wrap" style="${[1,3,6,12].includes(freq)?'display:none':''}">Custom months<input class="custom-frequency" type="number" min="1" step="1" value="${freq}"></label></div>
  <label>Next payment due date<input class="due-date" type="date" value="${esc(b.nextDueDate)}"></label>
  <label>Already saved for this bill (${state.currency})<input class="bill-balance" type="number" min="0" step="0.01" value="${b.balance}"></label>
  <div class="hint">${frequencyLabel(freq)} · Monthly reserve now: <b>${money(remaining/dueMonths)}</b> · Bill-fund balance: <b>${money(b.balance)}</b></div>
  <div class="payment-action"><div><strong>Next payment</strong><small>Due ${esc(b.nextDueDate)} · ${money(b.amount)}</small></div><button class="paid-button" data-paid="${b.id}">✓ Mark as paid</button></div>
  ${b.payments.length?`<details class="payment-history"><summary>Payment history (${b.payments.length})</summary>${b.payments.slice().reverse().map(p=>`<div class="history-row"><span>Paid ${esc(p.date)}</span><b>${money(p.amount)}</b></div>`).join('')}</details>`:''}
 </div>`;
}
function line(label,value,kind){return `<div class="breakdown-row"><span><i class="dot ${kind.toLowerCase()}"></i>${label}</span><b>${money(value)}</b></div>`;}
function balanceInput(label,key){return `<label class="balance-row">${label} (${state.currency})<input type="number" min="0" data-balance="${key}" value="${state.balances[key]}"></label>`;}
function balanceDisplay(label,value){return `<div class="balance-row"><span>${label} (${state.currency})</span><strong>${money(value)}</strong></div>`;}
function bind(){
 document.querySelector('#currency').onchange=e=>{state.currency=e.target.value;save();render()};
 document.querySelector('#salary').onchange=e=>{state.salary=num(e.target.value);save();render()};
 document.querySelector('#editSalary').onclick=()=>{document.querySelector('#salary').focus();document.querySelector('#salary').scrollIntoView({behavior:'smooth',block:'center'})};
 ['emergencyMonthly','emergencyYearly','extraMonthly','extraYearly'].forEach(id=>document.querySelector('#'+id).onchange=e=>{state[id]=num(e.target.value);save();render()});
 document.querySelector('#addBill').onclick=()=>{state.bills.push({id:state.nextId++,name:'New bill',amount:0,frequencyMonths:12,nextDueDate:addMonths(todayISO(),12),balance:0,lastReserveMonth:'',payments:[]});save();render()};
 document.querySelector('#addInstallment').onclick=()=>{state.installments.push({id:state.nextId++,name:'New installment',amount:0,months:1});save();render()};
 document.querySelectorAll('.entry[data-type="bill"]').forEach(el=>{
  const id=Number(el.dataset.id),item=state.bills.find(x=>x.id===id); if(!item)return;
  el.querySelector('.name').onchange=e=>{item.name=e.target.value;save();render()};
  el.querySelector('.amount').onchange=e=>{item.amount=num(e.target.value);save();render()};
  el.querySelector('.due-date').onchange=e=>{item.nextDueDate=e.target.value||todayISO();item.lastReserveMonth='';save();render()};
  el.querySelector('.bill-balance').onchange=e=>{item.balance=num(e.target.value);state.balances.bills=state.bills.reduce((a,x)=>a+num(x.balance),0);save();render()};
  const freq=el.querySelector('.frequency'),custom=el.querySelector('.custom-wrap');
  freq.onchange=e=>{if(e.target.value==='custom'){custom.style.display='block';el.querySelector('.custom-frequency').focus();}else{item.frequencyMonths=Number(e.target.value);save();render()}};
  el.querySelector('.custom-frequency').onchange=e=>{item.frequencyMonths=Math.max(1,Math.floor(num(e.target.value))||1);save();render()};
  el.querySelector('[data-paid]').onclick=()=>markBillPaid(item);
 });
 document.querySelectorAll('.entry[data-type="installment"]').forEach(el=>{const id=Number(el.dataset.id),item=state.installments.find(x=>x.id===id);if(!item)return;el.querySelector('.name').onchange=e=>{item.name=e.target.value;save();render()};el.querySelector('.amount').onchange=e=>{item.amount=num(e.target.value);save();render()};el.querySelector('.months').onchange=e=>{item.months=Math.floor(num(e.target.value));save();render()}});
 document.querySelectorAll('[data-remove]').forEach(btn=>btn.onclick=()=>{const key=btn.dataset.remove==='bill'?'bills':'installments';if(key==='bills'){const removed=state.bills.find(x=>x.id===Number(btn.dataset.id));state.balances.bills=Math.max(0,num(state.balances.bills)-num(removed?.balance));}state[key]=state[key].filter(x=>x.id!==Number(btn.dataset.id));save();render()});
 document.querySelectorAll('[data-balance]').forEach(el=>el.onchange=e=>{state.balances[e.target.dataset.balance]=num(e.target.value);save();render()});
 ['recordTransfer','recordTransfer2'].forEach(id=>document.querySelector('#'+id).onclick=record);
 document.querySelector('#exportData').onclick=exportBackup;
 document.querySelector('#importButton').onclick=()=>document.querySelector('#importFile').click();
 document.querySelector('#importFile').onchange=importBackup;
 document.querySelector('#reset').onclick=()=>{if(confirm('Delete all saved bills, goals, balances and transfer history from this device?')){state=migrate();save();render()}};
}
function markBillPaid(b){
 if(!confirm(`Mark ${b.name} (${money(b.amount)}) as paid? This will advance its next due date.`))return;
 b.balance=Math.max(0,num(b.balance)-num(b.amount));
 state.balances.bills=Math.max(0,num(state.balances.bills)-num(b.amount));
 b.lastReserveMonth='';
 b.payments.push({date:todayISO(),amount:num(b.amount)});
 b.nextDueDate=addMonths(b.nextDueDate||todayISO(),Number(b.frequencyMonths)||12);
 state.history.push({date:new Date().toLocaleDateString(),type:'bill-payment',name:b.name,total:num(b.amount)});
 save();render();
}
function record(){
 const monthKey=new Date().toISOString().slice(0,7);
 if(state.history.some(h=>h.monthKey===monthKey)){alert('A monthly transfer has already been recorded for this calendar month.');return;}
 if(spendable()<0){alert('Your allocations exceed your salary. Adjust them before recording a transfer.');return;}
 const allocation={bills:billMonthly(),installments:installmentMonthly(),emergency:emergencyMonthly(),extra:extraMonthly()};
 state.bills.forEach(b=>{b.balance=num(b.balance)+billReserve(b);b.lastReserveMonth=monthKey;});
 state.balances.bills+=allocation.bills;state.balances.installments+=allocation.installments;state.balances.emergency+=allocation.emergency;state.balances.extra+=allocation.extra;
 state.history.push({date:new Date().toLocaleDateString(),monthKey,total:totalTransfer(),allocation});
 state.installments=state.installments.map(x=>({...x,months:Math.max(0,Math.floor(num(x.months))-1)}));
 save();render();alert('Transfer recorded. Fund balances updated and installment durations reduced by one month.');
}
function exportBackup(){const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`my-money-manager-backup-${todayISO()}.json`;a.click();URL.revokeObjectURL(url);}
function importBackup(e){const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const imported=migrate(JSON.parse(reader.result));if(!confirm('Replace the current app data with this backup?'))return;state=imported;save();render();alert('Backup restored successfully.');}catch{alert('This backup file is not valid.');}};reader.readAsText(file);e.target.value='';}
render();
