// Responsive frontend app.js with font controls + Replit-friendly behavior
(function(){
  // DOM
  const langBtn = document.getElementById('langBtn');
  const themeBtn = document.getElementById('themeBtn');
  const cloudToggle = document.getElementById('cloudToggle');
  const saveLocalToggle = document.getElementById('saveLocalToggle');
  const keywordsInput = document.getElementById('keywordsInput');
  const glossaryInput = document.getElementById('glossaryInput');
  const saveSettingsBtn = document.getElementById('saveSettings');
  const resetAllBtn = document.getElementById('resetAll');
  const numKeywords = document.getElementById('numKeywords');
  const promptType = document.getElementById('promptType');
  const durationMinutes = document.getElementById('durationMinutes');
  const targetWords = document.getElementById('targetWords');
  const ruleDisablePaste = document.getElementById('ruleDisablePaste');
  const ruleDisableCopy = document.getElementById('ruleDisableCopy');
  const ruleDisableRightClick = document.getElementById('ruleDisableRightClick');

  const keywordListDiv = document.getElementById('keywordList');
  const studentEssay = document.getElementById('studentEssay');
  const wordCountSpan = document.getElementById('wordCount');
  const checkButton = document.getElementById('checkButton');
  const endBtn = document.getElementById('endBtn');
  const timerBox = document.getElementById('timerBox');
  const timeProgress = document.getElementById('timeProgress');
  const finalReport = document.getElementById('finalReport');
  const sampleAnswerBox = document.getElementById('sampleAnswerBox');

  const askAI = document.getElementById('askAI');
  const aiBox = document.getElementById('aiBox');
  const aiSend = document.getElementById('aiSend');
  const aiQuestion = document.getElementById('aiQuestion');
  const aiResponse = document.getElementById('aiResponse');

  const glossModal = document.getElementById('glossaryModal');
  const glossTitle = document.getElementById('glossTitle');
  const glossBody = document.getElementById('glossBody');
  const closeModal = document.getElementById('closeModal');

  const fontInc = document.getElementById('fontInc');
  const fontDec = document.getElementById('fontDec');
  const fontReset = document.getElementById('fontReset');

  // State
  let glossary = {};
  let currentTask = null;
  let startTimestamp = null;
  let timer = null;
  const PENDING_KEY = 'pending_submissions_v1';
  const GLOSSARY_KEY = 'writing_glossary_v1';
  const TASK_KEY = 'writing_task_v1';

  // translations minimal
  const translations = {
    ar:{ title:"مُختبر الكتابة — الكلمات المفتاحية", saved:"تم توليد المهمة", noTask:"لا توجد مهمة. اطلب من المدرّس توليد مهمة." },
    en:{ title:"Writing Lab — Keywords", saved:"Task generated", noTask:"No task. Ask the teacher to generate a task." }
  };
  let currentLang = 'ar';
  function applyLang(){
    document.getElementById('title').textContent = translations[currentLang].title;
    document.getElementById('taskText').textContent = translations[currentLang].noTask;
  }

  // font controls
  function setBaseFontSize(px){
    document.documentElement.style.setProperty('--base-font', px + 'px');
    localStorage.setItem('baseFont', px);
  }
  fontInc.addEventListener('click', ()=> {
    const cur = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--base-font')) || 16;
    setBaseFontSize(Math.min(22, cur + 1));
  });
  fontDec.addEventListener('click', ()=> {
    const cur = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--base-font')) || 16;
    setBaseFontSize(Math.max(12, cur - 1));
  });
  fontReset.addEventListener('click', ()=> setBaseFontSize(16));
  // load saved font
  const savedFont = localStorage.getItem('baseFont');
  if(savedFont) setBaseFontSize(Number(savedFont));

  // theme toggle
  themeBtn.addEventListener('click', ()=>{
    const current = document.body.getAttribute('data-theme') || 'light';
    const next = current === 'light' ? 'dark' : 'light';
    document.body.setAttribute('data-theme', next);
  });

  // parse glossary textarea
  function parseGlossaryTextarea(){
    glossary = {};
    const raw = glossaryInput.value.split('\n').map(s=>s.trim()).filter(Boolean);
    raw.forEach(line=>{
      const parts = line.split(':').map(p=>p.trim());
      if(parts.length >= 2){
        const key = parts[0].toLowerCase();
        const ar = parts[1];
        const syn = parts[2] ? parts[2].split(',').map(x=>x.trim()).filter(Boolean) : [];
        glossary[key] = {ar, syn};
      }
    });
    localStorage.setItem(GLOSSARY_KEY, JSON.stringify(glossary));
  }
  function loadGlossaryLocal(){
    const raw = localStorage.getItem(GLOSSARY_KEY);
    if(raw) {
      try{ glossary = JSON.parse(raw); const lines = Object.entries(glossary).map(([k,v])=> `${k}:${v.ar}:${(v.syn||[]).join(',')}` ); glossaryInput.value = lines.join('\n'); }catch(e){}
    }
  }
  loadGlossaryLocal();

  // keywords helpers
  function textToKeywords(text){ return text.split(',').map(s=>s.trim()).filter(Boolean); }
  function pickRandom(arr, n){ if(n === 'all') return arr.slice(); n = Number(n); if(isNaN(n)||n>=arr.length) return arr.slice(); const copy = arr.slice(); const out=[]; while(out.length<n && copy.length){ const idx = Math.floor(Math.random()*copy.length); out.push(copy.splice(idx,1)[0]); } return out; }

  function renderTask(){
    if(!currentTask){ document.getElementById('taskText').textContent = translations[currentLang].noTask; keywordListDiv.innerHTML = ''; return; }
    document.getElementById('taskText').textContent = `${currentLang==='ar'?'اكتب':'Write'} ${currentTask.type} ${currentLang==='ar'?'تتضمن الكلمات':'including the keywords'}`;
    keywordListDiv.innerHTML = '';
    currentTask.keywords.forEach(k=>{
      const div = document.createElement('div');
      div.className = 'keywordCard';
      div.textContent = k;
      div.title = currentLang==='ar' ? 'اضغط لمعرفة المعنى — مرر لعرض التلميح' : 'Click to see meaning';
      div.addEventListener('click', ()=> openGlossaryFor(k));
      keywordListDiv.appendChild(div);
    });
  }

  function generateTask(){
    parseGlossaryTextarea();
    const all = textToKeywords(keywordsInput.value);
    if(all.length === 0){ alert(currentLang==='ar'?'أدخل كلمات أولاً':'Please enter keywords first'); return; }
    const picked = pickRandom(all, numKeywords.value);
    currentTask = { id: Date.now().toString(), type: promptType.value, keywords: picked, targetWords: targetWords.value || '-', durationMinutes: Math.max(1, Number(durationMinutes.value||30)), startTime: Date.now() };
    localStorage.setItem(TASK_KEY, JSON.stringify(currentTask));
    renderTask();
    startTimer(currentTask.durationMinutes);
    alert(currentLang==='ar'?translations.ar.saved:translations.en.saved);
  }

  // glossary modal
  function openGlossaryFor(k){
    const key = k.toLowerCase();
    const g = glossary[key];
    if(g){
      glossTitle.textContent = k;
      glossBody.innerHTML = `<strong>${currentLang==='ar'?'المعنى':'Meaning'}:</strong> ${g.ar || '-'}<br/><strong>${currentLang==='ar'?'أشباه':'Synonyms'}:</strong> ${(g.syn||[]).join(', ') || '-'}`;
      glossModal.style.display = 'flex';
      return;
    }
    // fallback: call server dictionary endpoint
    fetch(`/api/dict?word=${encodeURIComponent(k)}`).then(r=>r.json()).then(resp=>{
      if(resp && resp.found){
        glossTitle.textContent = k;
        glossBody.innerHTML = `<strong>Meaning:</strong> ${resp.meaning || '-'}<br/><strong>Source:</strong> ${resp.source || 'external'}`;
      } else {
        glossTitle.textContent = k;
        glossBody.textContent = currentLang==='ar'?'لا يوجد معنى مسجل.':'No meaning found.';
      }
      glossModal.style.display = 'flex';
    }).catch(()=>{ glossTitle.textContent = k; glossBody.textContent = currentLang==='ar'?'لا يوجد معنى مسجل.':'No meaning found.'; glossModal.style.display = 'flex'; });
  }
  if(closeModal) closeModal.addEventListener('click', ()=> glossModal.style.display = 'none');

  // timer
  function startTimer(minutes){
    clearInterval(timer);
    const total = minutes*60;
    let remaining = total;
    updateTimerDisplay(remaining, total);
    timer = setInterval(()=>{
      remaining--;
      if(remaining < 0){ clearInterval(timer); endExam(true); return; }
      updateTimerDisplay(remaining, total);
    }, 1000);
  }
  function updateTimerDisplay(remaining, total){
    const mm = Math.floor(remaining/60);
    const ss = remaining % 60;
    timerBox.textContent = `${mm}:${('0'+ss).slice(-2)}`;
    const pct = Math.max(0, Math.min(100, Math.round((remaining/total)*100)));
    timeProgress.style.width = pct + '%';
  }

  // count words & check
  function countWords(s){ return s.trim().split(/\s+/).filter(Boolean).length; }
  studentEssay.addEventListener('input', ()=> wordCountSpan.textContent = (currentLang==='ar'?'عدد الكلمات: ':'Word count: ') + countWords(studentEssay.value));

  function checkKeywordsInText(){
    if(!currentTask){ alert(currentLang==='ar'?'لا توجد مهمة':'No task loaded'); return; }
    const textLower = studentEssay.value.toLowerCase();
    const present = currentTask.keywords.filter(k=> textLower.includes(k.toLowerCase()));
    const missed = currentTask.keywords.filter(k=> !textLower.includes(k.toLowerCase()));
    const score = Math.round((present.length/currentTask.keywords.length)*100);
    alert((currentLang==='ar'?'مذكورة: ':'Present: ') + (present.join('، ')||'-') + '\n' + (currentLang==='ar'?'مفقودة: ':'Missing: ') + (missed.join('، ')||'-') + '\n' + (currentLang==='ar'?'درجة إدراج الكلمات: ':'Keywords score: ') + score + '%');
  }

  // AI helper (calls backend proxy)
  askAI.addEventListener('click', ()=> aiBox.style.display = aiBox.style.display === 'none' ? 'block' : 'none');
  aiSend.addEventListener('click', async ()=>{
    const q = aiQuestion.value.trim();
    if(!q) return;
    aiResponse.textContent = currentLang==='ar'?'جاري الطلب...':'Requesting...';
    try {
      const res = await fetch('/api/ai', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ prompt: q, lang: currentLang }) });
      const data = await res.json();
      aiResponse.textContent = data?.reply || (currentLang==='ar'?'لا يوجد رد':'No reply');
    } catch(e){
      aiResponse.textContent = currentLang==='ar'?'خطأ في الاتصال بالمساعد.':'AI connection error.';
    }
  });

  // save submission local / pending queue
  function uuidv4(){ return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==='x'?r:(r&0x3|0x8)).toString(16);}); }
  async function saveSubmissionLocal(score, durationSec){
    const saveLocally = saveLocalToggle?.checked ?? true;
    const entry = { id: uuidv4(), task: currentTask, text: studentEssay.value, score, durationSec, createdAt: new Date().toISOString(), attempts:0 };
    if(saveLocally){
      const key = 'writing_submissions_v1';
      const list = JSON.parse(localStorage.getItem(key) || '[]');
      list.unshift(entry);
      localStorage.setItem(key, JSON.stringify(list));
    }
    // if cloud requested but no firebase configured, queue
    if(cloudToggle?.checked){
      const pending = JSON.parse(localStorage.getItem(PENDING_KEY) || '[]');
      pending.push(entry);
      localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
      // try sync if server available
      trySyncPending();
    }
  }

  async function trySyncPending(){
    // calls server endpoint /api/submit - simple attempt strategy
    const pending = JSON.parse(localStorage.getItem(PENDING_KEY) || '[]');
    if(!pending.length) return;
    for(const item of pending.slice()){
      try {
        const res = await fetch('/api/submit', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(item) });
        if(res.ok){
          // remove item
          const arr = JSON.parse(localStorage.getItem(PENDING_KEY) || '[]').filter(p=>p.id !== item.id);
          localStorage.setItem(PENDING_KEY, JSON.stringify(arr));
        } else {
          item.attempts = (item.attempts||0)+1;
        }
      } catch(e){
        item.attempts = (item.attempts||0)+1;
      }
      if(item.attempts >= 5){
        console.warn('Giving up on', item.id);
      } else {
        await new Promise(r=>setTimeout(r, 500));
      }
    }
  }
  window.addEventListener('online', trySyncPending);

  // calc & end
  function calcScoreAuto(){
    if(!currentTask) return 0;
    const used = currentTask.keywords.filter(k=> studentEssay.value.toLowerCase().includes(k.toLowerCase())).length;
    return Math.round((used/currentTask.keywords.length)*100);
  }
  function endExam(auto=false){
    clearInterval(timer);
    studentEssay.disabled = true;
    const durationSec = Math.round((Date.now() - (currentTask?.startTime || Date.now()))/1000);
    const score = calcScoreAuto();
    finalReport.style.display = 'block';
    finalReport.innerHTML = `<h3>${auto ? (currentLang==='ar'?'انتهى الوقت':'Time is up') : (currentLang==='ar'?'تم الانتهاء':'Finished')}</h3>
      <p>${currentLang==='ar'?'الدرجة':'Score'}: <b>${score}%</b></p>
      <p>${currentLang==='ar'?'الوقت المستغرق':'Time taken'}: ${durationSec} ${currentLang==='ar'?'ثانية':'s'}</p>
      <p>${currentLang==='ar'?'عدد الكلمات':'Word count'}: ${countWords(studentEssay.value)}</p>`;
    showSampleAnswer();
    saveSubmissionLocal(score, durationSec);
  }

  function showSampleAnswer(){
    if(!currentTask) return;
    sampleAnswerBox.style.display = 'block';
    sampleAnswerBox.innerHTML = `<h4>${currentLang==='ar'?'نموذج إجابة':'Sample answer'}</h4><p>${currentLang==='ar'?'هذا مثال يَستخدم':'This sample uses'} ${currentTask.keywords.join('، ')} ${currentLang==='ar'?'لإظهار طريقة الربط.':'to illustrate linking.'}</p>`;
  }

  // rules behavior
  studentEssay.onpaste = (e)=>{ if(ruleDisablePaste.checked){ e.preventDefault(); alert(currentLang==='ar'?'لصق ممنوع':'Pasting blocked'); } };
  studentEssay.oncopy = (e)=>{ if(ruleDisableCopy.checked){ e.preventDefault(); alert(currentLang==='ar'?'نسخ ممنوع':'Copying blocked'); } };
  document.oncontextmenu = (e)=>{ if(ruleDisableRightClick.checked){ e.preventDefault(); alert(currentLang==='ar'?'زر الفأرة معطل':'Right click disabled'); return false; } return true; };

  // events
  saveSettingsBtn.addEventListener('click', generateTask);
  resetAllBtn.addEventListener('click', ()=>{ if(confirm(currentLang==='ar'?'إعادة ضبط؟':'Reset?')){ localStorage.clear(); location.reload(); }});
  checkButton.addEventListener('click', checkKeywordsInText);
  endBtn.addEventListener('click', ()=> endExam(false));
  glossaryInput.addEventListener('blur', parseGlossaryTextarea);

  // load saved task if any
  try { const t = JSON.parse(localStorage.getItem(TASK_KEY)); if(t){ currentTask = t; renderTask(); startTimer(t.durationMinutes); } } catch(e){}
  applyLang();
})();
