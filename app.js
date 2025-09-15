// Super Mukammal Ish Haqi App (localStorage bilan)
const LS = { DATA: 'super_wh_data_v1', SETTINGS: 'super_wh_settings_v1', PROFILE: 'super_wh_profile_v1' };
let state = { year:null, month:null, data:{}, settings:{dailySalary:60000,stdHours:8}, profile:{name:'',role:'',bonus:0} };

// UI elements
const monthLabel = id('monthLabel'), grid = id('calendarGrid');
const salaryInput = id('salaryInput'), stdHoursInput = id('stdHours'), saveSettingsBtn = id('saveSettings');
const prevBtn = id('prevMonth'), nextBtn = id('nextMonth');
const workedCountEl = id('workedCount'), totalMoneyEl = id('totalMoney'), totalHoursEl = id('totalHours');
const exportExcelBtn = id('exportExcel'), exportPDFBtn = id('exportPDF'), clearMonthBtn = id('clearMonth');
const themeBtn = id('themeBtn'), profileBtn = id('profileBtn'), profileModal = id('profileModal');
const profileName = id('profileName'), profileRole = id('profileRole'), profileBonus = id('profileBonus');
const saveProfileBtn = id('saveProfile'), closeProfileBtn = id('closeProfile');
const filterMode = id('filterMode'), monthBonus = id('monthBonus'), monthPenalty = id('monthPenalty');
const applyBonusBtn = id('applyBonus'), todayMarkBtn = id('todayMark'), notifyTestBtn = id('notifyTest');
const searchInput = id('searchInput'), searchResults = id('searchResults'), profileDisplay = id('profileDisplay');

let chart = null;

// Helpers
function id(a){ return document.getElementById(a); }
function saveAll(){ localStorage.setItem(LS.DATA, JSON.stringify(state.data)); localStorage.setItem(LS.SETTINGS, JSON.stringify(state.settings)); localStorage.setItem(LS.PROFILE, JSON.stringify(state.profile)); }
function loadAll(){ const d = localStorage.getItem(LS.DATA); const s = localStorage.getItem(LS.SETTINGS); const p = localStorage.getItem(LS.PROFILE); if(d) state.data = JSON.parse(d); if(s) state.settings = JSON.parse(s); if(p) state.profile = JSON.parse(p); }
function keyFor(y,m){ return `${y}-${m}`; }
function formatMoney(n){ return Number(n).toLocaleString(); }

// Init
function init(){
  loadAll();
  const now = new Date();
  state.year = now.getFullYear(); state.month = now.getMonth();
  salaryInput.value = state.settings.dailySalary; stdHoursInput.value = state.settings.stdHours;
  monthBonus.value = 0; monthPenalty.value = 0;
  render(); attachEvents(); updateProfileDisplay();
  requestNotificationPermission();
}

// Render calendar
function render(){
  monthLabel.innerText = new Date(state.year, state.month).toLocaleString('uz-UZ',{month:'long', year:'numeric'});
  grid.innerHTML = '';
  const firstDay = new Date(state.year, state.month, 1).getDay();
  const lastDate = new Date(state.year, state.month+1, 0).getDate();
  for(let i=0;i<firstDay;i++) grid.appendChild(document.createElement('div'));

  const key = keyFor(state.year, state.month);
  if(!state.data[key]) state.data[key] = { days:{}, bonus:0, penalty:0 };

  for(let d=1; d<=lastDate; d++){
    const cell = document.createElement('div'); cell.className = 'day'; cell.dataset.day = d;
    const meta = state.data[key].days[d];
    cell.innerHTML = `<div class="date">${d}</div>`;
    if(meta && meta.worked){
      cell.classList.add('worked');
      cell.innerHTML += `<div class="plus">+</div>`;
      cell.innerHTML += `<div class="hours">${meta.hours || state.settings.stdHours}h</div>`;
      if(meta.note) cell.innerHTML += `<div class="note">${meta.note}</div>`;
    }
    cell.addEventListener('click', ()=> openDayEditor(d, cell));
    grid.appendChild(cell);
  }
  saveAll(); updateSummary(); drawChart(); applyFilter();
}

