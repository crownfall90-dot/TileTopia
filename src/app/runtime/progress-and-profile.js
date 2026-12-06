// Wiring for Road Quests Sheet and Quests Dot
function toggleRoadQuestsSheet(open) {
  const sheet = $('#roadQuestsSheet');
  if (!sheet) return;
  if (open) {
    sheet.hidden = false;
    renderRoadQuestsInSheet();
  } else {
    sheet.hidden = true;
    renderProgressRoad();
  }
}

function renderRoadQuestsInSheet() {
  const body = $('#roadQuestsSheetBody');
  if (body) body.innerHTML = rewardsHtml();
}
// Daily quests, weekly goals with the big chest, achievements: the list in the quests sheet of the progress screen.
// Days left of the challenge: the first one of a week ends on Wednesday, the second on Sunday.
function challengeLeftText() {
  const d = new Date(), wd = (d.getDay() + 6) % 7, left = wd < 3 ? 3 - wd : 7 - wd;
  return left <= 1 ? 'последний день' : `ещё ${left} дн.`;
}
function rewardsHtml() {
  questsWeekly();
  return PG.ui.progress.renderRewardsTabHtml({
    progQuests: PROG.q || [], questDefs: QUESTS, canReroll: PROG.qre !== PROG.day,
    progWeekly: PROG.wq || [], weeklyDefs: WEEKLY_ALL, weeklyChestGold: WEEKLY_CHEST_GOLD || 100, weeklyChestClaimed: !!PROG.wchest,
    challenge: challengeNow(), challengeDef: challengeDef(), challengeLeft: challengeLeftText(),
    achDefs: ACH, progAch: PROG.ach || {}, progStats: PROG.st || {}, progLvl: PROG.lvl || 1, rewardReady: rewardReady()
  });
}

setTimeout(() => {
  const bRoadQ = document.getElementById('btnRoadQuests');
  if (bRoadQ) bRoadQ.onclick = () => toggleRoadQuestsSheet(true);
  const bCloseRoadQ = document.getElementById('btnCloseRoadQuests');
  if (bCloseRoadQ) bCloseRoadQ.onclick = () => toggleRoadQuestsSheet(false);
}, 100);

function renderProgressRoad() {
  const track = $('#ptab');
  if (!track || ptab !== 'road') return;
  const myLvl = PROG.lvl || 1, myCups = (PROG.cups || 0) + (PROG.hcups || 0), claimed = wallet.roadClaimed || [];
  const need = xpNeed(myLvl), pct = Math.max(0, Math.min(100, 100 * PROG.xp / need));
  const unlocked = m => myLvl >= m.lvl && myCups >= m.cups;
  const next = PROGRESS_ROAD_MILESTONES.find(m => !unlocked(m));
  const head = `<div class="rd-head"><div class="rd-lvl"><b>${myLvl}</b><small>уровень</small></div><div class="rd-info"><b>Прогресс</b>`
    + `<div class="xpbar"><i style="width:${pct.toFixed(1)}%"></i></div><small>${PROG.xp} / ${need} опыта до ${myLvl + 1} уровня · 🏆 ${myCups}</small></div></div>`
    + `<p class="rd-next">${next ? `Следующая награда: <b>${next.title}</b> — ${next.lvl} уровень и ${next.cups} 🏆` : 'Вы прошли всю дорогу, дальше — новые сезоны'}</p>`;
  track.innerHTML = head + roadMapHtml(PROGRESS_ROAD_MILESTONES, unlocked, claimed);
  roadBridges();
  if (roadScroll) {   // opening the tab: bring the level the player is at into view
    roadScroll = false;
    const el = track.querySelector('.rd-player-marker') || track.querySelector('.rd-n.current-milestone') || track.querySelector('.rd-n.unlocked') || track.querySelector('.rd-n.next');
    const isHoriz = !!track.querySelector('.rd-map.rd-horiz');
    if (el) requestAnimationFrame(() => el.scrollIntoView(isHoriz ? { inline: 'center', block: 'nearest', behavior: 'smooth' } : { block: 'center', behavior: 'smooth' }));
  }
}

