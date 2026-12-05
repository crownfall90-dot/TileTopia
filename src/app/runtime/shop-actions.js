// Daily shop actions (buying & selecting items from daily 6-item showcase)

const escShopText = v => (PG.ui && PG.ui.escape && PG.ui.escape.escapeHtml)
  ? PG.ui.escape.escapeHtml(v)
  : String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function showStallCategoryModal(info) {
  const old = document.getElementById('stallHintModal'); if (old) old.remove();
  const m = document.createElement('div');
  m.id = 'stallHintModal';
  m.className = 'over stall-hint-modal';
  m.style.position = 'fixed';
  m.innerHTML = '<div class="ocard stall-hint-card">'
    + '<div class="shm-head"><div class="shm-icon">' + (info.icon || 'ℹ️') + '</div><h3>' + escShopText(info.title) + '</h3></div>'
    + '<div class="shm-body">'
    + '<div class="shm-row"><b>Что это такое:</b><p>' + escShopText(info.what) + '</p></div>'
    + '<div class="shm-row"><b>Где увидят:</b><p>' + escShopText(info.where) + '</p></div>'
    + '</div>'
    + '<button class="cta wide shm-btn" id="shmClose">Понятно</button>'
    + '</div>';
  document.body.append(m);
  const close = () => { m.classList.add('fading'); setTimeout(() => m.remove(), 160); };
  m.onclick = e => { if (e.target === m || e.target.closest('#shmClose')) close(); };
}