// Day editor modal (simple prompt UI)
function openDayEditor(day, cell){
  const key = keyFor(state.year, state.month);
  const days = state.data[key].days;
  const meta = days[day] || { worked:false, hours: state.settings.stdHours, note:'' };
  const menu = 'Tanlang:\n1) Belgila/Yechar\n2) Soat kiriting\n3) Eslatma\n4) O'chirish\n(raqam kiriting)';
  const action = prompt(menu, '1');
  if(!action) return;
  if(action === '1'){
    meta.worked = !meta.worked;
    if(meta.worked) meta.hours = meta.hours || state.settings.stdHours;
  } else if(action === '2'){
    const h = prompt('Ishlagan soat:', meta.hours || state.settings.stdHours);
    if(h !== null){ meta.hours = Math.max(0, Number(h)); meta.worked = meta.hours>0; }
  } else if(action === '3'){
    const note = prompt('Eslatma:', meta.note || '');
    if(note !== null) meta.note = note;
  } else if(action === '4'){
    if(confirm('Haqiqatan ham o'chirmoqchimisiz?')) delete days[day];
  } else return;

  if(meta.worked) days[day] = meta; else delete days[day];
  state.data[key].days = days;
  saveAll(); render();
}

// Summary calculations
function updateSummary(){
  const key = keyFor(state.year, state.month); const monthData = state.data[key];
  let worked=0, hours=0, money=0;
  for(const [d,info] of Object.entries(monthData.days)){
    if(info.worked){
      worked++; const h = info.hours || state.settings.stdHours; hours += h;
      money += Math.round((h/state.settings.stdHours) * state.settings.dailySalary);
    }
  }
  // apply month-level bonus/penalty and profile bonus
  money += Number(monthData.bonus || 0) + Number(monthData.penalty || 0);
  money += Number(state.profile.bonus || 0);
  workedCountEl.innerText = worked; totalHoursEl.innerText = hours; totalMoneyEl.innerText = formatMoney(money);
}

// Chart
function drawChart(){
  const key = keyFor(state.year, state.month); const monthData = state.data[key] || { days:{} };
  const lastDate = new Date(state.year, state.month+1, 0).getDate();
  const labels = Array.from({length:lastDate}, (_,i)=>i+1);
  const data = labels.map(d=>{
    const info = monthData.days[d]; if(info && info.worked) return Math.round((info.hours||state.settings.stdHours)/state.settings.stdHours * state.settings.dailySalary); return 0;
  });
  const ctx = document.getElementById('incomeChart').getContext('2d');
  if(chart) chart.destroy();
  chart = new Chart(ctx, { type:'bar', data:{ labels, datasets:[{ label:'Kunlik daromad (so'm)', data, borderRadius:6 }] }, options:{ responsive:true, scales:{ y:{ beginAtZero:true } }, plugins:{ legend:{ display:false } } } });
}

// Exports
function exportExcel(){
  const key = keyFor(state.year, state.month); const monthData = state.data[key] || { days:{} };
  const rows = [['Kun','Ishlandi','Soatlar','Daromad (so'm)','Eslatma']];
  const lastDate = new Date(state.year, state.month+1, 0).getDate();
  for(let d=1; d<=lastDate; d++){
    const info = monthData.days[d]; const worked = info && info.worked ? 'Ha' : 'Yo'q'; const hours = info && info.hours ? info.hours : 0;
    const money = info && info.worked ? Math.round((hours/state.settings.stdHours)*state.settings.dailySalary) : 0; const note = info && info.note? info.note : '';
    rows.push([d, worked, hours, money, note]);
  }
  rows.push([]); rows.push(['Umumiy:', '', '', totalMoneyEl.innerText + ' so'm']);
  const ws = XLSX.utils.aoa_to_sheet(rows); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Hisobot');
  XLSX.writeFile(wb, `hisobot_${state.year}_${state.month+1}.xlsx`);
}

async function exportPDF(){
  const { jsPDF } = window.jspdf; const doc = new jsPDF();
  doc.setFontSize(14); doc.text(`Ish hisobot: ${new Date(state.year, state.month).toLocaleString('uz-UZ',{month:'long', year:'numeric'})}`, 14, 20);
  doc.setFontSize(11); doc.text(`Ishlangan kunlar: ${workedCountEl.innerText}`, 14, 32); doc.text(`Umumiy daromad: ${totalMoneyEl.innerText} so'm`, 14, 40);
  doc.save(`hisobot_${state.year}_${state.month+1}.pdf`);
}

// Filters and search
function applyFilter(){
  const mode = filterMode.value; document.querySelectorAll('.grid .day').forEach(cell=>{
    const d = cell.dataset.day; const key = keyFor(state.year, state.month); const meta = state.data[key].days[d];
    cell.style.display = 'block';
    if(mode === 'worked' && !(meta && meta.worked)) cell.style.display = 'none';
    if(mode === 'notworked' && (meta && meta.worked)) cell.style.display = 'none';
  });
}

function searchNotes(q){
  searchResults.innerHTML = '';
  if(!q) return;
  const key = keyFor(state.year, state.month); const md = state.data[key];
  for(const [d,info] of Object.entries(md.days)){
    if(info.note && info.note.toLowerCase().includes(q.toLowerCase())){
      const el = document.createElement('div'); el.className = 'search-item'; el.innerText = `Kun ${d}: ${info.note}`;
      searchResults.appendChild(el);
    }
  }
}

// Quick actions & notifications
function markToday(){
  const now = new Date(); const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  state.year = y; state.month = m;
  const key = keyFor(y,m); if(!state.data[key]) state.data[key] = { days:{}, bonus:0, penalty:0 };
  state.data[key].days[d] = { worked:true, hours: state.settings.stdHours, note: '' };
  saveAll(); render(); notify('Kun belgilandi', `Bugun (${d}-${m+1}) uchun ish belgilandi.`);
}

function notify(title, body){
  if("Notification" in window && Notification.permission === "granted"){
    new Notification(title, { body });
  } else {
    alert(body);
  }
}

function requestNotificationPermission(){
  if("Notification" in window && Notification.permission !== 'granted') Notification.requestPermission();
}

// Profile
function updateProfileDisplay(){
  profileDisplay.innerText = state.profile.name ? `${state.profile.name} — ${state.profile.role || ''}` : '';
}

// Events
function attachEvents(){
  saveSettingsBtn.addEventListener('click', ()=>{
    state.settings.dailySalary = Number(salaryInput.value) || state.settings.dailySalary;
    state.settings.stdHours = Math.max(1, Number(stdHoursInput.value) || state.settings.stdHours);
    saveAll(); updateSummary(); drawChart(); alert('Sozlamalar saqlandi');
  });
  prevBtn.addEventListener('click', ()=>{ state.month--; if(state.month<0){ state.month=11; state.year--; } render(); });
  nextBtn.addEventListener('click', ()=>{ state.month++; if(state.month>11){ state.month=0; state.year++; } render(); });

  exportExcelBtn.addEventListener('click', exportExcel);
  exportPDFBtn.addEventListener('click', exportPDF);
  clearMonthBtn.addEventListener('click', ()=>{ if(confirm('Oy ma'lumotlarini o'chirishni xohlaysizmi?')){ const k=keyFor(state.year,state.month); state.data[k]={days:{},bonus:0,penalty:0}; saveAll(); render(); } });

  themeBtn.addEventListener('click', ()=>{ document.documentElement.classList.toggle('dark'); if(document.documentElement.classList.contains('dark')){ document.documentElement.style.setProperty('--bg1','#0f172a'); document.documentElement.style.setProperty('--bg2','#001219'); } else { document.documentElement.style.setProperty('--bg1','#667eea'); document.documentElement.style.setProperty('--bg2','#764ba2'); } });

  profileBtn.addEventListener('click', ()=>{ profileModal.classList.remove('hidden'); profileName.value = state.profile.name || ''; profileRole.value = state.profile.role || ''; profileBonus.value = state.profile.bonus || 0; });
  closeProfileBtn.addEventListener('click', ()=> profileModal.classList.add('hidden'));
  saveProfileBtn.addEventListener('click', ()=>{ state.profile.name = profileName.value; state.profile.role = profileRole.value; state.profile.bonus = Number(profileBonus.value) || 0; saveAll(); updateProfileDisplay(); profileModal.classList.add('hidden'); alert('Profil saqlandi'); });

  filterMode.addEventListener('change', applyFilter);
  applyBonusBtn.addEventListener('click', ()=>{ const k=keyFor(state.year,state.month); state.data[k].bonus = Number(monthBonus.value)||0; state.data[k].penalty = Number(monthPenalty.value)||0; saveAll(); updateSummary(); alert('Bonus/Jarima qo'llandi'); });
  todayMarkBtn.addEventListener('click', markToday);
  notifyTestBtn.addEventListener('click', ()=> notify('Test eslatma','Bu test eslatma.')); 
  searchInput.addEventListener('input', ()=> searchNotes(searchInput.value));
}

// Init app
init();
