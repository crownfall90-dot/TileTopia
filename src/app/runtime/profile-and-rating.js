// Edit the profile: colour (free, any time) and nickname (the usual rename).

function openBannerFitting(initialId, initialKind = 'banner') {
  let curKind = initialKind || 'banner';
  let curId = initialId || '';
  if (!curId) {
    if (curKind === 'banner') curId = wallet.banner || 'meadow';
    else if (curKind === 'pic') curId = wallet.avatar || 'peasant';
    else if (curKind === 'shape') curId = wallet.avShape || 'round';
    else if (curKind === 'frame') curId = (wallet.frame && wallet.frame !== 'none' && FRAMES[wallet.frame]) ? wallet.frame : 'gold';
  }
  const old = $('#bannerFittingModal');
  if (old) old.remove();

  const modal = document.createElement('div');
  modal.id = 'bannerFittingModal';
  modal.className = 'over banner-fitting-modal';
  modal.style.position = 'fixed';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');

  const render = () => {
    // Resolve active banner for preview
    const previewBannerId = curKind === 'banner' ? curId : AV.equipped(wallet).bn;

    // Resolve active avatar, shape, and frame for preview
    const previewPicId = (curKind === 'pic') ? curId : wallet.avatar;
    const previewShape = (curKind === 'shape') ? curId : (curKind === 'banner' ? 'rect' : (wallet.avShape || 'round'));
    const previewFrame = (curKind === 'frame') ? curId : wallet.frame;

    const ring = FRAMES[previewFrame]?.ring || '';
    const col = wallet.color || '#3a7bd5';
    const name = profileName();
    const initial = (clean(name) || '?')[0].toUpperCase();
    // Check ownership and equipped status for the currently selected item
    let isOwned = false, isEquipped = false, itemPrice = 0, itemName = '', itemEarn = '';
    if (curKind === 'banner') {
      const bObj = AV.BANNERS[curId] || AV.BANNERS.meadow;
      itemName = bObj.name;
      itemPrice = bObj.price;
      isOwned = AV.owns(wallet, 'banner', curId);
      isEquipped = (wallet.banner === curId && wallet.avShape === 'rect');
    } else if (curKind === 'pic') {
      const pObj = AV.PICS[curId] || AV.PICS.peasant;
      itemName = pObj.name;
      itemPrice = pObj.price;
      isOwned = AV.owns(wallet, 'pic', curId);
      isEquipped = (wallet.avatar === curId);
    } else if (curKind === 'shape') {
      const sObj = AV.SHAPES[curId] || AV.SHAPES.round;
      itemName = sObj.name;
      itemPrice = sObj.price;
      isOwned = (curId === 'round' || AV.owns(wallet, 'shape', curId));
      isEquipped = ((wallet.avShape || 'round') === curId);
    } else if (curKind === 'frame') {
      const fObj = FRAMES[curId] || FRAMES.gold;
      itemName = fObj.name;
      itemPrice = fObj.price || 0;
      itemEarn = fObj.earn || '';
      isOwned = (curId === 'none' || (wallet.frames || []).includes(curId) || (!fObj.price && !fObj.earn));
      isEquipped = ((wallet.frame || 'none') === curId);
    }

    const canAfford = COINS.canPay(wallet, itemPrice);

    const scrollTop = modal.querySelector('.bf-modal-card')?.scrollTop || 0;
    const galleryScroll = modal.querySelector('.bf-banner-grid')?.scrollTop || 0;
    const activeLayout = (AV.PROFILE_LAYOUTS && AV.PROFILE_LAYOUTS[wallet.profileLayout]) ? wallet.profileLayout : 'classic';
    const activeFrameShape = (wallet.avFrameShape === 'square' || wallet.avFrameShape === 'round') ? wallet.avFrameShape : 'round';
    const previewFrameShape = curKind === 'shape'
      ? (curId === 'square' ? 'square' : 'round')
      : activeFrameShape;
    const stageHtml = PG.ui.playerCard.renderProfileHeroHtml({
      ...AV.publicLook({av: previewPicId, sh: previewShape, bn: previewBannerId, fsh: previewFrameShape, ly: activeLayout}),
      name, col, frameRing: ring, statusText: myStatus(), level: PROG.lvl
    });

    // Build carousel for the active category
    let carouselHtml = '';
    if (curKind === 'banner') {
      carouselHtml = Object.entries(AV.BANNERS).map(([bId, b]) => {
        const owned = AV.owns(wallet, 'banner', bId);
        const equipped = (wallet.banner === bId && wallet.avShape === 'rect');
        const sel = (bId === curId);
        return `
          <button class="bf-card${sel ? ' sel' : ''}${equipped ? ' on' : ''}" data-bid="${bId}" type="button" aria-pressed="${sel}">
            <div class="bf-thumb"><img src="${b.src}" alt="" loading="lazy" decoding="async">
              ${equipped ? '<span class="bf-tag eq">Надет</span>' : (owned ? '<span class="bf-tag ow">Куплен</span>' : `<span class="bf-tag pr">${COINS.priceTag(b.price)}</span>`)}
            </div>
            <span class="bf-name">${b.name}</span>
          </button>
        `;
      }).join('');
    } else if (curKind === 'pic') {
      carouselHtml = Object.entries(AV.PICS).map(([pId, p]) => {
        const owned = AV.owns(wallet, 'pic', pId);
        const equipped = (wallet.avatar === pId);
        const sel = (pId === curId);
        return `
          <button class="bf-card${sel ? ' sel' : ''}${equipped ? ' on' : ''}" data-pid="${pId}" type="button">
            <div class="bf-thumb" style="background-image:url(${p.src});background-position:${p.pos || 'center'};background-size:cover">
              ${equipped ? '<span class="bf-tag eq">Надет</span>' : (owned ? '<span class="bf-tag ow">Куплен</span>' : `<span class="bf-tag pr">${COINS.priceTag(p.price)}</span>`)}
            </div>
            <span class="bf-name">${p.name}</span>
          </button>
        `;
      }).join('');
    } else if (curKind === 'shape') {
      carouselHtml = Object.entries(AV.SHAPES).map(([sId, s]) => {
        const owned = (sId === 'round' || AV.owns(wallet, 'shape', sId));
        const equipped = ((wallet.avShape || 'round') === sId);
        const sel = (sId === curId);
        return `
          <button class="bf-card${sel ? ' sel' : ''}${equipped ? ' on' : ''}" data-sid="${sId}" type="button">
            <div class="bf-thumb" style="display:grid;place-items:center;background:rgba(255,255,255,0.06)">
              <span class="av big${sId === 'rect' ? ' sh-rect' : (sId === 'square' ? ' sh-square' : '')}" style="--c:${col};width:42px;height:42px">${initial}</span>
              ${equipped ? '<span class="bf-tag eq">Надета</span>' : (owned ? '<span class="bf-tag ow">Куплена</span>' : `<span class="bf-tag pr">${COINS.priceTag(s.price)}</span>`)}
            </div>
            <span class="bf-name">${s.name}</span>
          </button>
        `;
      }).join('');
    } else if (curKind === 'frame') {
      carouselHtml = Object.entries(FRAMES).filter(([fId]) => fId !== 'none').map(([fId, f]) => {
        const owned = (wallet.frames || []).includes(fId) || (!f.price && !f.earn);
        const equipped = ((wallet.frame || 'none') === fId);
        const sel = (fId === curId);
        return `
          <button class="bf-card${sel ? ' sel' : ''}${equipped ? ' on' : ''}" data-fid="${fId}" type="button">
            <div class="bf-thumb" style="display:grid;place-items:center;background:rgba(255,255,255,0.06)">
              <span class="av big fr" style="--c:${col};--fr:${f.ring || ''};width:42px;height:42px">${initial}</span>
              ${equipped ? '<span class="bf-tag eq">Надета</span>' : (owned ? '<span class="bf-tag ow">Куплена</span>' : `<span class="bf-tag pr">${f.earn ? '🔒' : COINS.priceTag(f.price || 0)}</span>`)}
            </div>
            <span class="bf-name">${f.name}</span>
          </button>
        `;
      }).join('');
    }

    const priceSubHtml = isEquipped
      ? 'Надето сейчас'
      : isOwned
        ? 'В коллекции · можно надеть'
        : itemEarn
          ? `Награда: ${itemEarn}`
          : `Стоимость: ${COINS.priceTag(itemPrice)}`;

    const layouts = Object.entries(AV.PROFILE_LAYOUTS || {
      classic: {name: 'Классический'},
      center: {name: 'По центру'},
      split: {name: 'Визитка'},
      compact: {name: 'Компакт'}
    });
    const variantsHtml = `
      <div class="bf-variants-bar">
        <div class="bf-var-row">
          <span class="bf-var-lbl">Вид профиля</span>
          <div class="bf-var-chips">
            ${layouts.map(([id, l]) => `<button class="chip${activeLayout === id ? ' pri' : ''}" data-layout="${id}" type="button" aria-pressed="${activeLayout === id}">${l.name}</button>`).join('')}
          </div>
        </div>
        <div class="bf-var-row">
          <span class="bf-var-lbl">Рамка иконки</span>
          <div class="bf-var-chips">
            <button class="chip${activeFrameShape === 'round' ? ' pri' : ''}" data-fshape="round" type="button" aria-pressed="${activeFrameShape === 'round'}">Круглая</button>
            <button class="chip${activeFrameShape === 'square' ? ' pri' : ''}" data-fshape="square" type="button" aria-pressed="${activeFrameShape === 'square'}">Квадратная</button>
          </div>
        </div>
      </div>
    `;

    // Action button
    let actionBtnHtml = '';
    if (isEquipped) {
      actionBtnHtml = `<button class="ghostbtn bf-action-btn" id="bfUnequipBtn">Снять</button>`;
    } else if (isOwned) {
      actionBtnHtml = `<button class="cta wide bf-action-btn" id="bfEquipBtn">Надеть «${itemName}»</button>`;
    } else if (itemEarn) {
      actionBtnHtml = `<button class="ghostbtn bf-action-btn" disabled>🔒 ${itemEarn}</button>`;
    } else if (curKind === 'banner' && !AV.owns(wallet, 'shape', 'rect')) {
      actionBtnHtml = `<button class="cta wide bf-action-btn lock" id="bfNeedShapeBtn">Открыть баннеры (${COINS.priceTag(AV.SHAPES.rect.price)}) · этот ${COINS.priceTag(itemPrice)}</button>`;
    } else {
      actionBtnHtml = `<button class="cta wide bf-action-btn${!canAfford ? ' poor' : ''}" id="bfBuyBtn" ${!canAfford ? 'disabled' : ''}>Купить за ${COINS.priceTag(itemPrice)} и надеть</button>`;
    }

    modal.innerHTML = `
      <div class="ocard bf-modal-card">
        <div class="bf-top">
          <div class="bf-title-row">
            <div class="bf-title-wrap">
              <h3 class="bf-title">${itemName || 'Предмет'}</h3>
              <p class="bf-sub">${priceSubHtml}</p>
            </div>
            <button class="iconbtn bf-close" id="bfCloseBtn" aria-label="Закрыть">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>

        </div>

        <div class="bf-stage">${stageHtml}</div>
        ${variantsHtml}

        <div class="bf-carousel-wrap">
          <div class="bf-cat-tabs" style="display:flex;gap:6px;margin-bottom:8px;overflow-x:auto">
            <button class="chip${curKind === 'banner' ? ' pri' : ''}" data-cat="banner">Баннеры</button>
            <button class="chip${curKind === 'pic' ? ' pri' : ''}" data-cat="pic">Аватарки</button>
            <button class="chip${curKind === 'shape' ? ' pri' : ''}" data-cat="shape">Формы</button>
            <button class="chip${curKind === 'frame' ? ' pri' : ''}" data-cat="frame">Рамки</button>
          </div>
          <div class="bf-carousel${curKind === 'banner' ? ' bf-banner-grid' : ''}" id="bfCarousel">${carouselHtml}</div>
        </div>

        <div class="bf-foot">
          ${actionBtnHtml}
        </div>
      </div>
    `;

    const closeBtn = modal.querySelector('#bfCloseBtn');
    if (closeBtn) closeBtn.onclick = () => modal.remove();

    modal.querySelector('.bf-modal-card').scrollTop = scrollTop;
    const gallery = modal.querySelector('.bf-banner-grid');
    if (gallery) gallery.scrollTop = galleryScroll;

    modal.querySelectorAll('[data-layout]').forEach(b => {
      b.onclick = () => {
        wallet.profileLayout = b.dataset.layout;
        saveWallet(); syncPublicProfile(); renderProfile(); renderMenuProfile();
        beep('tap');
        render();
      };
    });

    modal.querySelectorAll('[data-fshape]').forEach(b => {
      b.onclick = () => {
        wallet.avFrameShape = b.dataset.fshape === 'square' ? 'square' : 'round';
        saveWallet(); syncPublicProfile(); renderProfile(); renderMenuProfile();
        beep('tap');
        render();
      };
    });

    modal.querySelectorAll('[data-cat]').forEach(b => {
      b.onclick = () => {
        curKind = b.dataset.cat;
        if (curKind === 'banner') curId = wallet.banner || 'meadow';
        else if (curKind === 'pic') curId = wallet.avatar || 'peasant';
        else if (curKind === 'shape') curId = wallet.avShape || 'round';
        else if (curKind === 'frame') curId = (wallet.frame && wallet.frame !== 'none' && FRAMES[wallet.frame]) ? wallet.frame : 'gold';
        render();
      };
    });

    modal.querySelectorAll('.bf-card').forEach(c => {
      c.onclick = () => {
        if (c.dataset.bid) curId = c.dataset.bid;
        else if (c.dataset.pid) curId = c.dataset.pid;
        else if (c.dataset.sid) curId = c.dataset.sid;
        else if (c.dataset.fid) curId = c.dataset.fid;
        render();
        modal.querySelector('.bf-card.sel')?.focus({preventScroll: true});
      };
    });

    const equipBtn = modal.querySelector('#bfEquipBtn');
    if (equipBtn) {
      equipBtn.onclick = () => {
        if (curKind === 'banner') {
          wallet.avShape = 'rect';
          wallet.banner = curId;
        } else if (curKind === 'pic') {
          wallet.avatar = curId;
        } else if (curKind === 'shape') {
          wallet.avShape = curId;
        } else if (curKind === 'frame') {
          wallet.frame = curId;
        }
        beep('coin');
        saveWallet();
        syncPublicProfile();
        renderProfile();
        renderMenuProfile();
        if (typeof renderShop === 'function') renderShop();
        if (typeof renderItems === 'function') renderItems();
        toastAny(`«${itemName}» надето!`);
        render();
      };
    }

    const unequipBtn = modal.querySelector('#bfUnequipBtn');
    if (unequipBtn) {
      unequipBtn.onclick = () => {
        if (curKind === 'banner') wallet.banner = '';
        else if (curKind === 'pic') wallet.avatar = '';
        else if (curKind === 'shape') wallet.avShape = 'round';
        else if (curKind === 'frame') wallet.frame = 'none';
        saveWallet();
        syncPublicProfile();
        renderProfile();
        renderMenuProfile();
        if (typeof renderShop === 'function') renderShop();
        if (typeof renderItems === 'function') renderItems();
        toastAny('Предмет снят');
        render();
      };
    }

    const buyBtn = modal.querySelector('#bfBuyBtn');
    if (buyBtn) {
      buyBtn.onclick = () => {
        if (itemEarn) return;
        if (!COINS.canPay(wallet, itemPrice)) return toastAny(COINS.lackText(wallet, itemPrice));
        if (curKind === 'banner') {
          const res = AV.buy(wallet, 'banner', curId);
          if (!res.ok) return;
          wallet.avShape = 'rect';
          wallet.banner = curId;
        } else if (curKind === 'pic') {
          const res = AV.buy(wallet, 'pic', curId);
          if (!res.ok) return;
          wallet.avatar = curId;
        } else if (curKind === 'shape') {
          const res = AV.buy(wallet, 'shape', curId);
          if (!res.ok) return;
          wallet.avShape = curId;
        } else if (curKind === 'frame') {
          COINS.pay(wallet, itemPrice);
          wallet.frames = [...(wallet.frames || []), curId];
          wallet.frame = curId;
        }
        beep('coin');
        saveWallet();
        syncPublicProfile();
        renderProfile();
        renderMenuProfile();
        if (typeof renderShop === 'function') renderShop();
        if (typeof renderItems === 'function') renderItems();
        toastAny(`Куплено и надето: ${itemName}`);
        render();
      };
    }

    const needShapeBtn = modal.querySelector('#bfNeedShapeBtn');
    if (needShapeBtn) {
      needShapeBtn.onclick = () => {
        if (!COINS.canPay(wallet, 2500)) return toastAny(COINS.lackText(wallet, 2500));
        COINS.pay(wallet, 2500);
        wallet.avShapes = [...(wallet.avShapes || []), 'rect'];
        wallet.avShape = 'rect';
        beep('coin');
        saveWallet();
        syncPublicProfile();
        renderProfile();
        renderMenuProfile();
        toastAny('Форма баннера открыта!');
        render();
      };
    }
  };

  render();
  document.body.append(modal);
}

