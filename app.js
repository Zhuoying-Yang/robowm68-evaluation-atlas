const state = {
  videos: [],
  summary: null,
  filtered: [],
  page: 1,
  pageSize: 12,
  filters: { model: 'all', task: 'all', outcome: 'all', execution: 'all', error: 'all', search: '', sort: 'id' }
};

const MODEL_STYLE = {
  'LVP': { color: 'var(--cyan)', soft: 'var(--cyan-soft)', className: 'lvp' },
  'Cosmos2.5': { color: 'var(--purple)', soft: 'var(--purple-soft)', className: 'cosmos25' },
  'Cosmos3 seed101': { color: 'var(--orange)', soft: 'var(--orange-soft)', className: 'cosmos3' }
};

const ERROR_LABELS = {
  incomplete_task: 'Incomplete task',
  wrong_goal: 'Wrong goal',
  no_contact_motion: 'No-contact motion',
  lost_wrong_contact: 'Lost / wrong contact',
  sticking: 'Sticking',
  robot_deformation: 'Robot deformation',
  object_deformation: 'Object deformation',
  object_duplication_disappear: 'Duplication / disappear',
  spatial_inconsistency: 'Spatial inconsistency',
  penetration_robot_object: 'Penetration R–O',
  penetration_robot_environment: 'Penetration R–E',
  penetration_object_environment: 'Penetration O–E'
};

const METRIC_GUIDE = [
  {
    title: 'Human annotation', range: '0–1', direction: 'higher', directionText: 'Higher = fewer observed errors',
    text: 'Standardized per-video labels using the LVP-style scoring rule. Each category score is 1 minus the fraction of observed binary error subtypes.',
    bullets: ['Task: incomplete task, wrong goal', 'Contact: no-contact motion, lost/wrong contact, sticking', 'Geometry: deformation, duplication/disappearance, spatial inconsistency', 'Penetration: robot–object, robot–environment, object–environment']
  },
  {
    title: 'RoboWM', range: 'task checks', direction: 'higher', directionText: 'Pass / success = better',
    text: 'Task-level execution checks for the RoboWM68 prompts, including overall success and task-specific stages such as contact, pick, placement, drawer insertion, and closing.',
    bullets: ['Overall success', 'Contact and pick checks when applicable', 'Trash / drawer placement checks', 'Close-drawer / place checks when applicable']
  },
  {
    title: 'PAI', range: '0–1', direction: 'higher', directionText: 'Higher = better',
    text: 'Perceptual and appearance-oriented video quality signals. The site keeps each dimension separate instead of averaging them into one number.',
    bullets: ['Background consistency', 'Imaging quality', 'Motion smoothness', 'Subject consistency']
  },
  {
    title: 'PDI', range: 'score + grade', direction: 'lower', directionText: 'Lower PDI score = better',
    text: 'Geometry and projective-consistency evaluation. Grades A/B/C/F and detailed components are displayed alongside the final score.',
    bullets: ['Scale component (1/Z law)', 'Trajectory component (H–X)', 'Rigidity ε', 'Viewpoint consistency and rigidity audit']
  },
  {
    title: 'RBench', range: 'mixed raw scales', direction: 'higher', directionText: 'Higher = better except motion amplitude',
    text: 'RBench metrics are shown on their native scales, so the site does not hide scale differences behind a single aggregate score.',
    bullets: ['Physical plausibility: 1–5', 'Task adherence: 1–5', 'Robot stability: 1–15', 'Motion smoothness: 0–1', 'Motion amplitude: magnitude only; no simple better/worse direction']
  },
  {
    title: 'VideoCon-Physics', range: '0–1', direction: 'higher', directionText: 'Higher = better',
    text: 'Physical-consistency score from the saved VideoCon evaluator output. Cosmos 3 seed101 has no VideoCon values in the supplied result table.',
    bullets: ['Shown as raw 0–1 value', 'Kept separate from RBench physical plausibility', 'Missing values are explicitly marked instead of imputed']
  }
];