function claimRoadMilestone(id) {
  const m = PROGRESS_ROAD_MILESTONES.find(x => x.id === id);
  if (!m) return;
  const myLvl = PROG.lvl || 1, myCups = (PROG.cups || 0) + (PROG.hcups || 0);
  const isUnlocked = myLvl >= m.lvl && myCups >= m.cups;
  wallet.roadClaimed = wallet.roadClaimed || [];
  if (!isUnlocked || wallet.roadClaimed.includes(id)) return;
  wallet.roadClaimed.push(id);
  if (m.reward.gold) wallet.gold += m.reward.gold;
  if (m.reward.stars) COINS.give(wallet, m.reward.stars, 'star');
  if (m.reward.status) {
    if (!wallet.statuses) wallet.statuses = [];
    const stKey = /^(?:cu|sh|ex|ti):/.test(m.reward.status) ? m.reward.status : 'cu:' + m.reward.status;
    if (!wallet.statuses.includes(stKey)) wallet.statuses.push(stKey);
  }
  if (m.reward.frame && !(wallet.frames || []).includes(m.reward.frame)) {
    wallet.frames = [...(wallet.frames || []), m.reward.frame];
  }
  if (m.reward.fig) {
    if (!(wallet.owned || []).includes(m.reward.fig)) {
      wallet.owned = [...(wallet.owned || []), m.reward.fig];
    } else {
      wallet.gold += 100;
    }
  }
  // emoji / phrase rewards: collected, and straight into the deck while it has room
  for (const kind of ['emote', 'phrase']) {
    const id = m.reward[kind], R = PG.state.reactions;
    if (!id || !R.grant(wallet, kind, id)) continue;
    const key = kind === 'emote' ? 'emotes' : 'phrases', cur = R.deck(wallet, kind);
    if (cur.length < 5 && !cur.includes(id)) wallet[key] = [...cur, id];
    R.claimCollections(wallet);
    renderSayBox();
  }
  beep('coin');
  saveWallet();
  toastAny(`Награда «${m.title}» получена! 🎉`);
  renderProgress();
  renderMenuProfile();
  progressDot();
}