function editProfile() {
  const box = document.createElement('div'); box.className = 'over'; box.style.position = 'fixed';
  const lk = AV.look(wallet), ring = myRing();
  box.innerHTML = `<div class="ocard prof"><div class="pav${ring ? ' fr' : ''}${lk.cls}" id="epAv" style="--c:${wallet.color};${ring ? `--fr:${ring};` : ''}${lk.style}">${(profileName()[0] || '?').toUpperCase()}</div><h3>Редактировать профиль</h3><p>Цвет игрока — в профиле и по умолчанию в партиях</p><span id="epAnchor"></span>
    <button class="cta wide" id="epName">Сменить никнейм · <i class="coin" style="display:inline-block;width:12px;height:12px"></i> ${RENAME_PRICE}</button><button class="ghostbtn" id="epLook">Образ, аватарка и рамка</button><button class="ghostbtn" id="epOk">Готово</button></div>`;
  document.body.append(box);
  colorPick(box.querySelector('#epAnchor'), box.querySelector('#epAv'));
  const done = () => { box.remove(); renderProgress(); renderAccount(); renderMenuProfile(); };
  box.querySelector('#epOk').onclick = done;
  box.querySelector('#epName').onclick = () => { done(); renameDialog(); };
  box.querySelector('#epLook').onclick = () => { done(); openBannerFitting(wallet.banner || 'meadow'); };
  box.onclick = e => { if (e.target === box) done(); };
}
function renderHistory(el) {
  el = el || $('#historyList') || $('#ptab');
  if (!el) return;
  const rows = (() => { const a = jsonRead(GAME_HISTORY_KEY, []); return Array.isArray(a) ? a.filter(x => x && Array.isArray(x.players)) : []; })();
  if (typeof PG !== 'undefined' && PG.ui && PG.ui.progress && PG.ui.progress.renderHistoryHtml) {
    el.innerHTML = PG.ui.progress.renderHistoryHtml(rows, isFriend);
    el.querySelectorAll('.hadd').forEach(b => { b.onclick = () => { b.disabled = true; addFriend(b.dataset.uid, b.dataset.n, 'history'); }; });
    return;
  }
  if (!rows.length) { el.innerHTML = '<p class="shint">Здесь появятся ваши партии — сыграйте первую</p>'; return; }
  const when = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}.${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  const wins = rows.filter(r => {
    if (r.reason === 'draw' || r.reason === 'cancel') return false;
    const ps = (Array.isArray(r.players) ? r.players.slice() : []).sort((a, b) => (a.resigned ? 1 : 0) - (b.resigned ? 1 : 0) || (b.score || 0) - (a.score || 0));
    return Boolean(ps[0] && ps[0].me && !ps[0].resigned);
  }).length;
  const sum = `<div class="hsum"><b>${rows.length}</b> последних партий · 🏆 <b>${wins}</b> побед · онлайн <b>${rows.filter(r => /^o:/.test(r.id)).length}</b></div>`;
  el.innerHTML = sum + rows.map(r => {
    const ps = (Array.isArray(r.players) ? r.players.slice() : []).sort((a, b) => (a.resigned ? 1 : 0) - (b.resigned ? 1 : 0) || (b.score || 0) - (a.score || 0));
    const me = ps.findIndex(p => p.me), myPlayer = me >= 0 ? ps[me] : null, online = /^o:/.test(r.id);
    const head = r.reason === 'draw' ? 'Ничья' : (myPlayer && myPlayer.resigned) || r.reason === 'cancel' ? 'Поражение' : me === 0 ? '🏆 Победа' : me > 0 ? `${me + 1}-е место` : 'Партия';
    const who = ps.map(p => `<span class="hp${p.me ? ' me' : ''}"${online && p.uid && !p.me && !p.bot ? ` data-pl="${String(p.uid).replace(/[^\w-]/g, '').slice(0, 64)}" data-n="${clean(p.name)}" data-c="${validCol(p.col) ? p.col : ''}"` : ''}><i style="--c:${validCol(p.col) ? p.col : '#5b6684'}"></i>${clean(p.name)}${p.resigned ? ' <small style="color:var(--muted)">(сдался)</small>' : ''} <b>${+p.score || 0}</b>${online && p.uid && !p.me && !p.bot && !isFriend(p.uid) ? `<button class="chip hadd" data-uid="${String(p.uid).replace(/[^\w-]/g, '').slice(0, 64)}" data-n="${clean(p.name)}">+ в друзья</button>` : ''}</span>`).join('');
    return `<div class="quest hrow"><span class="qi">${online ? '🌐' : '🤖'}</span><span class="qt"><b>${head}</b><small>${when(r.at)} · ${online ? 'онлайн' : 'офлайн'}</small><span class="hps">${who}</span></span></div>`;
  }).join('');
  el.querySelectorAll('.hadd').forEach(b => { b.onclick = () => { b.disabled = true; addFriend(b.dataset.uid, b.dataset.n, 'history'); }; });
}
// "How to play": four panes behind tabs instead of one long page.
$('#rtabs').onclick = e => {
  const b = e.target.closest('[data-rt]'); if (!b) return;
  document.querySelectorAll('#rtabs button').forEach(x => x.setAttribute('aria-pressed', x === b));
  document.querySelectorAll('#scr-rules .rpane').forEach(p => { p.hidden = p.dataset.rp !== b.dataset.rt; });
  $('#scr-rules').scrollTop = 0;
};
function renderProgress() {
  renderProfile();
  renderTasks();
  const sheet = $('#roadQuestsSheet'); if (sheet && !sheet.hidden) renderRoadQuestsInSheet();
}
// The progress screen may have no tabs (the full-screen road): a missing element must not stop the game from starting.
if ($('#ptabs')) $('#ptabs').onclick = e => {
  const b = e.target.closest('[data-pt]'); if (!b) return;
  ptab = b.dataset.pt; roadScroll = ptab === 'road';
  renderTasks();
};

