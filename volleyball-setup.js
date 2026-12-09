"use strict";

const team = (name = "", roster = []) => ({name, roster});
const DEMO_TEAMS = [
  {name: "晨光隊", roster: [1, 3, 5, 7, 9, 11, 15, 18]},
  {name: "海風隊", roster: [2, 4, 6, 8, 10, 12, 16, 20]}
];
const drafts = [team(), team()];
const storageKey = "volley-desk-rosters-v1";
let legacy = [];
try { const stored = JSON.parse(localStorage.getItem(storageKey)); if (Array.isArray(stored)) legacy = stored; } catch {}
let saved = legacy;
let saving = false;

let demoReady = false;

function updateRosters(rosters) {
  const names = new Set(rosters.map(item => item.name));
  saved = legacy.filter(item => !names.has(item.name)).concat(rosters.map(item => ({...item, server: true})));
}

function editRoster(index) {
  const selected = new Set(drafts[index].roster);
  const grid = numberGrid(Array.from({length:100}, (_, i) => i), n => selected.has(n), (n, choice) => {
    if (selected.has(n)) selected.delete(n); else selected.add(n);
    choice.setAttribute("aria-pressed", selected.has(n));
  });
  openDialog("選擇隊伍 " + (index + 1) + " 球員號碼", grid, [["取消"], ["確定", () => {
    drafts[index].roster = [...selected].sort((a,b) => a-b);
    demoReady = false;
    renderSetup();
  }, "primary"]]);
}
async function saveRoster(index) {
  if (saving) return;
  const draft = clone(drafts[index]);
  draft.name = draft.name.trim();
  if (!draft.name || !draft.roster.length) { say("請先輸入隊名並選擇球員。"); return; }
  saving = true;
  try {
    await initialLoad;
    updateRosters(await request("/api/rosters", {name: draft.name, roster: draft.roster}));
    drafts[index].name = draft.name;
    renderSetup();
    say("已儲存「" + draft.name + "」的名單。");
  } catch {
    say("無法儲存名單，請確認伺服器正在執行後再試一次。");
  } finally {
    saving = false;
  }
}

async function manageRosters() {
  await initialLoad;
  const body = document.createElement("div");
  const select = document.createElement("select");
  select.className = "field";
  select.setAttribute("aria-label", "要管理的名單");
  for (const roster of saved.filter(item => item.server)) select.add(new Option(roster.name));
  if (!select.options.length) {
    message("管理名單", "目前沒有儲存在伺服器的名單。", [["關閉"]]);
    return;
  }
  const input = document.createElement("input");
  input.className = "field";
  input.maxLength = 40;
  input.placeholder = "新隊名";
  input.setAttribute("aria-label", "新隊名");
  body.append(select, input);
  openDialog("管理名單", body, [
    ["關閉"],
    ["改名", () => {
      const newName = input.value.trim();
      if (!newName) { say("請輸入新隊名。"); return; }
      if (newName === select.value) { say("新隊名與原隊名相同。"); return; }
      changeRoster("rename", select.value, newName);
    }],
    ["刪除", () => message("刪除名單", "確定刪除「" + select.value + "」的已儲存名單？", [
      ["取消"], ["確認刪除", () => changeRoster("delete", select.value), "primary"]
    ])]
  ]);
}

async function changeRoster(action, name, newName) {
  if (saving) return;
  saving = true;
  try {
    const payload = action === "rename" ? {name, newName} : {name};
    const rosters = await request("/api/rosters/" + action, payload);
    legacy = legacy.filter(item => item.name !== name);
    try { localStorage.setItem(storageKey, JSON.stringify(legacy)); } catch {}
    updateRosters(rosters);
    renderSetup();
    say(action === "rename"
      ? "已將「" + name + "」改名為「" + newName + "」。"
      : "已刪除「" + name + "」的名單。");
  } catch (status) {
    if (status === 409) {
      say("已有同名隊伍，請使用其他隊名。");
    } else if (status === 404) {
      say("找不到該名單，清單可能已更新，請重新整理後再試。");
    } else {
      say("無法更新名單，請重新整理後再試。");
    }
  } finally {
    saving = false;
  }
}