function showShopItemModal(kind, key, name, price) {
  const old = document.getElementById('shopItemModal');
  if (old) old.remove();
  const esc = (PG.ui && PG.ui.escape && PG.ui.escape.escapeHtml) ? PG.ui.escape.escapeHtml : v => String(v || '');

  // Fallback price resolution so the yellow buy button never hides or loses the price
  if (!Number.isFinite(price) || price <= 0) {
    if (kind === 'frame' && FRAMES[key]) price = FRAMES[key].price || 0;
    else if (kind === 'fig' && FIGS[key]) price = FIGS[key].price || 0;
    else if (kind === 'av') {
      const [ak, aid] = String(key || '').split(':');
      const tbl = ak === 'banner' ? AV.BANNERS : ak === 'shape' ? AV.SHAPES : AV.PICS;
      if (tbl && tbl[aid]) price = tbl[aid].price || 0;
    } else if (kind === 'status') {
      const st = PG.state?.status?.SHOP_STATUSES?.find(s => s.id === String(key || '').replace(/^sh:/, ''));
      if (st) price = st.price || 0;
    }
  }

  const desc = (typeof PG !== 'undefined' && PG.ui && PG.ui.shop && PG.ui.shop.getItemDescription)
    ? PG.ui.shop.getItemDescription(kind, key, name)
    : { type: 'Предмет витрины', what: 'Уникальный предмет коллекции.', where: 'Виден другим игрокам.' };

  const canAfford = COINS.canPay(wallet, price);

  const buildItemPreview = () => {
    if (kind === 'fig') {
      return '<div class="stall-modal-fig-art"><img src="' + figPreview(key) + '" alt="' + esc(name) + '"></div>';
    } else if (kind === 'frame') {
      const ring = (FRAMES[key] && FRAMES[key].ring) || '';
      return '<span class="av big' + (ring ? ' fr' : '') + '" style="--c:' + (wallet.color || '#3a7bd5') + ';' + (ring ? ('--fr:' + ring) : '') + ';width:64px;height:64px;font-size:24px">' + ((profileName()[0] || '?').toUpperCase()) + '</span>';
    } else if (kind === 'status') {
      return '<span class="stchip stall-chip" style="font-size:15px;padding:7px 16px;max-width:92%;text-align:center">' + esc(name) + '</span>';
    } else if (kind === 'emote') {
      return '<span style="font-size:48px;line-height:1">' + esc(key) + '</span>';
    } else if (kind === 'phrase') {
      return '<div class="chat-bubble" style="font-size:14px;padding:8px 16px;max-width:90%;text-align:center">' + esc(key) + '</div>';
    } else {
      const parts = (key || '').split(':');
      const avKind = parts[0], avId = parts[1];
      if (avKind === 'shape') {
        return '<span class="av big sh-' + esc(avId) + '" style="--c:' + (wallet.color || '#3a7bd5') + ';width:60px;height:60px;font-size:22px">' + ((profileName()[0] || '?').toUpperCase()) + '</span>';
      }
      const it = (avKind === 'banner' ? AV.BANNERS : AV.PICS)[avId];
      const shape = avKind === 'banner' ? ' sh-rect' : '';
      return '<span class="av big' + shape + ' pic" style="--c:' + (wallet.color || '#3a7bd5') + ';--pic:url(' + (it ? it.src : '') + ');--pp:' + (it ? it.pos : 'center') + ';width:64px;height:64px"></span>';
    }
  };

  const buildTryProfilePreview = () => {
    const curEq = AV.equipped(wallet);
    let av = curEq.av, sh = curEq.sh, bn = curEq.bn;
    let fsh = wallet.avFrameShape || '';
    let frameRing = myRing();
    let statusText = myStatus();
    if (kind === 'frame') {
      frameRing = (FRAMES[key] && FRAMES[key].ring) || '';
    } else if (kind === 'status') {
      const st = PG.state?.status?.SHOP_STATUSES?.find(s => s.id === String(key || '').replace(/^sh:/, ''));
      statusText = st ? st.text : name;
    } else if (kind === 'av') {
      const [ak, aid] = String(key || '').split(':');
      if (ak === 'banner') { sh = 'rect'; bn = aid; }
      else if (ak === 'pic') { av = aid; }
      else if (ak === 'shape') {
        if (aid === 'rect') { sh = 'rect'; bn = bn || wallet.banner || 'meadow'; }
        else { sh = aid; fsh = aid; }
      }
    }
    const look = AV.publicLook({ av, sh, bn, fsh, ly: wallet.profileLayout || 'classic' });
    return `<div class="stall-modal-try-stage">${PG.ui.playerCard.renderProfileHeroHtml({
      ...look, name: profileName(), col: wallet.color || '#3a7bd5', frameRing, statusText, level: PROG.lvl
    })}</div>`;
  };

  const canTryInProfile = kind === 'frame' || kind === 'av' || kind === 'status';
  let trying = false;

  const modal = document.createElement('div');
  modal.id = 'shopItemModal';
  modal.className = 'over shop-item-modal';
  modal.style.position = 'fixed';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');

  const renderModal = () => {
    const topVisual = trying && canTryInProfile
      ? buildTryProfilePreview()
      : `<div class="stall-modal-preview">${buildItemPreview()}</div>`;
    const tryLabel = trying ? 'Показать предмет' : 'Примерить';
    modal.innerHTML = `
    <div class="ocard stall-modal-card">
      <div class="stall-modal-top">
        ${topVisual}
        <button class="iconbtn stall-modal-close" data-close-modal="1" aria-label="Закрыть">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <div class="stall-modal-heading">
        <h3 class="stall-modal-title">${esc(name)}</h3>
        <span class="stall-modal-badge">${desc.type}</span>
      </div>
      <div class="stall-modal-details">
        <div class="stall-modal-block">
          <span class="stall-modal-lbl">Что это такое:</span>
          <p class="stall-modal-txt">${desc.what}</p>
        </div>
        <div class="stall-modal-block">
          <span class="stall-modal-lbl">Где увидят:</span>
          <p class="stall-modal-txt">${desc.where}</p>
        </div>
      </div>
      <div class="stall-modal-foot">
        ${canTryInProfile ? `<button class="ghostbtn stall-modal-try-btn" id="stallModalTryBtn" style="width:100%;margin-bottom:8px;border-color:rgba(242,184,75,0.6);color:#ffd875"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="display:inline-block;vertical-align:-3px;margin-right:6px"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>${tryLabel}</button>` : ''}
        <button class="cta wide stall-modal-buy-btn${!canAfford ? ' poor' : ''}" id="stallModalBuyBtn">
          <span class="stall-modal-buy-text">Купить</span><span class="stall-modal-buy-sep">·</span><span class="stall-modal-buy-price">${COINS.priceTag(price)}</span>
        </button>
        <button class="ghostbtn" data-close-modal="1">Назад</button>
      </div>
    </div>
  `;
  };
  renderModal();

  document.body.append(modal);

  const close = () => {
    document.removeEventListener('keydown', onKey);
    modal.remove();
  };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);

  modal.addEventListener('click', e => {
    if (e.target.closest('[data-close-modal]') || e.target === modal) {
      close();
      return;
    }
    const tryBtn = e.target.closest('#stallModalTryBtn');
    if (tryBtn) {
      trying = !trying;
      beep('tap');
      renderModal();
      return;
    }
    const buyBtn = e.target.closest('#stallModalBuyBtn');
    if (buyBtn) {
      if (kind === 'av' && key && key.startsWith('banner:') && !AV.owns(wallet, 'shape', 'rect')) {
        toastAny('Недоступно: сначала откройте форму баннера', 'bad');
        return;
      }
      if (!COINS.canPay(wallet, price)) {
        toastAny(COINS.lackText(wallet, price));
        return;
      }
      close();
      if (kind === 'emote' || kind === 'phrase') {
        buyReaction(kind, key);
      } else if (kind === 'av') {
        const [k, id] = key.split(':');
        buyAvatarItem(k, id);
      } else if (kind === 'fig') {
        const f = FIGS[key];
        if (!f || (wallet.owned || []).includes(key) || !COINS.pay(wallet, price)) return;
        wallet.owned = [...(wallet.owned || []), key];
        beep('coin');
        track('spend_virtual_currency', {item_name: 'fig_' + key, virtual_currency_name: 'gold', value: price});
        pickFig(key);
        toastAny('Фигурка «' + (f ? f.name : key) + '» — ваша!');
      } else if (kind === 'frame') {
        const f = FRAMES[key];
        if (!f || (wallet.frames || []).includes(key) || !COINS.pay(wallet, price)) return;
        wallet.frames = [...(wallet.frames || []), key];
        wallet.frame = key;
        beep('coin');
        track('spend_virtual_currency', {item_name: 'frame_' + key, virtual_currency_name: 'gold', value: price});
        saveWallet(); syncPublicProfile();
        renderShop();
        renderMenuProfile();
        toastAny('Рамка «' + (f ? f.name : key) + '» — ваша!');
      } else if (kind === 'status') {
        const cleanId = String(key || '').replace(/^sh:/, '');
        const st = PG.state.status.SHOP_STATUSES.find(s => s.id === cleanId);
        if (!st) return;
        const fullKey = 'sh:' + cleanId;
        if ((wallet.statuses || []).includes(fullKey) || !COINS.pay(wallet, price)) return;
        const stName = st.text;
        wallet.statuses = [...(wallet.statuses || []), fullKey];
        wallet.statusKey = fullKey;
        wallet.status = stName;
        beep('coin');
        track('spend_virtual_currency', {item_name: 'status_' + cleanId, virtual_currency_name: 'gold', value: price});
        saveWallet(); syncPublicProfile();
        renderShop();
        renderMenuProfile();
        toastAny('Статус «' + stName + '» надет!');
      }
    }
  });
}

