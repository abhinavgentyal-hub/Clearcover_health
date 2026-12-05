// ClearCover — Open Bill X-Ray & Zero-Login Health Insurance Guide

const state = {
  meta: null,
  view: 'home', // 'home' | 'find' | 'audit' | 'compare'
  receiptKey: 'cardiac', // 'cardiac' | 'cataract' | 'second_icu'
  receiptLens: 'legacy', // 'legacy' | 'modern'
  lifePreset: 'couple',
  cityReality: null,
  showAllPlans: false,
  findFilter: 'all', // 'all' | 'no_room_cap' | 'within_budget'
  profile: {
    members: [
      { relation: 'self', age: 30 },
      { relation: 'spouse', age: 28 },
    ],
    city: 'Mumbai',
    siLakhs: null,
    budget: null,
    planningChild: false,
    persona: 'balanced',
    customWeights: null,
    excludedRows: [],
  },
  recData: null,
  auditInput: {
    planId: 120,
    siLakhs: 10,
    actualPremium: '',
    tenureYears: 3,
    parsedNotice: null,
  },
  auditData: null,
  compareIds: [101, 102, 103],
  compareData: null,
  diffOnly: false,
  selectedScenarioId: 'cardiac_private',
  showWeights: false,
};

const LIFE_PRESETS = {
  solo: {
    label: 'Just Me (28)',
    members: [{ relation: 'self', age: 28 }],
  },
  couple: {
    label: 'Couple (30 & 28)',
    members: [
      { relation: 'self', age: 30 },
      { relation: 'spouse', age: 28 },
    ],
  },
  family: {
    label: 'Family + Child',
    members: [
      { relation: 'self', age: 35 },
      { relation: 'spouse', age: 33 },
      { relation: 'child', age: 5 },
    ],
  },
  parents: {
    label: 'Parents (62 & 58)',
    members: [
      { relation: 'parent', age: 62 },
      { relation: 'parent', age: 58 },
    ],
  },
};

// Real itemized breakdowns aligned with ClearCover's ₹10L Sum Insured claim engine
const RECEIPT_SCENARIOS = {
  cardiac: {
    tab: '₹4.5L Surgery',
    title: 'Cardiac Stay · Private Room',
    billTotal: '₹4,50,000',
    scenarioId: 'cardiac_private',
    legacy: {
      name: '1% Room-Cap Legacy Plan',
      sub: '₹10k/day limit vs ₹12k room',
      insurerPays: '₹3,55,333',
      youPay: '₹94,667',
      lines: [
        { item: 'Private Room (5 days @ ₹12k)', billed: '₹60,000', status: 'cut', note: 'Capped at ₹10k/day (-₹10,000)' },
        { item: 'Surgeon, OT & Anaesthesia', billed: '₹2,40,000', status: 'cut', note: 'Proportionate 16.7% cut (-₹40,000)' },
        { item: 'Diagnostics & Pharmacy', billed: '₹1,12,000', status: 'cut', note: 'Proportionate cut (-₹6,667)' },
        { item: 'Gloves, PPE & Surgical Kits', billed: '₹38,000', status: 'cut', note: 'Non-payable items (-₹38,000)' },
      ],
    },
    modern: {
      name: 'Zero-Cap Modern Plan',
      sub: 'Optima Secure / ReAssure 2.0',
      insurerPays: '₹4,50,000',
      youPay: '₹0',
      lines: [
        { item: 'Private Room (5 days @ ₹12k)', billed: '₹60,000', status: 'ok', note: 'Any single private room covered' },
        { item: 'Surgeon, OT & Anaesthesia', billed: '₹2,40,000', status: 'ok', note: 'No proportionate deduction' },
        { item: 'Diagnostics & Pharmacy', billed: '₹1,12,000', status: 'ok', note: '100% admissible' },
        { item: 'Gloves, PPE & Surgical Kits', billed: '₹38,000', status: 'ok', note: 'Consumables rider included' },
      ],
    },
  },
  cataract: {
    tab: '₹1.2L Cataract',
    title: 'Cataract Daycare Procedure',
    billTotal: '₹1,20,000',
    scenarioId: 'cataract_daycare',
    legacy: {
      name: 'Sub-Limited Legacy Plan',
      sub: 'Fixed per-eye cataract ceiling',
      insurerPays: '₹58,000',
      youPay: '₹62,000',
      lines: [
        { item: 'Phaco Surgery + Premium Lens', billed: '₹86,000', status: 'cut', note: 'Disease sub-limit cap (-₹50,000)' },
        { item: 'Daycare OT & Anaesthesia', billed: '₹22,000', status: 'ok', note: 'Covered within limit' },
        { item: 'Consumables & Eye Kit', billed: '₹12,000', status: 'cut', note: 'Non-payable items (-₹12,000)' },
      ],
    },
    modern: {
      name: 'No-Sublimit Modern Plan',
      sub: 'Full Sum Insured up to ₹10L',
      insurerPays: '₹1,20,000',
      youPay: '₹0',
      lines: [
        { item: 'Phaco Surgery + Premium Lens', billed: '₹86,000', status: 'ok', note: 'Covered up to full Sum Insured' },
        { item: 'Daycare OT & Anaesthesia', billed: '₹22,000', status: 'ok', note: '100% paid' },
        { item: 'Consumables & Eye Kit', billed: '₹12,000', status: 'ok', note: 'Consumables included' },
      ],
    },
  },
  second_icu: {
    tab: '₹7.5L 2nd ICU',
    title: 'Second Hospitalisation (Same Year)',
    billTotal: '₹7,50,000',
    scenarioId: 'second_claim_icu',
    legacy: {
      name: 'No-Restoration Legacy Plan',
      sub: 'Base ₹10L already spent earlier',
      insurerPays: '₹0',
      youPay: '₹7,50,000',
      lines: [
        { item: 'ICU & Ventilator (6 days)', billed: '₹3,90,000', status: 'cut', note: 'Base Sum Insured exhausted' },
        { item: 'Robotic / Specialist Care', billed: '₹2,95,000', status: 'cut', note: 'No refill triggered' },
        { item: 'Consumables & ICU Kits', billed: '₹65,000', status: 'cut', note: 'Out of pocket' },
      ],
    },
    modern: {
      name: 'Unlimited Restoration Plan',
      sub: 'ReAssure 2.0 / Optima Secure',
      insurerPays: '₹7,50,000',
      youPay: '₹0',
      lines: [
        { item: 'ICU & Ventilator (6 days)', billed: '₹3,90,000', status: 'ok', note: 'Cover restored automatically' },
        { item: 'Robotic / Specialist Care', billed: '₹2,95,000', status: 'ok', note: 'Covered up to full SI' },
        { item: 'Consumables & ICU Kits', billed: '₹65,000', status: 'ok', note: 'Non-medical items covered' },
      ],
    },
  },
};

const $app = document.getElementById('app');
const $tray = document.getElementById('compare-tray');
const $trayList = document.getElementById('tray-list');
const $modalBg = document.getElementById('modal-backdrop');
const $modalCard = document.getElementById('modal-card');