function onProgressClick(e) {
  const road = e.target.closest('[data-claimroad]');
  if (road) return claimRoadMilestone(road.dataset.claimroad);
  const q = e.target.closest('[data-claimq]'), a = e.target.closest('[data-claima]'), wq = e.target.closest('[data-claimwq]'), wch = e.target.closest('[data-claimwchest]');
  if (e.target.closest('[data-claimrq]')) {
    const rq = challengeNow(), RQ = challengeDef(); if (!RQ || rq.got || rq.n < RQ.n) return;
    rq.got = true; COINS.give(wallet, RQ.s, 'star'); beep('coin'); saveWallet(); progressDot(); renderProgress(); renderMenuProfile();
    toastAny(`Испытание пройдено! +${RQ.s} ${RQ.s === 1 ? 'звезда' : 'звезды'}`, 'ok', 'Награда'); return;
  }
  const rr = e.target.closest('[data-reroll]');
  if (rr) {   // one free swap a day: the quest goes, a fresh one (not on today's list) takes its place
    const it = PROG.q.find(x => x.id === rr.dataset.reroll);
    if (!it || it.got || PROG.qre === PROG.day) return;
    const next = PG.state.progress.rerollQuest(PROG.day, PROG.q.map(x => x.id), it.id); if (!next) return;
    Object.assign(it, {id: next, n: 0, got: false}); PROG.qre = PROG.day;
    saveWallet(); renderProgress(); toastAny('Задание заменено'); return;
  }
  if (q) { const it = PROG.q.find(x => x.id === q.dataset.claimq), Q = QUESTS.find(x => x.id === it.id); if (it.got || it.n < Q.n) return; it.got = true; wallet.gold += Q.g; toastAny(`Задание выполнено! +${Q.g} тайлов`); }
  else if (a) { const A = ACH.find(x => x.id === a.dataset.claima); if (PROG.ach[A.id] === 'got' || !A.ok(PROG.st, PROG.lvl)) return; PROG.ach[A.id] = 'got'; COINS.give(wallet, A.g, A.coin === 'star' ? 'star' : 'tile'); toastAny(`Достижение «${A.t}»! +${A.g} ${A.coin === 'star' ? '⭐' : 'тайлов'}`); }
  else if (wq) { const it = (PROG.wq || []).find(x => x.id === wq.dataset.claimwq), WQ = WEEKLY_ALL.find(x => x.id === it.id); if (!it || !WQ || it.got || it.n < WQ.n) return; it.got = true; wallet.gold += WQ.g; toastAny(`Цель недели выполнена! +${WQ.g} тайлов`); }
  else if (wch) { if (PROG.wchest || !PROG.wq || !PROG.wq.length || !PROG.wq.every(x => x.got)) return; PROG.wchest = true; wallet.gold += WEEKLY_CHEST_GOLD || 100; toastAny('Большой сундук недели открыт! +100 тайлов 🎉'); }
  else return;
  beep('coin'); saveWallet(); progressDot(); renderProgress(); if (typeof renderAchievements === 'function' && !$('#scr-achievements').hidden) renderAchievements(); renderMenuProfile(); renderMenuQuestBanner();
}
$('#ptab').addEventListener('click', onProgressClick);
if ($('#roadQuestsSheetBody')) $('#roadQuestsSheetBody').addEventListener('click', onProgressClick);
if ($('#achievementsContent')) $('#achievementsContent').addEventListener('click', onProgressClick);
/* Rating: cups from online games (1st +30, 2nd +15, 3rd +5, draw +10) in /leaders, top 50.
   The database rules let a player raise their own score by at most 30 a minute, so a big
   backlog goes up in steps. */
