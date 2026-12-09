/* Настройки игры  */
var LEVELS = {
    easy: {
        label: "Лёгкий",
        cards: 4,
        similar: 0.3,
        base: 50,
        bonusMax: 25,
        bonusTime: 20,
        info: "4 карточки в колонке, только базовые формулы"
    },
    medium: {
        label: "Средний",
        cards: 5,
        similar: 0.5,
        base: 100,
        bonusMax: 50,
        bonusTime: 30,
        info: "5 карточек в колонке, базовые и более сложные формулы"
    },
    hard: {
        label: "Сложный",
        cards: 7,
        similar: 0.7,
        base: 150,
        bonusMax: 75,
        bonusTime: 45,
        info: "7 карточек в колонке, все формулы и похожие варианты"
    }
};

var MODES = {
    study: {
        label: "Обучение", tasks: 10,
        info: "До 10 заданий без таймера и очков. После ответа можно спокойно изучить объяснение."
    },
    challenge: {
        label: "На результат", tasks: 20,
        info: "До 20 заданий. За правильные ответы начисляются очки и бонус за скорость."
    }
};

var RANK = {
    easy: 0,
    medium: 1,
    hard: 2
};

var COLS = [
    { key: "formula", title: "Выбери формулу" },
    { key: "unit", title: "Выбери единицу измерения" }
];

var settings = {
    sections: PQ_SECTIONS.slice(),
    level: "medium",
    mode: "study"
};

var S = null;

/* Помощники */
function $(id) { return document.getElementById(id); }
function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
}
function fmtTime(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
}
function showScreen(name) {
    ["menu", "game", "results"].forEach(function (n) {
        $("screen-" + n).classList.toggle("active", n === name);
    });
    window.scrollTo(0, 0);
}

/* Меню */
function buildSingleChips(boxId, items, current, onPick) {
    var box = $(boxId);
    box.innerHTML = "";
    items.forEach(function (it) {
        var button = document.createElement("button");
        button.className = "chip" + (it.value === current ? " on" : "");
        button.textContent = it.label;
        button.onclick = function () { onPick(it.value); };
        box.appendChild(button);
    });
}

function toggleSection(section) {
    var index = settings.sections.indexOf(section);
    if (index >= 0) settings.sections.splice(index, 1);
    else settings.sections.push(section);
    renderMenu();
}

function renderSections() {
    var box = $("section-chips");
    box.innerHTML = "";
    var allSelected = settings.sections.length === PQ_SECTIONS.length;
    var allButton = document.createElement("button");
    allButton.className = "chip" + (allSelected ? " on" : "");
    allButton.textContent = "Все темы";
    allButton.onclick = function () {
        settings.sections = allSelected ? [] : PQ_SECTIONS.slice();
        renderMenu();
    };
    box.appendChild(allButton);

    PQ_SECTIONS.forEach(function (section) {
        var button = document.createElement("button");
        button.className = "chip" + (settings.sections.indexOf(section) >= 0 ? " on" : "");
        button.textContent = section;
        button.onclick = function () { toggleSection(section); };
        box.appendChild(button);
    });

    var count = settings.sections.length;
    $("section-info").textContent = count
        ? "Выбрано тем: " + count + " из " + PQ_SECTIONS.length
        : "Выбери хотя бы одну тему";
    $("section-info").classList.toggle("warning", count === 0);
    $("btn-start").disabled = count === 0;
}

function renderMenu() {
    renderSections();
    var levels = Object.keys(LEVELS).map(function (key) {
        return { value: key, label: LEVELS[key].label };
    });

    buildSingleChips("level-chips", levels, settings.level, function (value) {
        settings.level = value;
        renderMenu();
    });

    $("level-info").textContent = LEVELS[settings.level].info;

    var modes = Object.keys(MODES).map(function (key) {
        return { value: key, label: MODES[key].label };
    });

    buildSingleChips("mode-chips", modes, settings.mode, function (value) {
        settings.mode = value;
        renderMenu();
    });

    $("mode-info").textContent = MODES[settings.mode].info;
    $("btn-start").textContent = settings.mode === "study" ? "Начать обучение" : "Начать игру";
}

