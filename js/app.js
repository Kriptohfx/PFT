/* PocketTrack - single-file logic for local-only finance tracker */
const STORAGE_KEY = 'pockettrack_tx_v1';
let state = { tx: [], editId: null };

// DOM refs
const balanceEl = document.getElementById('balance');
const incomeEl = document.getElementById('income');
const expenseEl = document.getElementById('expense');
const txList = document.getElementById('txList');
const emptyState = document.getElementById('emptyState');
const addBtn = document.getElementById('addBtn');
const txModal = document.getElementById('txModal');
const closeModal = document.getElementById('closeModal');
const txForm = document.getElementById('txForm');
const modalTitle = document.getElementById('modalTitle');
const deleteBtn = document.getElementById('deleteTx');
const search = document.getElementById('search');
const exportBtn = document.getElementById('exportBtn');
const importBtn = document.getElementById('importBtn');
const importFile = document.getElementById('importFile');
const clearBtn = document.getElementById('clearBtn');

let chart;

// Utilities
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);
const moneyFmt = n => `${n<0?'-':''}$${Math.abs(n).toFixed(2)}`;

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state.tx = raw ? JSON.parse(raw) : [];
  } catch(e){ state.tx = []; }
}
function save(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tx)); }

function calc() {
  let income = 0, expense = 0;
  state.tx.forEach(t=>{ if(t.type==='income') income += t.amount; else expense += t.amount; });
  const bal = income - expense;
  balanceEl.textContent = moneyFmt(bal);
  incomeEl.textContent = `+${income.toFixed(2)}`;
  expenseEl.textContent = `-${expense.toFixed(2)}`;
  return {income, expense, bal};
}

function renderList(filter=''){
  txList.innerHTML='';
  const items = state.tx.filter(t=> t.title.toLowerCase().includes(filter.toLowerCase()) || (t.category||'').toLowerCase().includes(filter.toLowerCase()));
  if(items.length===0){ emptyState.hidden=false; return; } else { emptyState.hidden=true; }
  items.slice().reverse().forEach(t=>{
    const li = document.createElement('li'); li.className='tx-item';
    const left = document.createElement('div'); left.className='tx-meta';
    left.innerHTML = `<div>
      <strong>${t.title}</strong>
      <div class="tx-cat">${t.category||'—'} · ${new Date(t.date).toLocaleDateString()}</div>
    </div>`;
    const right = document.createElement('div');
    right.innerHTML = `<div class="${t.type==='income'?'positive':'negative'}">${t.type==='income'?'+':'-'}$${t.amount.toFixed(2)}</div>`;
    li.appendChild(left); li.appendChild(right);
    li.addEventListener('click',()=> openEdit(t.id));
    txList.appendChild(li);
  });
}

function openAdd(){ state.editId=null; modalTitle.textContent='New Transaction'; deleteBtn.hidden=true; txForm.reset(); txModal.setAttribute('aria-hidden','false'); }
function openEdit(id){ const t = state.tx.find(x=>x.id===id); if(!t) return; state.editId=id; modalTitle.textContent='Edit Transaction'; deleteBtn.hidden=false; txForm.title.value=t.title; txForm.amount.value=t.amount; txForm.category.value=t.category||''; txForm.type.value = t.type; txModal.setAttribute('aria-hidden','false'); }
function close(){ txModal.setAttribute('aria-hidden','true'); }

function upsert(formData){
  const data = {
    id: state.editId || uid(),
    title: formData.title.trim(),
    amount: Math.abs(Number(formData.amount) || 0),
    type: formData.type,
    category: formData.category.trim(),
    date: Date.now()
  };
  if(state.editId){
    state.tx = state.tx.map(t=> t.id===state.editId ? {...t, ...data} : t);
  } else {
    state.tx.push(data);
  }
  save();
  refresh();
  close();
}

function removeCurrent(){ if(!state.editId) return; state.tx = state.tx.filter(t=> t.id!==state.editId); save(); refresh(); close(); }

function refresh(){ const s = calc(); renderList(search.value||''); renderChart(s.income, s.expense); }

// Chart
function renderChart(income, expense){
  const ctx = document.getElementById('summaryChart').getContext('2d');
  if(chart) chart.destroy();
  chart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels:['Income','Expenses'],
      datasets:[{data:[income, expense],backgroundColor:['#06b6d4','#ef4444'],hoverOffset:6}]
    },
    options:{plugins:{legend:{position:'bottom',labels:{color:'#cbd5e1'}}}}
  });
}

// Export / Import
function exportJSON(){ const data = JSON.stringify(state.tx, null, 2); const blob = new Blob([data],{type:'application/json'}); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href=url; a.download='pockettrack-data.json'; a.click(); URL.revokeObjectURL(url); }
function importJSON(file){ const reader = new FileReader(); reader.onload = e => { try{ const arr = JSON.parse(e.target.result); if(Array.isArray(arr)){ state.tx = arr; save(); refresh(); alert('Import successful'); } else alert('Invalid file'); } catch(e){ alert('Import failed'); } }; reader.readAsText(file); }

// Clear
function clearAll(){ if(!confirm('Clear all transactions? This cannot be undone.')) return; state.tx=[]; save(); refresh(); }

// Init
load(); document.addEventListener('DOMContentLoaded', ()=>{
  refresh();
  addBtn.addEventListener('click', openAdd);
  closeModal.addEventListener('click', close);
  txForm.addEventListener('submit', e=>{ e.preventDefault(); const fm = Object.fromEntries(new FormData(txForm).entries()); upsert(fm); });
  deleteBtn.addEventListener('click', removeCurrent);
  search.addEventListener('input', ()=> renderList(search.value));
  exportBtn.addEventListener('click', exportJSON);
  importBtn.addEventListener('click', ()=> importFile.click());
  importFile.addEventListener('change', e=> importJSON(e.target.files[0]));
  clearBtn.addEventListener('click', clearAll);
  // keyboard: escape to close
  document.addEventListener('keydown', e=>{ if(e.key==='Escape') close(); });
});

// Expose for debugging
window._pockettrack = {state, refresh};