const h = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
const lakh = (l) => (l >= 100 ? `₹${l / 100} Cr` : `₹${l} L`);
const REL_LABEL = { self: 'You', spouse: 'Spouse', child: 'Child', parent: 'Parent' };

async function api(path, body = null) {
  const res = await fetch('/api' + path, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function pipHtml(score) {
  if (score == null) return '<span class="pip m">?</span>';
  if (score >= 0.8) return '<span class="pip g">✓</span>';
  if (score >= 0.45) return '<span class="pip m">~</span>';
  return '<span class="pip b">✕</span>';
}

function syncTabs() {
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === state.view);
  });
}

function renderTray() {
  if (!state.meta || state.view === 'home' || state.view === 'compare' || state.compareIds.length === 0) {
    $tray.classList.add('hidden');
    return;
  }
  $tray.classList.remove('hidden');
  const plansById = Object.fromEntries(state.meta.plans.map((p) => [p.id, p]));
  $trayList.innerHTML =
    `<span style="font-size:12.5px;color:#a7f3d0;font-weight:600">Lab Queue (${state.compareIds.length}/4):</span>` +
    state.compareIds
      .map((id) => {
        const p = plansById[id];
        if (!p) return '';
        return `<span class="tray-chip">${h(p.insurer_name)} · ${h(p.variant)} <button type="button" data-rm-tray="${id}" aria-label="Remove">✕</button></span>`;
      })
      .join('');
  $trayList.querySelectorAll('[data-rm-tray]').forEach((b) => {
    b.onclick = () => {
      state.compareIds = state.compareIds.filter((x) => x !== +b.dataset.rmTray);
      renderTray();
      if (state.view === 'find') renderFind();
    };
  });
}

function toggleCompareId(id) {
  if (state.compareIds.includes(id)) {
    state.compareIds = state.compareIds.filter((x) => x !== id);
  } else {
    if (state.compareIds.length >= 4) {
      alert('You can compare up to 4 plans in the Lab. Remove one from the bottom bar first.');
      return;
    }
    state.compareIds = [...state.compareIds, id];
  }
  renderTray();
  if (state.view === 'find') renderFind();
}

function openModal(title, bodyHtml) {
  $modalCard.innerHTML = `<div class="modal-head"><h3>${h(title)}</h3><button class="close-btn" id="m-close" aria-label="Close">✕</button></div>${bodyHtml}`;
  $modalBg.classList.remove('hidden');
  $modalCard.querySelector('#m-close').onclick = () => $modalBg.classList.add('hidden');
}
$modalBg.onclick = (e) => {
  if (e.target === $modalBg) $modalBg.classList.add('hidden');
};

function openPriceBreakdown(plan) {
  const b = plan.premium_estimate.breakdown;
  openModal(
    `${plan.insurer} · ${plan.variant} — Premium Breakdown`,
    `<p class="muted" style="margin-top:0">No hidden logins or black-box quotes. Here is the exact open rate-card math used for this estimate:</p>
     <table class="math-table">
       <tr><td>Base annual rate (Age 30, ₹10L, Zone 2)</td><td class="mono">${inr(b.base_10l_age30_zone2)}</td></tr>
       <tr><td>Eldest member age adjustment (Age ${b.eldest_age})</td><td class="mono">× ${b.age_factor}</td></tr>
       <tr><td>City pricing zone (${h(b.city)} · ${h(b.zone.replace('_', ' ').toUpperCase())})</td><td class="mono">× ${b.zone_factor}</td></tr>
       <tr><td>Family composition (${b.adults} adult${b.adults > 1 ? 's' : ''}, ${b.children} child${b.children !== 1 ? 'ren' : ''})</td><td class="mono">× ${b.family_factor}</td></tr>
       <tr><td>Sum insured scaling (${lakh(plan.si_lakhs)})</td><td class="mono">× ${b.si_factor}</td></tr>
       <tr><td>GST (0% for individual health policies)</td><td class="mono">0%</td></tr>
       <tr><td><strong>Estimated Annual Premium</strong></td><td class="mono"><strong>${inr(plan.premium_inr)}/yr</strong></td></tr>
     </table>
     <p class="muted" style="font-size:12.5px">Source: ${h(plan.premium_estimate.rate_source)}. Final premium is confirmed by the insurer after medical underwriting.</p>
     <div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">
       <a class="btn-outline sm" href="/api/export/${plan.plan_id}" target="_blank" rel="noopener">Inspect Raw Plan JSON ↗</a>
       <a class="btn-primary sm" href="${h(plan.brochure_url)}" target="_blank" rel="noopener">Official Insurer Page ↗</a>
     </div>`
  );
}

function openMethodologyModal() {
  const ct = state.meta.cover_tables;
  openModal(
    'Open Formula Book — Cover, Pricing & Claim Math',
    `<p style="margin-top:0">Every score, cover suggestion, and premium estimate in ClearCover runs on open rules you can inspect:</p>
     <h4 style="margin:14px 0 4px">1. Ideal Cover Formula</h4>
     <p class="muted" style="margin:0 0 10px">Base city hospital stay (Metro ₹${ct.base.metro}L, Tier 1 ₹${ct.base.tier_1}L, Tier 3 ₹${ct.base.tier_3}L) × Family size multiplier (1 / 1.34 / 1.67) × Age multiplier (×1.34 at 46+, ×1.25 at 60+), rounded to the nearest cover rung.</p>
     <h4 style="margin:14px 0 4px">2. Transparent Premium Rate-Card Model</h4>
     <p class="muted" style="margin:0 0 10px">Each plan publishes its Zone-2 age-30 benchmark, age curve, zone multiplier, and family floater ratio so you can verify every multiplier without phone calls or OTP gates.</p>
     <h4 style="margin:14px 0 4px">3. Hospital Bill X-Ray Simulator</h4>
     <p class="muted" style="margin:0 0 10px">Simulates real claim rules — room-rent proportionate deductions, non-payable consumables, disease sub-limits, co-pay %, and sum insured restoration — in actual rupees.</p>
     <h4 style="margin:14px 0 4px">4. Claim Settlement Ratio (CSR)</h4>
     <p class="muted" style="margin:0">Referenced from ${h(state.meta.csr_source.label)}. Standalone health insurers (SAHI) report health-only CSR; general insurers report combined all-lines IRDAI figures.</p>`
  );
}

// ---------- VIEW 0: ORIGINAL SPLIT BILL X-RAY LANDING ----------
async function refreshCityReality(cityName) {
  state.profile.city = cityName;
  state.cityReality = await api('/cover-calc', {
    members: state.profile.members,
    city: cityName,
    planning_child: state.profile.planningChild,
    budget: state.profile.budget,
  });
  if (state.view === 'home') renderHome();
}

