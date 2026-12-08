"use strict";

function deciding() { return game.history.length === game.mode - 1; }

function point(index) {
  if (game.finished || game.pending) return;
  const finalSet = deciding();
  const target = finalSet ? 15 : 25;
  const current = game.teams[index];
  const other = game.teams[1-index];
  change(() => {
    current.score++;
    rotateOnSideOut(index);
    if (current.score >= target && current.score-other.score >= 2) {
      current.wins++;
      game.history.push(game.teams.map(t => t.score));
      game.finished = current.wins >= Math.ceil(game.mode/2);
      if (!game.finished) game.pending = {kind:"next", team:index};
    } else {
      requestDecidingSetSwitch(index, finalSet);
    }
  });
  if (game.finished) {
    message("全場比賽結束", current.name+" 獲勝，最終局數 "+game.teams.map(t=>t.wins).join(" 比 ")+"。", [["查看結果", null, "primary"]], true);
  } else showPending();
}

function renderScoreboard() {
  const round = game.finished ? "全場比賽結束" :
    game.pending?.kind === "next" ? "第 "+game.history.length+" 局結束" :
    "第 "+(game.history.length+1)+" 局 · "+(deciding() ? "決勝局 · 15 分" : "25 分");
  el("round").textContent = round + " · " + (game.mode === 3 ? "三局兩勝" : "五局三勝");
  const scores = [];
  for (const index of game.sides) {
    const t = game.teams[index];
    const score = document.createElement("div");
    score.className = "score";
    score.innerHTML = '<h3></h3><strong></strong><p></p><span class="serve"></span><br>';
    score.querySelector("h3").textContent = t.name;
    score.querySelector("strong").textContent = t.score;
    score.querySelector("p").textContent = "勝局 "+t.wins;
    score.querySelector(".serve").textContent = !game.finished && game.serving === index ? "● 發球方" : "";
    const plus = button(t.name+" +1", () => point(index), "primary");
    plus.disabled = game.finished;
    const actions = document.createElement("div");
    actions.className = "actions";
    actions.append(plus, createTimeoutButton(index));
    score.append(actions);
    scores.push(score);
  }
  el("scores").replaceChildren(...scores);
  el("history").hidden = !game.history.length;
  el("history-list").replaceChildren(...game.history.map((scores, i) => {
    const item = document.createElement("li");
    item.textContent = "第 "+(i+1)+" 局　"+game.teams.map((t,j)=>t.name+" "+scores[j]).join(" · ");
    return item;
  }));
}