// board 'hex' is the Classic 2.0 rating: its own cups (PROG.hcups), its own upload mark (PROG.hup), its own node.
const profileRatingRetry = {};
async function syncRating(force, board, retry = false) {
  const hex = board === 'hex', have = hex ? PROG.hcups || 0 : PROG.cups, sent = hex ? PROG.hup || 0 : PROG.up;
  if (!FB || (sent === have && !force)) return;
  const bucket = hex ? 'hex' : 'classic';
  try {
    const tok = await fbToken(), target = have < sent ? have : Math.min(have, sent + 10);
    const uid = fbAuth.uid;
    const r = await fetch(`${FB.dbUrl}/${hex ? 'leaders_hex' : 'leaders'}/${uid}.json?auth=${tok}`, {method: 'PUT', body: JSON.stringify({n: profileName(), st: myStatus(), fr: FRAMES[wallet.frame] ? wallet.frame : '', ...AV.equipped(wallet), c: validCol(wallet.color) ? wallet.color : '', lv: PROG.lvl || 1, r: target, w: PROG.st.owins, t: {'.sv': 'timestamp'}})});
    if (fbAuth?.uid !== uid) return;
    if (r.ok) {
      clearTimeout(profileRatingRetry[bucket]);
      if (hex) PROG.hup = target; else PROG.up = target;
      saveWallet(); progressDot();
      if (target < have) setTimeout(() => syncRating(false, board), 61000);
      if (hex) return;
      try {
        const tr = await fetch(`${FB.dbUrl}/leaders.json?auth=${tok}&orderBy=%22r%22&limitToLast=10`);
        if (tr.ok) {
          const top10uids = Object.keys((await tr.json()) || {});
          const inTop = top10uids.includes(fbAuth.uid);
          if (!inTop) PROG.topSeen = false;
          PROG.inTop10 = inTop && !PROG.topSeen;
          saveWallet(); progressDot();
        }
      } catch (_) {}
    } else if (!retry && (r.status === 401 || r.status === 403)) {
      clearTimeout(profileRatingRetry[bucket]);
      profileRatingRetry[bucket] = setTimeout(() => {
        if (fbAuth?.uid === uid) syncRating(force, board, true);
      }, 61000);
    }
  } catch (_) {}
}
function syncPublicProfile() {
  presenceMark(true);
  if (PROG.cups > 0 || PROG.up > 0) syncRating(true);
  if (PROG.hcups > 0 || PROG.hup > 0) syncRating(true, 'hex');
}
let topScope = 'all', topBoard = 'classic';
let topRender = 0;