/* Генератор заданий */
function pickMixed(list, n, similar, isSimilar) {
    list = shuffle(list);
    var sim = list.filter(isSimilar);
    var other = list.filter(function (x) { return !isSimilar(x); });
    var wantSim = Math.min(sim.length, Math.round(n * similar));
    var result = sim.slice(0, wantSim).concat(other.slice(0, n - wantSim));
    if (result.length < n) result = result.concat(sim.slice(wantSim, wantSim + n - result.length));
    return result;
}

function randomFormula(data) {
    return data.formulas[Math.floor(Math.random() * data.formulas.length)];
}

function makeTask(target) {
    var level = LEVELS[settings.level], distractorCount = level.cards - 1;
    var others = PQ_DATA.filter(function (data) { return data.id !== target.id; });
    var sameSection = function (data) { return data.section === target.section; };
    var formulaData = pickMixed(others, distractorCount, level.similar, sameSection);

    var allUnits = [];
    PQ_DATA.forEach(function (data) {
        if (data.unit !== target.unit && allUnits.indexOf(data.unit) < 0) allUnits.push(data.unit);
    });
    var sectionUnits = PQ_DATA.filter(sameSection).map(function (data) { return data.unit; });
    var units = pickMixed(allUnits, distractorCount, level.similar, function (unit) {
        return sectionUnits.indexOf(unit) >= 0;
    });

    return {
        target: target,
        errors: 0,
        cols: {
            formula: shuffle(formulaData.concat(target)).map(function (data) {
                return { val: data.id, html: randomFormula(data) };
            }),
            unit: shuffle(units.concat(target.unit)).map(function (unit) {
                return { val: unit, html: unit };
            })
        }
    };
}

function buildTargets() {
    var maxRank = RANK[settings.level];
    var pool = PQ_DATA.filter(function (data) {
        return settings.sections.indexOf(data.section) >= 0 && RANK[data.difficulty] <= maxRank;
    });
    return shuffle(pool).slice(0, MODES[settings.mode].tasks);
}

/* ход игры */
function startGame(customTargets) {
    var targets = customTargets ? shuffle(customTargets) : buildTargets();
    if (!targets.length) return;
    if (S && S.timer) clearInterval(S.timer);
    S = {
        tasks: targets.map(makeTask), i: 0, score: 0, correct: 0, errors: 0, seconds: 0,
        sel: {}, locked: false, retry: !!customTargets, done: [], mode: settings.mode
    };
    if (S.mode === "challenge") {
        S.timer = setInterval(function () {
            S.seconds++;
            $("g-time").textContent = fmtTime(S.seconds);
        }, 1000);
    }
    showScreen("game");
    showTask();
}

function updateTop() {
    $("g-task").textContent = (S.i + 1) + " / " + S.tasks.length;
    $("g-errors").textContent = S.errors;
    $("g-bar").style.width = (S.i / S.tasks.length * 100) + "%";
    if (S.mode === "challenge") {
        $("g-time-label").textContent = "Время";
        $("g-time").textContent = fmtTime(S.seconds);
        $("g-score-label").textContent = "Очки";
        $("g-score").textContent = S.score;
    } else {
        $("g-time-label").textContent = "Режим";
        $("g-time").textContent = S.retry ? "Повтор" : "Обучение";
        $("g-score-label").textContent = "Верно";
        $("g-score").textContent = S.correct;
    }
}

function showTask() {
    var task = S.tasks[S.i];
    S.sel = {};
    S.locked = false;
    S.taskStart = Date.now();
    $("explain").classList.add("hidden");
    $("feedback").textContent = "";
    $("feedback").className = "feedback";
    $("g-question").textContent = task.target.name;
    updateTop();

    var board = $("board");
    board.innerHTML = "";
    COLS.forEach(function (col) {
        var wrap = document.createElement("div");
        wrap.innerHTML = '<div class="col-title">' + col.title + '</div><div class="col-cards"></div>';
        var box = wrap.querySelector(".col-cards");
        task.cols[col.key].forEach(function (card, index) {
            var button = document.createElement("button");
            var isCorrect = col.key === "unit" ? card.val === task.target.unit : card.val === task.target.id;
            button.className = "card" + (col.key === "formula" ? " formula" : "");
            button.innerHTML = card.html;
            button.style.animationDelay = (index * 40) + "ms";
            button.dataset.col = col.key;
            button.dataset.correct = isCorrect ? "true" : "false";
            button.onclick = function () { pick(col.key, card.val, button); };
            box.appendChild(button);
        });
        board.appendChild(wrap);
    });
}

