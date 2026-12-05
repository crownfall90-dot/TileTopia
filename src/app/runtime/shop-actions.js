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
  const [avKind, avId] = kind === 'av' ? key.split(':') : [];
  const status = kind === 'status' && PG.state.status.SHOP_STATUSES.find(s => s.id === key);
  const avItem = (avKind === 'shape' ? AV.SHAPES : avKind === 'banner' ? AV.BANNERS : AV.PICS)[avId];
  const itemPrice = kind === 'av' ? avItem?.price : kind === 'frame' ? FRAMES[key]?.price
    : kind === 'fig' ? FIGS[key]?.price : kind === 'status' ? status?.price : PG.state.reactions.price(kind, key);
  if (Number.isFinite(itemPrice)) price = itemPrice;
  if (!Number.isFinite(price)) return;

  const desc = PG.ui.shop.getItemDescription(kind, key, name);
  const shapePrice = AV.SHAPES.rect.price;
  const needsShape = avKind === 'banner' && !AV.owns(wallet, 'shape', 'rect');
  const previewHtml = trying => {
    const look = AV.equipped(wallet);
    if (trying && (avKind === 'shape' || avKind === 'banner')) {
      const shape = avKind === 'banner' ? 'rect' : avId;
      if (shape === 'rect' && look.sh === 'square' && !look.fsh) look.fsh = 'square';
      look.sh = shape;
      if (avKind === 'banner') look.bn = avId;
      else if (shape === 'rect' && AV.owns(wallet, 'banner', wallet.banner)) look.bn = wallet.banner;
    }
    if (trying && avKind === 'pic') look.av = avId;
    const hero = PG.ui.playerCard.renderProfileHeroHtml({
      ...AV.publicLook(look), name: profileName(), col: wallet.color, level: PROG.lvl,
      frameRing: trying && kind === 'frame' ? FRAMES[key]?.ring : myRing(),
      statusText: trying && kind === 'status' ? status?.text || name : myStatus(),
    });
    if (!trying) return hero;
    if (kind === 'fig') return hero + `<div class="stall-modal-fig-art"><img src="${escShopText(figPreview(key))}" alt="${escShopText(name)}"></div>`;
    if (kind === 'emote') return hero + `<span class="stall-modal-emote">${escShopText(key)}</span>`;
    if (kind === 'phrase') return hero + `<div class="chat-bubble">${escShopText(key)}</div>`;
    return hero;
  };

  const modal = document.createElement('div');
  modal.id = 'shopItemModal';
  modal.className = 'over shop-item-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'stallModalTitle');
  modal.innerHTML = `
    <div class="ocard stall-modal-card">
      <div class="stall-modal-top">
        <div class="stall-modal-preview" aria-live="polite">${previewHtml(false)}</div>
        <button class="iconbtn stall-modal-close" data-close-modal aria-label="Закрыть">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <div class="stall-modal-heading">
        <h3 class="stall-modal-title" id="stallModalTitle">${escShopText(name)}</h3>
      </div>
      <div class="stall-modal-details">
        <p class="stall-modal-txt">${escShopText(desc.what)}</p>
        <p class="stall-modal-txt">${escShopText(desc.where)}</p>
      </div>
      <div class="stall-modal-foot">
        <button class="ghostbtn" id="stallModalTryBtn" aria-pressed="false">Примерить</button>
        ${needsShape ? `<button class="ghostbtn" id="stallModalUnlockBtn">Открыть форму за ${COINS.priceText(shapePrice)}</button>` : ''}
        <button class="cta wide stall-modal-buy-btn" id="stallModalBuyBtn">Купить за ${COINS.priceText(price)}</button>
      </div>
    </div>`;

  const opener = document.activeElement;
  document.body.append(modal);
  modal.querySelector('#stallModalTryBtn').focus({preventScroll: true});

  const close = () => {
    modal.remove();
    opener?.focus({preventScroll: true});
  };
  modal.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  modal.addEventListener('click', e => {
    if (e.target.closest('[data-close-modal]') || e.target === modal) return close();
    const tryBtn = e.target.closest('#stallModalTryBtn');
    if (tryBtn) {
      const trying = tryBtn.getAttribute('aria-pressed') !== 'true';
      tryBtn.setAttribute('aria-pressed', String(trying));
      tryBtn.textContent = trying ? 'Сбросить примерку' : 'Примерить';
      modal.querySelector('.stall-modal-preview').innerHTML = previewHtml(trying);
      if (trying) modal.querySelector('.stall-modal-card').scrollTop = 0;
      return;
    }
    const unlockBtn = e.target.closest('#stallModalUnlockBtn');
    if (unlockBtn) {
      if (!AV.buy(wallet, 'shape', 'rect').ok) return toastAny(COINS.lackText(wallet, shapePrice));
      beep('coin');
      saveWallet();
      renderShop();
      unlockBtn.remove();
      toastAny('Форма баннера открыта!');
      return;
    }
    const buyBtn = e.target.closest('#stallModalBuyBtn');
    if (buyBtn) {
      if (avKind === 'banner' && !AV.owns(wallet, 'shape', 'rect')) {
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
        buyAvatarItem(avKind, avId);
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