/* The whole nickname is always shown on the main screen: a long one gets a smaller font (down to 10 px), never "…". */
function fitNick(b) {
  if (!b) return;
  b.style.fontSize = '';
  requestAnimationFrame(() => {
    let px = parseFloat(getComputedStyle(b).fontSize) || 15;
    while (b.scrollWidth > b.clientWidth + 1 && px > 10) { px -= .5; b.style.fontSize = px + 'px'; }
  });
}
addEventListener('resize', () => fitNick(document.querySelector('#mprof .mpi b')));
function renderMenuProfile() {
  const el = $('#mprof'); if (!el) return;
  try { earnedCheck(); } catch (_) {}
  const nick = profileName();
  const name = nick === 'nickname' && !wallet.name && !wallet.guest ? 'Гость' : nick;
  const need = xpNeed(PROG.lvl), pct = Math.max(0, Math.min(100, 100 * PROG.xp / need));
  // The plate says who you are and how far to the next level, in words: «Уровень 3», «120 / 200 опыта», a bar.
  const lk = AV.look(wallet);
  const isBannerShape = (wallet.avShape === 'rect');
  const avFrameCls = isBannerShape && wallet.avFrameShape === 'square' ? ' sh-square' : '';
  const curBanner = isBannerShape && wallet.banner && AV.BANNERS[wallet.banner] && AV.owns(wallet, 'banner', wallet.banner) ? AV.BANNERS[wallet.banner] : null;
  el.classList.toggle('has-banner', isBannerShape && !!curBanner);
  if (isBannerShape && curBanner) {
    el.style.setProperty('--banner-bg', `url(${curBanner.src})`);
    el.style.setProperty('--banner-pos', curBanner.pos || 'center');
  } else {
    el.style.removeProperty('--banner-bg');
    el.style.removeProperty('--banner-pos');
  }
  el.innerHTML = `<div class="mprof-shade"></div><span class="av${myRing() ? ' fr' : ''}${lk.cls}${avFrameCls}" style="--c:${wallet.color};${myRing() ? `--fr:${myRing()};` : ''}${lk.style}">${(name[0] || '?').toUpperCase()}</span>`
    + `<span class="mpi"><b>${name}</b><span class="mpl"><em>Уровень ${PROG.lvl}</em><small>${PROG.xp} / ${need} опыта</small></span>`
    + `<i class="mxp" role="progressbar" aria-valuemin="0" aria-valuemax="${need}" aria-valuenow="${PROG.xp}" aria-label="Опыт до уровня ${PROG.lvl + 1}"><i style="width:${pct.toFixed(1)}%"></i></i></span>`;
  fitNick(el.querySelector('.mpi b'));
  // Under the plate: trophies (to the rating) and gold (to the shop).
  const st = $('#mstat');
  const tiles = COINS.balance(wallet, 'tile'), stars = COINS.balance(wallet, 'star');

  // Under the plate: the two currencies, plain (to the shop), then the trophies (to the rating).
  if (st) st.innerHTML = `<button class="mpg menu-cur-trio" data-go="shop" title="Витрина и кошелёк" aria-label="Тайлы: ${tiles}, Звёзды: ${stars}">`
    + `<span class="mcur-item c-tile" title="Тайлы"><i class="coin c-tile"></i><b>${tiles}</b></span>`
    + `<span class="mcur-sep"></span>`
    + `<span class="mcur-item c-star" title="Звёзды"><i class="coin c-star"></i><b>${stars}</b></span>`
    + `</button>`
    + `<button class="mpc" data-go="rating" title="Рейтинг игроков" aria-label="Кубки: ${PROG.cups || 0}. Открыть рейтинг"><svg class="cup-svg-ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffd875" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M6 9H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h2"/><path d="M18 9h2a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2h-2"/><path d="M6 3h12v7a6 6 0 0 1-12 0V3z"/><path d="M12 16v4"/><path d="M8 20h8"/></svg> <b class="cupsN">${PROG.cups || 0}</b><small>кубков</small><i>›</i></button>`;
  renderMenuQuestBanner();
}
function renderProfile() {
  const need = xpNeed(PROG.lvl), name = profileName();
  const isGuest = !(fbAuth && fbAuth.email);
  const mail = !isGuest ? String(fbAuth.email).replace(/[<>&"]/g, '') : 'Гостевой профиль';
  const profEl = $('#profile');
  if (profEl) {
    const appearance = AV.publicLook(AV.equipped(wallet));
    const pct = Math.max(0, Math.min(100, 100 * PROG.xp / need));
    const achGot = ACH.filter(a => PROG.ach[a.id] === 'got').length;
    const hero = PG.ui.playerCard.renderProfileHeroHtml({
      ...appearance, name, col: wallet.color, frameRing: myRing(), statusText: myStatus(), level: PROG.lvl,
      avFrameShape: wallet.avFrameShape || '', profileLayout: wallet.profileLayout || 'classic'
    });

    profEl.innerHTML = `
      ${hero}
      <div class="profile-own-actions">
          <button class="iconbtn prof-banner-btn" id="profBannerTry" aria-label="Примерить баннер" title="Примерить баннер">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
              <rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18"/><circle cx="7" cy="15" r="1.5"/>
            </svg>
          </button>
          <button class="iconbtn prof-edit-btn" id="profEdit" aria-label="Редактировать профиль" title="Настроить профиль">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>
            </svg>
          </button>
      </div>

      <div class="pclvl">
        <div class="lvl-badge">
          <b>${PROG.lvl}</b>
          <small>УР.</small>
        </div>
        <div class="pi">
          <div class="xp-meta">
            <b class="pl1">Уровень ${PROG.lvl}</b>
            <span class="xp-count">${PROG.xp} / ${need} XP</span>
          </div>
          <div class="xpbar"><i style="width:${pct.toFixed(1)}%"></i></div>
          <small class="xp-sub">До ${PROG.lvl + 1} уровня осталось ${Math.max(0, need - PROG.xp)} опыта</small>
        </div>
      </div>

      <div class="pchips">
        <button type="button" class="pchip-item cups-item" data-go="rating" title="Открыть рейтинг">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="pc-svg cup-svg">
            <path d="M6 9H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h2"/><path d="M18 9h2a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2h-2"/><path d="M6 3h12v7a6 6 0 0 1-12 0V3z"/><path d="M12 16v4"/><path d="M8 20h8"/>
          </svg>
          <div class="pchip-text">
            <b>${PROG.cups || 0}</b>
            <small>Кубков</small>
          </div>
        </button>
        <button type="button" class="pchip-item ach-item" data-go="achievements" title="Открыть достижения">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="pc-svg ach-svg">
            <circle cx="12" cy="14" r="6"/><path d="M8.5 8.5L7 3l5 3 5-3-1.5 5.5"/>
          </svg>
          <div class="pchip-text">
            <b>${achGot} <span class="tot">/ ${ACH.length}</span></b>
            <small>Наград</small>
          </div>
        </button>
      </div>

      <div class="pcoins" data-go="shop" title="Открыть Витрину">
        <div class="pcoin-card cu">
          <i class="coin c-tile"></i>
          <div class="pcoin-info">
            <b>${COINS.balance(wallet, 'tile')}</b>
            <small>Тайлы</small>
          </div>
        </div>
        <div class="pcoin-card au">
          <i class="coin c-star"></i>
          <div class="pcoin-info">
            <b>${COINS.balance(wallet, 'star')}</b>
            <small>Звёзды</small>
          </div>
        </div>
      </div>

      <button type="button" class="prof-items-btn" data-go="items">
        <span>🎒 Мои предметы, рамки и фигурки</span>
        <i>›</i>
      </button>

      ${FB ? `<div class="pacts">${isGuest
        ? '<button class="pact-btn guest-btn" data-hacct="in"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg><span>Войти или создать профиль</span><i class="pact-arr">›</i></button>'
        : '<button class="pact-btn logout-btn" data-hacct="out"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg><span>Выйти из аккаунта</span></button>'
      }</div>` : ''}
    `;
    const pe = $('#profEdit');
    if (pe) pe.onclick = editProfile;
    const pbt = $('#profBannerTry');
    if (pbt) pbt.onclick = () => openBannerFitting(wallet.banner || 'meadow');
    profEl.querySelectorAll('[data-hacct]').forEach(b => {
      b.onclick = () => {
        if (b.dataset.hacct === 'out') {
          confirmBox('Выйти из аккаунта?<br><small style="font-weight:500;color:var(--muted)">Прогресс сохранится в аккаунте. На этом устройстве начнётся новая игра, а войти можно будет в любой аккаунт</small>', 'Выйти', signOut);
        } else {
          accountDialog('login');
        }
      };
    });
  }

  const st = PROG.st = normalizeStats(PROG.st);
  const rate = st.games ? Math.round(100 * st.wins / st.games) : 0;
  const bm = st.byMode || {};
  const statsEl = $('#stats');
  if (statsEl) {
    statsEl.innerHTML = `
      <div class="sbig">
        <div class="sbig-card"><b>${st.games}</b><small>партий</small></div>
        <div class="sbig-card highlight"><b>${st.wins}</b><small>побед</small></div>
        <div class="sbig-card"><b>${rate}%</b><small>винрейт</small></div>
        <div class="sbig-card"><b>${st.best}</b><small>рекорд</small></div>
      </div>
      <div class="smastery">
        <div class="sec-title"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg> <span>Мастерство по режимам</span></div>
        ${PG.ui.progress.renderMasteryGrid(bm)}
      </div>
      ${PG.ui.progress.renderBuildingStats(st)}
    `;
  }
}

function renderTasks() {
  questsToday();
  if (ptab !== 'road') { ptab = 'road'; setTimeout(() => toggleRoadQuestsSheet(true)); }
  document.querySelectorAll('#ptabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.pt === ptab));
  ptabsDot();
  renderProgressRoad();
}
