const test = require('node:test');
const assert = require('node:assert/strict');

test('ui/playerCard: formatPresenceDetails, renderPlayerCardHtml, renderReportDialogHtml', async () => {
  const {formatPresenceDetails, renderPlayerCardHtml, renderReportDialogHtml} = await import('../src/ui/playerCard.js');

  // 1. formatPresenceDetails
  const now = Date.now();
  const onlineDetails = formatPresenceDetails({s: 'menu', t: now - 30000}, {r: 100}, {menu: 'В главном меню'});
  assert.equal(onlineDetails.isOnline, true);
  assert.equal(onlineDetails.seenText, 'В главном меню');
  assert.ok(onlineDetails.badgeText.includes('В сети'));

  const offlineDetails = formatPresenceDetails({s: 'off', t: now - 300000}, {r: 100});
  assert.equal(offlineDetails.isOnline, false);
  assert.ok(offlineDetails.seenText.includes('5 мин назад'));

  // 2. renderPlayerCardHtml for a peer player (not me, not friend)
  const peerCard = renderPlayerCardHtml({
    uid: 'u-1234',
    name: 'Александр',
    col: '#2563eb',
    frame: 'gold',
    frameRing: 'linear-gradient(135deg,#ffd875,#c47d17)',
    avShape: 'rect',
    picSrc: 'tiles/rC.webp',
    picPos: '50% 20%',
    hasBanner: true,
    bannerSrc: 'tiles/rC.webp',
    bannerPos: 'center',
    statusText: 'Следопыт',
    cups: 350,
    wins: 24,
    games: 40,
    isOnline: true,
    seenText: 'В игре',
    isFriend: false,
    isMe: false,
    hasActiveRoom: false,
  });

  assert.ok(peerCard.includes('Александр'), 'renders name');
  assert.ok(peerCard.includes('Следопыт'), 'renders status');
  assert.ok(peerCard.includes('pl-v2-status-pill'), 'renders unified status pill');
  assert.ok(peerCard.includes('pl-v2-av sh-round fr pic'), 'banner keeps the default avatar shape');
  assert.ok(peerCard.includes('--pic:url(tiles/rC.webp)'), 'renders avatar picture variable');
  assert.ok(peerCard.includes('--banner-bg:url(tiles/rC.webp)'), 'renders banner art variable');
  assert.ok(peerCard.includes('350'), 'renders cups');
  assert.ok(peerCard.includes('24'), 'renders wins');
  assert.ok(peerCard.includes('40'), 'renders games');
  assert.ok(peerCard.includes('Победы (60%)'), 'calculates winrate');
  assert.ok(peerCard.includes('id="plInviteRoom"'), 'has invite to room button');
  assert.ok(peerCard.includes('id="plAdd"'), 'has offer friendship button');
  assert.ok(peerCard.includes('id="plReport"'), 'has report button');
  assert.ok(!peerCard.includes('🏆'), 'no standard emoji trophy, uses SVG');
  assert.ok(peerCard.includes('svg width="18" height="18"'), 'uses SVG icons');

  // 3. renderPlayerCardHtml for an existing friend
  const friendCard = renderPlayerCardHtml({
    uid: 'u-5678',
    name: 'Ольга',
    col: '#10b981',
    isFriend: true,
    isMe: false,
    hasActiveRoom: true,
    roomCode: 'ABCD',
  });
  assert.ok(friendCard.includes('Ольга'));
  assert.ok(friendCard.includes('В друзьях'));
  assert.ok(friendCard.includes('id="plDel"'), 'has remove friend option');
  assert.ok(friendCard.includes('в комнату ABCD'), 'shows active room badge in invite button');

  // 4. renderReportDialogHtml
  const repHtml = renderReportDialogHtml({
    uid: 'u-bad',
    name: 'Нарушитель',
  });
  assert.ok(repHtml.includes('Пожаловаться на игрока'), 'has dialog title');
  assert.ok(repHtml.includes('Нарушитель'), 'has player name');
  assert.ok(repHtml.includes('offensive_name'), 'has offensive name reason');
  assert.ok(repHtml.includes('unsporting_afk'), 'has AFK reason');
  assert.ok(repHtml.includes('cheating_exploit'), 'has cheating reason');
  assert.ok(repHtml.includes('spam_disruption'), 'has spam reason');
  assert.ok(repHtml.includes('id="repCommentInput"'), 'has comment textarea');
  assert.ok(repHtml.includes('id="btnSubmitReport"'), 'has submit button');
});

test('public appearance keeps the same hero and clears removed cosmetics from older records', async () => {
  const {equipped, fromPublic, publicLook} = await import('../src/state/avatars.js');
  const {renderProfileHeroHtml, renderPlayerCardHtml} = await import('../src/ui/playerCard.js');
  const local = equipped({avShape: 'rect', avShapes: ['rect'], banner: 'harbor',
    banners: ['harbor'], avatar: 'queen', avatars: ['queen']});
  const peer = fromPublic(local, {av: 'king', sh: 'round', bn: 'dragons'});
  const identity = {name: 'Ольга', col: '#c08632', level: 8, statusText: 'Следопыт'};
  const expected = renderProfileHeroHtml({...identity, ...publicLook(local)});
  assert.ok(renderPlayerCardHtml({...identity, ...publicLook(peer)}).includes(expected));

  const cleared = fromPublic({sh: 'rect', av: '', bn: ''}, local);
  assert.equal(publicLook(cleared).picSrc, '');
  assert.equal(publicLook(cleared).bannerSrc, '');
  assert.ok(!renderProfileHeroHtml(publicLook(cleared)).includes('with-art'));
  assert.equal(publicLook({sh: 'round', bn: 'harbor'}).bannerSrc, '');
  assert.ok(renderProfileHeroHtml({name: '<Tag>', bannerSrc: 'javascript:placeholder'}).includes('&lt;Tag&gt;'));
  const updated = fromPublic({...local, t: 10}, {sh: 'rect', av: 'queen', bn: '', t: 20});
  assert.equal(publicLook(updated).picSrc, 'figs/queen.webp');
  assert.equal(publicLook(updated).bannerSrc, '');
});

test('equipping a banner preserves a square avatar on both banner states', async () => {
  const {wear, equipped, publicLook} = await import('../src/state/avatars.js');
  const {renderProfileHeroHtml} = await import('../src/ui/playerCard.js');
  const wallet = {avShape: 'square', avShapes: ['square', 'rect'], banners: ['meadow']};
  const hero = () => renderProfileHeroHtml(publicLook(equipped(wallet)));
  const original = hero();
  wear(wallet, 'shape', 'rect');
  wear(wallet, 'banner', 'meadow');
  assert.match(hero(), /with-art/);
  assert.match(hero(), /pl-v2-av sh-square/);
  wear(wallet, 'banner', '');
  assert.equal(hero(), original);
});
