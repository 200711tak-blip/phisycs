/* Результаты */
function showResults(st) {
    var total = st.tasks.length;
    var accuracy = Math.round(st.correct / total * 100);
    var perfect = st.errors === 0;

    // Статистика по разделам
    var secStat = {};
    st.tasks.forEach(function (t) {
        var s = t.target.section;
        secStat[s] = secStat[s] || { tasks: 0, errors: 0 };
        secStat[s].tasks++; secStat[s].errors += t.errors;
    });
    var list = Object.keys(secStat).map(function (s) {
        var x = secStat[s];
        return { name: s, tasks: x.tasks, errors: x.errors, acc: Math.round((x.tasks - x.errors) / x.tasks * 100) };
    }).sort(function (a, b) { return b.acc - a.acc || a.errors - b.errors; });

    var html = "<h2>" + (st.retry ? "Повтор ошибок завершён" : "Результаты") + "</h2>";

    html += '<div class="res-grid">';
    if (st.mode === "challenge") {
        html += item("Итоговые очки", st.score, "big") + item("Общее время", fmtTime(st.seconds));
    } else {
        html += item("Режим", st.retry ? "Повтор" : "Обучение", "big");
    }
    html += item("Заданий", total) + item("Верно", st.correct) +
        item("Ошибок", st.errors) + item("Точность", accuracy + "%") + "</div>";

    if (perfect) {
        html += '<div class="perfect"><b>Отлично! Все ответы верны!</b>Ошибок не допущено.</div>';
    }

    // Оценка разделов
    if (list.length > 1 && list[0].acc !== list[list.length - 1].acc) {
        var best = list[0], worst = list[list.length - 1];
        html += '<div class="best-worst">' +
            '<div class="bw best"><span>Самый сильный раздел</span><b>' + best.name + "</b> — " + best.acc + "%</div>" +
            '<div class="bw worst"><span>Самый слабый раздел</span><b>' + worst.name + "</b> — " + worst.acc + "%</div></div>";
    } else if (list.length === 1) {
        html += '<div class="bw best" style="margin:16px 0"><span>Раздел</span><b>' + list[0].name + "</b> — точность " + list[0].acc + "%</div>";
    } else {
        html += '<div class="bw best" style="margin:16px 0"><span>Все выбранные темы</span><b>Одинаковый результат</b> — точность ' + list[0].acc + "%</div>";
    }
    list.forEach(function (s) {
        html += '<div class="sec-row"><div class="lbl"><span>' + s.name + "</span><span>" + s.acc + "% · ошибок: " + s.errors +
            '</span></div><div class="sec-bar"><div style="width:' + s.acc + '%"></div></div></div>';
    });

    // Что повторить
    var wrong = st.done.filter(function (d) { return d.errors > 0; }).map(function (d) { return d.concept; });
    if (!perfect) {
        html += '<div class="repeat-list"><b>Что стоит повторить</b><ul>' +
            wrong.map(function (c) { return "<li>" + c.name + " — " + c.formulas.join("; ") + "</li>"; }).join("") + "</ul></div>";
    }

    html += '<div class="res-buttons"><button class="btn btn-main" id="r-again">Пройти ещё раз</button>' +
        (perfect ? "" : '<button class="btn" id="r-errors">Повторить ошибки</button>') +
        '<button class="btn" id="r-menu">В главное меню</button></div>';

    $("results-box").innerHTML = html;
    showScreen("results");

    $("r-again").onclick = function () { startGame(); };
    $("r-menu").onclick = function () { showScreen("menu"); };
    if (!perfect) $("r-errors").onclick = function () { startGame(wrong); };
}

function item(label, value, cls) {
    return '<div class="res-item ' + (cls || "") + '"><span>' + label + "</span><b>" + value + "</b></div>";
}