function renderHome() {
  const rcp = RECEIPT_SCENARIOS[state.receiptKey] || RECEIPT_SCENARIOS.cardiac;
  const activeLens = rcp[state.receiptLens];
  const stats = state.meta.stats;
  const cityOpts = state.meta.cities
    .map((c) => `<option value="${h(c.city)}" ${c.city === state.profile.city ? 'selected' : ''}>${h(c.city)} (${h(c.zone.replace('_', ' '))})</option>`)
    .join('');
  const cr = state.cityReality;
  const matchedRung = cr?.affordability?.rungs?.find((r) => r.si === cr.recommended_si);

  $app.innerHTML = `
    <section class="xray-hero">
      <div class="container">
        <div class="xray-grid">
          <div>
            <div class="badge-strip">Zero Login · ${stats.plans} Plans · ${stats.insurers} Insurers</div>
            <h1 class="xray-title">X-Ray any health policy <span>before the hospital sends a bill.</span></h1>
            <p class="xray-lead">
              Most sites bury you in 20 green checkmarks. ClearCover puts policies through real itemized hospital bills so you see exact rupees paid vs. out-of-pocket.
            </p>

            <div class="quick-launch-card">
              <span class="ql-label">1. Who are you covering?</span>
              <div class="life-pills">
                ${Object.entries(LIFE_PRESETS)
                  .map(
                    ([k, p]) => `<button type="button" class="life-pill ${state.lifePreset === k ? 'active' : ''}" data-life="${k}">${h(p.label)}</button>`
                  )
                  .join('')}
              </div>

              <span class="ql-label">2. City &amp; action</span>
              <div class="ql-row">
                <select id="home-city" aria-label="Select city">${cityOpts}</select>
                <button type="button" class="btn-primary" id="home-find-go">Find Best Plans →</button>
                <button type="button" class="btn-dark" id="home-audit-go">Check Existing PDF</button>
              </div>
            </div>
          </div>

          <div class="receipt-card">
            <div class="receipt-top">
              <div class="receipt-tabs">
                ${Object.entries(RECEIPT_SCENARIOS)
                  .map(
                    ([k, s]) => `<button type="button" class="rcp-tab ${state.receiptKey === k ? 'active' : ''}" data-rcp="${k}">${h(s.tab)}</button>`
                  )
                  .join('')}
              </div>
              <div class="receipt-head-row">
                <h3>${h(rcp.title)}</h3>
                <span class="receipt-bill-amt mono">${h(rcp.billTotal)}</span>
              </div>
            </div>

            <div class="lens-switch">
              <button type="button" class="lens-btn bad ${state.receiptLens === 'legacy' ? 'active' : ''}" data-lens="legacy">
                <strong>${h(rcp.legacy.name)}</strong>
                <small>${h(rcp.legacy.sub)}</small>
              </button>
              <button type="button" class="lens-btn good ${state.receiptLens === 'modern' ? 'active' : ''}" data-lens="modern">
                <strong>${h(rcp.modern.name)}</strong>
                <small>${h(rcp.modern.sub)}</small>
              </button>
            </div>

            <div class="receipt-lines">
              ${activeLens.lines
                .map(
                  (ln) => `<div class="rcp-line">
                    <div>
                      <strong>${h(ln.item)}</strong>
                      <div class="${ln.status === 'cut' ? 'cut' : 'ok'}">${ln.status === 'cut' ? '✕' : '✓'} ${h(ln.note)}</div>
                    </div>
                    <span class="mono" style="font-weight:700">${h(ln.billed)}</span>
                  </div>`
                )
                .join('')}
            </div>

            <div class="receipt-total">
              <div class="rcp-total-box pay">
                <small>Insurer Pays</small>
                <strong class="mono">${h(activeLens.insurerPays)}</strong>
              </div>
              <div class="rcp-total-box owe" style="text-align:right">
                <small>You Pay Out-of-Pocket</small>
                <strong class="mono" style="color:${activeLens.youPay === '₹0' ? 'var(--green)' : 'var(--coral)'}">${h(activeLens.youPay)}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section-band">
      <div class="container">
        <div class="section-intro">
          <div>
            <h2>How much cover do you actually need in your city?</h2>
            <p>Hospital room &amp; ICU tariffs vary sharply by city tier. Click a city to compute your household’s recommended cover live.</p>
          </div>
          <button type="button" class="btn-outline sm" id="city-sim-btn">Test in Side-by-Side Lab →</button>
        </div>

        <div class="city-reality-grid">
          <div class="city-chips">
            ${['Mumbai', 'Delhi', 'Bengaluru', 'Pune', 'Chennai', 'Hyderabad', 'Jaipur', 'Lucknow']
              .map((c) => `<button type="button" class="chip-btn ${state.profile.city === c ? 'on' : ''}" data-city-pick="${c}">${c}</button>`)
              .join('')}
          </div>

          <div class="city-stat-panel">
            <div class="city-stat-item">
              <small>Selected City</small>
              <strong>${h(cr?.explain?.city || state.profile.city)}</strong>
              <span class="muted" style="font-size:12px">${h((cr?.explain?.tier || 'metro').replace('_', ' ').toUpperCase())} tariff tier</span>
            </div>
            <div class="city-stat-item">
              <small>Recommended Cover</small>
              <strong style="color:var(--primary)">${lakh(cr?.recommended_si || 15)}</strong>
              <span class="muted" style="font-size:12px">For ${state.profile.members.length} covered member${state.profile.members.length > 1 ? 's' : ''}</span>
            </div>
            <div class="city-stat-item">
              <small>Typical Yearly Benchmark</small>
              <strong>${matchedRung ? inr(matchedRung.median_annual_inr) : '—'}</strong>
              <span class="muted" style="font-size:12px">0% GST · open rate card</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section-band alt">
      <div class="container">
        <div class="section-intro">
          <div>
            <h2>Built to replace lead-gen insurance portals</h2>
            <p>No phone numbers, no hidden pricing, and no generic marketing badges.</p>
          </div>
        </div>

        <div class="steps-bento">
          <div class="step-card">
            <div class="step-num">01</div>
            <h3>Zero Phone &amp; OTP Gates</h3>
            <p>Explore every insurer, score, and rupee figure immediately without handing over your contact details.</p>
          </div>
          <div class="step-card">
            <div class="step-num">02</div>
            <h3>Inspect Every Multiplier</h3>
            <p>Every premium opens into its exact formula: Base Rate × Age Curve × City Zone × Family Floater × Cover Scaling.</p>
          </div>
          <div class="step-card">
            <div class="step-num">03</div>
            <h3>In-Memory PDF Checkup</h3>
            <p>Drop your existing policy schedule PDF to flag room-rent caps, waiting periods, and IRDAI portability credits locally.</p>
          </div>
        </div>
      </div>
    </section>`;

  document.querySelectorAll('[data-rcp]').forEach((b) => {
    b.onclick = () => {
      state.receiptKey = b.dataset.rcp;
      renderHome();
    };
  });
  document.querySelectorAll('[data-lens]').forEach((b) => {
    b.onclick = () => {
      state.receiptLens = b.dataset.lens;
      renderHome();
    };
  });
  document.querySelectorAll('[data-life]').forEach((b) => {
    b.onclick = () => {
      state.lifePreset = b.dataset.life;
      state.profile.members = LIFE_PRESETS[b.dataset.life].members.map((m) => ({ ...m }));
      state.recData = null;
      refreshCityReality(state.profile.city);
    };
  });
  document.getElementById('home-city').onchange = (e) => refreshCityReality(e.target.value);
  document.querySelectorAll('[data-city-pick]').forEach((b) => {
    b.onclick = () => refreshCityReality(b.dataset.cityPick);
  });
  document.getElementById('home-find-go').onclick = () => switchView('find');
  document.getElementById('home-audit-go').onclick = () => switchView('audit');
  document.getElementById('city-sim-btn').onclick = () => {
    state.selectedScenarioId = rcp.scenarioId;
    switchView('compare');
  };
}

