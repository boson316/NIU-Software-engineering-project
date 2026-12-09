"use strict";

let game, previous;
let matchId, revision;
const checkpointPrefix = "volley-desk-match:";
let pendingSave = Promise.resolve();
let listVersion = 0;

function change(action) { previous = clone(game); action(); renderMatch(); saveMatch(); }

function rememberMatch(record) {
  try {
    localStorage.setItem(checkpointPrefix + record.id, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

async function uploadMatch(record) {
  const result = await request("/api/matches", record, JSON.stringify(record).length < 15000);
  try {
    const key = checkpointPrefix + record.id;
    const checkpoint = JSON.parse(localStorage.getItem(key));
    if (checkpoint && checkpoint.revision <= result.revision) localStorage.removeItem(key);
  } catch {}
}

function saveMatch() {
  const record = clone({id:matchId, revision:++revision, game, previous});
  const localCopy = rememberMatch(record);
  el("save-status").textContent = "正在儲存比賽…";
  pendingSave = pendingSave.then(async () => {
    try {
      await uploadMatch(record);
      if (matchId === record.id && revision === record.revision) {
        el("save-status").textContent = "比賽已自動儲存。";
      }
    } catch {
      if (matchId === record.id && revision === record.revision) {
        el("save-status").textContent = localCopy ? "伺服器暫時無法儲存，已有瀏覽器備份。" : "無法儲存比賽，請重試。";
        el("save-status").append(" ", button("重試儲存", saveMatch));
      }
    }
  });
}

function readCheckpoints() {
  try {
    return Object.keys(localStorage).filter(key => key.startsWith(checkpointPrefix))
      .map(key => JSON.parse(localStorage.getItem(key))).filter(Boolean);
  } catch {
    return [];
  }
}

async function refreshMatches() {
  const version = ++listVersion;
  await pendingSave;
  const checkpoints = readCheckpoints();
  const recovery = await Promise.allSettled(checkpoints.map(uploadMatch));
  try {
    const matches = await request("/api/matches");
    if (version !== listVersion) return;
    const active = matches.filter(record => !record.finished);
    const past = matches.filter(record => record.finished);
    renderSavedMatches("active-matches", active, "目前沒有未完成的比賽。");
    renderSavedMatches("past-matches", past, "目前沒有已完成的比賽。");
    if (recovery.some(result => result.status === "rejected")) {
      say("部分比賽備份尚未同步，請重新整理後再試。");
    }
  } catch {
    if (version !== listVersion) return;
    for (const id of ["active-matches", "past-matches"]) {
      el(id).textContent = "無法載入比賽，請確認伺服器正在執行後重新整理。";
    }
  }
}

function renderSavedMatches(id, records, emptyMessage) {
  const entries = records.map(record => {
    const item = document.createElement("li");
    const title = document.createElement("strong");
    const date = new Date(record.updatedAt).toLocaleString("zh-TW");
    title.textContent = record.teams.join(" 對 ") + " · " + date;
    const detail = document.createElement("p");
    if (record.finished) {
      const winner = record.teams[record.wins[0] > record.wins[1] ? 0 : 1];
      detail.textContent = winner+" 獲勝 "+record.wins.join(" 比 ")+"｜各局 "+record.sets.map(set => set.join("–")).join("、");
    } else {
      detail.textContent = "局數 "+record.wins.join("–")+"｜目前比分 "+record.scores.join("–");
    }
    item.append(title, detail, button(record.finished ? "查看紀錄" : "繼續比賽", () => loadMatch(record.id)));
    return item;
  });
  const container = el(id);
  if (!entries.length) {
    container.textContent = emptyMessage;
    return;
  }
  const list = document.createElement("ul");
  list.className = "match-list";
  list.append(...entries);
  container.replaceChildren(list);
}

let loadingMatch = false;
async function loadMatch(id) {
  if (loadingMatch || game) return;
  loadingMatch = true;
  try {
    const record = await request("/api/matches/" + id);
    if (game) return;
    ({game, previous, revision} = record);
    matchId = record.id;
    if (game.finished) previous = null;
    openMatch();
    el("save-status").textContent = "已載入儲存的比賽。";
    showPending();
  } catch {
    say("無法載入這場比賽，請重新整理後再試。");
  } finally {
    loadingMatch = false;
  }
}

function startSavedMatch(newMatch) {
  if (loadingMatch) return;
  game = newMatch;
  previous = null;
  matchId = crypto.randomUUID();
  revision = 0;
  openMatch();
  saveMatch();
}

function back() {
  el("match").hidden = true;
  el("setup").hidden = el("saved-matches").hidden = false;
  game = previous = null;
  matchId = null;
  say(""); window.scrollTo(0,0);
  refreshMatches();
}
el("back").onclick = back;
el("undo").onclick = () => {
  if (!previous) return;
  game = previous; previous = null;
  renderMatch();
  saveMatch();
};

refreshMatches();