async function renderTop(customEl) {
  const el = customEl || $('#ratingContent') || $('#ptab');
  if (!el) return;
  const render = ++topRender;
  const friendsOnly = topScope === 'friends';
  let me = myUid() || 'me_player';
  const myName = profileName();
  const mySt = myStatus() || '';
  const hexBoard = topBoard === 'hex';
  const myCups = (PROG && (hexBoard ? PROG.hcups : PROG.cups)) || 0;   // never a made-up number: a new player has 0 cups
  const curWeek = (PG.state.progress && PG.state.progress.weekId) ? PG.state.progress.weekId() : 'Сезон 1';

  let rows = [];
  let boardLoaded = false;
  try {
    if (FB) {
      const tok = await fbToken();
      me = myUid() || 'me_player';
      if (friendsOnly) {
        if (registered()) await loadFriends();
        if (render !== topRender || myUid() !== me) return;
        const board = hexBoard ? 'leaders_hex' : 'leaders';
        const uids = registered() ? [me, ...friends.filter(f => f.mutual && !isPlayerBlocked(f.uid)).map(f => f.uid)] : [];
        const results = await Promise.all(uids.map(uid => fbGet(`${board}/${uid}`).then(row => ({...row, uid})).catch(() => null)));
        rows = results.filter(Boolean);
        boardLoaded = rows.length > 0;
      } else {
        const r = await fetch(`${FB.dbUrl}/${hexBoard ? 'leaders_hex' : 'leaders'}.json?auth=${tok}&orderBy=%22r%22&limitToLast=50`);
        if (r.ok) {
          rows = Object.entries((await r.json()) || {}).map(([uid, v]) => ({...v, uid}));
          boardLoaded = true;
        }
      }
    }
  } catch (_) {}
  if (render !== topRender || (myUid() || 'me_player') !== me) return;
  rows = rows.filter(x => x.r > 0).sort((a, b) => b.r - a.r);

  // The board shows real players only. Where it cannot be loaded (no network, the database says no) it is just the
  // player themself, with the real cups — never invented rivals or a made-up first place.
  // Ensure user is in rows
  if (!rows.some(x => x.uid === me)) {
    rows.push({uid: me, n: myName, st: mySt, r: myCups, fr: wallet.frame || 'none',
      c: wallet.color || '#3a7bd5', lv: PROG.lvl, ...AV.equipped(wallet)});
    rows.sort((a, b) => b.r - a.r);
  }

  const mine = rows.findIndex(x => x.uid === me);

  const escHtml = (PG.ui && PG.ui.escape && PG.ui.escape.escapeHtml) || (s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
  const safeHex = (PG.ui && PG.ui.escape && PG.ui.escape.safeColor) || (c => /^#[0-9a-f]{3,8}$/i.test(String(c ?? '').trim()) ? String(c).trim() : '#5b6684');
  const appearanceAttrs = row => `data-board="${hexBoard ? 'hex' : 'classic'}" data-av="${escHtml(row.av ?? '')}" data-sh="${escHtml(row.sh ?? 'round')}" data-bn="${escHtml(row.bn ?? '')}" data-lv="${+row.lv || 0}" data-t="${+row.t || 0}"`;
  const av = (x, i) => {
    const ring = (x.fr && FRAMES[x.fr]) ? FRAMES[x.fr].ring : (i === 0 ? FRAMES.gold.ring : (i === 1 ? FRAMES.royal.ring : (i === 2 ? FRAMES.emerald.ring : '')));
    const col = validCol(x.c) ? x.c : PALETTE[i % PALETTE.length].col;
    const initial = escHtml((clean(x.n) || '?')[0].toUpperCase());
    return `<span class="av${ring ? ' fr' : ''}" style="--c:${safeHex(col)};${ring ? `--fr:${ring}` : ''}">${initial}</span>`;
  };
  const stBadge = st => {
    const v = PG.state.status.shownStatus(st);
    return v ? `<span class="st-rank-badge">${escHtml(v)}</span>` : '';
  };

  // Top 3 Podium (2nd, 1st, 3rd)
  const podium = [1, 0, 2].map(i => {
    const p = rows[i];
    if (!p) return '<div class="pod empty"></div>';
    const place = i + 1;
    const crown = place === 1 ? '👑' : (place === 2 ? '🥈' : '🥉');
    const isMe = p.uid === me;
    const safeFr = (p.fr && FRAMES[p.fr]) ? p.fr : '';
    const safeC = validCol(p.c) ? p.c : '';
    const safeR = +p.r || 0;
    const safeName = escHtml(clean(p.n));
    return `
      <div class="pod p${place}${isMe ? ' me' : ''}" data-pl="${escHtml(p.uid)}" ${appearanceAttrs(p)} data-n="${safeName}" data-st="${escHtml(p.st || '')}" data-cups="${safeR}" data-fr="${escHtml(safeFr)}" data-c="${escHtml(safeC)}">
        <span class="pod-crown">${crown}</span>
        ${av(p, i)}
        <b class="pod-name">${safeName}${isMe ? ' (вы)' : ''}</b>
        ${stBadge(p.st)}
        <div class="pod-cups">🏆 ${safeR}</div>
        <div class="ped"><i>${place}</i></div>
      </div>
    `;
  }).join('');

  // 4th to 20th places
  const list = rows.slice(3, 20).map((x, k) => {
    const rank = k + 4;
    const isMe = x.uid === me;
    const safeFr = (x.fr && FRAMES[x.fr]) ? x.fr : '';
    const safeC = validCol(x.c) ? x.c : '';
    const safeR = +x.r || 0;
    const safeName = escHtml(clean(x.n));
    return `
      <div class="lead tile-lead-card${isMe ? ' me' : ''}" data-pl="${escHtml(x.uid)}" ${appearanceAttrs(x)} data-n="${safeName}" data-st="${escHtml(x.st || '')}" data-cups="${safeR}" data-fr="${escHtml(safeFr)}" data-c="${escHtml(safeC)}">
        <i class="rank-num">${rank}</i>
        ${av(x, k + 3)}
        <div class="lead-player-info">
          <div class="lead-name-row">
            <b>${safeName}${isMe ? ' (вы)' : ''}</b>
          </div>
          ${stBadge(x.st)}
        </div>
        <div class="lead-cups-badge">
          <span class="cup-ic">🏆</span>
          <b>${safeR}</b>
        </div>
      </div>
    `;
  }).join('');

  const myRow = (mine >= 20)
    ? (() => {
        const mr = rows[mine];
        const safeFr = (mr.fr && FRAMES[mr.fr]) ? mr.fr : '';
        const safeC = validCol(mr.c) ? mr.c : '';
        const safeR = +mr.r || 0;
        return `<div class="lead tile-lead-card me myrank" data-pl="${escHtml(mr.uid)}" ${appearanceAttrs(mr)} data-n="${escHtml(clean(mr.n))}" data-st="${escHtml(mr.st || '')}" data-cups="${safeR}" data-fr="${escHtml(safeFr)}" data-c="${escHtml(safeC)}"><i class="rank-num">${mine + 1}</i>${av(mr, mine)}<div class="lead-player-info"><div class="lead-name-row"><b>Вы</b></div>${stBadge(mr.st)}</div><div class="lead-cups-badge"><span class="cup-ic">🏆</span><b>${safeR}</b></div></div>`;
      })()
    : '';

  const boardTabs = `<div class="scope-tabs board-tabs"><button class="chip${hexBoard ? '' : ' pri'}" id="topBoardClassic">Классика</button><button class="chip${hexBoard ? ' pri' : ''}" id="topBoardHex">Классика 2.0</button></div>`;
  const scopeTabs = `<div class="scope-tabs"><button class="chip${topScope === 'all' ? ' pri' : ''}" id="topScopeAll">Все игроки (Топ-20)</button><button class="chip${topScope === 'friends' ? ' pri' : ''}" id="topScopeFriends">Среди друзей</button></div>`;
  const seasonTag = `<div style="text-align:center;color:var(--muted);font-size:12px;margin-bottom:8px">Лига · Сезон <b>${curWeek}</b></div>`;

  const emptyNote = rows.length < 4 ? `<p class="qnote" style="text-align:center">${friendsOnly && boardLoaded ? 'Здесь появятся друзья, которые заработали кубки в этом режиме.' : (boardLoaded ? 'Пока вас мало в таблице — играйте онлайн и поднимайтесь выше.' : 'Таблица игроков сейчас недоступна. Здесь ваши кубки; рейтинг появится, когда связь вернётся.')}</p>` : '';
  el.innerHTML = boardTabs + seasonTag + scopeTabs + `<div class="podium">${podium}</div>` + `<div class="leader-tile-list">${list}</div>` + myRow + emptyNote + '<p class="qnote">Нажмите на игрока, чтобы посмотреть профиль · За победу в рейтинге +10 🏆</p>';

  const btnAll = el.querySelector('#topScopeAll'), btnFriends = el.querySelector('#topScopeFriends');
  if (btnAll) btnAll.onclick = () => { topScope = 'all'; renderTop(customEl); };
  if (btnFriends) btnFriends.onclick = () => { topScope = 'friends'; renderTop(customEl); };
  const bc = el.querySelector('#topBoardClassic'), bh = el.querySelector('#topBoardHex');
  if (bc) bc.onclick = () => { topBoard = 'classic'; renderTop(customEl); };
  if (bh) bh.onclick = () => { topBoard = 'hex'; renderTop(customEl); };

  // A tap on a player row or podium card opens the player card: the global [data-pl] handler does it
}
questsToday(); progressDot();
