"use strict";

const el = id => document.getElementById(id);
const clone = value => JSON.parse(JSON.stringify(value));

async function request(path, data, keepalive = false) {
  const response = await fetch(path, data ? {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(data),
    keepalive
  } : undefined);
  if (!response.ok) throw response.status;
  return response.json();
}

const say = message => { el("status").textContent = message; };
function button(label, action, className = "") {
  const node = document.createElement("button");
  node.textContent = label;
  node.className = className;
  node.onclick = action;
  return node;
}
function openDialog(title, body, actions, locked = false) {
  const dialog = el("dialog");
  el("dialog-title").textContent = title;
  el("dialog-body").replaceChildren(body);
  el("dialog-actions").replaceChildren(...actions.map(([label, action, style]) =>
    button(label, () => { dialog.close(); action?.(); }, style)));
  dialog.oncancel = event => { if (locked) event.preventDefault(); };
  dialog.showModal();
}
function message(title, text, actions, locked) {
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  openDialog(title, paragraph, actions, locked);
}
function numberGrid(numbers, selected, choose) {
  const grid = document.createElement("div");
  grid.className = "numbers";
  for (const n of numbers) {
    const choice = button("#" + n, () => choose(n, choice));
    choice.setAttribute("aria-pressed", selected(n));
    grid.append(choice);
  }
  return grid;
}

function openMatch() {
  el("setup").hidden = el("saved-matches").hidden = true;
  el("match").hidden = false;
  renderMatch();
  say("");
  window.scrollTo(0,0);
}

function renderMatch() {
  renderScoreboard();
  renderCourt();
  renderEvents();
  el("undo").disabled = !previous;
}