const fmt = (v, digits = 2) => (v === null || v === undefined || Number.isNaN(v)) ? '—' : Number(v).toFixed(digits);
const pct = (v, digits = 0) => (v === null || v === undefined || Number.isNaN(v)) ? '—' : `${(Number(v) * 100).toFixed(digits)}%`;
const esc = (value) => String(value ?? '').replace(/[&<>'"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[ch]));

function outcomeClass(outcome) {
  if (outcome === 'Success') return 'success';
  if (outcome === 'Partial success') return 'partial';
  if (outcome === 'Failure') return 'failure';
  return 'missing';
}

async function init() {
  try {
    const [videosRes, summaryRes] = await Promise.all([fetch('data/videos.json'), fetch('data/summary.json')]);
    if (!videosRes.ok || !summaryRes.ok) throw new Error('Could not load site data');
    state.videos = await videosRes.json();
    state.summary = await summaryRes.json();
    state.filtered = [...state.videos];
    bindNavigation();
    bindTheme();
    setupFilters();
    renderOverview();
    renderMetricGuide();
    applyFilters();
    document.getElementById('dataset-pill').textContent = `${state.summary.total_videos} RoboWM68 cases`;
  } catch (err) {
    document.body.innerHTML = `<div style="padding:40px;font-family:system-ui"><h1>Site data could not be loaded.</h1><p>${esc(err.message)}</p><p>Run the site through a local web server instead of opening index.html directly. For example: <code>python3 -m http.server 8000</code></p></div>`;
  }
}

function bindNavigation() {
  const buttons = document.querySelectorAll('.nav-tab');
  const switchView = (name) => {
    buttons.forEach(b => b.classList.toggle('is-active', b.dataset.view === name));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('is-active', v.id === `view-${name}`));
    history.replaceState(null, '', `#${name}`);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };
  buttons.forEach(b => b.addEventListener('click', () => switchView(b.dataset.view)));
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => switchView(b.dataset.go)));
  const hash = location.hash.replace('#','');
  if (['overview','explorer','metrics'].includes(hash)) switchView(hash);
}

function bindTheme() {
  const btn = document.getElementById('theme-toggle');
  const saved = localStorage.getItem('r68-theme');
  if (saved) document.documentElement.dataset.theme = saved;
  btn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('r68-theme', next);
  });
}