// ---------- SHARED PROFILE RAIL ----------
function renderProfileBar(container, onUpdate) {
  const f = state.profile;
  const cityOptions = state.meta.cities
    .map((c) => `<option value="${h(c.city)}" ${c.city === f.city ? 'selected' : ''}>${h(c.city)} (${h(c.zone.replace('_', ' '))})</option>`)
    .join('');
  const siOptions = `<option value="">Auto (Recommended)</option>` +
    state.meta.cover_tables.ladder.map((x) => `<option value="${x}" ${f.siLakhs === x ? 'selected' : ''}>${lakh(x)}</option>`).join('');

  container.innerHTML = `
    <div class="field">
      <label>Who's Covered</label>
      <div class="member-pills" id="pb-members"></div>
      <div class="inline-actions">
        <button class="chip-btn" type="button" data-add-rel="spouse">+ Spouse</button>
        <button class="chip-btn" type="button" data-add-rel="child">+ Child</button>
        <button class="chip-btn" type="button" data-add-rel="parent">+ Parent</button>
      </div>
    </div>

    <div class="field">
      <label for="pb-city">City &amp; Zone</label>
      <select id="pb-city">${cityOptions}</select>
      <div class="inline-actions">
        <button class="link-btn" type="button" id="pb-geo">Use my location</button>
        <span class="muted" style="font-size:12px" id="pb-geo-msg"></span>
      </div>
    </div>

    <div class="field">
      <label for="pb-si">Cover Amount (Sum Insured)</label>
      <select id="pb-si">${siOptions}</select>
      <div class="inline-actions">
        <label style="display:inline-flex;align-items:center;gap:6px;text-transform:none;font-weight:500;font-size:12.5px;margin:0;cursor:pointer;color:var(--ink-2)">
          <input type="checkbox" id="pb-child" ${f.planningChild ? 'checked' : ''} /> Planning a child (2–3 yrs)
        </label>
      </div>
    </div>

    <div class="field">
      <label for="pb-budget">Yearly Budget (Optional)</label>
      <input id="pb-budget" class="input" type="number" min="0" step="1000" placeholder="e.g. 25000" value="${f.budget || ''}" />
      <div class="inline-actions">
        <button class="chip-btn ${f.budget === 15000 ? 'on' : ''}" type="button" data-bud="15000">₹15k</button>
        <button class="chip-btn ${f.budget === 25000 ? 'on' : ''}" type="button" data-bud="25000">₹25k</button>
        <button class="chip-btn ${f.budget === 40000 ? 'on' : ''}" type="button" data-bud="40000">₹40k</button>
        <button class="chip-btn ${!f.budget ? 'on' : ''}" type="button" data-bud="">Any</button>
      </div>
    </div>`;

  const mBox = container.querySelector('#pb-members');
  mBox.innerHTML = f.members
    .map(
      (m, i) => `<span class="mpill">${REL_LABEL[m.relation]}
        <input type="number" min="${m.relation === 'child' ? 0 : 18}" max="99" value="${m.age}" data-m-age="${i}" aria-label="${REL_LABEL[m.relation]} age" />
        ${i > 0 ? `<button type="button" data-m-del="${i}" aria-label="Remove">✕</button>` : ''}</span>`
    )
    .join('');

  mBox.querySelectorAll('[data-m-age]').forEach((inp) => {
    inp.onchange = () => {
      const idx = +inp.dataset.mAge;
      f.members[idx].age = Math.max(0, Math.min(99, parseInt(inp.value, 10) || 25));
      onUpdate();
    };
  });
  mBox.querySelectorAll('[data-m-del]').forEach((btn) => {
    btn.onclick = () => {
      f.members.splice(+btn.dataset.mDel, 1);
      onUpdate();
    };
  });
  container.querySelectorAll('[data-add-rel]').forEach((btn) => {
    btn.onclick = () => {
      const rel = btn.dataset.addRel;
      if (rel === 'spouse' && f.members.some((m) => m.relation === 'spouse')) return;
      const defaultAge = rel === 'child' ? 4 : rel === 'parent' ? 62 : 28;
      f.members.push({ relation: rel, age: defaultAge });
      onUpdate();
    };
  });

  container.querySelector('#pb-city').onchange = (e) => {
    f.city = e.target.value;
    onUpdate();
  };
  container.querySelector('#pb-si').onchange = (e) => {
    f.siLakhs = e.target.value ? +e.target.value : null;
    onUpdate();
  };
  container.querySelector('#pb-child').onchange = (e) => {
    f.planningChild = e.target.checked;
    onUpdate();
  };
  const budInp = container.querySelector('#pb-budget');
  budInp.onchange = () => {
    const v = parseInt(budInp.value, 10);
    f.budget = v > 0 ? v : null;
    onUpdate();
  };
  container.querySelectorAll('[data-bud]').forEach((b) => {
    b.onclick = () => {
      f.budget = b.dataset.bud ? +b.dataset.bud : null;
      onUpdate();
    };
  });

  container.querySelector('#pb-geo').onclick = () => {
    const msg = container.querySelector('#pb-geo-msg');
    if (!navigator.geolocation) {
      msg.textContent = 'Geolocation unavailable';
      return;
    }
    msg.textContent = 'Locating…';
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await api('/geo-city', { lat: pos.coords.latitude, lon: pos.coords.longitude });
          f.city = res.city.city;
          onUpdate();
        } catch {
          msg.textContent = 'Could not resolve city';
        }
      },
      () => {
        msg.textContent = 'Location permission denied';
      }
    );
  };
}

// ---------- VIEW 1: POLICY FINDER (Left Sticky Rail + Right Spacious Horizontal Cards) ----------
async function refreshFind() {
  state.recData = await api('/recommend', {
    members: state.profile.members,
    city: state.profile.city,
    si_lakhs: state.profile.siLakhs,
    budget: state.profile.budget,
    planning_child: state.profile.planningChild,
    persona: state.profile.persona,
    custom_weights: state.profile.customWeights,
    excluded_rows: state.profile.excludedRows,
  });
  renderFind();
}