(function initDailyShop() {
  const STALL_CAT_INFO = {
    'stall-avatars': {
      icon: '🖼️',
      title: 'Прилавок картинок профиля',
      what: 'Аватарки, уникальные прямоугольные баннеры и новые формы обрамления аватара.',
      where: 'В главном меню, окне профиля и карточке игрока для всех соперников.'
    },
    'stall-figures': {
      icon: '♟️',
      title: 'Прилавок резных фигурок',
      what: 'Уникальные фигурки персонажей (миплы), которыми вы совершаете ходы и занимаете владения.',
      where: 'На игровом столе во время партий и на пьедестале в карточке профиля.'
    },
    'stall-frames': {
      icon: '👑',
      title: 'Прилавок благородных рамок',
      what: 'Художественные золотые, серебряные, резные и мистические оправы для аватара.',
      where: 'Вокруг вашего аватара в меню, профиле, чате и за игровым столом.'
    },
    'stall-statuses': {
      icon: '📜',
      title: 'Прилавок почётных статусов',
      what: 'Благородные титулы и почётные звания, подчёркивающие ваш опыт и характер.',
      where: 'Под вашим именем в главном меню, профиле и списке игроков в лобби.'
    },
    'stall-emotes': {
      icon: '🎭',
      title: 'Прилавок живых эмоций',
      what: 'Быстрые анимированные реакции для живого выражения эмоций в партии.',
      where: 'В круговом меню реакций во время онлайн и локальных партий.'
    },
    'stall-phrases': {
      icon: '💬',
      title: 'Прилавок крылатых фраз',
      what: 'Тактические реплики и остроумные цитаты для общения с соперниками.',
      where: 'В быстром чате во время партии над вашим аватаром.'
    }
  };

  document.addEventListener('click', e => {
    const hintBtn = e.target.closest('[data-stall-hint], .stall-hint-btn');
    if (hintBtn) {
      e.preventDefault();
      e.stopPropagation();
      let cat = hintBtn.dataset.stallHint || '';
      if (!cat) {
        const stallEl = hintBtn.closest('.shop-stall');
        if (stallEl) {
          const match = stallEl.className.match(/stall-[a-z]+/);
          if (match) cat = match[0];
        }
      }
      const info = STALL_CAT_INFO[cat] || {
        icon: 'ℹ️',
        title: 'О прилавке',
        what: 'Уникальные предметы для украшения профиля и игрового стола.',
        where: 'В вашем профиле и во время партий.'
      };
      showStallCategoryModal(info);
      return;
    }

    const buyBtn = e.target.closest('[data-daily-buy]');
    if (buyBtn) {
      const parts = buyBtn.dataset.dailyBuy.split('|');
      const kind = parts[0], key = kind === 'status' ? parts[1].replace(/^sh:/, '') : parts[1], price = +parts[2];
      const card = buyBtn.closest('[data-stall-card]');
      const cardName = card ? card.dataset.name : key;
      showShopItemModal(kind, key, cardName, price);
      return;
    }

    const stallCard = e.target.closest('[data-stall-card]');
    if (stallCard && !e.target.closest('[data-daily-pick]')) {
      const kind = stallCard.dataset.kind;
      const rawKey = stallCard.dataset.key;
      const key = kind === 'status' ? String(rawKey || '').replace(/^sh:/, '') : rawKey;
      const name = stallCard.dataset.name;
      const price = +stallCard.dataset.price;
      showShopItemModal(kind, key, name, price);
      return;
    }

    const pickBtn = e.target.closest('[data-daily-pick]');
    if (pickBtn) {
      const [kind, key] = pickBtn.dataset.dailyPick.split('|');
      if (kind === 'fig') {
        pickFig(key);
      } else if (kind === 'frame') {
        wallet.frame = key; saveWallet(); syncPublicProfile(); renderShop(); renderMenuProfile();
        toastAny('Рамка надета!');
      } else if (kind === 'status') {
        const fullKey = key.startsWith('sh:') ? key : 'sh:' + key;
        const st = PG.state.status.SHOP_STATUSES.find(s => s.id === key.replace('sh:', ''));
        wallet.statusKey = fullKey;
        if (st) wallet.status = st.text;
        saveWallet(); syncPublicProfile(); renderShop(); renderMenuProfile();
        toastAny('Статус надет!');
      }
      return;
    }

    // Top menu leaderboard button
    const rankBtn = e.target.closest('#btnMenuLeaderboard, #btnMenuRating, #btnMenuRatingCard');
    if (rankBtn) {
      show('rating');
    }
  });
})();

window.show = show; window.wallet = wallet; window.renderProfile = renderProfile; window.saveWallet = saveWallet;
window.openSetup = openSetup;
show(isApp ? 'menu' : 'game');