function pick(colKey, val, button) {
    if (S.locked) return;
    var same = S.sel[colKey] && S.sel[colKey].btn === button;
    document.querySelectorAll('.card[data-col="' + colKey + '"]').forEach(function (card) {
        card.classList.remove("selected");
    });
    if (same) delete S.sel[colKey];
    else {
        S.sel[colKey] = { val: val, btn: button };
        button.classList.add("selected");
    }
    if (Object.keys(S.sel).length === COLS.length) checkAnswer();
}

function checkAnswer() {
    var task = S.tasks[S.i];
    var target = task.target;
    var right = {
        formula: S.sel.formula.val === target.id,
        unit: S.sel.unit.val === target.unit
    };
    var correctAnswer = COLS.every(function (col) { return right[col.key]; });
    S.locked = true;

    document.querySelectorAll(".card").forEach(function (card) {
        card.disabled = true;
        card.classList.remove("selected");
        if (card.dataset.correct === "true") card.classList.add("correct");
    });

    if (correctAnswer) {
        S.correct++;
        if (S.mode === "challenge") {
            var level = LEVELS[settings.level];
            var elapsed = (Date.now() - S.taskStart) / 1000;
            var bonus = Math.round(level.bonusMax * Math.max(0, 1 - elapsed / level.bonusTime));
            var points = level.base + bonus;
            S.score += points;
            $("feedback").textContent = "✓ Верно! +" + points + " очков";
        } else {
            $("feedback").textContent = "✓ Верно!";
        }
        $("feedback").className = "feedback ok";
    } else {
        task.errors = 1;
        S.errors++;
        COLS.forEach(function (col) {
            if (!right[col.key]) S.sel[col.key].btn.classList.add("wrong");
        });
        $("feedback").className = "feedback bad";
        $("feedback").textContent = "Есть ошибка. Правильная комбинация показана зелёным.";
    }

    S.done.push({ concept: target, errors: task.errors });
    updateTop();
    showExplain(target, !correctAnswer);
}

function showExplain(target, wasWrong) {
    var explain = $("explain");
    var title = wasWrong ? "Правильный ответ: " + target.name : target.name;
    explain.innerHTML =
        "<h4>" + title + "</h4>" +
        '<p class="answer-line"><b>' + target.formulas.join(" &nbsp;или&nbsp; ") + "</b><span>" + target.unit + "</span></p>" +
        "<p>" + target.explanation + "</p><ul>" +
        target.symbols.map(function (symbol) { return "<li>" + symbol + "</li>"; }).join("") +
        "</ul>" +
        '<button class="btn" id="btn-next">' +
        (S.i + 1 === S.tasks.length ? "К результатам" : "Я разобрался, дальше →") +
        "</button>";
    explain.classList.remove("hidden");
    $("btn-next").onclick = nextTask;
}

function nextTask() {
    if (!S || !S.locked || S.finished) return;
    S.i++;
    if (S.i >= S.tasks.length) {
        S.finished = true;
        if (S.timer) clearInterval(S.timer);
        $("g-bar").style.width = "100%";
        showResults(S);
    } else showTask();
}

/* кнопки */
$("btn-start").onclick = function () { startGame(); };
$("btn-quit").onclick = function () {
    if (S && S.timer) clearInterval(S.timer);
    showScreen("menu");
};
$("btn-help").onclick = function () { $("modal").classList.remove("hidden"); };
$("btn-close").onclick = function () { $("modal").classList.add("hidden"); };
$("modal").onclick = function (event) {
    if (event.target === this) this.classList.add("hidden");
};

$("btn-about").onclick = function () { $("modal-about").classList.remove("hidden"); };
$("btn-about-close").onclick = function () { $("modal-about").classList.add("hidden"); };
$("modal-about").onclick = function (event) {
    if (event.target === this) this.classList.add("hidden");
};

renderMenu();