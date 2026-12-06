"use strict";

function rotateOnSideOut(index) {
  if (game.serving !== index) {
    const lineup = game.teams[index].lineup;
    lineup.push(lineup.shift());
    game.serving = index;
  }
}

function requestDecidingSetSwitch(index, finalSet) {
  if (finalSet && game.teams[index].score === 8 && !game.switched) {
    game.pending = {kind:"switch", team:index};
  }
}

function nextSides(reset) {
  game.sides.reverse();
  if (reset) {
    game.teams.forEach(t => { t.score = 0; t.timeouts = 0; });
    game.switched = false;
    game.serving = game.sides[0];
  }
}

function showPending() {
  if (!game.pending) return;
  const next = game.pending.kind === "next";
  const name = game.teams[game.pending.team].name;
  const confirm = () => {
    game.pending = null;
    if (!next) game.switched = true;
    nextSides(next);
    renderMatch();
    saveMatch();
  };
  message(next ? "本局結束" : "決勝局換邊",
    name + (next ? " 贏得本局。換邊後開始下一局。" : " 先達 8 分，換邊後繼續比賽。"),
    [[next ? "開始下一局" : "確認換邊", confirm, "primary"]], true);
}

function recordEvent(kind, index, details = {}) {
  game.events.push({
    kind, team:index, set:game.history.length+1,
    scores:game.teams.map(t => t.score), ...details
  });
}

function takeTimeout(index) {
  const t = game.teams[index];
  if (t.timeouts >= 2 || game.finished || game.pending) return;
  change(() => {
    t.timeouts++;
    recordEvent("timeout", index);
  });
}
function pickNumbers(title, options, value, action, extras = []) {
  const grid = numberGrid(options, n => n === value, n => {
    el("dialog").close();
    change(() => action(n));
  });
  if (!options.length) grid.textContent = "目前沒有可選的球員。";
  openDialog(title, grid, [["關閉"], ...extras]);
}
function editPosition(index, slot) {
  const t = game.teams[index];
  const current = t.lineup[slot];
  const options = t.roster.filter(n => n !== t.libero && (n === current || !t.lineup.includes(n)));
  const extras = [];
  if (current !== null) {
    const marked = t.middles.includes(current);
    extras.push([marked ? "取消攔中" : "標記攔中", () => change(() => {
      t.middles = marked ? t.middles.filter(n => n !== current) : [...t.middles.slice(-1), current];
    })], ["清空站位", () => change(() => { t.lineup[slot] = null; })]);
  }
  pickNumbers("編輯 "+t.name+" · "+(slot+1)+" 號位", options, current, n => {
    if (current !== null && n !== current) {
      recordEvent("substitution", index, {out:current, in:n});
    }
    t.lineup[slot] = n;
  }, extras);
}
function displayedPlayer(t, index, slot) {
  const number = t.lineup[slot];
  if (number === null) return {text:"空位", libero:false};
  const canReplace = (slot === 4 || slot === 5 || (slot === 0 && game.serving !== index));
  const libero = canReplace && t.libero !== null && t.middles.includes(number);
  if (libero) {
    const earlier = [0,4,5].some(p => p < slot && (p !== 0 || game.serving !== index) && t.middles.includes(t.lineup[p]));
    if (!earlier) return {text:"#"+t.libero+" L", libero:true};
  }
  return {text:"#"+number+(t.middles.includes(number) ? " · 攔中" : ""), libero:false};
}

function createTimeoutButton(index) {
  const t = game.teams[index];
  const timeout = button("暫停（"+t.timeouts+"/2）", () => takeTimeout(index));
  timeout.disabled = game.finished || Boolean(game.pending) || t.timeouts >= 2;
  return timeout;
}

function renderCourt() {
  const halves = [];
  for (const [side,index] of game.sides.entries()) {
    const t = game.teams[index];
    const half = document.createElement("section");
    half.className = "side";
    half.innerHTML = '<h3></h3><div class="positions"></div><footer></footer>';
    half.querySelector("h3").textContent = t.name;
    const slots = side === 0 ? [4,3,5,2,0,1] : [1,0,2,5,3,4];
    for (const slot of slots) {
      const player = displayedPlayer(t,index,slot);
      const tile = button("", () => editPosition(index,slot), "position"+(player.libero ? " libero" : ""));
      tile.innerHTML = "<small></small><strong></strong>";
      tile.firstChild.textContent = (slot+1)+" 號位";
      tile.lastChild.textContent = player.text+(slot === 0 && game.serving === index && t.lineup[slot] !== null && !game.finished ? " 🏐" : "");
      tile.disabled = game.finished;
      half.querySelector(".positions").append(tile);
    }
    const libero = button(t.libero === null ? "選擇自由球員" : "自由球員 #"+t.libero, () =>
      pickNumbers("選擇 "+t.name+" 的自由球員", t.roster.filter(n=>!t.lineup.includes(n)), t.libero,
        n => { t.libero = n; }, t.libero === null ? [] : [["清除自由球員", () => change(() => { t.libero = null; })]]));
    libero.disabled = game.finished;
    half.querySelector("footer").append(libero);
    halves.push(half);
  }
  el("court").replaceChildren(...halves);
  el("serve").disabled = game.finished;
  el("swap").disabled = game.finished;
}

function renderEvents() {
  const events = game.events.map(event => {
    const item = document.createElement("li");
    const score = game.teams.map((t, i) => t.name+" "+event.scores[i]).join(" · ");
    const action = event.kind === "timeout" ? "暫停" : "#"+event.out+" 下場、#"+event.in+" 上場";
    item.textContent = "第 "+event.set+" 局｜"+game.teams[event.team].name+" "+action+"（"+score+"）";
    return item;
  });
  if (!events.length) {
    const item = document.createElement("li");
    item.textContent = "目前沒有換人或暫停紀錄。";
    events.push(item);
  }
  el("match-events").replaceChildren(...events);
}

el("serve").onclick = () => change(() => { game.serving = 1-game.serving; });
el("swap").onclick = () => message("手動換邊","確定交換左右場地？",[["取消"],["確認換邊",()=>change(()=>nextSides(false)),"primary"]]);
