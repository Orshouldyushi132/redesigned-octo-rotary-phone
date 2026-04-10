(() => {
  const GRID = { cols: 14, rows: 8 };
  const TOTAL_CELLS = GRID.cols * GRID.rows;
  const WIN_SHARE = 0.58;
  const MAX_PROOF = 260;
  const LOG_LIMIT = 6;
  const ESTIMATE_INTERVAL_MS = 1400;
  const START_SHAPE = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  const TUTORIAL_STEPS = [
    {
      title: "まずは自分の本拠を見る",
      copy: "青緑色の領地があなたです。特に光っている HQ が本拠で、ここが“自分の位置”の目印になります。",
      action: "「あなたの本拠」カードと、マップ上の HQ 表示を見比べると見失いにくいです。",
      targetId: "playerBaseCard",
    },
    {
      title: "証明ポイントで式を強化",
      copy: "左下の証明ポイントが通貨です。時間経過と領土数で増え、ショップのルーン購入に使います。",
      action: "まずは 18pt の `+ a` や `+ b` を押して、式に追加してみてください。",
      targetId: "shopSummaryCard",
    },
    {
      title: "ショップで数式に追加する",
      copy: "「追加する」を押すと、その記号や関数が実際に `y = ...` に組み込まれます。追加した記号はチップでも確認できます。",
      action: "式欄のすぐ下に並ぶチップが、いままで追加した要素です。",
      targetId: "shopGrid",
    },
    {
      title: "攻め先はクリックで指定",
      copy: "自分の領地に隣接した敵・中立セルをクリックすると、その地点へ前線フォーカスを設定できます。",
      action: "フォーカス中のセルは黄色いリングで光ります。迷ったら中立地帯から広げるのが安全です。",
      targetId: "frontTargetCard",
    },
    {
      title: "敵の難しさを読む",
      copy: "敵の式難度は最初はざっくり推定ですが、`ln` や `lim` などで解析精度を上げるとバーの誤差が減ります。",
      action: "終盤は、難度推定を見ながら弱い敵の前線を狙うと勝ちやすいです。",
      targetId: "enemyList",
    },
  ];

  const OWNER_META = {
    human: { color: "#53c5b9", short: "YOU" },
    ai1: { color: "#f05d5e", short: "SIN" },
    ai2: { color: "#f7b267", short: "MOL" },
    ai3: { color: "#7f95d1", short: "LIM" },
  };

  const STANCES = {
    expand: {
      label: "展開",
      attack: 1.02,
      defense: 0.92,
      economy: 1.06,
      neutralBonus: 1.22,
      upkeep: 0,
    },
    fortify: {
      label: "堅守",
      attack: 0.88,
      defense: 1.24,
      economy: 0.96,
      neutralBonus: 0.92,
      upkeep: 0,
    },
    surge: {
      label: "突破",
      attack: 1.24,
      defense: 0.93,
      economy: 0.9,
      neutralBonus: 1.08,
      upkeep: 1.05,
    },
  };

  const DIFFICULTY_PRESETS = {
    easy: {
      label: "入門",
      roster: ["easy", "easy", "normal"],
      description: "安いルーン中心で広げる、穏やかな CPU 編成。",
    },
    normal: {
      label: "標準",
      roster: ["normal", "normal", "hard"],
      description: "バランス型。終盤に高価な関数も使ってきます。",
    },
    hard: {
      label: "教授",
      roster: ["normal", "hard", "hard"],
      description: "防衛と突破の切り替えが鋭い高難度編成。",
    },
    oracle: {
      label: "Oracle",
      roster: ["hard", "hard", "oracle"],
      description: "最後の 1 体が OpenAI Oracle を使う試験編成。",
    },
  };

  const AI_PROFILES = {
    easy: {
      decisionInterval: 3.7,
      randomness: 0.75,
      attackWeight: 0.74,
      defenseWeight: 0.34,
      analysisWeight: 0.16,
      economyWeight: 0.18,
      complexityWeight: 0.32,
      cheapnessWeight: 0.42,
      neutralBias: 10,
      enemyBias: 4,
      capitalBias: 8,
    },
    normal: {
      decisionInterval: 2.9,
      randomness: 0.42,
      attackWeight: 0.88,
      defenseWeight: 0.54,
      analysisWeight: 0.3,
      economyWeight: 0.28,
      complexityWeight: 0.44,
      cheapnessWeight: 0.26,
      neutralBias: 8,
      enemyBias: 6,
      capitalBias: 10,
    },
    hard: {
      decisionInterval: 2.15,
      randomness: 0.18,
      attackWeight: 1.1,
      defenseWeight: 0.7,
      analysisWeight: 0.52,
      economyWeight: 0.34,
      complexityWeight: 0.56,
      cheapnessWeight: 0.12,
      neutralBias: 6,
      enemyBias: 8,
      capitalBias: 15,
    },
  };

  const RUNE_CATALOG = [
    {
      id: "plus-a",
      label: "+ a",
      cost: 18,
      family: "algebra",
      text: "補助文字を追加。軽い難度上昇。",
      complexity: 6,
      attack: 1.2,
      defense: 0.5,
      analysis: 1,
      economy: 0.1,
      obfuscation: 0.2,
      apply: (rhs) => `${rhs} + a`,
    },
    {
      id: "plus-b",
      label: "+ b",
      cost: 18,
      family: "algebra",
      text: "変数の密度を少し上げる。",
      complexity: 6,
      attack: 1.1,
      defense: 0.6,
      analysis: 1,
      economy: 0.1,
      obfuscation: 0.2,
      apply: (rhs) => `${rhs} + b`,
    },
    {
      id: "mol",
      label: "+ mol",
      cost: 28,
      family: "chemistry",
      text: "化学記号っぽい混入で解析を攪乱。",
      complexity: 10,
      attack: 1.4,
      defense: 1.2,
      analysis: 2,
      economy: 0.2,
      obfuscation: 3,
      apply: (rhs) => `${rhs} + mol`,
    },
    {
      id: "square",
      label: "^2",
      cost: 36,
      family: "algebra",
      text: "二乗で基本火力を強化。",
      complexity: 18,
      attack: 4.2,
      defense: 1.4,
      analysis: 1.2,
      economy: 0.12,
      obfuscation: 1.2,
      apply: (rhs) => `(${rhs})^2`,
    },
    {
      id: "cube",
      label: "^3",
      cost: 48,
      family: "algebra",
      text: "高コストだが一気に前線圧が伸びる。",
      complexity: 24,
      attack: 6,
      defense: 0.6,
      analysis: 1.4,
      economy: 0.16,
      obfuscation: 1.6,
      apply: (rhs) => `(${rhs})^3`,
    },
    {
      id: "sin",
      label: "sin()",
      cost: 52,
      family: "trig",
      text: "三角関数で難度も解析精度も上昇。",
      complexity: 22,
      attack: 5.2,
      defense: 1.8,
      analysis: 8,
      economy: 0.22,
      obfuscation: 2.8,
      apply: (rhs) => `sin(${rhs})`,
    },
    {
      id: "cos",
      label: "cos()",
      cost: 50,
      family: "trig",
      text: "守り寄りの三角関数。",
      complexity: 20,
      attack: 3.6,
      defense: 4.8,
      analysis: 6,
      economy: 0.18,
      obfuscation: 2.2,
      apply: (rhs) => `cos(${rhs})`,
    },
    {
      id: "tan",
      label: "tan()",
      cost: 62,
      family: "trig",
      text: "荒いが突破向き。敵の推定も狂わせやすい。",
      complexity: 28,
      attack: 8,
      defense: 0.8,
      analysis: 4,
      economy: 0.08,
      obfuscation: 6,
      apply: (rhs) => `tan(${rhs})`,
    },
    {
      id: "sqrt",
      label: "sqrt()",
      cost: 54,
      family: "geometry",
      text: "安定度と防衛力を底上げ。",
      complexity: 18,
      attack: 2.4,
      defense: 6.4,
      analysis: 4,
      economy: 0.18,
      obfuscation: 1.1,
      apply: (rhs) => `sqrt(|${rhs}| + 1)`,
    },
    {
      id: "ln",
      label: "ln()",
      cost: 60,
      family: "analysis",
      text: "敵式の推定精度を大きく改善。",
      complexity: 26,
      attack: 2.6,
      defense: 3.2,
      analysis: 10,
      economy: 0.18,
      obfuscation: 2,
      apply: (rhs) => `ln(|${rhs}| + 1)`,
    },
    {
      id: "fraction",
      label: "/(x+1)",
      cost: 58,
      family: "rational",
      text: "分数化で中盤の総合力を伸ばす。",
      complexity: 25,
      attack: 4.4,
      defense: 3,
      analysis: 6,
      economy: 0.26,
      obfuscation: 2.4,
      apply: (rhs) => `(${rhs}) / (x + 1)`,
    },
    {
      id: "diff",
      label: "d/dx",
      cost: 72,
      family: "calculus",
      text: "攻勢と解析のバランスが良い微分。",
      complexity: 30,
      attack: 6.2,
      defense: 1.8,
      analysis: 9,
      economy: 0.18,
      obfuscation: 2.6,
      apply: (rhs) => `d/dx(${rhs})`,
    },
    {
      id: "sigma",
      label: "Σ",
      cost: 84,
      family: "series",
      text: "証明力の収支も改善する大型ルーン。",
      complexity: 34,
      attack: 4.2,
      defense: 2.4,
      analysis: 8,
      economy: 1.8,
      obfuscation: 2.6,
      apply: (rhs) => `Σ(${rhs})`,
    },
    {
      id: "limit",
      label: "lim",
      cost: 78,
      family: "calculus",
      text: "高精度の敵式解析を獲得。",
      complexity: 36,
      attack: 4.1,
      defense: 2,
      analysis: 14,
      economy: 0.18,
      obfuscation: 3.2,
      apply: (rhs) => `lim_{n→∞}(${rhs})`,
    },
    {
      id: "integral",
      label: "∫",
      cost: 88,
      family: "calculus",
      text: "高コストだが前線圧と解析が大きく伸びる。",
      complexity: 38,
      attack: 7.6,
      defense: 3.8,
      analysis: 12,
      economy: 0.24,
      obfuscation: 3.5,
      apply: (rhs) => `∫(${rhs})dx`,
    },
  ];

  const RUNE_BY_ID = Object.fromEntries(RUNE_CATALOG.map((rune) => [rune.id, rune]));
  const NEIGHBORS = buildNeighborMap();

  const dom = {};
  const boardRefs = [];
  let state = null;
  let bootstrapConfig = {
    autobuyRuneId: null,
    autofocusCell: null,
    simulateSeconds: 0,
    previewRuneId: null,
  };
  let uiState = {
    composerOpen: false,
    composerFocusRuneId: null,
    draggedRuneId: null,
    composerMessage: "",
  };
  let tutorialState = {
    open: false,
    step: 0,
    seen: false,
  };
  let oracleStatus = {
    available: false,
    checked: false,
    model: null,
    reason: "ローカルサーバーが見つかっていません。",
  };
  let matchCounter = 0;

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    tutorialState.seen = readTutorialSeen();
    cacheDom();
    buildBoard();
    buildAxes();
    bindDomEvents();
    refreshOracleStatus();
    renderStaticShop();
    renderPlaceholderPanels();
    applyQueryBootstrap();
    renderTutorial();
  }

  function cacheDom() {
    dom.mapGrid = document.getElementById("mapGrid");
    dom.columnAxis = document.getElementById("columnAxis");
    dom.rowAxis = document.getElementById("rowAxis");
    dom.mapLegend = document.getElementById("mapLegend");
    dom.enemyList = document.getElementById("enemyList");
    dom.shopGrid = document.getElementById("shopGrid");
    dom.playerFormula = document.getElementById("playerFormula");
    dom.formulaTokens = document.getElementById("formulaTokens");
    dom.recentRuneLabel = document.getElementById("recentRuneLabel");
    dom.proofLabel = document.getElementById("proofLabel");
    dom.difficultyLabel = document.getElementById("difficultyLabel");
    dom.analysisLabel = document.getElementById("analysisLabel");
    dom.pressureLabel = document.getElementById("pressureLabel");
    dom.territoryLabel = document.getElementById("territoryLabel");
    dom.capturedCount = document.getElementById("capturedCount");
    dom.capturedArchive = document.getElementById("capturedArchive");
    dom.eventLog = document.getElementById("eventLog");
    dom.hoverCard = document.getElementById("hoverCard");
    dom.focusLabel = document.getElementById("focusLabel");
    dom.playerBaseLabel = document.getElementById("playerBaseLabel");
    dom.playerBaseDetail = document.getElementById("playerBaseDetail");
    dom.frontTargetLabel = document.getElementById("frontTargetLabel");
    dom.focusHintLabel = document.getElementById("focusHintLabel");
    dom.affordableCountLabel = document.getElementById("affordableCountLabel");
    dom.shopStatus = document.getElementById("shopStatus");
    dom.timeLabel = document.getElementById("timeLabel");
    dom.victoryLabel = document.getElementById("victoryLabel");
    dom.proofBar = document.getElementById("proofBar");
    dom.difficultyBar = document.getElementById("difficultyBar");
    dom.analysisBar = document.getElementById("analysisBar");
    dom.pressureBar = document.getElementById("pressureBar");
    dom.overlay = document.getElementById("overlay");
    dom.overlayTitle = dom.overlay.querySelector("h2");
    dom.overlayCopy = dom.overlay.querySelector(".overlay-copy");
    dom.oracleStatus = document.getElementById("oracleStatus");
    dom.oracleDetail = document.getElementById("oracleDetail");
    dom.difficultySelect = document.getElementById("difficultySelect");
    dom.cpuCountSelect = document.getElementById("cpuCountSelect");
    dom.startMatchBtn = document.getElementById("startMatchBtn");
    dom.restartBtn = document.getElementById("restartBtn");
    dom.speedSelect = document.getElementById("speedSelect");
    dom.stanceButtons = document.getElementById("stanceButtons");
    dom.openFormulaComposerBtn = document.getElementById("openFormulaComposerBtn");
    dom.shopPanel = document.getElementById("shopPanel");
    dom.formulaComposerOverlay = document.getElementById("formulaComposerOverlay");
    dom.formulaComposerCloseBtn = document.getElementById("formulaComposerCloseBtn");
    dom.composerProofPill = document.getElementById("composerProofPill");
    dom.composerFormula = document.getElementById("composerFormula");
    dom.composerTokenStrip = document.getElementById("composerTokenStrip");
    dom.composerDropZone = document.getElementById("composerDropZone");
    dom.composerRuneShelf = document.getElementById("composerRuneShelf");
    dom.composerSelectedTitle = document.getElementById("composerSelectedTitle");
    dom.composerSelectedCopy = document.getElementById("composerSelectedCopy");
    dom.composerPreviewFormula = document.getElementById("composerPreviewFormula");
    dom.composerStats = document.getElementById("composerStats");
    dom.composerStatus = document.getElementById("composerStatus");
    dom.tutorialBtn = document.getElementById("tutorialBtn");
    dom.tutorialPanel = document.getElementById("tutorialPanel");
    dom.tutorialTitle = document.getElementById("tutorialTitle");
    dom.tutorialCopy = document.getElementById("tutorialCopy");
    dom.tutorialAction = document.getElementById("tutorialAction");
    dom.tutorialStepLabel = document.getElementById("tutorialStepLabel");
    dom.tutorialProgressBar = document.getElementById("tutorialProgressBar");
    dom.tutorialPrevBtn = document.getElementById("tutorialPrevBtn");
    dom.tutorialNextBtn = document.getElementById("tutorialNextBtn");
    dom.tutorialSkipBtn = document.getElementById("tutorialSkipBtn");
  }

  function bindDomEvents() {
    dom.startMatchBtn.addEventListener("click", startMatch);
    dom.tutorialBtn.addEventListener("click", () => openTutorial(true));
    dom.openFormulaComposerBtn.addEventListener("click", () => openFormulaComposer(uiState.composerFocusRuneId));

    dom.restartBtn.addEventListener("click", () => {
      stopLoop();
      showOverlay("CPU戦を開始", "編成を変えて、新しい試合を始めます。");
    });

    dom.speedSelect.addEventListener("change", () => {
      if (state) {
        state.speed = Number(dom.speedSelect.value) || 1;
      }
    });

    dom.stanceButtons.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-stance]");
      if (!button || !state || state.gameOver) {
        return;
      }
      const human = getHumanPlayer();
      if (!human || !human.alive) {
        return;
      }
      human.stance = button.dataset.stance;
      pushEvent(`戦術スタンスを ${STANCES[human.stance].label} に切り替え`);
      render();
    });

    dom.shopGrid.addEventListener("click", (event) => {
      const card = event.target.closest(".shop-card[data-rune-id]");
      if (!card || !state || state.gameOver) {
        return;
      }
      const human = getHumanPlayer();
      if (!human || !human.alive) {
        return;
      }
      openFormulaComposer(card.dataset.runeId);
    });

    dom.formulaComposerCloseBtn.addEventListener("click", closeFormulaComposer);
    dom.formulaComposerOverlay.addEventListener("click", (event) => {
      if (event.target === dom.formulaComposerOverlay) {
        closeFormulaComposer();
      }
    });

    dom.composerRuneShelf.addEventListener("click", (event) => {
      const card = event.target.closest(".composer-rune-card[data-rune-id]");
      if (!card || !state || state.gameOver) {
        return;
      }
      uiState.composerFocusRuneId = card.dataset.runeId;
      uiState.composerMessage = "このルーンを式へドラッグしてください。タップ操作なら上のドロップ欄を押すと追加できます。";
      renderFormulaComposer();
      renderShopPanel();
    });

    dom.composerRuneShelf.addEventListener("dragstart", (event) => {
      const card = event.target.closest(".composer-rune-card[data-rune-id]");
      if (!card || card.dataset.disabled === "1") {
        event.preventDefault();
        return;
      }
      uiState.draggedRuneId = card.dataset.runeId;
      uiState.composerFocusRuneId = card.dataset.runeId;
      card.classList.add("is-dragging");
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "copy";
        event.dataTransfer.setData("text/plain", card.dataset.runeId);
      }
    });

    dom.composerRuneShelf.addEventListener("dragend", (event) => {
      const card = event.target.closest(".composer-rune-card[data-rune-id]");
      uiState.draggedRuneId = null;
      if (card) {
        card.classList.remove("is-dragging");
      }
      dom.composerDropZone.classList.remove("is-drag-over");
    });

    dom.composerDropZone.addEventListener("dragover", (event) => {
      if (!uiState.composerOpen) {
        return;
      }
      event.preventDefault();
      dom.composerDropZone.classList.add("is-drag-over");
    });

    dom.composerDropZone.addEventListener("dragleave", (event) => {
      if (event.target === dom.composerDropZone) {
        dom.composerDropZone.classList.remove("is-drag-over");
      }
    });

    dom.composerDropZone.addEventListener("drop", (event) => {
      event.preventDefault();
      dom.composerDropZone.classList.remove("is-drag-over");
      const droppedRuneId =
        event.dataTransfer?.getData("text/plain") || uiState.draggedRuneId || uiState.composerFocusRuneId;
      if (droppedRuneId) {
        applyComposerRune(droppedRuneId);
      }
    });

    dom.composerDropZone.addEventListener("click", () => {
      if (uiState.composerFocusRuneId) {
        applyComposerRune(uiState.composerFocusRuneId);
      }
    });

    dom.tutorialPrevBtn.addEventListener("click", () => {
      tutorialState.step = Math.max(0, tutorialState.step - 1);
      renderTutorial();
    });

    dom.tutorialNextBtn.addEventListener("click", () => {
      if (tutorialState.step >= TUTORIAL_STEPS.length - 1) {
        closeTutorial(true);
        return;
      }
      tutorialState.step += 1;
      renderTutorial();
    });

    dom.tutorialSkipBtn.addEventListener("click", () => closeTutorial(true));

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (uiState.composerOpen) {
          closeFormulaComposer();
        } else if (tutorialState.open) {
          closeTutorial(true);
        }
      }
    });
  }

  function buildAxes() {
    const columnLabels = Array.from({ length: GRID.cols }, (_, index) =>
      `<span class="axis-cell">${String.fromCharCode(65 + index)}</span>`,
    ).join("");
    const rowLabels = Array.from({ length: GRID.rows }, (_, index) =>
      `<span class="axis-cell">${index + 1}</span>`,
    ).join("");
    dom.columnAxis.innerHTML = columnLabels;
    dom.rowAxis.innerHTML = rowLabels;
  }

  function buildBoard() {
    dom.mapGrid.style.setProperty("--cols", String(GRID.cols));
    dom.mapGrid.innerHTML = "";

    for (let y = 0; y < GRID.rows; y += 1) {
      for (let x = 0; x < GRID.cols; x += 1) {
        const id = toCellId(x, y);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "cell";
        button.dataset.id = String(id);
        button.dataset.owner = "neutral";
        button.innerHTML = `
          <div class="cell-content">
            <span class="cell-coordinate">${describeAxisCoordinate(x, y)}</span>
            <span class="cell-owner">N</span>
            <span class="cell-value">--</span>
          </div>
          <div class="cell-badge"></div>
          <div class="cell-stability"><span></span></div>
        `;
        button.addEventListener("mouseenter", () => {
          if (state) {
            state.hoveredCellId = id;
            renderHoverCard();
          }
        });
        button.addEventListener("mouseleave", () => {
          if (state) {
            state.hoveredCellId = null;
            renderHoverCard();
          }
        });
        button.addEventListener("click", () => onCellClick(id));
        dom.mapGrid.appendChild(button);
        boardRefs[id] = {
          button,
          ownerLabel: button.querySelector(".cell-owner"),
          valueLabel: button.querySelector(".cell-value"),
          badgeLabel: button.querySelector(".cell-badge"),
          stabilityFill: button.querySelector(".cell-stability > span"),
        };
      }
    }
  }

  function renderStaticShop() {
    dom.shopGrid.innerHTML = RUNE_CATALOG.map((rune) => {
      return `
        <article class="shop-card" data-rune-id="${rune.id}">
          <div class="shop-head">
            <div>
              <strong>${rune.label}</strong>
              <p>${rune.text}</p>
            </div>
            <span class="pill subtle">${rune.cost}</span>
          </div>
          <small>
            難度 +${formatStat(rune.complexity)} / 前線圧 +${formatStat(rune.attack)} /
            解析 +${formatStat(rune.analysis)}
          </small>
          <small>クリックで式ポップアップを開きます</small>
        </article>
      `;
    }).join("");
  }

  function renderPlaceholderPanels() {
    dom.enemyList.innerHTML = `
      <div class="enemy-card">
        <div class="enemy-header">
          <div>
            <div class="enemy-name">CPU情報は対局開始後に表示</div>
            <p>難易度に応じて、敵式の推定精度も変化します。</p>
          </div>
        </div>
      </div>
    `;
    dom.eventLog.innerHTML = "<li>対局設定を選んで、CPU戦を開始してください。</li>";
    dom.mapLegend.innerHTML = `
      <span class="legend-chip"><span class="legend-dot" style="background: ${OWNER_META.human.color}"></span>あなた</span>
      <span class="legend-chip"><span class="legend-dot" style="background: ${OWNER_META.ai1.color}"></span>CPU</span>
      <span class="legend-chip"><span class="legend-dot" style="background: #dbe3e8"></span>中立</span>
    `;
    dom.playerBaseLabel.textContent = "未配置";
    dom.playerBaseDetail.textContent = "青緑の HQ があなたのスタート地点です。";
    dom.frontTargetLabel.textContent = "未設定";
    dom.focusHintLabel.textContent = "隣接セルをクリックすると攻め先を固定できます。";
    dom.affordableCountLabel.textContent = "0個";
    dom.shopStatus.textContent = "試合開始後、式ポップアップへルーンをドラッグして追加できます。";
    dom.formulaTokens.innerHTML = '<span class="token-chip empty">まだ追加されていません</span>';
    dom.recentRuneLabel.textContent = "式ポップアップを開いてルーンをドラッグすると、ここに履歴が出ます。";
    renderHoverCard();
    updateOracleUi();
    updateStanceButtons("expand");
  }

  function showOverlay(title, copy) {
    dom.overlayTitle.textContent = title;
    dom.overlayCopy.textContent = copy;
    dom.overlay.classList.add("visible");
    uiState.composerOpen = false;
    uiState.composerFocusRuneId = null;
    uiState.draggedRuneId = null;
    uiState.composerMessage = "";
    dom.formulaComposerOverlay.classList.remove("visible");
    tutorialState.open = false;
    renderTutorial();
  }

  function applyQueryBootstrap() {
    const params = new URLSearchParams(window.location.search);
    if (params.has("difficulty")) {
      const difficulty = params.get("difficulty");
      if (difficulty && DIFFICULTY_PRESETS[difficulty]) {
        dom.difficultySelect.value = difficulty;
      }
    }
    if (params.has("cpus")) {
      const cpuCount = params.get("cpus");
      if (cpuCount === "2" || cpuCount === "3") {
        dom.cpuCountSelect.value = cpuCount;
      }
    }
    if (params.has("speed")) {
      const speed = params.get("speed");
      if (speed) {
        dom.speedSelect.value = speed;
      }
    }
    if (params.get("autostart") === "1") {
      setTimeout(startMatch, 60);
    }
    if (params.has("autobuy")) {
      bootstrapConfig.autobuyRuneId = params.get("autobuy");
    }
    if (params.has("autofocus")) {
      bootstrapConfig.autofocusCell = params.get("autofocus");
    }
    if (params.has("simulate")) {
      bootstrapConfig.simulateSeconds = Number(params.get("simulate")) || 0;
    }
    if (params.has("previewrune")) {
      bootstrapConfig.previewRuneId = params.get("previewrune");
    }
  }

  function hideOverlay() {
    dom.overlay.classList.remove("visible");
  }

  function startMatch() {
    stopLoop();

    const difficultyId = dom.difficultySelect.value;
    const cpuCount = Number(dom.cpuCountSelect.value) || 3;
    const preset = DIFFICULTY_PRESETS[difficultyId] || DIFFICULTY_PRESETS.normal;
    const roster = preset.roster.slice(0, cpuCount).map((type, index) => {
      if (type === "oracle" && !oracleStatus.available) {
        if (index === preset.roster.slice(0, cpuCount).length - 1) {
          return "hard";
        }
      }
      return type;
    });

    matchCounter += 1;
    const players = buildPlayers(roster);
    const cells = buildCells();
    seedStartPositions(players, cells);
    players.forEach(refreshPlayerStats);
    players.forEach((player) => {
      player.proof = player.id === "human" ? 58 : 62;
    });

    state = {
      matchId: matchCounter,
      difficultyId,
      roster,
      speed: Number(dom.speedSelect.value) || 1,
      cells,
      players,
      hoveredCellId: null,
      events: [],
      elapsedMs: 0,
      lastEstimateAt: 0,
      latestTimestamp: null,
      animationFrameId: null,
      gameOver: false,
    };
    uiState.composerOpen = false;
    uiState.composerFocusRuneId = null;
    uiState.draggedRuneId = null;
    uiState.composerMessage = "";

    dom.victoryLabel.textContent = `${Math.round(WIN_SHARE * 100)}%`;

    if (difficultyId === "oracle" && !oracleStatus.available) {
      pushEvent("Oracle CPU は未接続のため、高難度 CPU にフォールバックしました。");
    } else if (difficultyId === "oracle" && oracleStatus.available) {
      pushEvent(`Oracle CPU が有効です。モデル: ${oracleStatus.model || "OpenAI"}`);
    }

    applyBootstrapFocus();
    pushEvent(`${preset.label} マッチ開始。証明ポイントを貯めて式を育成してください。`);
    recalcHumanEstimates();
    if (bootstrapConfig.simulateSeconds > 0) {
      simulateSeconds(bootstrapConfig.simulateSeconds);
      bootstrapConfig.simulateSeconds = 0;
    }
    hideOverlay();
    if (bootstrapConfig.previewRuneId && RUNE_BY_ID[bootstrapConfig.previewRuneId]) {
      uiState.composerOpen = true;
      uiState.composerFocusRuneId = bootstrapConfig.previewRuneId;
      bootstrapConfig.previewRuneId = null;
    }
    render();
    if (bootstrapConfig.autobuyRuneId && RUNE_BY_ID[bootstrapConfig.autobuyRuneId]) {
      const runeId = bootstrapConfig.autobuyRuneId;
      bootstrapConfig.autobuyRuneId = null;
      const human = getHumanPlayer();
      if (human) {
        buyRune(human, runeId, false);
        render();
      }
    }
    if (!tutorialState.seen) {
      openTutorial(false);
    }
    state.animationFrameId = requestAnimationFrame(gameLoop);
  }

  function stopLoop() {
    if (state && state.animationFrameId) {
      cancelAnimationFrame(state.animationFrameId);
      state.animationFrameId = null;
    }
  }

  function applyBootstrapFocus() {
    if (!state || !bootstrapConfig.autofocusCell) {
      return;
    }

    const human = getHumanPlayer();
    const cell = findCellByCoordinate(bootstrapConfig.autofocusCell);
    bootstrapConfig.autofocusCell = null;
    if (!human || !cell) {
      return;
    }
    human.focusCellId = cell.id;
    if (cell.ownerId !== human.id) {
      issueManualOrder(human, cell);
    }
  }

  function simulateSeconds(seconds) {
    if (!state || seconds <= 0) {
      return;
    }

    const step = 1 / 30;
    const iterations = Math.max(1, Math.floor(seconds / step));
    for (let index = 0; index < iterations && !state.gameOver; index += 1) {
      stepEconomy(step);
      stepAi(step);
      stepBattle(step);
      state.elapsedMs += step * 1000;
      if (state.elapsedMs - state.lastEstimateAt >= ESTIMATE_INTERVAL_MS) {
        recalcHumanEstimates();
        state.lastEstimateAt = state.elapsedMs;
      }
      checkVictory();
    }
  }

  function buildPlayers(roster) {
    const humans = [
      {
        id: "human",
        name: "あなた",
        short: OWNER_META.human.short,
        isHuman: true,
        aiType: "human",
        proof: 58,
        rhs: "x",
        tokens: [],
        capturedFormulas: [],
        lastPurchasedRuneId: null,
        formulaFlashUntil: 0,
        stance: "expand",
        focusCellId: null,
        commandCooldown: 0,
        alive: true,
        capitalCellId: null,
        stats: null,
        estimates: {},
        ai: null,
      },
    ];

    const botLabels = [
      { easy: "因数見習い", normal: "Sin伯", hard: "Sin伯", oracle: "Oracle教授" },
      { easy: "符号職人", normal: "Mol博士", hard: "Mol博士", oracle: "Mol博士" },
      { easy: "近似士", normal: "極限院", hard: "極限院", oracle: "極限院" },
    ];

    const bots = roster.map((aiType, index) => {
      const id = `ai${index + 1}`;
      const labelSet = botLabels[index] || botLabels[botLabels.length - 1];
      return {
        id,
        name: labelSet[aiType] || labelSet.normal,
        short: OWNER_META[id].short,
        isHuman: false,
        aiType,
        proof: 62,
        rhs: "x",
        tokens: [],
        capturedFormulas: [],
        lastPurchasedRuneId: null,
        formulaFlashUntil: 0,
        stance: "expand",
        focusCellId: null,
        commandCooldown: 0,
        alive: true,
        capitalCellId: null,
        stats: null,
        estimates: {},
        ai: {
          decisionTimer: 1.4 + Math.random() * 0.7,
          lastOracleAt: -9999,
          pendingOracle: false,
        },
      };
    });

    return humans.concat(bots);
  }

  function buildCells() {
    const cells = [];
    for (let y = 0; y < GRID.rows; y += 1) {
      for (let x = 0; x < GRID.cols; x += 1) {
        cells.push({
          id: toCellId(x, y),
          x,
          y,
          ownerId: null,
          coreFor: null,
          stability: 48,
          garrison: 0,
          lastAttackerId: null,
          lastIncomingPressure: 0,
          capturePulse: 0,
        });
      }
    }
    return cells;
  }

  function seedStartPositions(players, cells) {
    const layouts = {
      3: [
        { x: 2, y: 5 },
        { x: 2, y: 2 },
        { x: 11, y: 2 },
        { x: 11, y: 5 },
      ],
      2: [
        { x: 2, y: 3 },
        { x: 11, y: 1 },
        { x: 11, y: 6 },
      ],
    };

    const slots = layouts[players.length - 1] || layouts[3];
    players.forEach((player, index) => {
      const slot = slots[index];
      const capitalCell = cells[toCellId(slot.x, slot.y)];
      player.capitalCellId = capitalCell.id;
      START_SHAPE.forEach(([dx, dy], shapeIndex) => {
        const x = slot.x + dx;
        const y = slot.y + dy;
        if (x < 0 || x >= GRID.cols || y < 0 || y >= GRID.rows) {
          return;
        }
        const cell = cells[toCellId(x, y)];
        cell.ownerId = player.id;
        cell.stability = shapeIndex === 0 ? 92 : 84;
        cell.garrison = shapeIndex === 0 ? 18 : 13;
        if (shapeIndex === 0) {
          cell.coreFor = player.id;
        }
      });
    });
  }

  function gameLoop(timestamp) {
    if (!state || state.gameOver) {
      return;
    }

    if (state.latestTimestamp == null) {
      state.latestTimestamp = timestamp;
    }

    const deltaMs = Math.min(48, timestamp - state.latestTimestamp);
    state.latestTimestamp = timestamp;
    const dt = (deltaMs / 1000) * state.speed;
    state.elapsedMs += deltaMs * state.speed;

    stepEconomy(dt);
    stepAi(dt);
    stepBattle(dt);

    if (state.elapsedMs - state.lastEstimateAt >= ESTIMATE_INTERVAL_MS) {
      recalcHumanEstimates();
      state.lastEstimateAt = state.elapsedMs;
    }

    checkVictory();
    render();

    if (!state.gameOver) {
      state.animationFrameId = requestAnimationFrame(gameLoop);
    }
  }

  function stepEconomy(dt) {
    const counts = getTerritoryCounts();
    for (const player of state.players) {
      if (!player.alive) {
        continue;
      }
      const stance = STANCES[player.stance];
      const territories = counts[player.id] || 0;
      const capitalHeld = player.capitalCellId != null && state.cells[player.capitalCellId].ownerId === player.id;
      let gain =
        (1.8 + territories * 0.22 + player.stats.economy * 0.78) *
        stance.economy *
        dt;
      if (capitalHeld) {
        gain += 0.55 * dt;
      }
      if (player.stance === "surge") {
        gain -= stance.upkeep * dt;
      }
      player.proof = clamp(player.proof + gain, 0, MAX_PROOF);
      player.commandCooldown = Math.max(0, (player.commandCooldown || 0) - dt);
    }
  }

  function stepAi(dt) {
    for (const player of state.players) {
      if (player.isHuman || !player.alive) {
        continue;
      }
      const profileId = player.aiType === "oracle" ? "hard" : player.aiType;
      const profile = AI_PROFILES[profileId];
      player.ai.decisionTimer -= dt;
      if (player.ai.decisionTimer <= 0) {
        runHeuristicAi(player, profile);
        player.ai.decisionTimer = profile.decisionInterval * (0.85 + Math.random() * 0.45);
        if (player.aiType === "oracle" && oracleStatus.available) {
          maybeRequestOracleMove(player);
        }
      }
    }
  }

  function runHeuristicAi(player, profile) {
    const pressureGap = strongestEnemyComplexity(player) - player.stats.complexity;
    const threatened = countThreatenedTerritories(player.id);
    const expansionTargets = getCandidateTargets(player).filter((entry) => entry.cell.ownerId == null).length;
    const territoryShare = (getTerritoryCounts()[player.id] || 0) / TOTAL_CELLS;

    if (threatened >= 5 || pressureGap > 18) {
      player.stance = "fortify";
    } else if (territoryShare < 0.34 && expansionTargets >= 4) {
      player.stance = "expand";
    } else if (player.stats.attack > 22 + Math.max(0, pressureGap) && player.proof > 35) {
      player.stance = "surge";
    } else {
      player.stance = "expand";
    }

    const bestTarget = chooseAiFocusTarget(player, profile);
    if (bestTarget) {
      player.focusCellId = bestTarget.cell.id;
    }

    const chosenRune = chooseAiRune(player, profile);
    if (chosenRune) {
      buyRune(player, chosenRune.id, true);
    }
  }

  function chooseAiFocusTarget(player, profile) {
    const candidates = getCandidateTargets(player).map((entry) => {
      const owner = entry.cell.ownerId ? getPlayer(entry.cell.ownerId) : null;
      let score = entry.attackSupport - entry.defenseRating;
      if (entry.cell.ownerId == null) {
        score += profile.neutralBias;
      } else {
        score += profile.enemyBias;
      }
      if (entry.cell.coreFor && entry.cell.ownerId === entry.cell.coreFor) {
        score += profile.capitalBias;
      }
      if (owner && owner.stats.complexity > player.stats.complexity) {
        score += 5;
      }
      if (entry.cell.id === player.focusCellId) {
        score += 2.5;
      }
      return { ...entry, score };
    });

    return pickScored(candidates, profile.randomness);
  }

  function chooseAiRune(player, profile) {
    const affordable = RUNE_CATALOG.filter((rune) => canBuyRune(player, rune));
    if (!affordable.length) {
      return null;
    }

    const threatened = countThreatenedTerritories(player.id);
    const pressureGap = strongestEnemyComplexity(player) - player.stats.complexity;
    const territoryShare = (getTerritoryCounts()[player.id] || 0) / TOTAL_CELLS;

    const scored = affordable.map((rune) => {
      const futureStats = calculateFormulaProfile({
        rhs: rune.apply(player.rhs),
        tokens: player.tokens.concat(rune.id),
        capturedCount: player.capturedFormulas.length,
      });

      const attackDelta = futureStats.attack - player.stats.attack;
      const defenseDelta = futureStats.defense - player.stats.defense;
      const analysisDelta = futureStats.analysis - player.stats.analysis;
      const economyDelta = futureStats.economy - player.stats.economy;
      const complexityDelta = futureStats.complexity - player.stats.complexity;

      let score =
        (attackDelta * profile.attackWeight +
          defenseDelta * profile.defenseWeight +
          analysisDelta * profile.analysisWeight +
          economyDelta * profile.economyWeight +
          complexityDelta * profile.complexityWeight) /
        rune.cost;

      score += profile.cheapnessWeight * (24 / (rune.cost + 12));

      if (threatened >= 4) {
        score += defenseDelta * 0.045;
      }
      if (pressureGap > 10) {
        score += attackDelta * 0.05 + analysisDelta * 0.04;
      }
      if (territoryShare < 0.28 && rune.family === "series") {
        score += 0.12;
      }
      if (territoryShare < 0.24 && rune.family === "algebra") {
        score += 0.09;
      }
      if (rune.family === "calculus" && player.tokens.length >= 3) {
        score += 0.06;
      }

      return { rune, score };
    });

    const picked = pickScored(scored, profile.randomness);
    return picked ? picked.rune : null;
  }

  function maybeRequestOracleMove(player) {
    if (!state || !player.alive || player.ai.pendingOracle) {
      return;
    }
    if (state.elapsedMs - player.ai.lastOracleAt < 7500) {
      return;
    }

    const snapshot = buildOracleSnapshot(player);
    player.ai.pendingOracle = true;
    player.ai.lastOracleAt = state.elapsedMs;
    const requestMatchId = state.matchId;

    fetch("./api/oracle-turn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(snapshot),
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error("oracle response not ok");
        }
        return response.json();
      })
      .then((decision) => {
        if (!state || state.matchId !== requestMatchId) {
          return;
        }
        const freshPlayer = getPlayer(player.id);
        if (!freshPlayer || !freshPlayer.alive) {
          return;
        }
        applyOracleDecision(freshPlayer, decision);
      })
      .catch(() => {
        pushEvent("Oracle CPU の応答が途切れたため、通常思考に戻しました。");
      })
      .finally(() => {
        if (state) {
          const freshPlayer = getPlayer(player.id);
          if (freshPlayer && freshPlayer.ai) {
            freshPlayer.ai.pendingOracle = false;
          }
        }
      });
  }

  function buildOracleSnapshot(player) {
    const affordable = RUNE_CATALOG.filter((rune) => canBuyRune(player, rune))
      .slice(0, 8)
      .map((rune) => ({
        id: rune.id,
        label: rune.label,
        cost: rune.cost,
        text: rune.text,
      }));

    const targets = getCandidateTargets(player)
      .sort((a, b) => (b.attackSupport - b.defenseRating) - (a.attackSupport - a.defenseRating))
      .slice(0, 8)
      .map((entry) => ({
        id: entry.cell.id,
        ownerId: entry.cell.ownerId,
        ownerName: entry.cell.ownerId ? getPlayer(entry.cell.ownerId)?.name : "中立",
        stability: round(entry.cell.stability),
        garrison: round(entry.cell.garrison),
        attackSupport: round(entry.attackSupport),
        defenseRating: round(entry.defenseRating),
        isCapital: entry.cell.coreFor && entry.cell.ownerId === entry.cell.coreFor,
      }));

    const enemies = state.players
      .filter((candidate) => candidate.id !== player.id && candidate.alive)
      .map((enemy) => ({
        id: enemy.id,
        name: enemy.name,
        territories: getTerritoryCounts()[enemy.id] || 0,
        complexity: round(enemy.stats.complexity),
        attack: round(enemy.stats.attack),
        defense: round(enemy.stats.defense),
      }));

    return {
      player: {
        id: player.id,
        name: player.name,
        proof: round(player.proof),
        formula: formatFormula(player),
        stance: player.stance,
        stats: {
          complexity: round(player.stats.complexity),
          attack: round(player.stats.attack),
          defense: round(player.stats.defense),
          analysis: round(player.stats.analysis),
        },
        territories: getTerritoryCounts()[player.id] || 0,
      },
      allowed_purchases: affordable,
      candidate_targets: targets,
      enemies,
      valid_stances: Object.keys(STANCES),
      notes: [
        "Choose at most one purchase.",
        "Prefer focused pressure over random swaps.",
        "If under threat, fortify. If ahead and target is weak, surge.",
      ],
    };
  }

  function applyOracleDecision(player, decision) {
    if (!decision || typeof decision !== "object") {
      return;
    }

    if (decision.stance && STANCES[decision.stance]) {
      player.stance = decision.stance;
    }

    if (typeof decision.focusCellId === "number") {
      const allowedIds = new Set(getCandidateTargets(player).map((entry) => entry.cell.id));
      if (allowedIds.has(decision.focusCellId)) {
        player.focusCellId = decision.focusCellId;
      }
    }

    if (typeof decision.purchaseId === "string" && RUNE_BY_ID[decision.purchaseId]) {
      buyRune(player, decision.purchaseId, true);
    }

    if (typeof decision.summary === "string" && decision.summary.trim()) {
      pushEvent(`${player.name}: ${decision.summary.trim()}`);
    }
  }

  function stepBattle(dt) {
    const counts = getTerritoryCounts();

    for (const cell of state.cells) {
      cell.lastIncomingPressure = 0;
      cell.capturePulse = Math.max(0, cell.capturePulse - dt * 1.8);
      if (cell.ownerId) {
        const owner = getPlayer(cell.ownerId);
        if (!owner || !owner.alive) {
          cell.ownerId = null;
          cell.garrison = 0;
          cell.stability = 65;
          continue;
        }
        const stance = STANCES[owner.stance];
        const friendlyAdj = countNeighborOwners(cell.id, owner.id);
        const capitalHeld = cell.coreFor === owner.id;
        const garrisonCap = 34 + friendlyAdj * 4 + (capitalHeld ? 10 : 0);
        cell.garrison = clamp(
          cell.garrison + dt * (0.92 + owner.stats.defense * 0.02 + friendlyAdj * 0.12),
          3,
          garrisonCap,
        );
        cell.stability = clamp(
          cell.stability + dt * (1.05 + owner.stats.defense * 0.022 + friendlyAdj * 0.1) * stance.defense,
          16,
          100,
        );
      } else {
        cell.stability = clamp(cell.stability + dt * 0.35, 0, 72);
      }
    }

    const incoming = state.cells.map(() => new Map());
    for (const cell of state.cells) {
      if (!cell.ownerId) {
        continue;
      }
      const owner = getPlayer(cell.ownerId);
      if (!owner || !owner.alive) {
        continue;
      }
      const stance = STANCES[owner.stance];
      const territories = counts[owner.id] || 0;
      for (const neighborId of NEIGHBORS[cell.id]) {
        const target = state.cells[neighborId];
        if (target.ownerId === owner.id) {
          continue;
        }
        const pressure = computePressureContribution(owner, cell, target, territories, stance);
        const existing = incoming[target.id].get(owner.id) || 0;
        incoming[target.id].set(owner.id, existing + pressure);
      }
    }

    for (const cell of state.cells) {
      const attackMap = incoming[cell.id];
      if (!attackMap.size) {
        continue;
      }

      let strongestAttackerId = null;
      let strongestPressure = 0;
      let secondPressure = 0;
      attackMap.forEach((pressure, attackerId) => {
        if (pressure > strongestPressure) {
          secondPressure = strongestPressure;
          strongestPressure = pressure;
          strongestAttackerId = attackerId;
        } else if (pressure > secondPressure) {
          secondPressure = pressure;
        }
      });

      cell.lastIncomingPressure = strongestPressure;
      cell.lastAttackerId = strongestAttackerId;

      if (!cell.ownerId) {
        const contestModifier = secondPressure > 0 ? 0.88 : 1;
        const neutralDefense = 6 + cell.stability * 0.09;
        let delta = (strongestPressure * contestModifier - neutralDefense) * dt * 2.6;
        const attacker = getPlayer(strongestAttackerId);
        if (attacker && attacker.focusCellId === cell.id) {
          delta += dt * (10 + attacker.stats.attack * 0.55);
        }
        if (delta > 0) {
          cell.stability -= delta;
        } else {
          cell.stability = clamp(cell.stability + dt * 0.2, 0, 58);
        }
        if (cell.stability <= 0 && strongestAttackerId) {
          captureCell(cell, strongestAttackerId);
        }
        continue;
      }

      const defender = getPlayer(cell.ownerId);
      if (!defender || !defender.alive) {
        captureCell(cell, strongestAttackerId);
        continue;
      }

      const stance = STANCES[defender.stance];
      const friendlyAdj = countNeighborOwners(cell.id, defender.id);
      let defense =
        (defender.stats.defense * 0.46 +
          cell.garrison * 0.82 +
          friendlyAdj * 2.4 +
          (cell.coreFor === defender.id ? 12 : 0)) *
        stance.defense;

      if (defender.focusCellId === cell.id) {
        defense *= 1.08;
      }

      const delta = (strongestPressure - defense) * dt * 0.46;
      if (delta > 0) {
        cell.stability -= delta;
        cell.garrison = clamp(cell.garrison - delta * 0.26, 0, 80);
      } else {
        cell.stability = clamp(cell.stability + Math.max(0.35, -delta * 0.18) + dt * 0.25, 12, 100);
      }

      if (cell.stability <= 0 && strongestAttackerId) {
        captureCell(cell, strongestAttackerId);
      }
    }
  }

  function captureCell(cell, attackerId) {
    const previousOwnerId = cell.ownerId;
    const attacker = getPlayer(attackerId);
    if (!attacker || !attacker.alive) {
      return;
    }

    cell.ownerId = attackerId;
    cell.stability = 48;
    cell.garrison = 8;
    cell.capturePulse = 1;
    attacker.proof = clamp(attacker.proof + 5.5, 0, MAX_PROOF);
    if (attacker.focusCellId === cell.id) {
      attacker.focusCellId = findFrontierTargetFromCell(cell.id, attacker.id);
    }

    if (!previousOwnerId) {
      pushEvent(`${attacker.name} が ${describeCellLong(cell)} を占領`);
      return;
    }

    const previousOwner = getPlayer(previousOwnerId);
    if (cell.coreFor === previousOwnerId) {
      attacker.proof = clamp(attacker.proof + 14, 0, MAX_PROOF);
      if (previousOwner) {
        previousOwner.proof = clamp(previousOwner.proof - 12, 0, MAX_PROOF);
      }
      pushEvent(`${attacker.name} が ${previousOwner ? previousOwner.name : "敵"} の基幹領土を突破`);
    }

    if (!hasTerritory(previousOwnerId)) {
      eliminatePlayer(previousOwnerId, attackerId);
    }
  }

  function eliminatePlayer(loserId, winnerId) {
    const loser = getPlayer(loserId);
    const winner = getPlayer(winnerId);
    if (!loser || !loser.alive) {
      return;
    }
    loser.alive = false;
    loser.focusCellId = null;
    if (winner && winner.alive) {
      mergeFormula(winner, loser);
      pushEvent(`${winner.name} が ${loser.name} を全滅させ、数式を奪取`);
    }
  }

  function mergeFormula(winner, loser) {
    winner.capturedFormulas.unshift({
      name: loser.name,
      formula: formatFormula(loser),
      complexity: round(loser.stats.complexity),
    });
    winner.tokens = winner.tokens.concat(loser.tokens);
    winner.rhs = `(${winner.rhs}) + (${loser.rhs})`;
    winner.proof = clamp(winner.proof + 22 + loser.tokens.length * 3, 0, MAX_PROOF);
    refreshPlayerStats(winner);
  }

  function checkVictory() {
    const counts = getTerritoryCounts();
    for (const player of state.players) {
      if (!player.alive) {
        continue;
      }
      const share = (counts[player.id] || 0) / TOTAL_CELLS;
      if (share >= WIN_SHARE) {
        endMatch(player.id === "human", `${player.name} が ${Math.round(share * 100)}% の領土を確保`);
        return;
      }
    }

    const living = state.players.filter((player) => player.alive);
    if (living.length === 1) {
      endMatch(living[0].id === "human", `${living[0].name} が全勢力を制圧`);
    }
  }

  function endMatch(humanWon, detail) {
    state.gameOver = true;
    stopLoop();
    pushEvent(detail);
    showOverlay(humanWon ? "勝利" : "敗北", detail);
    render();
  }

  function buyRune(player, runeId, silent) {
    const rune = RUNE_BY_ID[runeId];
    if (!rune || !canBuyRune(player, rune)) {
      return false;
    }
    player.proof -= rune.cost;
    player.tokens.push(rune.id);
    player.lastPurchasedRuneId = rune.id;
    player.formulaFlashUntil = state ? state.elapsedMs + 1200 : 0;
    player.rhs = rune.apply(player.rhs);
    refreshPlayerStats(player);
    if (!silent || player.isHuman || rune.cost >= 78) {
      pushEvent(
        player.isHuman
          ? `${player.name} が ${rune.label} を式に追加: ${formatFormula(player)}`
          : `${player.name} が ${rune.label} を式に追加`,
      );
    }
    return true;
  }

  function canBuyRune(player, rune) {
    return player.alive && player.proof >= rune.cost;
  }

  function refreshPlayerStats(player) {
    player.stats = calculateFormulaProfile({
      rhs: player.rhs,
      tokens: player.tokens,
      capturedCount: player.capturedFormulas.length,
    });
  }

  function calculateFormulaProfile({ rhs, tokens, capturedCount }) {
    let complexity = 14;
    let attack = 12;
    let defense = 10;
    let analysis = 24;
    let economy = 1;
    let obfuscation = 4;
    const familyCounts = new Map();

    for (const tokenId of tokens) {
      const rune = RUNE_BY_ID[tokenId];
      if (!rune) {
        continue;
      }
      complexity += rune.complexity;
      attack += rune.attack;
      defense += rune.defense;
      analysis += rune.analysis;
      economy += rune.economy;
      obfuscation += rune.obfuscation;
      familyCounts.set(rune.family, (familyCounts.get(rune.family) || 0) + 1);
    }

    const uniqueFamilies = familyCounts.size;
    const familySynergy = Array.from(familyCounts.values()).reduce((sum, count) => {
      return sum + Math.max(0, count - 1) * 2.5;
    }, 0);

    complexity += uniqueFamilies * 5 + familySynergy + Math.max(0, tokens.length - 2) * 2.4 + capturedCount * 10;
    complexity += Math.min(26, Math.floor(rhs.length / 18));
    attack += complexity * 0.26;
    defense += complexity * 0.18;
    analysis += complexity * 0.08 + uniqueFamilies * 2.2;
    economy += uniqueFamilies * 0.08 + capturedCount * 0.14;
    obfuscation += uniqueFamilies * 0.8;

    return {
      complexity: round(complexity),
      attack: round(attack),
      defense: round(defense),
      analysis: round(clamp(analysis, 0, 100)),
      economy: round(economy),
      obfuscation: round(obfuscation),
    };
  }

  function recalcHumanEstimates() {
    if (!state) {
      return;
    }
    const human = getHumanPlayer();
    const phase = Math.floor(state.elapsedMs / ESTIMATE_INTERVAL_MS);
    for (const enemy of state.players) {
      if (enemy.id === human.id) {
        continue;
      }
      if (!enemy.alive) {
        human.estimates[enemy.id] = {
          estimate: enemy.stats.complexity,
          spread: 0,
          accuracy: 1,
        };
        continue;
      }
      const accuracy = clamp((human.stats.analysis - enemy.stats.obfuscation * 0.55) / 95, 0.16, 0.97);
      const spread = Math.max(4, Math.round((1 - accuracy) * (18 + enemy.stats.complexity * 0.23)));
      const noise = ((noiseAt(phase + enemy.id.length * 17) * 2) - 1) * spread;
      human.estimates[enemy.id] = {
        estimate: Math.max(0, round(enemy.stats.complexity + noise)),
        spread,
        accuracy: round(accuracy),
      };
    }
  }

  function onCellClick(cellId) {
    if (!state || state.gameOver) {
      return;
    }
    const human = getHumanPlayer();
    if (!human || !human.alive) {
      return;
    }
    const cell = state.cells[cellId];
    const adjacentOwned = NEIGHBORS[cellId].some((neighborId) => state.cells[neighborId].ownerId === human.id);
    if (!adjacentOwned && cell.ownerId !== human.id) {
      pushEvent(`${describeCellShort(cell)} にはまだ前線が届いていません`);
      render();
      return;
    }

    if (cell.ownerId === human.id) {
      human.focusCellId = findFrontierTargetFromCell(cellId, human.id);
    } else {
      human.focusCellId = human.focusCellId === cellId ? null : cellId;
      if (human.focusCellId != null) {
        issueManualOrder(human, state.cells[human.focusCellId]);
      }
    }

    if (human.focusCellId == null) {
      pushEvent("前線フォーカスを解除");
    } else {
      pushEvent(`前線フォーカスを ${describeCellShort(state.cells[human.focusCellId])} に設定`);
    }
    render();
  }

  function issueManualOrder(player, cell) {
    if (!player || !cell) {
      return;
    }
    if ((player.commandCooldown || 0) > 0) {
      return;
    }

    const supportCount = NEIGHBORS[cell.id].filter((neighborId) => state.cells[neighborId].ownerId === player.id).length;
    if (supportCount === 0) {
      return;
    }

    const targetingNeutral = !cell.ownerId;
    let impact = targetingNeutral
      ? 14 + player.stats.attack * 0.4 + supportCount * 7.2
      : 8 + player.stats.attack * 0.28 + supportCount * 4.5;
    if (targetingNeutral) {
      impact += 12;
      if (player.focusCellId === cell.id) {
        impact += 8;
      }
    } else {
      impact += 4;
      cell.garrison = clamp(cell.garrison - impact * 0.2, 0, 80);
    }

    cell.stability = Math.max(0, cell.stability - impact);
    cell.lastIncomingPressure = Math.max(cell.lastIncomingPressure || 0, impact * 2.4);
    cell.capturePulse = Math.max(cell.capturePulse, 0.8);
    player.commandCooldown = 0.85;
    pushEvent(targetingNeutral ? `${describeCellShort(cell)} の中立セルへ制圧指令` : `${describeCellShort(cell)} に制圧指令`);

    if (!cell.ownerId && cell.stability <= 6) {
      captureCell(cell, player.id);
    } else if (cell.ownerId && cell.ownerId !== player.id && cell.stability <= 0) {
      captureCell(cell, player.id);
    }
  }

  function render() {
    if (!state) {
      renderStaticShop();
      renderHoverCard();
      renderTutorial();
      return;
    }
    renderBoard();
    renderMapMeta();
    renderPlayerPanel();
    renderEnemyPanel();
    renderShopPanel();
    renderFormulaComposer();
    renderArchive();
    renderEventLog();
    renderHoverCard();
    renderTutorial();
    dom.timeLabel.textContent = formatTime(state.elapsedMs);
  }

  function renderBoard() {
    const focusOwners = new Set();
    for (const player of state.players) {
      if (player.focusCellId != null && player.alive) {
        focusOwners.add(`${player.id}:${player.focusCellId}`);
      }
    }

    for (const cell of state.cells) {
      const ref = boardRefs[cell.id];
      const ownerId = cell.ownerId || "neutral";
      ref.button.dataset.owner = ownerId;
      ref.button.classList.toggle("is-frontier", isFrontier(cell.id));
      ref.button.classList.toggle("is-capital", Boolean(cell.coreFor && cell.ownerId === cell.coreFor));
      ref.button.classList.toggle("is-focused", focusOwners.has(`human:${cell.id}`));
      ref.button.classList.toggle("is-human-cell", cell.ownerId === "human");
      ref.button.classList.toggle("is-human-capital", cell.ownerId === "human" && cell.coreFor === "human");
      ref.button.classList.toggle("is-threatened", cell.ownerId === "human" && isHumanCellThreatened(cell.id));
      const owner = cell.ownerId ? getPlayer(cell.ownerId) : null;
      ref.ownerLabel.textContent = owner ? owner.short : "N";
      ref.valueLabel.textContent = cell.ownerId ? String(round(cell.garrison)) : String(round(cell.stability));
      ref.badgeLabel.textContent = humanBadgeText(cell);
      ref.button.setAttribute("aria-label", buildCellAriaLabel(cell, owner));
      ref.stabilityFill.style.width = `${clamp(cell.stability, 0, 100)}%`;
      ref.button.style.transform = cell.capturePulse > 0 ? `scale(${1 + cell.capturePulse * 0.04})` : "";
    }
  }

  function renderMapMeta() {
    const human = getHumanPlayer();
    const counts = getTerritoryCounts();
    const affordable = RUNE_CATALOG.filter((rune) => canBuyRune(human, rune));
    const nextRune = RUNE_CATALOG.find((rune) => rune.cost > human.proof) || RUNE_CATALOG[RUNE_CATALOG.length - 1];
    const capitalCell = human.capitalCellId != null ? state.cells[human.capitalCellId] : null;
    const capitalHeld = Boolean(capitalCell && capitalCell.ownerId === human.id);
    const focusCell = human.focusCellId != null ? state.cells[human.focusCellId] : null;
    const captureEta = focusCell ? estimateCaptureSeconds(human, focusCell) : null;

    dom.playerBaseLabel.textContent = capitalCell ? describeCellLong(capitalCell) : "未配置";
    dom.playerBaseDetail.textContent = capitalHeld
      ? "青緑の HQ があなたの位置です。"
      : "本拠が奪われています。取り返しましょう。";
    dom.frontTargetLabel.textContent = focusCell ? describeCellLong(focusCell) : "未設定";
    dom.focusHintLabel.textContent = focusCell
      ? `${describeTargetOwner(focusCell)}に圧力を集中中${captureEta ? ` / 予想 ${captureEta}` : ""}`
      : "隣接する敵か中立セルをクリックして設定します。";
    dom.affordableCountLabel.textContent = `${affordable.length}個`;
    dom.shopStatus.textContent = affordable.length
      ? `いまドラッグ候補: ${affordable.slice(0, 2).map((rune) => rune.label).join(" / ")}`
      : `次は ${nextRune.label} まであと ${Math.max(1, Math.ceil(nextRune.cost - human.proof))}pt`;

    const legendEntries = [
      {
        color: OWNER_META.human.color,
        label: `あなた ${counts.human || 0}領地`,
      },
      ...state.players
        .filter((player) => player.id !== "human")
        .map((player) => ({
          color: OWNER_META[player.id].color,
          label: `${player.name} ${counts[player.id] || 0}領地${player.alive ? "" : " / 撃破"}`,
        })),
      {
        color: "#dbe3e8",
        label: `${TOTAL_CELLS - Object.values(counts).reduce((sum, value) => sum + value, 0)} 中立`,
      },
    ];

    dom.mapLegend.innerHTML = legendEntries
      .map((entry) => {
        return `
          <span class="legend-chip">
            <span class="legend-dot" style="background: ${entry.color}"></span>
            ${entry.label}
          </span>
        `;
      })
      .join("");
  }

  function renderPlayerPanel() {
    const human = getHumanPlayer();
    const counts = getTerritoryCounts();
    const territories = counts[human.id] || 0;
    const territoryPercent = Math.round((territories / TOTAL_CELLS) * 100);
    const maxComplexity = Math.max(...state.players.map((player) => player.stats.complexity), 120);
    const maxAttack = Math.max(...state.players.map((player) => player.stats.attack), 26);
    const isFormulaUpdated = (human.formulaFlashUntil || 0) > state.elapsedMs;

    dom.playerFormula.textContent = formatFormula(human);
    dom.playerFormula.classList.toggle("is-updated", isFormulaUpdated);
    dom.proofLabel.textContent = `${round(human.proof)}`;
    dom.difficultyLabel.textContent = `${round(human.stats.complexity)}`;
    dom.analysisLabel.textContent = `${round(human.stats.analysis)}%`;
    dom.pressureLabel.textContent = `${round(human.stats.attack)}`;
    dom.territoryLabel.textContent = `${territories} / ${TOTAL_CELLS} (${territoryPercent}%)`;
    dom.capturedCount.textContent = `奪取 ${human.capturedFormulas.length}`;
    dom.proofBar.style.width = `${(human.proof / MAX_PROOF) * 100}%`;
    dom.difficultyBar.style.width = `${(human.stats.complexity / maxComplexity) * 100}%`;
    dom.analysisBar.style.width = `${human.stats.analysis}%`;
    dom.pressureBar.style.width = `${(human.stats.attack / maxAttack) * 100}%`;
    dom.focusLabel.textContent = human.focusCellId == null
      ? "前線フォーカス: 未設定"
      : `前線フォーカス: ${describeCellLong(state.cells[human.focusCellId])}`;
    dom.formulaTokens.innerHTML = human.tokens.length
      ? human.tokens.map((tokenId) => `<span class="token-chip">${RUNE_BY_ID[tokenId]?.label || tokenId}</span>`).join("")
      : '<span class="token-chip empty">まだ追加されていません</span>';
    dom.formulaTokens.classList.toggle("is-updated", isFormulaUpdated);
    dom.recentRuneLabel.textContent = human.lastPurchasedRuneId
      ? `直近で追加: ${RUNE_BY_ID[human.lastPurchasedRuneId]?.label || human.lastPurchasedRuneId}`
      : "式ポップアップを開き、ルーンをドラッグすると数式に新しい記号や関数を追加できます。";

    updateStanceButtons(human.stance);
  }

  function renderEnemyPanel() {
    const human = getHumanPlayer();
    const maxComplexity = Math.max(...state.players.map((player) => player.stats.complexity), 120);
    const counts = getTerritoryCounts();
    dom.enemyList.innerHTML = state.players
      .filter((player) => player.id !== "human")
      .map((enemy) => {
        const intel = human.estimates[enemy.id] || {
          estimate: enemy.stats.complexity,
          spread: 0,
          accuracy: 1,
        };
        const estimate = enemy.alive ? intel.estimate : enemy.stats.complexity;
        const spread = enemy.alive ? intel.spread : 0;
        const accuracy = enemy.alive ? intel.accuracy : 1;
        const meterWidth = clamp((estimate / maxComplexity) * 100, 2, 100);
        const confidenceWidth = clamp(accuracy * 100, 0, 100);
        const statusText = enemy.alive
          ? `${counts[enemy.id] || 0} 領地 / 推定 ±${spread}`
          : "撃破済み";
        return `
          <article class="enemy-card">
            <div class="enemy-header">
              <div>
                <div class="enemy-name">${enemy.name}</div>
                <p>${statusText}</p>
              </div>
              <span class="pill subtle">${enemy.alive ? enemy.aiType.toUpperCase() : "OUT"}</span>
            </div>
            <div class="intel-meter"><span style="width: ${meterWidth}%"></span></div>
            <div class="confidence-meter"><span style="width: ${confidenceWidth}%"></span></div>
            <p>式難度 ${enemy.alive ? `推定 ${estimate}` : enemy.stats.complexity}</p>
            <p>推定精度 ${Math.round(confidenceWidth)}%</p>
          </article>
        `;
      })
      .join("");
  }

  function renderShopPanel() {
    const human = getHumanPlayer();
    dom.shopGrid.innerHTML = RUNE_CATALOG.map((rune) => {
      const disabled = !canBuyRune(human, rune) || state.gameOver || !human.alive;
      const shortfall = Math.max(0, Math.ceil(rune.cost - human.proof));
      return `
        <article class="shop-card ${uiState.composerFocusRuneId === rune.id ? "is-selected" : ""}" data-rune-id="${rune.id}">
          <div class="shop-head">
            <div>
              <strong>${rune.label}</strong>
              <p>${summarizeRune(rune)}</p>
            </div>
            <span class="pill subtle">${rune.cost}</span>
          </div>
          <small>
            難度 +${formatStat(rune.complexity)} / 前線圧 +${formatStat(rune.attack)} /
            守備 +${formatStat(rune.defense)} / 解析 +${formatStat(rune.analysis)}
          </small>
          <small>${disabled ? `${shortfall}pt不足 / クリックで選択` : "クリックで式ポップアップを開く"}</small>
        </article>
      `;
    }).join("");
  }

  function openFormulaComposer(runeId) {
    if (!state) {
      return;
    }
    if (runeId && RUNE_BY_ID[runeId]) {
      uiState.composerFocusRuneId = runeId;
    } else if (!uiState.composerFocusRuneId) {
      uiState.composerFocusRuneId = RUNE_CATALOG[0]?.id ?? null;
    }
    uiState.composerOpen = true;
    uiState.composerMessage = "ルーンカードを式エリアへドラッグすると、その場で式に反映されます。";
    tutorialState.open = false;
    render();
  }

  function closeFormulaComposer() {
    uiState.composerOpen = false;
    uiState.draggedRuneId = null;
    uiState.composerMessage = "";
    renderFormulaComposer();
    renderShopPanel();
  }

  function applyComposerRune(runeId) {
    if (!state || !runeId) {
      return false;
    }
    const human = getHumanPlayer();
    const rune = RUNE_BY_ID[runeId];
    if (!human || !human.alive || !rune) {
      return false;
    }

    uiState.composerFocusRuneId = runeId;
    uiState.draggedRuneId = null;
    if (!canBuyRune(human, rune)) {
      uiState.composerMessage = `証明ポイントが ${Math.max(1, Math.ceil(rune.cost - human.proof))}pt 足りません。`;
      renderFormulaComposer();
      renderShopPanel();
      return false;
    }

    const success = buyRune(human, runeId, false);
    if (success) {
      uiState.composerMessage = `${rune.label} を式へ反映しました。続けて別のルーンも追加できます。`;
      render();
    }
    return success;
  }

  function renderFormulaComposer() {
    if (!state || !uiState.composerOpen) {
      dom.formulaComposerOverlay.classList.remove("visible");
      return;
    }

    const human = getHumanPlayer();
    const fallbackRuneId = RUNE_CATALOG.find((entry) => canBuyRune(human, entry))?.id || RUNE_CATALOG[0]?.id || null;
    const activeRuneId = RUNE_BY_ID[uiState.composerFocusRuneId] ? uiState.composerFocusRuneId : fallbackRuneId;
    const rune = activeRuneId ? RUNE_BY_ID[activeRuneId] : null;
    if (!human || !rune) {
      dom.formulaComposerOverlay.classList.remove("visible");
      return;
    }
    uiState.composerFocusRuneId = rune.id;

    const previewRhs = rune.apply(human.rhs);
    const previewStats = calculateFormulaProfile({
      rhs: previewRhs,
      tokens: human.tokens.concat(rune.id),
      capturedCount: human.capturedFormulas.length,
    });
    const deltas = {
      complexity: round(previewStats.complexity - human.stats.complexity),
      attack: round(previewStats.attack - human.stats.attack),
      defense: round(previewStats.defense - human.stats.defense),
      analysis: round(previewStats.analysis - human.stats.analysis),
    };
    const affordable = canBuyRune(human, rune);
    dom.formulaComposerOverlay.classList.add("visible");
    dom.composerProofPill.textContent = `${round(human.proof)}pt`;
    dom.composerFormula.textContent = formatFormula(human);
    dom.composerTokenStrip.innerHTML = human.tokens.length
      ? human.tokens.map((tokenId) => `<span class="token-chip">${RUNE_BY_ID[tokenId]?.label || tokenId}</span>`).join("")
      : '<span class="token-chip empty">まだ追加されていません</span>';
    dom.composerSelectedTitle.textContent = `${rune.label} をドラッグ`;
    dom.composerSelectedCopy.textContent = rune.text;
    dom.composerPreviewFormula.textContent = `y = ${previewRhs}`;
    dom.composerStats.innerHTML = `
      <article class="composer-stat-item">
        <strong>式難度</strong>
        ${human.stats.complexity} → ${previewStats.complexity} (${formatDelta(deltas.complexity)})
      </article>
      <article class="composer-stat-item">
        <strong>前線圧 / 守備</strong>
        ${human.stats.attack} / ${human.stats.defense} → ${previewStats.attack} / ${previewStats.defense}
      </article>
      <article class="composer-stat-item">
        <strong>解析精度</strong>
        ${human.stats.analysis}% → ${previewStats.analysis}% (${formatDelta(deltas.analysis)}%)
      </article>
    `;
    dom.composerStatus.textContent = uiState.composerMessage || summarizeRuneImpact(rune, deltas);
    dom.composerDropZone.classList.toggle("is-locked", !affordable);
    dom.composerDropZone.classList.remove("is-drag-over");
    dom.composerDropZone.textContent = affordable
      ? `${rune.label} をここへ落とすと、${rune.cost}pt を消費して式に反映されます。タップ操作ならこの欄を押してください。`
      : `${rune.label} を追加するには ${Math.ceil(rune.cost - human.proof)}pt 足りません。`;
    dom.composerRuneShelf.innerHTML = RUNE_CATALOG.map((entry) => {
      const entryDisabled = !canBuyRune(human, entry) || state.gameOver || !human.alive;
      const entryShortfall = Math.max(0, Math.ceil(entry.cost - human.proof));
      return `
        <article
          class="composer-rune-card ${entry.id === rune.id ? "is-selected" : ""} ${entryDisabled ? "is-disabled" : ""}"
          data-rune-id="${entry.id}"
          data-disabled="${entryDisabled ? "1" : "0"}"
          draggable="${entryDisabled ? "false" : "true"}"
        >
          <div class="composer-rune-top">
            <strong>${entry.label}</strong>
            <span class="pill subtle">${entry.cost}pt</span>
          </div>
          <p>${entry.text}</p>
          <small>${entryDisabled ? `${entryShortfall}pt不足` : "ドラッグして式へ追加"}</small>
        </article>
      `;
    }).join("");
  }

  function renderArchive() {
    const human = getHumanPlayer();
    if (!human.capturedFormulas.length) {
      dom.capturedArchive.className = "archive-list empty-state";
      dom.capturedArchive.textContent = "まだ敵の数式は奪取していません。";
      return;
    }

    dom.capturedArchive.className = "archive-list";
    dom.capturedArchive.innerHTML = human.capturedFormulas
      .map((entry) => {
        return `
          <article class="archive-item">
            <strong>${entry.name}</strong>
            <p>式難度 ${entry.complexity}</p>
            <p>${entry.formula}</p>
          </article>
        `;
      })
      .join("");
  }

  function renderEventLog() {
    dom.eventLog.innerHTML = state.events.map((eventText) => `<li>${eventText}</li>`).join("");
  }

  function renderHoverCard() {
    if (!state || state.hoveredCellId == null) {
      dom.hoverCard.textContent = "マップのセルにカーソルを載せると、安定度や周囲の圧力を表示します。";
      return;
    }

    const cell = state.cells[state.hoveredCellId];
    const owner = cell.ownerId ? getPlayer(cell.ownerId) : null;
    const neighborSummary = summarizeNeighbors(cell.id);
    const defensePreview = cell.ownerId
      ? round(computeDefensePreview(cell))
      : round(computeDefensePreview(cell));
    const human = getHumanPlayer();
    const eta = human ? estimateCaptureSeconds(human, cell) : null;

    dom.hoverCard.innerHTML = `
      <strong>${describeCellLong(cell)}</strong><br />
      所有者: ${owner ? owner.name : "中立"}<br />
      ${cell.coreFor && cell.ownerId === cell.coreFor ? "状態: HQ / 本拠<br />" : ""}
      安定度: ${round(cell.stability)} / 100<br />
      守備値: ${defensePreview}<br />
      ${cell.ownerId ? `駐留圧: ${round(cell.garrison)}<br />` : ""}
      流入圧: ${round(cell.lastIncomingPressure)}<br />
      ${eta ? `あなたの制圧予想: ${eta}<br />` : ""}
      隣接: 味方 ${neighborSummary.friendly} / 敵 ${neighborSummary.enemy} / 中立 ${neighborSummary.neutral}
    `;
  }

  function updateStanceButtons(activeStance) {
    dom.stanceButtons.querySelectorAll("button[data-stance]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.stance === activeStance);
    });
  }

  function updateOracleUi() {
    if (oracleStatus.available) {
      dom.oracleStatus.textContent = `接続済み (${oracleStatus.model || "OpenAI"})`;
      dom.oracleDetail.textContent = "Oracle 難易度では、1 体の CPU が OpenAI を使って戦術を選びます。";
      return;
    }

    dom.oracleStatus.textContent = oracleStatus.checked ? "未接続" : "ローカルサーバー未確認";
    dom.oracleDetail.textContent = oracleStatus.reason;
  }

  function openTutorial(forceReset) {
    tutorialState.open = true;
    if (forceReset) {
      tutorialState.step = 0;
    }
    renderTutorial();
  }

  function closeTutorial(markSeen) {
    tutorialState.open = false;
    clearTutorialHighlights();
    if (markSeen) {
      tutorialState.seen = true;
      writeTutorialSeen();
    }
    renderTutorial();
  }

  function renderTutorial() {
    clearTutorialHighlights();

    if (!tutorialState.open) {
      dom.tutorialPanel.classList.remove("visible");
      return;
    }

    const step = TUTORIAL_STEPS[tutorialState.step];
    if (!step) {
      dom.tutorialPanel.classList.remove("visible");
      return;
    }

    dom.tutorialPanel.classList.add("visible");
    dom.tutorialTitle.textContent = step.title;
    dom.tutorialCopy.textContent = step.copy;
    dom.tutorialAction.textContent = step.action;
    dom.tutorialStepLabel.textContent = `${tutorialState.step + 1} / ${TUTORIAL_STEPS.length}`;
    dom.tutorialProgressBar.style.width = `${((tutorialState.step + 1) / TUTORIAL_STEPS.length) * 100}%`;
    dom.tutorialPrevBtn.disabled = tutorialState.step === 0;
    dom.tutorialNextBtn.textContent = tutorialState.step === TUTORIAL_STEPS.length - 1 ? "完了" : "次へ";

    if (step.targetId) {
      const target = document.getElementById(step.targetId);
      if (target) {
        target.classList.add("tutorial-highlight");
      }
    }
  }

  function clearTutorialHighlights() {
    document.querySelectorAll(".tutorial-highlight").forEach((element) => {
      element.classList.remove("tutorial-highlight");
    });
  }

  function readTutorialSeen() {
    try {
      return window.localStorage.getItem("equation-front-tutorial-seen") === "1";
    } catch {
      return false;
    }
  }

  function writeTutorialSeen() {
    try {
      window.localStorage.setItem("equation-front-tutorial-seen", "1");
    } catch {
      // Ignore storage failures in file:// or private mode.
    }
  }

  function refreshOracleStatus() {
    const isHttp = window.location.protocol === "http:" || window.location.protocol === "https:";
    if (!isHttp) {
      oracleStatus = {
        available: false,
        checked: true,
        model: null,
        reason: "`index.html` を直接開いた状態です。Oracle CPU を使う場合は `python server.py` で起動してください。",
      };
      updateOracleUi();
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1800);

    fetch("./api/oracle-status", { signal: controller.signal })
      .then((response) => {
        clearTimeout(timeoutId);
        if (!response.ok) {
          throw new Error("status not ok");
        }
        return response.json();
      })
      .then((payload) => {
        oracleStatus = {
          available: Boolean(payload.available),
          checked: true,
          model: payload.model || null,
          reason: payload.reason || "Oracle CPU は無効です。",
        };
        updateOracleUi();
      })
      .catch(() => {
        clearTimeout(timeoutId);
        oracleStatus = {
          available: false,
          checked: true,
          model: null,
          reason: "ローカルサーバーに接続できません。通常 CPU だけで遊ぶ場合はそのままで大丈夫です。",
        };
        updateOracleUi();
      });
  }

  function getCandidateTargets(player) {
    const results = [];
    const seen = new Set();
    for (const cell of state.cells) {
      if (cell.ownerId !== player.id) {
        continue;
      }
      for (const neighborId of NEIGHBORS[cell.id]) {
        if (seen.has(neighborId)) {
          continue;
        }
        const target = state.cells[neighborId];
        if (target.ownerId === player.id) {
          continue;
        }
        seen.add(neighborId);
        results.push({
          cell: target,
          attackSupport: computeAttackSupport(player, target.id),
          defenseRating: computeDefensePreview(target),
        });
      }
    }
    return results;
  }

  function computeAttackSupport(player, targetCellId) {
    const counts = getTerritoryCounts();
    return NEIGHBORS[targetCellId].reduce((sum, neighborId) => {
      const source = state.cells[neighborId];
      if (source.ownerId !== player.id) {
        return sum;
      }
      return sum + computePressureContribution(player, source, state.cells[targetCellId], counts[player.id] || 0);
    }, 0);
  }

  function computeDefensePreview(cell) {
    if (!cell.ownerId) {
      return 6 + cell.stability * 0.09;
    }
    const owner = getPlayer(cell.ownerId);
    if (!owner) {
      return 15;
    }
    const stance = STANCES[owner.stance];
    const friendlyAdj = countNeighborOwners(cell.id, owner.id);
    let defense =
      (owner.stats.defense * 0.46 +
        cell.garrison * 0.82 +
        friendlyAdj * 2.4 +
        (cell.coreFor === owner.id ? 12 : 0)) *
      stance.defense;
    if (owner.focusCellId === cell.id) {
      defense *= 1.08;
    }
    return defense;
  }

  function countThreatenedTerritories(playerId) {
    return state.cells.filter((cell) => {
      if (cell.ownerId !== playerId) {
        return false;
      }
      return NEIGHBORS[cell.id].some((neighborId) => {
        const neighbor = state.cells[neighborId];
        return neighbor.ownerId && neighbor.ownerId !== playerId;
      });
    }).length;
  }

  function strongestEnemyComplexity(player) {
    const enemies = state.players.filter((candidate) => candidate.id !== player.id && candidate.alive);
    if (!enemies.length) {
      return player.stats.complexity;
    }
    return Math.max(...enemies.map((enemy) => enemy.stats.complexity));
  }

  function summarizeNeighbors(cellId) {
    const source = state.cells[cellId];
    let friendly = 0;
    let enemy = 0;
    let neutral = 0;
    for (const neighborId of NEIGHBORS[cellId]) {
      const neighbor = state.cells[neighborId];
      if (!source.ownerId) {
        if (!neighbor.ownerId) {
          neutral += 1;
        } else {
          enemy += 1;
        }
        continue;
      }
      if (!neighbor.ownerId) {
        neutral += 1;
      } else if (neighbor.ownerId === source.ownerId) {
        friendly += 1;
      } else {
        enemy += 1;
      }
    }
    return { friendly, enemy, neutral };
  }

  function humanBadgeText(cell) {
    const human = getHumanPlayer();
    if (human && human.focusCellId === cell.id) {
      return cell.ownerId ? "攻撃" : "占領";
    }
    if (cell.coreFor && cell.ownerId === cell.coreFor) {
      return "HQ";
    }
    return "";
  }

  function estimateCaptureSeconds(player, cell) {
    if (!state || !player || !player.alive) {
      return null;
    }

    const adjacentOwned = cell.ownerId === player.id || NEIGHBORS[cell.id].some((neighborId) => state.cells[neighborId].ownerId === player.id);
    if (!adjacentOwned) {
      return null;
    }

    const attackSupport = computeAttackSupport(player, cell.id);
    const defense = computeDefensePreview(cell);
    let deltaPerSecond = cell.ownerId
      ? Math.max(0, (attackSupport - defense) * 0.46)
      : Math.max(0, (attackSupport - defense) * 2.6);
    if (!cell.ownerId && player.focusCellId === cell.id) {
      deltaPerSecond += 10 + player.stats.attack * 0.55;
    }
    if (!cell.ownerId) {
      deltaPerSecond = Math.max(deltaPerSecond, 0.6);
    }

    if (deltaPerSecond <= 0.05) {
      return null;
    }

    const manualPush = !cell.ownerId && player.focusCellId === cell.id ? 12 + player.stats.attack * 0.16 : 0;
    const seconds = Math.max(0, cell.stability - manualPush) / deltaPerSecond;
    if (!Number.isFinite(seconds) || seconds > 99) {
      return null;
    }

    return `${round(Math.max(0.6, seconds))}秒`;
  }

  function summarizeRune(rune) {
    if (rune.analysis >= 10) {
      return "解析寄りの高級ルーン";
    }
    if (rune.attack >= 6) {
      return "攻勢を強めるルーン";
    }
    if (rune.defense >= 5) {
      return "守りを厚くするルーン";
    }
    return "式を一段ずつ強くする基本ルーン";
  }

  function summarizeRuneImpact(rune, deltas) {
    const highlights = [];
    if (deltas.attack >= 4) {
      highlights.push("前線の押し込みが強くなります");
    }
    if (deltas.defense >= 4) {
      highlights.push("守備が安定します");
    }
    if (deltas.analysis >= 6) {
      highlights.push("敵の推定精度が上がります");
    }
    if (!highlights.length) {
      highlights.push("数式全体の難度が上がります");
    }
    return highlights.slice(0, 2).join(" / ");
  }

  function formatDelta(value) {
    return `${value >= 0 ? "+" : ""}${value}`;
  }

  function isHumanCellThreatened(cellId) {
    return NEIGHBORS[cellId].some((neighborId) => {
      const neighbor = state.cells[neighborId];
      return neighbor.ownerId && neighbor.ownerId !== "human";
    });
  }

  function buildCellAriaLabel(cell, owner) {
    const ownerLabel = owner ? owner.name : "中立地帯";
    return `${describeCellLong(cell)} ${ownerLabel} 安定度 ${round(cell.stability)}`;
  }

  function describeTargetOwner(cell) {
    if (!cell.ownerId) {
      return `${describeCellLong(cell)} の中立セル`;
    }
    const owner = getPlayer(cell.ownerId);
    return `${describeCellLong(cell)} の ${owner ? owner.name : "敵領地"}`;
  }

  function describeAxisCoordinate(x, y) {
    return `${String.fromCharCode(65 + x)}${y + 1}`;
  }

  function findCellByCoordinate(rawValue) {
    if (!state || !rawValue) {
      return null;
    }

    const value = String(rawValue).trim().toUpperCase();
    const coordinateMatch = /^([A-N])([1-8])$/.exec(value);
    if (coordinateMatch) {
      const x = coordinateMatch[1].charCodeAt(0) - 65;
      const y = Number(coordinateMatch[2]) - 1;
      return state.cells[toCellId(x, y)] || null;
    }

    const numericId = Number(value);
    if (Number.isInteger(numericId) && numericId >= 0 && numericId < state.cells.length) {
      return state.cells[numericId];
    }

    return null;
  }

  function describeCellLong(cell) {
    return describeAxisCoordinate(cell.x, cell.y);
  }

  function describeCellShort(cell) {
    return describeCellLong(cell);
  }

  function findFrontierTargetFromCell(cellId, playerId) {
    const candidates = NEIGHBORS[cellId]
      .map((neighborId) => state.cells[neighborId])
      .filter((candidate) => candidate.ownerId !== playerId);
    const neutralCandidate = candidates.find((candidate) => !candidate.ownerId);
    return neutralCandidate ? neutralCandidate.id : (candidates[0]?.id ?? null);
  }

  function computePressureContribution(player, sourceCell, targetCell, territoriesOverride, stanceOverride) {
    const territories = territoriesOverride ?? (getTerritoryCounts()[player.id] || 0);
    const stance = stanceOverride || STANCES[player.stance];
    let pressure = player.stats.attack * 0.44 + sourceCell.garrison * 0.88 + territories * 0.04;
    pressure *= stance.attack;
    if (!targetCell.ownerId) {
      pressure *= stance.neutralBonus;
    }
    if (player.focusCellId === targetCell.id) {
      pressure *= targetCell.ownerId ? 1.42 : 1.85;
    }
    if (targetCell.coreFor && targetCell.ownerId === targetCell.coreFor) {
      pressure *= 1.12;
    }
    return pressure;
  }

  function formatFormula(player) {
    return `y = ${player.rhs}`;
  }

  function hasTerritory(playerId) {
    return state.cells.some((cell) => cell.ownerId === playerId);
  }

  function getTerritoryCounts() {
    const counts = {};
    for (const player of state.players) {
      counts[player.id] = 0;
    }
    for (const cell of state.cells) {
      if (cell.ownerId) {
        counts[cell.ownerId] += 1;
      }
    }
    return counts;
  }

  function countNeighborOwners(cellId, ownerId) {
    return NEIGHBORS[cellId].reduce((count, neighborId) => {
      return count + (state.cells[neighborId].ownerId === ownerId ? 1 : 0);
    }, 0);
  }

  function isFrontier(cellId) {
    const cell = state.cells[cellId];
    if (!cell.ownerId) {
      return false;
    }
    return NEIGHBORS[cellId].some((neighborId) => state.cells[neighborId].ownerId !== cell.ownerId);
  }

  function pickScored(entries, randomness) {
    const sorted = entries
      .filter((entry) => entry && Number.isFinite(entry.score))
      .sort((a, b) => b.score - a.score);

    if (!sorted.length) {
      return null;
    }

    const windowSize = Math.min(sorted.length, 1 + Math.floor(randomness * 4));
    const pickIndex = Math.floor(Math.random() * windowSize);
    return sorted[pickIndex];
  }

  function buildNeighborMap() {
    const map = [];
    for (let y = 0; y < GRID.rows; y += 1) {
      for (let x = 0; x < GRID.cols; x += 1) {
        const neighbors = [];
        if (x > 0) neighbors.push(toCellId(x - 1, y));
        if (x < GRID.cols - 1) neighbors.push(toCellId(x + 1, y));
        if (y > 0) neighbors.push(toCellId(x, y - 1));
        if (y < GRID.rows - 1) neighbors.push(toCellId(x, y + 1));
        map[toCellId(x, y)] = neighbors;
      }
    }
    return map;
  }

  function getHumanPlayer() {
    return state ? state.players[0] : null;
  }

  function getPlayer(playerId) {
    return state ? state.players.find((player) => player.id === playerId) : null;
  }

  function pushEvent(text) {
    if (!state) {
      return;
    }
    state.events.unshift(text);
    state.events = state.events.slice(0, LOG_LIMIT);
  }

  function toCellId(x, y) {
    return y * GRID.cols + x;
  }

  function formatTime(ms) {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
    const seconds = String(totalSeconds % 60).padStart(2, "0");
    return `${minutes}:${seconds}`;
  }

  function noiseAt(seed) {
    const value = Math.sin(seed * 12.9898) * 43758.5453;
    return value - Math.floor(value);
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function round(value) {
    return Math.round(value * 10) / 10;
  }

  function formatStat(value) {
    return Number.isInteger(value) ? String(value) : String(round(value));
  }
})();