function setupFilters() {
  const taskSelect = document.getElementById('task-filter');
  [...new Set(state.videos.map(v => v.task).filter(Boolean))].sort().forEach(task => {
    const o = document.createElement('option'); o.value = task; o.textContent = task; taskSelect.appendChild(o);
  });
  const errSelect = document.getElementById('error-filter');
  Object.entries(ERROR_LABELS).forEach(([key,label]) => {
    const o = document.createElement('option'); o.value = key; o.textContent = label; errSelect.appendChild(o);
  });

  document.querySelectorAll('#model-filter button').forEach(btn => btn.addEventListener('click', () => {
    document.querySelectorAll('#model-filter button').forEach(b => b.classList.remove('is-active'));
    btn.classList.add('is-active'); state.filters.model = btn.dataset.model; state.page = 1; applyFilters();
  }));
  document.getElementById('task-filter').addEventListener('change', e => {state.filters.task=e.target.value; state.page=1; applyFilters();});
  document.getElementById('outcome-filter').addEventListener('change', e => {state.filters.outcome=e.target.value; state.page=1; applyFilters();});
  document.getElementById('execution-filter').addEventListener('change', e => {state.filters.execution=e.target.value; state.page=1; applyFilters();});
  document.getElementById('error-filter').addEventListener('change', e => {state.filters.error=e.target.value; state.page=1; applyFilters();});
  document.getElementById('sort-filter').addEventListener('change', e => {state.filters.sort=e.target.value; state.page=1; applyFilters();});
  let timer;
  document.getElementById('search-input').addEventListener('input', e => {
    clearTimeout(timer); timer=setTimeout(()=>{state.filters.search=e.target.value.trim().toLowerCase(); state.page=1; applyFilters();},130);
  });
  document.getElementById('reset-filters').addEventListener('click', resetFilters);
  const dialog = document.getElementById('detail-dialog');
  document.getElementById('dialog-close').addEventListener('click', ()=>dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
}

function resetFilters() {
  state.filters = { model:'all', task:'all', outcome:'all', execution:'all', error:'all', search:'', sort:'id' };
  state.page=1;
  document.querySelectorAll('#model-filter button').forEach(b=>b.classList.toggle('is-active', b.dataset.model==='all'));
  document.getElementById('task-filter').value='all';
  document.getElementById('outcome-filter').value='all';
  document.getElementById('execution-filter').value='all';
  document.getElementById('error-filter').value='all';
  document.getElementById('sort-filter').value='id';
  document.getElementById('search-input').value='';
  applyFilters();
}

function renderOverview() {
  const models = Object.entries(state.summary.models);
  document.getElementById('hero-summary').innerHTML = `
    <div class="hero-stat"><small>Total videos</small><strong>${state.summary.total_videos}</strong><p>68 LVP · 61 Cosmos 2.5 · 68 Cosmos 3 seed101</p></div>
    <div class="hero-stat"><small>Evaluation sources</small><strong>6</strong><p>Human + RoboWM + PAI + PDI + RBench + VideoCon</p></div>
    <div class="hero-stat wide"><small>Dataset coverage</small><strong>RoboWM68 prompts</strong><div class="model-dots"><i class="lvp"></i><i class="cosmos25"></i><i class="cosmos3"></i></div><p>All displayed comparisons use the common RoboWM68 task set; Cosmos 2.5 contains 61 available generations.</p></div>`;

  document.getElementById('model-grid').innerHTML = models.map(([key,m]) => {
    const style=MODEL_STYLE[key];
    return `<article class="model-card" style="--model-color:${style.color};--model-soft:${style.soft}">
      <div class="model-card-header"><div><div class="model-name">${esc(m.label)}</div><div class="model-count">${m.videos} videos</div></div><span class="model-chip">RoboWM68</span></div>
      <div class="score-group">
        ${scoreBar('Human task',m.human.task)}
        ${scoreBar('Human contact',m.human.contact)}
        ${scoreBar('Human geometry',m.human.geometry)}
        ${scoreBar('Human penetration',m.human.penetration)}
      </div>
      <div class="model-kpis">
        <div class="mini-kpi"><small>RoboWM success</small><strong>${m.robowm.success_rate==null?'—':pct(m.robowm.success_rate)}</strong></div>
        <div class="mini-kpi"><small>PDI mean ↓</small><strong>${fmt(m.pdi.score,3)}</strong></div>
        <div class="mini-kpi"><small>RBench physical</small><strong>${fmt(m.rbench.physical,2)} / 5</strong></div>
      </div>
      <div class="model-note">Full RoboWM, PAI, PDI, RBench and VideoCon subscores are listed below · ${m.human.incomplete_annotations ? `${m.human.incomplete_annotations} incomplete human row` : 'human annotation complete'}</div>
    </article>`;
  }).join('');

  const headers = ['Model','Human Task','Human Contact','Human Geometry','RoboWM Success','PAI Subject','PDI ↓','RBench Physical','RBench Task','Robot Stability','VideoCon'];
  document.getElementById('comparison-table').innerHTML = `<thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${models.map(([key,m])=>`<tr>
    <td><strong>${esc(m.label)}</strong><span class="metric-sub">${m.videos} videos</span></td>
    <td><span class="metric-value">${fmt(m.human.task,3)}</span></td>
    <td><span class="metric-value">${fmt(m.human.contact,3)}</span></td>
    <td><span class="metric-value">${fmt(m.human.geometry,3)}</span></td>
    <td><span class="metric-value">${m.robowm.success_rate==null?'—':pct(m.robowm.success_rate,1)}</span></td>
    <td><span class="metric-value">${fmt(m.pai.subject_consistency,3)}</span></td>
    <td><span class="metric-value">${fmt(m.pdi.score,3)}</span><span class="metric-sub">lower better</span></td>
    <td><span class="metric-value">${fmt(m.rbench.physical,2)}</span><span class="metric-sub">/ 5</span></td>
    <td><span class="metric-value">${fmt(m.rbench.task_adherence,2)}</span><span class="metric-sub">/ 5</span></td>
    <td><span class="metric-value">${fmt(m.rbench.robot_stability,2)}</span><span class="metric-sub">/ 15</span></td>
    <td><span class="metric-value">${fmt(m.rbench.videocon_physics,3)}</span></td>
  </tr>`).join('')}</tbody>`;

  renderBenchmarkBreakdown(models);

  const shownErrors=['incomplete_task','wrong_goal','lost_wrong_contact','robot_deformation','object_deformation','spatial_inconsistency','penetration_object_environment'];
  document.getElementById('error-grid').innerHTML = models.map(([key,m])=>{
    const style=MODEL_STYLE[key];
    return `<article class="panel error-card" style="--model-color:${style.color}"><h3>${esc(m.label)}</h3>${shownErrors.map(k=>{
      const val=m.human.error_prevalence[k];
      return `<div class="error-item"><span>${ERROR_LABELS[k]}</span><div class="error-bar"><i style="width:${Math.min(100,val*100)}%"></i></div><strong>${pct(val)}</strong></div>`;
    }).join('')}</article>`;
  }).join('');
}

function renderBenchmarkBreakdown(models) {
  const stage = (m,k) => m.robowm?.components?.[k]?.pass_rate;
  const available = (m,k) => m.robowm?.components?.[k]?.available ?? 0;
  const specs = [
    {
      title: 'Human annotation', note: '0–1 · higher = fewer observed errors',
      columns: [
        ['Task', m=>fmt(m.human.task,3)], ['Contact', m=>fmt(m.human.contact,3)],
        ['Geometry', m=>fmt(m.human.geometry,3)], ['Penetration', m=>fmt(m.human.penetration,3)]
      ]
    },
    {
      title: 'RoboWM', note: 'pass rates · stage denominator = applicable cases only',
      columns: [
        ['Overall success', m=>m.robowm.success_rate==null?'—':pct(m.robowm.success_rate,1)],
        ['Contact', m=>stage(m,'contact')==null?'—':`${pct(stage(m,'contact'),1)} (${available(m,'contact')})`],
        ['Pick', m=>stage(m,'pick')==null?'—':`${pct(stage(m,'pick'),1)} (${available(m,'pick')})`],
        ['In trash', m=>stage(m,'in_trash')==null?'—':`${pct(stage(m,'in_trash'),1)} (${available(m,'in_trash')})`],
        ['Above drawer', m=>stage(m,'above_drawer')==null?'—':`${pct(stage(m,'above_drawer'),1)} (${available(m,'above_drawer')})`],
        ['In drawer', m=>stage(m,'in_drawer')==null?'—':`${pct(stage(m,'in_drawer'),1)} (${available(m,'in_drawer')})`],
        ['Close drawer', m=>stage(m,'close_drawer')==null?'—':`${pct(stage(m,'close_drawer'),1)} (${available(m,'close_drawer')})`],
        ['Place', m=>stage(m,'place')==null?'—':`${pct(stage(m,'place'),1)} (${available(m,'place')})`]
      ]
    },
    {
      title: 'PAI', note: '0–1 · higher = better',
      columns: [
        ['Background consistency', m=>fmt(m.pai.background_consistency,3)],
        ['Imaging quality', m=>fmt(m.pai.imaging_quality,3)],
        ['Motion smoothness', m=>fmt(m.pai.motion_smoothness,3)],
        ['Subject consistency', m=>fmt(m.pai.subject_consistency,3)]
      ]
    },
    {
      title: 'PDI', note: 'raw components · final PDI score is lower = better',
      columns: [
        ['Final PDI ↓', m=>fmt(m.pdi.score,4)],
        ['Scale (1/Z)', m=>fmt(m.pdi.scale_component,4)],
        ['Trajectory (H–X)', m=>fmt(m.pdi.trajectory_component,4)],
        ['Rigidity ε', m=>fmt(m.pdi.epsilon_rigidity,4)],
        ['View consistency', m=>fmt(m.pdi.vp_component,4)],
        ['RA ground RMSE', m=>fmt(m.pdi.ra_ground_rmse,4)],
        ['RA scale jump', m=>fmt(m.pdi.ra_scale_jump,4)],
        ['RA reproj err', m=>fmt(m.pdi.ra_reproj_err,4)],
        ['RA math pass', m=>m.pdi.ra_math_pass_rate==null?'—':pct(m.pdi.ra_math_pass_rate,1)],
        ['RA overall pass', m=>m.pdi.ra_pass_rate==null?'—':pct(m.pdi.ra_pass_rate,1)]
      ]
    },
    {
      title: 'RBench + VideoCon-Physics', note: 'native scales; motion amplitude is magnitude, not a quality score',
      columns: [
        ['Physical plausibility /5', m=>fmt(m.rbench.physical,3)],
        ['Task adherence /5', m=>fmt(m.rbench.task_adherence,3)],
        ['Robot stability /15', m=>fmt(m.rbench.robot_stability,3)],
        ['Motion amplitude', m=>fmt(m.rbench.motion_amplitude,4)],
        ['Motion smoothness', m=>fmt(m.rbench.motion_smoothness,4)],
        ['VideoCon physics', m=>fmt(m.rbench.videocon_physics,4)]
      ]
    }
  ];
  const container=document.getElementById('benchmark-breakdown');
  if(!container) return;
  container.innerHTML=specs.map(spec=>`<article class="panel benchmark-panel">
    <div class="benchmark-panel-head"><div><h3>${esc(spec.title)}</h3><p>${esc(spec.note)}</p></div><span>${spec.columns.length} subscores</span></div>
    <div class="table-scroll"><table class="comparison-table benchmark-table"><thead><tr><th>Model</th>${spec.columns.map(([label])=>`<th>${esc(label)}</th>`).join('')}</tr></thead><tbody>${models.map(([,m])=>`<tr><td><strong>${esc(m.label)}</strong><span class="metric-sub">${m.videos} videos</span></td>${spec.columns.map(([,fn])=>`<td><span class="metric-value">${fn(m)}</span></td>`).join('')}</tr>`).join('')}</tbody></table></div>
  </article>`).join('');
}

function scoreBar(label, value) {
  const width = value == null ? 0 : Math.max(0,Math.min(100,value*100));
  return `<div class="score-row"><div class="score-label"><span>${label}</span><strong>${fmt(value,3)}</strong></div><div class="score-track"><i style="width:${width}%"></i></div></div>`;
}

function renderMetricGuide() {
  document.getElementById('metric-guide-grid').innerHTML = METRIC_GUIDE.map(m=>`<article class="panel metric-card">
    <div class="metric-card-header"><h3>${esc(m.title)}</h3><span class="range-pill">${esc(m.range)}</span></div>
    <p>${esc(m.text)}</p><ul>${m.bullets.map(b=>`<li>${esc(b)}</li>`).join('')}</ul>
    <div class="direction ${m.direction}">${esc(m.directionText)}</div>
  </article>`).join('');
  const groups = [
    ['Task',['Incomplete task','Wrong goal']],
    ['Contact',['No-contact motion','Lost / wrong contact','Sticking']],
    ['Geometry',['Robot deformation','Object deformation','Object duplication/disappearance','Spatial inconsistency']],
    ['Penetration',['Robot–object','Robot–environment','Object–environment']]
  ];
  document.getElementById('taxonomy-grid').innerHTML=groups.map(([title,items])=>`<div class="taxonomy-group"><h4>${title}</h4><div>${items.map(i=>`• ${i}`).join('<br>')}</div></div>`).join('');
}

function applyFilters() {
  let arr = state.videos.filter(v => {
    if (state.filters.model !== 'all' && v.dataset !== state.filters.model) return false;
    if (state.filters.task !== 'all' && v.task !== state.filters.task) return false;
    if (state.filters.outcome !== 'all') {
      if (state.filters.outcome === 'missing' && v.human.outcome) return false;
      if (state.filters.outcome !== 'missing' && v.human.outcome !== state.filters.outcome) return false;
    }
    if (state.filters.execution !== 'all' && v.human.affects_execution !== state.filters.execution) return false;
    if (state.filters.error !== 'all' && v.human.errors[state.filters.error] !== true) return false;
    if (state.filters.search) {
      const hay=[v.display_id,v.task,v.generation_prompt,v.human.description,v.model].join(' ').toLowerCase();
      if (!hay.includes(state.filters.search)) return false;
    }
    return true;
  });
  const val=(o,path)=>path.split('.').reduce((x,k)=>x?.[k],o);
  const missingLast=(a,b,fn)=>{const av=fn(a),bv=fn(b); if(av==null&&bv==null)return 0;if(av==null)return 1;if(bv==null)return -1;return av-bv;};
  switch (state.filters.sort) {
    case 'human-task-asc': arr.sort((a,b)=>missingLast(a,b,x=>val(x,'human.scores.task'))); break;
    case 'human-geometry-asc': arr.sort((a,b)=>missingLast(a,b,x=>val(x,'human.scores.geometry'))); break;
    case 'pdi-desc': arr.sort((a,b)=>missingLast(b,a,x=>val(x,'pdi.score'))); break;
    case 'rbench-physical-asc': arr.sort((a,b)=>missingLast(a,b,x=>val(x,'rbench.physical'))); break;
    default: arr.sort((a,b)=> a.dataset.localeCompare(b.dataset) || a.index-b.index);
  }
  state.filtered=arr;
  const maxPage=Math.max(1,Math.ceil(arr.length/state.pageSize));
  state.page=Math.min(state.page,maxPage);
  renderExplorer();
}

function renderExplorer() {
  const start=(state.page-1)*state.pageSize;
  const pageItems=state.filtered.slice(start,start+state.pageSize);
  const grid=document.getElementById('video-grid');
  document.getElementById('results-caption').textContent=`${state.filtered.length} matching videos · showing ${state.filtered.length?start+1:0}–${Math.min(start+state.pageSize,state.filtered.length)}`;
  if (!pageItems.length) {
    grid.innerHTML='<div class="empty-state"><strong>No matching videos.</strong><br><span>Try resetting one or more filters.</span></div>';
  } else {
    grid.innerHTML=pageItems.map(videoCard).join('');
    grid.querySelectorAll('.video-card').forEach(card => card.addEventListener('click', e => {
      if (e.target.closest('video')) return;
      openDetail(card.dataset.key);
    }));
    grid.querySelectorAll('video').forEach(v => v.addEventListener('error', () => v.closest('.video-frame').classList.add('has-error')));
  }
  renderPagination();
}

function videoCard(v) {
  const errors=Object.entries(v.human.errors).filter(([,hit])=>hit===true).map(([k])=>ERROR_LABELS[k]);
  const robowm = v.robowm?.success;
  const pdi = v.pdi?.score;
  const physical = v.rbench?.physical;
  const pai = v.pai?.subject_consistency;
  return `<article class="video-card" data-key="${esc(v.key)}">
    <div class="video-frame">
      <span class="card-model">${esc(v.model)}</span>
      <video src="${esc(v.video_url)}" muted loop playsinline preload="metadata" controls></video>
      <div class="video-missing"><div><strong>Video file not found</strong><br><span>Run scripts/copy_videos.sh or check this filename:<br>${esc(v.video_url)}</span></div></div>
    </div>
    <div class="card-body">
      <div class="card-title-row"><div><div class="card-id">${esc(v.display_id)}</div><div class="task-name" title="${esc(v.task)}">${esc(v.task || 'Unknown task')}</div></div><span class="outcome-badge ${outcomeClass(v.human.outcome)}">${esc(v.human.outcome || 'Not annotated')}</span></div>
      <div class="card-scores">
        ${cardScore('Task',v.human.scores.task)}${cardScore('Contact',v.human.scores.contact)}${cardScore('Geometry',v.human.scores.geometry)}${cardScore('Penetr.',v.human.scores.penetration)}
      </div>
      <div class="error-chips">${errors.length ? errors.slice(0,3).map(x=>`<span class="error-chip">${esc(x)}</span>`).join('') + (errors.length>3?`<span class="error-chip">+${errors.length-3}</span>`:'') : '<span class="no-errors">No human subtype flagged / row incomplete</span>'}</div>
      <div class="evaluator-strip">
        <div class="eval-mini"><small>RoboWM</small><strong class="${robowm===true?'pass':robowm===false?'fail':''}">${robowm===true?'PASS':robowm===false?'FAIL':'—'}</strong></div>
        <div class="eval-mini"><small>PDI ↓</small><strong>${fmt(pdi,2)}</strong></div>
        <div class="eval-mini"><small>RBench P</small><strong>${physical==null?'—':`${fmt(physical,1)}/5`}</strong></div>
        <div class="eval-mini"><small>PAI subj.</small><strong>${fmt(pai,2)}</strong></div>
      </div>
    </div>
  </article>`;
}

function cardScore(label,value){return `<div class="card-score"><small>${label}</small><strong>${fmt(value,2)}</strong></div>`;}

function renderPagination() {
  const total=Math.ceil(state.filtered.length/state.pageSize);
  const el=document.getElementById('pagination');
  if(total<=1){el.innerHTML='';return;}
  const pages=[];
  for(let p=1;p<=total;p++) if(p===1||p===total||Math.abs(p-state.page)<=2) pages.push(p);
  const compact=[]; pages.forEach((p,i)=>{if(i&&p-pages[i-1]>1)compact.push('…');compact.push(p);});
  el.innerHTML=`<button data-page="prev" ${state.page===1?'disabled':''}>←</button>${compact.map(p=>p==='…'?'<span>…</span>':`<button data-page="${p}" class="${p===state.page?'is-active':''}">${p}</button>`).join('')}<button data-page="next" ${state.page===total?'disabled':''}>→</button>`;
  el.querySelectorAll('button:not(:disabled)').forEach(b=>b.addEventListener('click',()=>{
    state.page=b.dataset.page==='prev'?state.page-1:b.dataset.page==='next'?state.page+1:Number(b.dataset.page);
    renderExplorer(); window.scrollTo({top:0,behavior:'smooth'});
  }));
}

function openDetail(key) {
  const v=state.videos.find(x=>x.key===key); if(!v)return;
  const errors=Object.entries(v.human.errors);
  const robowmComponents=v.robowm?.components ? Object.entries(v.robowm.components) : [];
  const content=document.getElementById('detail-content');
  content.innerHTML=`
    <div class="detail-header">
      <div class="detail-video-wrap"><video src="${esc(v.video_url)}" controls autoplay muted loop playsinline></video><div class="detail-video-error"><div><strong>Video file not found.</strong><br>${esc(v.video_url)}</div></div></div>
      <div class="detail-meta">
        <span class="eyebrow">${esc(v.model)} · CASE ${String(v.index).padStart(4,'0')}</span>
        <h2>${esc(v.display_id)}</h2>
        <div class="task-big">${esc(v.task || 'Unknown task')}</div>
        <div class="detail-badges"><span class="outcome-badge ${outcomeClass(v.human.outcome)}">${esc(v.human.outcome || 'Not annotated')}</span>${v.human.affects_execution?`<span class="outcome-badge ${v.human.affects_execution==='Yes'?'failure':'partial'}">Execution: ${esc(v.human.affects_execution)}</span>`:''}</div>
        <div class="detail-copy"><h4>Human error description</h4><p>${esc(v.human.description || 'No description in the annotation table.')}</p></div>
        <div class="detail-copy"><h4>Generation prompt</h4><p class="prompt-box">${esc(v.generation_prompt || '—')}</p></div>
      </div>
    </div>
    <div class="detail-sections">
      <section class="detail-section"><div class="detail-section-title"><h3>Human annotation</h3><span>1.00 = fewer/no errors</span></div>
        <div class="score-cards">${detailScore('Task',v.human.scores.task)}${detailScore('Contact',v.human.scores.contact)}${detailScore('Geometry',v.human.scores.geometry)}${detailScore('Penetration',v.human.scores.penetration)}</div>
        <div class="subtype-grid">${errors.map(([k,hit])=>`<div class="subtype ${hit===true?'hit':''}"><i></i>${esc(ERROR_LABELS[k])}${hit===null?' · N/A':''}</div>`).join('')}</div>
      </section>
      <section class="detail-section"><div class="detail-section-title"><h3>RoboWM</h3><span>task-stage execution checks</span></div>
        ${v.robowm ? `<div class="eval-grid"><div class="eval-card"><small>Overall success</small><strong class="${v.robowm.success===true?'pass':v.robowm.success===false?'fail':''}">${v.robowm.success===true?'PASS':v.robowm.success===false?'FAIL':'—'}</strong></div>${robowmComponents.map(([k,val])=>evalCard(pretty(k),val===true?'PASS':val===false?'FAIL':'N/A',val===true?'pass':val===false?'fail':'')).join('')}</div>` : `<div class="missing-state">No automated RoboWM result was found for this case in the supplied evaluator files.</div>`}
      </section>
      <section class="detail-section"><div class="detail-section-title"><h3>PAI</h3><span>0–1 · higher is better</span></div>
        ${v.pai?`<div class="eval-grid">${evalCard('Background consistency',fmt(v.pai.background_consistency,3))}${evalCard('Imaging quality',fmt(v.pai.imaging_quality,3))}${evalCard('Motion smoothness',fmt(v.pai.motion_smoothness,3))}${evalCard('Subject consistency',fmt(v.pai.subject_consistency,3))}</div>`:'<div class="missing-state">No PAI result.</div>'}
      </section>
      <section class="detail-section"><div class="detail-section-title"><h3>PDI</h3><span>final score: lower is better</span></div>
        ${v.pdi?`<div class="eval-grid">${evalCard('Final PDI score ↓',fmt(v.pdi.score,4))}${evalCard('Grade',esc(v.pdi.grade||'—'))}${evalCard('Scale component (1/Z)',fmt(v.pdi.scale_component,4))}${evalCard('Trajectory component (H–X)',fmt(v.pdi.trajectory_component,4))}${evalCard('Rigidity ε',fmt(v.pdi.epsilon_rigidity,4))}${evalCard('View consistency',fmt(v.pdi.vp_component,4))}${evalCard('RA math pass',esc(v.pdi.ra_math_pass||'—'),v.pdi.ra_math_pass==='PASS'?'pass':v.pdi.ra_math_pass==='FAIL'?'fail':'')}${evalCard('RA ground RMSE',fmt(v.pdi.ra_ground_rmse,4))}${evalCard('RA scale jump',fmt(v.pdi.ra_scale_jump,4))}${evalCard('RA reproj err',fmt(v.pdi.ra_reproj_err,4))}${evalCard('RA overall pass',esc(v.pdi.ra_overall_pass||'—'),v.pdi.ra_overall_pass==='PASS'?'pass':v.pdi.ra_overall_pass==='FAIL'?'fail':'')}</div><div class="model-note">${esc(v.pdi.overall_grade||'')} ${v.pdi.rigidity_strategy?`· ${esc(v.pdi.rigidity_strategy)}`:''}</div>`:'<div class="missing-state">No PDI result.</div>'}
      </section>
      <section class="detail-section"><div class="detail-section-title"><h3>RBench + VideoCon-Physics</h3><span>raw native scales</span></div>
        ${v.rbench?`<div class="eval-grid">${evalCard('Physical plausibility',v.rbench.physical==null?'—':`${fmt(v.rbench.physical,2)} / 5`)}${evalCard('Task adherence',v.rbench.task_adherence==null?'—':`${fmt(v.rbench.task_adherence,2)} / 5`)}${evalCard('Robot stability',v.rbench.robot_stability==null?'—':`${fmt(v.rbench.robot_stability,2)} / 15`)}${evalCard('Motion smoothness',fmt(v.rbench.motion_smoothness,3))}${evalCard('Motion amplitude',fmt(v.rbench.motion_amplitude,3))}${evalCard('VideoCon physics',fmt(v.rbench.videocon_physics,3))}</div>`:'<div class="missing-state">No RBench result.</div>'}
      </section>
    </div>`;
  const wrap=content.querySelector('.detail-video-wrap');
  const video=content.querySelector('.detail-video-wrap video');
  video.addEventListener('error',()=>wrap.classList.add('has-error'));
  document.getElementById('detail-dialog').showModal();
}

function detailScore(label,value){return `<div class="score-card"><small>${label}</small><strong>${fmt(value,3)}</strong></div>`;}
function evalCard(label,value,klass=''){return `<div class="eval-card"><small>${esc(label)}</small><strong class="${klass}">${value}</strong></div>`;}
function pretty(k){return k.replaceAll('_',' ').replace(/\b\w/g,m=>m.toUpperCase());}

document.addEventListener('DOMContentLoaded', init);
