"use strict";

function point(index) {
  const current = game.teams[index];
  change(() => {
    current.score++;
  });
}

function renderScoreboard() {
  el("round").textContent = "第 "+(game.history.length+1)+" 局";
  const scores = [];
  for (const index of game.sides) {
    const t = game.teams[index];
    const score = document.createElement("div");
    score.className = "score";
    score.innerHTML = '<h3></h3><strong></strong><p></p>';
    score.querySelector("h3").textContent = t.name;
    score.querySelector("strong").textContent = t.score;
    score.querySelector("p").textContent = "勝局 "+t.wins;
    const plus = button(t.name+" +1", () => point(index), "primary");
    const actions = document.createElement("div");
    actions.className = "actions";
    actions.append(plus);
    score.append(actions);
    scores.push(score);
  }
  el("scores").replaceChildren(...scores);
}
