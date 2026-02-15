(() => {
  /** ---------- 설정 ---------- */
  const GAUGE_MAX = 100;
  window.FORCE_ROULETTE_LABEL = null;

  const BOARD = [
    { key: "drink"  },
    { key: "hydrate"},
    { key: "mission"},
    { key: "photo"  },
    { key: "ask"    },
    { key: "call"   },
    { key: "talk"   },
    { key: "clap"   },
    { key: "squat"  },
    { key: "twist"  },
  ];

  // 미션 텍스트(게이지 100% 도달 시 팝업에 표시)
  const MISSION_META = {
    drink:   { icon: "🍹", title: "Buy Sinon a drink" },
    hydrate: { icon: "🧴", title: "Hydrate" },
    mission: { icon: "🧨", title: "Call for a 'Mission Word'" },
    photo:   { icon: "📷", title: "Photo Time" },
    ask:     { icon: "❓", title: "Ask Me Anything" },
    call:    { icon: "🔥", title: "Call and say 'I Luv U'" },
    talk:    { icon: "⏰", title: "Speak only JP/KR for 3 min" },
    clap:    { icon: "💥", title: "Tummy/Thigh Clap & Moan" },
    squat:   { icon: "💪", title: "Squat 5 times" },
    twist:   { icon: "🎲", title: "Tongue Twister" },
  };

  // 룰렛 배율(= 이번 턴에 더할 포인트)
  const ROULETTE_TABLE = [
    { label: "7️⃣7️⃣7️⃣", add: 100, p: 0.05 },
    { label: "💎💎💎", add: 50,  p: 3.00 },
    { label: "🔔🔔🔔", add: 30,  p: 9.00 },
    { label: "🍀🍀🍀", add: 20,  p: 12.00 },
    { label: "🍇🍇🍇", add: 15,  p: 15.00 },
    { label: "🍒🍒🍒", add: 10,  p: 25.00 },
    { label: "🍋🍋🍋", add: 5,   p: 30.00 },
    { label: "💣💣💣", add: 0,   p: 5.95 },
  ];

  function getRouletteTotalP() {
    return ROULETTE_TABLE.reduce((s, x) => s + (Number(x.p) || 0), 0);
  }

  // 커서 위치
const CURSOR_POS = [
  { x: 130,  y: 820 },  // drink
  { x: 390,  y: 880 },  // Hydrate
  { x: 600,  y: 895 },  // Mission Word
  { x: 750,  y: 905 },  // Photo Time
  { x: 880,  y: 910 },  // Ask Me Anything
  { x: 1020, y: 910 },  // Call and say
  { x: 1150, y: 905 },  // Speak only
  { x: 1310, y: 895 },  // Tummy/Thigh
  { x: 1510, y: 880 },  // Squat
  { x: 1750, y: 820 },  // Tongue
];

  // 커서 오프셋
  const CURSOR_OFFSET = { x: -18, y: -30 };

  // 커서 회전 각도(deg)
  const CURSOR_ROT = [ 30, 18, 10, 4, 0, 0, -4, -10, -18, -30 ];

  const STEP_DELAY_MS = 180;   // 커서 한 칸 이동 딜레이
  const SPIN_DELAY_MS = 600;   // 룰렛 표시 딜레이

  /** ---------- DOM ---------- */
  const elCursor = document.getElementById("cursor");
  const elLine1 = document.getElementById("line1");
  const elLine2 = document.getElementById("line2");
  const elRoulette = document.getElementById("roulette");
  const elRouletteTitle = document.getElementById("rouletteTitle");
  const elReel1 = document.getElementById("reel1");
  const elReel2 = document.getElementById("reel2");
  const elReel3 = document.getElementById("reel3");
  const elRouletteTimes = document.getElementById("rouletteTimes");

  const elMissionPopup = document.getElementById("missionPopup");
  const elMissionPopupIcon = document.getElementById("missionPopupIcon");
  const elMissionPopupTitle = document.getElementById("missionPopupTitle");

  let missionPopupTimer1 = null;
  let missionPopupTimer2 = null;

  function showMissionPopup(key) {
    if (!elMissionPopup) return;

    const meta = MISSION_META[key] || { icon: "⭐", title: String(key || "Mission") };
    if (elMissionPopupIcon) elMissionPopupIcon.textContent = meta.icon;
    if (elMissionPopupTitle) elMissionPopupTitle.textContent = meta.title;

    // 타이머 리셋(연속 발동 대비)
    if (missionPopupTimer1) clearTimeout(missionPopupTimer1);
    if (missionPopupTimer2) clearTimeout(missionPopupTimer2);

    elMissionPopup.setAttribute("aria-hidden", "false");
    elMissionPopup.classList.remove("is-hide");
    elMissionPopup.classList.add("is-show");

    // 표시 유지 후 숨김
    missionPopupTimer1 = setTimeout(() => {
      elMissionPopup.classList.add("is-hide");
    }, 2200);

    missionPopupTimer2 = setTimeout(() => {
      elMissionPopup.classList.remove("is-show");
      elMissionPopup.setAttribute("aria-hidden", "true");
    }, 2500);
  }

  const elDice = document.getElementById("dice");


  function dbg(a, b = "") {
    if (elLine1) elLine1.textContent = a;
    if (elLine2) elLine2.textContent = b;
  }

  /** ---------- 게이지 매핑 (HTML 기반, JS 생성 금지) ---------- */
  const gaugeKeys = BOARD.map(x => x.key);
  const gaugeFillByKey = new Map();
  const gaugeSegsByKey = new Map();

  function bindGaugesFromHTML() {
    gaugeFillByKey.clear();

    const rows = document.querySelectorAll(".gaugeRow[data-cat]");
    rows.forEach((row) => {
      const key = row.getAttribute("data-cat");
      if (!key) return;

      const fill = row.querySelector(".gauge__bar .gaugeFill");
      if (fill) gaugeFillByKey.set(key, fill);
    });
  }

  /** ---------- 커서 ---------- */
  function moveCursorTo(index) {
    const p = CURSOR_POS[index] || CURSOR_POS[0] || { x: 0, y: 0 };
    const x = p.x + (CURSOR_OFFSET?.x ?? 0);
    const y = p.y + (CURSOR_OFFSET?.y ?? 0);
    const deg = (CURSOR_ROT[index] ?? 0);

    if (elCursor) {
      elCursor.style.transform = `translate(${x}px, ${y}px) rotate(${deg}deg)`;
    }
  }

  /** ---------- 게임 상태 ---------- */
  const state = {
    cursor: 0,
    gauges: Object.fromEntries(gaugeKeys.map(k => [k, 0])),
    busy: false,
    queue: [],
  };

  function renderGauges() {
    for (const key of gaugeKeys) {
      const v = state.gauges[key] ?? 0;
      const pct = Math.max(0, Math.min(100, (v / GAUGE_MAX) * 100));

      const fill = gaugeFillByKey.get(key);
      if (fill) fill.style.width = `${pct}%`;
    }
  }

  function rollDice() {
    return 1 + Math.floor(Math.random() * 6);
  }

  function setDiceFace(n) {
    if (!elDice) return;
    const face = Math.max(1, Math.min(6, Number(n) || 1));
    elDice.setAttribute("data-face", String(face));
  }

  async function showDiceOnce(n) {
    if (!elDice) return;

    setDiceFace(n);

    // show + roll anim
    elDice.classList.remove("is-hide");
    elDice.classList.add("is-show");

    // 애니메이션 다시 재생되게 토글
    elDice.classList.remove("is-rolling");
    void elDice.offsetHeight;
    elDice.classList.add("is-rolling");

    // 굴리는 동안 잠깐 보여주기
    await sleep(650);

    elDice.classList.add("is-hide");
    elDice.classList.remove("is-show");
    elDice.classList.remove("is-rolling");
  }

  function spinRoulette() {

    // ✅ 개발용 강제 결과
    if (window.FORCE_ROULETTE_LABEL) {
      const forced = ROULETTE_TABLE.find(x => x.label === window.FORCE_ROULETTE_LABEL);
      if (forced) return { label: forced.label, add: forced.add };
    }

    const r = Math.random() * 100;
    let acc = 0;

    for (const item of ROULETTE_TABLE) {
      acc += item.p;
      if (r < acc) return { label: item.label, add: item.add };
    }

    // 부동소수점 오차 대비 fallback
    const last = ROULETTE_TABLE[ROULETTE_TABLE.length - 1];
    return { label: last.label, add: last.add };
  }

  async function sleep(ms) {
    return new Promise(res => setTimeout(res, ms));
  }

  function split3(label) {
    const s = String(label || "");

    // 1) 최신 브라우저(대부분의 Chrome/OBS/SE)에서는 이게 제일 정확함
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
      const seg = new Intl.Segmenter("en", { granularity: "grapheme" });
      const arr = Array.from(seg.segment(s), x => x.segment);
      return [arr[0] || "?", arr[1] || "?", arr[2] || "?"];
    }

    const keycap = s.match(/\d\uFE0F?\u20E3/gu); // "7️⃣" 패턴
    if (keycap && keycap.length >= 3) return [keycap[0], keycap[1], keycap[2]];

    const arr = Array.from(s);
    return [arr[0] || "?", arr[1] || "?", arr[2] || "?"];
  }

const SYMBOL_POOL = ["🍋", "🍒", "🍇", "🍀", "🔔", "💎", "7️⃣"];
const MISS_SYMBOL = "💣"; // 꽝 표시용(원하면 "꽝" 텍스트로 바꿔도 됨)

function buildReelTrack(trackEl, items) {
  if (!trackEl) return;
  trackEl.innerHTML = "";
  const frag = document.createDocumentFragment();
  for (const s of items) {
    const div = document.createElement("div");
    div.className = "reel__item";
    div.textContent = s;
    frag.appendChild(div);
  }
  trackEl.appendChild(frag);
}

function getReelItemH() {
  // CSS 변수로 높이 읽기 (reel-item-h)
  const v = getComputedStyle(document.documentElement).getPropertyValue("--reel-item-h").trim();
  const n = Number(String(v).replace("px", ""));
  return Number.isFinite(n) && n > 0 ? n : 34;
}

function forceReflow(el) {
  // 트랜지션 적용 전 레이아웃 확정용
  void el.offsetHeight;
}

  /**
   * 릴 하나를 굴려서 finalSymbol에서 멈추게 함
   * - spins: 얼마나 길게 굴릴지(클수록 더 오래 도는 느낌)
   * - dur: ms
   * - delay: ms
   */
  function spinOneReel(trackEl, finalSymbol, { spins = 18, dur = 900, delay = 0 } = {}) {
    return new Promise((resolve) => {
      if (!trackEl) return resolve();

      const itemH = getReelItemH();

      // 롤링 시퀀스 생성: (랜덤 심볼들 + 마지막은 결과 심볼)
      const seq = [];
      for (let i = 0; i < spins; i++) {
        seq.push(SYMBOL_POOL[Math.floor(Math.random() * SYMBOL_POOL.length)]);
      }
      seq.push(finalSymbol);

      buildReelTrack(trackEl, seq);

      // 시작 위치(0)
      trackEl.style.transition = "none";
      trackEl.style.transform = "translateY(0px)";
      forceReflow(trackEl);

      // 목표 위치: 마지막 아이템이 창 중앙에 오도록 위로 이동
      const targetY = -(seq.length - 1) * itemH;

      // 딜레이 후 스핀
      const start = () => {
        const done = () => {
          trackEl.removeEventListener("transitionend", done);
          resolve();
        };

        trackEl.addEventListener("transitionend", done, { once: true });

        // 감속 느낌(슬롯머신)
        trackEl.style.transition = `transform ${dur}ms cubic-bezier(.12,.72,.12,1)`;
        trackEl.style.transform = `translateY(${targetY}px)`;

        // 안전장치: transitionend 누락 대비
        setTimeout(() => resolve(), dur + 120);
      };

      if (delay > 0) setTimeout(start, delay);
      else start();
    });
  }

  async function spinAllReels(final3) {
    const [a, b, c] = final3;
    // 3릴이 살짝 시간차 두고 멈추는 연출(진짜 슬롯 느낌)
    await Promise.all([
      spinOneReel(elReel1, a, { spins: 20, dur: 980, delay: 0 }),
      spinOneReel(elReel2, b, { spins: 24, dur: 1120, delay: 120 }),
      spinOneReel(elReel3, c, { spins: 28, dur: 1260, delay: 240 }),
    ]);
  }

  async function showRouletteBanner(turn, roul) {
    if (!elRoulette) return;

    // 타이틀
    if (elRouletteTitle) {
      const safeName = turn?.donorName ?? "Someone";
      elRouletteTitle.textContent = `${safeName} just donated!`;
    }

    if (elRouletteTimes) {
      elRouletteTimes.textContent = "";
    }

    // show
    elRoulette.classList.remove("is-hide");
    elRoulette.classList.add("is-show");

    // 릴 스핀
    const final3 = split3(roul?.label || "💣💣💣");
    await spinAllReels(final3);

    // 잠깐 유지
    await sleep(700);

    // hide
    elRoulette.classList.add("is-hide");
    await sleep(220);
    elRoulette.classList.remove("is-show");
  }


  async function runTurn(turn) {
    state.busy = true;

    // 1) 룰렛
    dbg(`Enqueued: ${turn.platform} ${turn.amount} by ${turn.donorName}`, `Roulette spinning...`);
    await sleep(SPIN_DELAY_MS);

    const roul = spinRoulette(); // { label, add }
    dbg(`Roulette: ${roul.label} (+${roul.add})`, `Rolling dice...`);

    // ✅ 룰렛 배너 표시(애니메이션)
    await showRouletteBanner(turn, roul);

    await sleep(120);

    // 2) 주사위
    const dice = rollDice();
    dbg(`Roulette: ${roul.label} (+${roul.add})`, `Dice: ${dice}`);

    await showDiceOnce(dice);

    // 3) 커서 이동
    for (let s = 0; s < dice; s++) {
      state.cursor = (state.cursor + 1) % BOARD.length;
      moveCursorTo(state.cursor);
      await sleep(STEP_DELAY_MS);
    }

    // 4) 점수 누적
    const landed = BOARD[state.cursor];
    const key = landed.key;
    state.gauges[key] = (state.gauges[key] ?? 0) + roul.add;

    // 5) 게이지 꽉 차면 “벌칙 수행 + 초기화”
    let punished = false;
    if (state.gauges[key] >= GAUGE_MAX) {
      punished = true;

      // ✅ 게이지가 꽉 찼을 때: 미션 팝업 표시
      showMissionPopup(key);

      // 게이지 초기화
      state.gauges[key] = 0;
    }

    renderGauges();

    dbg(
      `Landed: ${key} (+${roul.add})`,
      punished ? `PUNISH! ${key} reset` : `${state.gauges[key]}/100`
    );

    state.busy = false;
  }

  async function pumpQueue() {
    if (state.busy) return;
    const next = state.queue.shift();
    if (!next) return;
    await runTurn(next);
    pumpQueue();
  }

  function enqueueTurn(turn) {
    state.queue.push(turn);
    pumpQueue();
  }

  /** ---------- 이벤트 파싱 ---------- */
  function parseAmount(x) {
    if (typeof x === "number") return x;
    if (typeof x !== "string") return 0;
    const m = x.replace(/,/g, "").match(/[\d.]+/);
    return m ? Number(m[0]) : 0;
  }

  function normalizeSEEvent(detail) {
    const d = detail?.detail ?? detail;
    const listener = d?.listener;
    const event = d?.event ?? d;

    const platform =
      event?.provider ?? event?.platform ?? event?.data?.provider ?? listener ?? "streamelements";

    const donorName =
      event?.data?.displayName ??
      event?.displayName ??
      event?.data?.username ??
      event?.username ??
      event?.name ??
      "Unknown";

    const amountRaw =
      event?.data?.amount ??
      event?.amount ??
      event?.amountDisplay ??
      event?.value ??
      0;

    const amount = parseAmount(amountRaw);

    const id = event?._id ?? event?.activityId ?? null;

    return { donorName, amount, platform, id, listener };
  }

  const seenIds = new Set();
  function isDup(id) {
    if (!id) return false;
    if (seenIds.has(id)) return true;
    seenIds.add(id);
    if (seenIds.size > 300) {
      const arr = Array.from(seenIds);
      seenIds.clear();
      arr.slice(-150).forEach(x => seenIds.add(x));
    }
    return false;
  }

  /** ---------- 부팅 ---------- */
  function boot() {
    bindGaugesFromHTML();

    moveCursorTo(state.cursor);
    renderGauges();
    dbg("Ready", "Waiting for events...");

    window.addEventListener("onEventReceived", (e) => {
      const turn = normalizeSEEvent(e.detail);
      if (turn.id && isDup(turn.id)) return;

      if (turn.amount <= 0) return;

      enqueueTurn(turn);
    });

    window.addEventListener("onWidgetLoad", () => {
      dbg("SE Loaded", "Use Emulate to test.");
      bindGaugesFromHTML();
      renderGauges();
    });

    window.TEST = () => enqueueTurn({ donorName: "Test", amount: 50, platform: "test" });
    window.REBIND_GAUGES = () => { bindGaugesFromHTML(); renderGauges(); };
    
    window.SE_EMULATE = (name = "Haruka", amount = 1000) => {
      const payload = {
        detail: {
          listener: "tip-latest",
          event: {
            _id: String(Date.now()),
            provider: "youtube",
            data: { displayName: name, amount: amount }
          }
        }
      };
      window.dispatchEvent(new CustomEvent("onEventReceived", payload));
    };
  }

  boot();
})();