function renderSetup() {
  el("teams").replaceChildren(...drafts.map((draft, i) => {
    const card = document.createElement("section");
    card.className = "card";
    card.innerHTML = '<h2>隊伍 '+(i+1)+'</h2><label class="label" for="name-'+i+'">隊伍名稱</label><input class="field" id="name-'+i+'" maxlength="40"><label class="label" for="saved-'+i+'">已儲存名單</label><select class="field" id="saved-'+i+'"></select><p class="label">球員號碼</p><div class="chips"></div><div class="actions"></div>';
    const input = card.querySelector("input");
    input.value = draft.name;
    input.placeholder = "隊伍 " + (i+1);
    input.oninput = () => { draft.name = input.value; };
    const select = card.querySelector("select");
    select.add(new Option(saved.length ? "選擇已儲存的隊伍" : "目前沒有已儲存名單", ""));
    saved.forEach((item, index) => select.add(new Option(item.name, index)));
    select.onchange = () => {
      if (select.value === "") return;
      const item = saved[Number(select.value)];
      drafts[i] = team(item.name, [...item.roster]);
      demoReady = false;
      renderSetup();
      say("已載入「" + item.name + "」的隊伍名單。");
    };
    const chips = card.querySelector(".chips");
    if (!draft.roster.length) chips.textContent = "尚未選擇球員";
    for (const n of draft.roster) {
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.textContent = "#" + n;
      chips.append(chip);
    }
    if (demoReady && draft.roster.length >= 7) {
      const preview = document.createElement("p");
      preview.className = "muted";
      preview.style.fontSize = ".85rem";
      preview.style.marginBottom = ".65rem";
      const lineupText = draft.roster.slice(0, 6).map((n, slot) =>
        (slot + 1) + "號位 #" + n + ((slot === 2 || slot === 5) ? "(攔中)" : "")
      ).join("、");
      preview.textContent = "先發站位：" + lineupText + "｜自由球員 #" + draft.roster[6];
      chips.after(preview);
    }
    card.querySelector(".actions").append(button("選擇球員", () => editRoster(i)), button("儲存名單", () => saveRoster(i)));
    return card;
  }));
}

function newGame(demo = false) {
  const checkedMode = document.querySelector('[name="mode"]:checked');
  const mode = checkedMode && Number(checkedMode.value) === 5 ? 5 : 3;
  return {
    mode,
    teams: drafts.map((draft,i) => ({
      name: draft.name.trim() || "隊伍 " + (i + 1), roster: [...draft.roster], score:0, wins:0, timeouts:0,
      lineup: demo ? draft.roster.slice(0,6) : Array(6).fill(null),
      libero: demo ? draft.roster[6] : null, middles: demo ? [draft.roster[2], draft.roster[5]] : []
    })),
    sides:[0,1], serving:0, switched:false, history:[], finished:false, pending:null, events:[]
  };
}

el("manage-rosters").onclick = manageRosters;
el("demo").onclick = () => {
  drafts[0] = team(DEMO_TEAMS[0].name, [...DEMO_TEAMS[0].roster]);
  drafts[1] = team(DEMO_TEAMS[1].name, [...DEMO_TEAMS[1].roster]);
  demoReady = true;
  renderSetup();
  say("已載入示範隊伍與先發站位，開始比賽時將自動套用。");
};
el("start").onclick = () => {
  const canFill = demoReady && drafts.every(t => t.roster.length >= 7);
  startSavedMatch(newGame(canFill));
};

renderSetup();
const initialLoad = request("/api/rosters").then(rosters => {
  updateRosters(rosters);
  renderSetup();
}).catch(() => {
  say("無法載入伺服器名單，請確認伺服器正在執行後重新整理。");
});