function renderFind() {
  const data = state.recData;
  if (!data) return;
  const personas = state.meta.personas;
  const activePersona = data.persona;
  const weights = state.profile.customWeights || personas[activePersona].weights;
  const cov = data.cover_recommendation;

  let filtered = data.plans;
  if (state.findFilter === 'within_budget' && state.profile.budget) {
    filtered = filtered.filter((p) => !p.over_budget);
  } else if (state.findFilter === 'no_room_cap') {
    filtered = filtered.filter((p) => p.claim_preview.you_pay_inr === 0);
  }
  const visiblePlans = state.showAllPlans ? filtered : filtered.slice(0, 3);

  $app.innerHTML = `
    <div class="container workspace-page">
      <div class="page-header">
        <div>
          <h1>Policy Finder</h1>
          <p>Tune your household profile on the left and review your top 3 best-fit policies with real ₹4.5L surgery payout tests.</p>
        </div>
        <button class="btn-outline sm" id="go-audit-cta" type="button">Already have a policy? Check it →</button>
      </div>

      <div class="finder-layout">
        <aside class="filter-rail">
          <div id="find-profile-slot" style="display:flex;flex-direction:column;gap:16px"></div>

          <div class="field" style="padding-top:14px;border-top:1px solid var(--border)">
            <label>Priority Mode</label>
            <div style="display:flex;flex-wrap:wrap;gap:6px">
              ${Object.entries(personas)
                .map(([k, p]) => `<button type="button" class="chip-btn ${activePersona === k && !state.profile.customWeights ? 'on' : ''}" data-persona="${k}">${h(p.label)}</button>`)
                .join('')}
            </div>
          </div>

          <button type="button" class="btn-ghost sm" id="toggle-weights">${state.showWeights ? 'Hide Weight Sliders' : 'Customize Scoring Weights'}</button>
          ${
            state.showWeights
              ? `<div class="weights-panel">
                  ${Object.entries({
                    hospital_shield: 'No Room-Cap & Deductions',
                    claims_network: 'CSR & Hospital Network',
                    waiting_flexibility: 'Short Waiting Periods',
                    value_price: 'Lower Annual Premium',
                    preventive_opd: 'OPD & Check-ups',
                    maternity: 'Maternity Benefits',
                  })
                    .map(
                      ([wk, wl]) => `<div class="w-item"><label><span>${wl}</span><b>${Number(weights[wk] ?? 1).toFixed(2)}×</b></label>
                        <input type="range" min="0" max="2.5" step="0.05" value="${weights[wk] ?? 1}" data-wkey="${wk}" /></div>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        </aside>

        <div>
          <div class="cover-banner">
            <div>
              <strong>Evaluated at ${lakh(data.input.si_used)}</strong>
              ${
                cov.explain.si !== data.input.si_used
                  ? ` · Recommended for ${h(cov.explain.city)}: <b>${lakh(cov.explain.si)}</b>`
                  : ` · Matches recommended cover for ${cov.explain.people} member${cov.explain.people > 1 ? 's' : ''} in ${h(cov.explain.city)}`
              }
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="chip-btn ${state.findFilter === 'all' ? 'on' : ''}" data-ff="all">All (${data.plans.length})</button>
              <button type="button" class="chip-btn ${state.findFilter === 'no_room_cap' ? 'on' : ''}" data-ff="no_room_cap">₹0 Surgery Gap</button>
              ${state.profile.budget ? `<button type="button" class="chip-btn ${state.findFilter === 'within_budget' ? 'on' : ''}" data-ff="within_budget">Within Budget</button>` : ''}
            </div>
          </div>

          ${
            data.super_topup_tip && state.profile.budget && data.top_picks[0]?.over_budget
              ? `<div class="cover-banner" style="border-left-color:var(--cobalt)">
                  <div><strong>Budget Combo Tip:</strong> Pair a ₹5L base plan with <b>${h(data.super_topup_tip.insurer)} ${h(data.super_topup_tip.variant)}</b> (~${inr(data.super_topup_tip.premium_inr)}/yr) for ₹30L total cover.</div>
                </div>`
              : ''
          }

          <div class="plans-stack">
            ${visiblePlans
              .map((p, idx) => {
                const inCompare = state.compareIds.includes(p.plan_id);
                const cp = p.claim_preview;
                return `<article class="plan-row-card ${idx === 0 ? 'top-rank' : ''}">
                  <div>
                    <div class="plan-head">
                      <div>
                        <div class="plan-ins">${h(p.insurer)} · ${h(p.insurer_type)}</div>
                        <h3 class="plan-title">${h(p.variant)}</h3>
                        <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
                          ${idx === 0 ? '<span class="tag best">#1 Best Match</span>' : ''}
                          ${p.over_budget ? '<span class="tag over">Over budget</span>' : ''}
                        </div>
                      </div>
                      <div class="score-pill"><b>${p.score_100}</b><small>/ 100</small></div>
                    </div>

                    <ul class="highlights">${p.highlights.slice(0, 3).map((x) => `<li>${h(x)}</li>`).join('')}</ul>
                    ${p.red_flags.length ? `<ul class="flags">${p.red_flags.slice(0, 2).map((f) => `<li class="${f.severity === 'warn' ? 'warn' : ''}">⚠ ${h(f.text)}</li>`).join('')}</ul>` : ''}
                  </div>

                  <div class="plan-right-col">
                    <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap">
                      <div>
                        <div class="price-main mono">${inr(p.premium_inr)} <small>/yr (0% GST)</small></div>
                        <button class="link-btn" type="button" data-brk="${p.plan_id}">See exact price math</button>
                      </div>
                      <div style="text-align:right;font-size:12px">
                        <div>CSR: <strong>${h(p.rows['Claim Settlement Ratio'].text.split(' ')[0])}</strong></div>
                        <div class="muted">${h(p.rows['Cashless Hospital Network'].text.replace(' across India', ''))}</div>
                      </div>
                    </div>

                    <div>
                      <div style="display:flex;justify-content:space-between;font-size:12.5px">
                        <span><strong>₹4.5L Private-Room Test</strong></span>
                        <strong>${cp.coverage_pct}% paid</strong>
                      </div>
                      <div class="claim-mini-bar"><div class="claim-mini-fill" style="width:${cp.coverage_pct}%"></div></div>
                      <div class="claim-mini-nums">
                        <span style="color:var(--green)">Insurer: <b>${inr(cp.insurer_pays_inr)}</b></span>
                        <span style="color:${cp.you_pay_inr > 0 ? 'var(--coral)' : 'var(--muted)'}">You: <b>${inr(cp.you_pay_inr)}</b></span>
                      </div>
                    </div>

                    <div class="plan-foot">
                      <button type="button" class="${inCompare ? 'btn-primary sm' : 'btn-outline sm'}" data-cmp-toggle="${p.plan_id}">
                        ${inCompare ? '✓ In Lab' : '+ Add to Lab'}
                      </button>
                      <a class="btn-ghost sm" href="${h(p.brochure_url)}" target="_blank" rel="noopener">Insurer Site ↗</a>
                    </div>
                  </div>
                </article>`;
              })
              .join('')}
          </div>

          ${
            filtered.length > 3
              ? `<div class="more-plans-bar">
                  <button type="button" class="btn-outline" id="toggle-all-plans">
                    ${state.showAllPlans ? 'Show Top 3 Only ↑' : `Show all ${filtered.length} ranked policies ↓`}
                  </button>
                </div>`
              : ''
          }
        </div>
      </div>
    </div>`;

  renderProfileBar(document.getElementById('find-profile-slot'), refreshFind);
  document.getElementById('go-audit-cta').onclick = () => switchView('audit');
  document.querySelectorAll('[data-persona]').forEach((b) => {
    b.onclick = () => {
      state.profile.persona = b.dataset.persona;
      state.profile.customWeights = null;
      refreshFind();
    };
  });
  document.querySelectorAll('[data-ff]').forEach((b) => {
    b.onclick = () => {
      state.findFilter = b.dataset.ff;
      renderFind();
    };
  });
  const togAll = document.getElementById('toggle-all-plans');
  if (togAll) {
    togAll.onclick = () => {
      state.showAllPlans = !state.showAllPlans;
      renderFind();
    };
  }
  document.getElementById('toggle-weights').onclick = () => {
    state.showWeights = !state.showWeights;
    renderFind();
  };
  document.querySelectorAll('[data-wkey]').forEach((inp) => {
    inp.onchange = () => {
      const base = state.profile.customWeights || { ...personas[activePersona].weights };
      base[inp.dataset.wkey] = +inp.value;
      state.profile.customWeights = base;
      refreshFind();
    };
  });
  const byId = Object.fromEntries(data.plans.map((p) => [p.plan_id, p]));
  document.querySelectorAll('[data-brk]').forEach((b) => {
    b.onclick = () => openPriceBreakdown(byId[+b.dataset.brk]);
  });
  document.querySelectorAll('[data-cmp-toggle]').forEach((b) => {
    b.onclick = () => toggleCompareId(+b.dataset.cmpToggle);
  });
}

// ---------- VIEW 2: POLICY CHECKUP (AUDIT) ----------
async function runAudit() {
  const ai = state.auditInput;
  state.auditData = await api('/audit', {
    plan_id: ai.planId,
    si_lakhs: ai.siLakhs,
    actual_premium: ai.actualPremium ? parseInt(ai.actualPremium, 10) : null,
    tenure_years: ai.tenureYears,
    members: state.profile.members,
    city: state.profile.city,
    persona: state.profile.persona,
    excluded_rows: state.profile.excludedRows,
  });
  renderAudit();
}

function renderAudit() {
  const plans = state.meta.plans.filter((p) => p.category !== 'super_topup');
  const ai = state.auditInput;
  const ad = state.auditData;

  const planOpts = plans
    .map((p) => `<option value="${p.id}" ${p.id === ai.planId ? 'selected' : ''}>${h(p.insurer_name)} — ${h(p.variant)}${p.status === 'withdrawn' ? ' (Legacy/Withdrawn)' : ''}</option>`)
    .join('');
  const cityOpts = state.meta.cities
    .map((c) => `<option value="${h(c.city)}" ${c.city === state.profile.city ? 'selected' : ''}>${h(c.city)}</option>`)
    .join('');

  $app.innerHTML = `
    <div class="container workspace-page">
      <div class="page-header">
        <div>
          <h1>Policy Checkup</h1>
          <p>Drop your policy schedule PDF (parsed locally in memory—never stored) or select your plan to check for room-rent traps, co-pays, and upgrade options.</p>
        </div>
      </div>

      <div class="audit-grid">
        <div class="card">
          <h3 style="margin-top:0">1. Current Policy Details</h3>
          <label class="dropzone" id="pdf-drop">
            <input type="file" id="pdf-input" accept="application/pdf,.txt" hidden />
            <strong>Drop your Policy Schedule PDF here</strong>
            <small>Reads insurer, plan, sum insured &amp; fine-print clauses locally via PyMuPDF</small>
          </label>
          <div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <button type="button" class="link-btn" id="au-sample">Try with sample legacy policy</button>
            <span class="muted" style="font-size:12px">100% private · in-memory</span>
          </div>
          <div id="parse-status" style="margin-top:12px">
            ${ai.parsedNotice ? `<div class="cover-banner" style="margin:0">${ai.parsedNotice}</div>` : ''}
          </div>

          <div class="field" style="margin-top:18px">
            <label for="au-plan">Insurer &amp; Plan</label>
            <select id="au-plan">${planOpts}</select>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px">
            <div class="field">
              <label for="au-si">Your Cover (Sum Insured)</label>
              <select id="au-si">${state.meta.cover_tables.ladder.map((x) => `<option value="${x}" ${x === ai.siLakhs ? 'selected' : ''}>${lakh(x)}</option>`).join('')}</select>
            </div>
            <div class="field">
              <label for="au-tenure">Years Held (Portability)</label>
              <input id="au-tenure" class="input" type="number" min="0" max="30" value="${ai.tenureYears}" />
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px">
            <div class="field">
              <label for="au-prem">Actual Annual Premium (₹)</label>
              <input id="au-prem" class="input" type="number" min="500" placeholder="Auto-estimated if blank" value="${h(ai.actualPremium)}" />
            </div>
            <div class="field">
              <label for="au-city">City</label>
              <select id="au-city">${cityOpts}</select>
            </div>
          </div>

          <div class="field" style="margin-top:14px">
            <label>Eldest Covered Member Age</label>
            <input id="au-age" class="input" type="number" min="18" max="99" value="${Math.max(...state.profile.members.map((m) => m.age))}" />
          </div>

          <button class="btn-primary" id="au-run" type="button" style="width:100%;margin-top:20px">Run Policy Checkup →</button>
          <div class="err-txt" id="au-err"></div>
        </div>

        <div id="audit-results">
          ${ad ? renderAuditResultsHtml(ad) : '<div class="card"><p class="muted">Click "Run Policy Checkup" to view your diagnostic score, rupee deductions, and better alternatives.</p></div>'}
        </div>
      </div>
    </div>`;

  const drop = document.getElementById('pdf-drop');
  const fileInp = document.getElementById('pdf-input');
  const handleFile = async (file) => {
    const st = document.getElementById('parse-status');
    st.innerHTML = '<span class="muted">Reading document locally…</span>';
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await fetch('/api/parse-policy', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not parse file');
      if (data.plan_id) ai.planId = data.plan_id;
      if (data.si_lakhs) ai.siLakhs = data.si_lakhs;
      if (data.premium_inr) ai.actualPremium = String(data.premium_inr);
      if (data.city) state.profile.city = data.city;
      if (data.self_age) state.profile.members[0].age = data.self_age;
      const clauses = (data.detected_clauses || []).map((c) => `<li>${h(c)}</li>`).join('');
      ai.parsedNotice = `<div><strong>Parsed locally (${data.found.length} fields detected):</strong> ${h(data.found.join(', ') || 'text scanned')}${clauses ? `<ul style="margin:6px 0 0 16px">${clauses}</ul>` : ''}</div>`;
      await runAudit();
    } catch (e) {
      st.innerHTML = `<div class="err-txt">${h(e.message)}</div>`;
    }
  };
  drop.ondragover = (e) => {
    e.preventDefault();
    drop.classList.add('drag');
  };
  drop.ondragleave = () => drop.classList.remove('drag');
  drop.ondrop = (e) => {
    e.preventDefault();
    drop.classList.remove('drag');
    if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
  };
  fileInp.onchange = () => {
    if (fileInp.files[0]) handleFile(fileInp.files[0]);
  };

  document.getElementById('au-sample').onclick = async () => {
    const sampleText =
      'Star Health and Allied Insurance\nProduct: Family Health Optima\nSum Insured: Rs. 10,00,000\n' +
      'Total Premium: Rs. 21,500\nCity: Delhi\nAge: 42\n' +
      'Room Rent: 1% of Sum Insured with proportionate deduction. PED waiting period: 36 months.';
    const res = await api('/parse-policy', { text: sampleText });
    if (res.plan_id) ai.planId = res.plan_id;
    if (res.si_lakhs) ai.siLakhs = res.si_lakhs;
    if (res.premium_inr) ai.actualPremium = String(res.premium_inr);
    if (res.city) state.profile.city = res.city;
    if (res.self_age) state.profile.members[0].age = res.self_age;
    const clauses = (res.detected_clauses || []).map((c) => `<li>${h(c)}</li>`).join('');
    ai.parsedNotice = `<div><strong>Sample policy parsed (${res.found.length} fields):</strong> ${h(res.found.join(', '))}${clauses ? `<ul style="margin:6px 0 0 16px">${clauses}</ul>` : ''}</div>`;
    await runAudit();
  };

  document.getElementById('au-run').onclick = () => {
    ai.planId = +document.getElementById('au-plan').value;
    ai.siLakhs = +document.getElementById('au-si').value;
    ai.tenureYears = Math.max(0, parseInt(document.getElementById('au-tenure').value, 10) || 0);
    ai.actualPremium = document.getElementById('au-prem').value.trim();
    state.profile.city = document.getElementById('au-city').value;
    state.profile.members[0].age = Math.max(18, Math.min(99, parseInt(document.getElementById('au-age').value, 10) || 35));
    runAudit();
  };

  const cmpBtn = document.getElementById('au-cmp-btn');
  if (cmpBtn && ad) {
    cmpBtn.onclick = () => {
      state.compareIds = [ad.current.plan_id, ...ad.alternatives.slice(0, 2).map((a) => a.plan_id)];
      switchView('compare');
    };
  }
}

function renderAuditResultsHtml(ad) {
  const c = ad.current;
  const cp = c.claim_preview;
  return `
    <div class="card">
      <div class="verdict-box">
        <div>
          <span class="verdict-badge ${ad.verdict_tone}">${h(ad.verdict)}</span>
          <h2 style="margin:0 0 4px;font-size:22px">${h(c.insurer)} · ${h(c.variant)} (${lakh(c.si_lakhs)})</h2>
          <div style="font-size:13.5px;opacity:0.9">${c.rows['Estimated Annual Premium'].estimate === 'actual' ? 'Your actual premium:' : 'Estimated premium:'} <b>${inr(c.premium_inr)}/yr</b></div>
        </div>
        <div style="text-align:center;background:rgba(255,255,255,0.16);padding:12px 18px;border-radius:14px">
          <div style="font-size:30px;font-weight:800;line-height:1" class="mono">${c.score_100}</div>
          <div style="font-size:11.5px;opacity:0.85">Score / 100</div>
        </div>
      </div>

      <div class="reasons-grid">
        ${ad.reasons.map((r) => `<div class="reason-card"><strong>${h(r.title)}</strong><p>${h(r.detail)}</p></div>`).join('')}
      </div>

      <div style="margin-top:18px;padding:16px;border:1px solid var(--border);border-radius:14px;background:var(--bg)">
        <div style="display:flex;justify-content:space-between;font-size:13.5px">
          <strong>₹4.5L Private Room Surgery Test</strong>
          <strong>${cp.coverage_pct}% covered</strong>
        </div>
        <div class="claim-mini-bar"><div class="claim-mini-fill" style="width:${cp.coverage_pct}%"></div></div>
        <div class="claim-mini-nums">
          <span style="color:var(--green)">Policy pays: <b>${inr(cp.insurer_pays_inr)}</b></span>
          <span style="color:var(--coral)">Your out-of-pocket: <b>${inr(cp.you_pay_inr)}</b></span>
        </div>
        <div class="muted" style="margin-top:6px;font-size:12.5px">${cp.deductions.map((d) => `${h(d.label)}: -${inr(d.amount_inr)}`).join(' · ') || 'No major deductions'}</div>
      </div>
    </div>

    ${
      ad.topup_combo
        ? `<div class="card">
            <h3 style="margin-top:0">Option A: Keep Your Plan + Add a Super Top-Up</h3>
            <p class="muted" style="margin:0">Avoids losing accrued benefits while boosting total protection to <b>${lakh(ad.topup_combo.combined_cover_lakhs)}</b> with <b>${h(ad.topup_combo.topup.insurer)} ${h(ad.topup_combo.topup.variant)}</b> (+${inr(ad.topup_combo.topup.premium_inr)}/yr, total ~${inr(ad.topup_combo.combined_premium_inr)}/yr).</p>
          </div>`
        : ''
    }

    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
        <h3 style="margin:0">Option B: Top 3 Better Plans (Portability Keeps Credit)</h3>
        <button class="btn-primary sm" id="au-cmp-btn" type="button">Compare in Lab →</button>
      </div>
      <div style="display:grid;gap:12px;margin-top:16px">
        ${ad.alternatives
          .map(
            (a) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 16px;border:1px solid var(--border);border-radius:12px;flex-wrap:wrap">
              <div>
                <div class="plan-ins">${h(a.insurer)}</div>
                <strong>${h(a.variant)}</strong>
                <div class="muted" style="font-size:12.5px;margin-top:2px">₹4.5L surgery payout: <b style="color:var(--green)">${inr(a.claim_preview.insurer_pays_inr)}</b> (${a.claim_preview.coverage_pct}%)</div>
              </div>
              <div style="text-align:right">
                <div><strong>${a.score_100}/100</strong> · ${inr(a.premium_inr)}/yr</div>
                <a class="link-btn" href="${h(a.brochure_url)}" target="_blank" rel="noopener">Official brochure ↗</a>
              </div>
            </div>`
          )
          .join('')}
      </div>
    </div>`;
}

// ---------- VIEW 3: SIDE-BY-SIDE LAB ----------
async function refreshCompare() {
  if (state.compareIds.length < 2) {
    state.compareIds = [101, 102, 103];
  }
  state.compareData = await api('/compare', {
    plan_ids: state.compareIds,
    members: state.profile.members,
    city: state.profile.city,
    si_lakhs: state.profile.siLakhs || 10,
    persona: state.profile.persona,
    custom_weights: state.profile.customWeights,
    excluded_rows: state.profile.excludedRows,
  });
  renderCompare();
}

function renderCompare() {
  const cd = state.compareData;
  if (!cd) return;
  const activePlans = state.meta.plans.filter((p) => p.category !== 'super_topup');
  const diffSet = new Set(cd.diff_rows);
  const exclSet = new Set(state.profile.excludedRows);
  const scenario = cd.scenarios.find((s) => s.id === state.selectedScenarioId) || cd.scenarios[0];

  $app.innerHTML = `
    <div class="container workspace-page">
      <div class="page-header">
        <div>
          <h1>Side-by-Side Lab</h1>
          <p>Compare 2–4 policies across hospital bill simulations, toggle “Show differences only”, or remove rows you don’t need.</p>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center">
          <label style="font-size:13.5px;font-weight:600;display:flex;align-items:center;gap:6px;cursor:pointer">
            <input type="checkbox" id="cmp-diff-only" ${state.diffOnly ? 'checked' : ''} /> Show differences only
          </label>
          <select id="cmp-si" style="width:auto;height:40px">
            ${state.meta.cover_tables.ladder.map((x) => `<option value="${x}" ${(state.profile.siLakhs || 10) === x ? 'selected' : ''}>Compare at ${lakh(x)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="card">
        <div>
          <h3 style="margin:0">Hospital Bill Simulator</h3>
          <p class="muted" style="margin:4px 0 0;font-size:14px">Pick a claim scenario to test exact insurer payout vs. your out-of-pocket spend.</p>
        </div>
        <div class="scenario-pills">
          ${cd.scenarios
            .map(
              (s) => `<button type="button" class="chip-btn ${s.id === scenario.id ? 'on' : ''}" data-scen="${h(s.id)}">${h(s.title)}</button>`
            )
            .join('')}
        </div>
        <p class="muted" style="margin:12px 0 0;font-size:13px">${h(scenario.subtitle)}</p>

        <div class="sim-grid">
          ${cd.plans
            .map((p) => {
              const sim = p.simulations[scenario.id];
              return `<div class="sim-card">
                <div class="plan-ins">${h(p.insurer)}</div>
                <strong>${h(p.variant)}</strong>
                <div class="sim-big">
                  <div class="ins-pays"><small class="muted">Insurer Pays</small><strong class="mono">${inr(sim.insurer_pays_inr)}</strong></div>
                  <div class="you-pay" style="text-align:right"><small class="muted">You Pay</small><strong class="mono">${inr(sim.you_pay_inr)}</strong></div>
                </div>
                <div class="claim-mini-bar"><div class="claim-mini-fill" style="width:${sim.coverage_pct}%"></div></div>
                <div class="muted" style="font-size:12.5px;margin-top:8px">${sim.deductions.length ? sim.deductions.map((d) => `• ${h(d.label)}: -${inr(d.amount_inr)}`).join('<br>') : '✓ Full eligible bill covered (₹0 deduction)'}</div>
              </div>`;
            })
            .join('')}
        </div>
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
            <strong>Comparing (${cd.plans.length}/4):</strong>
            <select id="cmp-add-plan" style="width:auto;height:40px">
              <option value="">+ Add / swap plan…</option>
              ${activePlans.map((p) => `<option value="${p.id}">${h(p.insurer_name)} — ${h(p.variant)}</option>`).join('')}
            </select>
          </div>
          ${
            state.profile.excludedRows.length
              ? `<button class="btn-ghost sm" id="cmp-restore-rows" type="button">Restore ${state.profile.excludedRows.length} hidden factor(s)</button>`
              : ''
          }
        </div>

        <div class="table-scroll">
          <table class="cmp">
            <thead>
              <tr>
                <th>Coverage Factor</th>
                ${cd.plans
                  .map(
                    (p) => `<th>
                      <div class="plan-ins">${h(p.insurer)}</div>
                      <div style="font-size:15px;font-weight:700">${h(p.variant)}</div>
                      <div style="margin-top:6px;display:flex;gap:8px;align-items:center">
                        <span class="tag best">${p.score_100}/100</span>
                        ${cd.plans.length > 2 ? `<button class="link-btn" type="button" data-cmp-rm="${p.plan_id}">Remove</button>` : ''}
                      </div>
                    </th>`
                  )
                  .join('')}
              </tr>
            </thead>
            <tbody>
              ${cd.row_groups
                .map((g) => {
                  const rows = g.rows.filter((r) => !exclSet.has(r) && (!state.diffOnly || diffSet.has(r)));
                  if (!rows.length) return '';
                  return `<tr class="grp-row"><th colspan="${cd.plans.length + 1}">${h(g.name)}</th></tr>` +
                    rows
                      .map((rname) => {
                        const isDiff = diffSet.has(rname);
                        return `<tr class="${isDiff ? 'diff-row' : ''}">
                          <th>${h(rname)} ${rname !== 'Plan Type' ? `<button class="rm-row-btn" type="button" data-excl-row="${h(rname)}" title="Exclude from score & table">✕</button>` : ''}</th>
                          ${cd.plans
                            .map((p) => {
                              const cell = p.rows[rname] || {};
                              const noPip = ['Plan Type', 'Estimated Annual Premium', 'Cashless Hospital Network', 'Claim Settlement Ratio'].includes(rname);
                              return `<td>${noPip ? '' : pipHtml(cell.score)}${h(cell.text || 'Not disclosed')}</td>`;
                            })
                            .join('')}
                        </tr>`;
                      })
                      .join('');
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;

  document.getElementById('cmp-diff-only').onchange = (e) => {
    state.diffOnly = e.target.checked;
    renderCompare();
  };
  document.getElementById('cmp-si').onchange = (e) => {
    state.profile.siLakhs = +e.target.value;
    refreshCompare();
  };
  document.querySelectorAll('[data-scen]').forEach((b) => {
    b.onclick = () => {
      state.selectedScenarioId = b.dataset.scen;
      renderCompare();
    };
  });
  document.getElementById('cmp-add-plan').onchange = (e) => {
    const pid = +e.target.value;
    if (!pid || state.compareIds.includes(pid)) return;
    if (state.compareIds.length >= 4) state.compareIds = [...state.compareIds.slice(1), pid];
    else state.compareIds = [...state.compareIds, pid];
    refreshCompare();
  };
  document.querySelectorAll('[data-cmp-rm]').forEach((b) => {
    b.onclick = () => {
      state.compareIds = state.compareIds.filter((x) => x !== +b.dataset.cmpRm);
      refreshCompare();
    };
  });
  document.querySelectorAll('[data-excl-row]').forEach((b) => {
    b.onclick = () => {
      state.profile.excludedRows = [...state.profile.excludedRows, b.dataset.exclRow];
      refreshCompare();
    };
  });
  const rst = document.getElementById('cmp-restore-rows');
  if (rst) {
    rst.onclick = () => {
      state.profile.excludedRows = [];
      refreshCompare();
    };
  }
}

function switchView(view) {
  state.view = view;
  syncTabs();
  renderTray();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (view === 'home') renderHome();
  else if (view === 'find') refreshFind();
  else if (view === 'audit') {
    if (!state.auditData) runAudit();
    else renderAudit();
  } else if (view === 'compare') refreshCompare();
}

// ---------- BOOT ----------
async function boot() {
  state.meta = await api('/meta');
  state.cityReality = await api('/cover-calc', {
    members: state.profile.members,
    city: state.profile.city,
    planning_child: state.profile.planningChild,
    budget: state.profile.budget,
  });

  document.querySelectorAll('.nav-tab').forEach((b) => {
    b.onclick = () => switchView(b.dataset.view);
  });
  document.getElementById('brand-home').onclick = (e) => {
    e.preventDefault();
    switchView('home');
  };
  document.getElementById('btn-methodology').onclick = openMethodologyModal;
  document.getElementById('tray-clear').onclick = () => {
    state.compareIds = [];
    renderTray();
    if (state.view === 'find') renderFind();
  };
  document.getElementById('tray-go').onclick = () => switchView('compare');

  syncTabs();
  renderHome();
  renderTray();
}

boot().catch((err) => {
  $app.innerHTML = `<div class="container workspace-page"><div class="card"><div class="err-txt">Failed to load ClearCover: ${h(err.message)}</div></div></div>`;
});
