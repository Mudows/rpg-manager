// Estado global simples
let characters = [];
let currentCharacter = null;

// Utilidades de storage
function loadCharacters() {
  const raw = localStorage.getItem("risusCharacters");
  characters = raw ? JSON.parse(raw) : [];
}

function saveCharacters() {
  localStorage.setItem("risusCharacters", JSON.stringify(characters));
}

function upsertCharacter(character) {
  const idx = characters.findIndex(c => c.id === character.id);
  if (idx >= 0) {
    characters[idx] = character;
  } else {
    characters.push(character);
  }
  saveCharacters();
}

// Navegação entre telas
function showScreen(id) {
  document.querySelectorAll(".screen").forEach(s => {
    s.classList.add("hidden");
  });
  document.getElementById(id).classList.remove("hidden");
}

// Renderização da lista
function renderList() {
  const container = document.getElementById("character-list");
  container.innerHTML = "";

  if (!characters.length) {
    const empty = document.createElement("p");
    empty.textContent = "Nenhum personagem criado ainda.";
    container.appendChild(empty);
    return;
  }

  characters.forEach(character => {
    const card = document.createElement("div");
    card.className = "card";

    const header = document.createElement("div");
    header.className = "card-header";

    const title = document.createElement("div");
    title.className = "card-title";
    title.textContent = character.name || "(sem nome)";

    const subtitle = document.createElement("div");
    subtitle.className = "card-subtitle";
    subtitle.textContent = `Primary Cliché: ${character.primaryCliche || "—"}`;

    header.appendChild(title);
    header.appendChild(subtitle);
    card.appendChild(header);

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const btnView = document.createElement("button");
    btnView.className = "btn secondary";
    btnView.textContent = "Ver";
    btnView.onclick = () => {
      currentCharacter = character;
      renderView();
      showScreen("screen-view");
    };

    const btnEdit = document.createElement("button");
    btnEdit.className = "btn secondary";
    btnEdit.textContent = "Editar";
    btnEdit.onclick = () => {
      currentCharacter = character;
      fillEditorFromCharacter();
      showScreen("screen-editor");
    };

    const btnDelete = document.createElement("button");
    btnDelete.className = "btn";
    btnDelete.textContent = "Excluir";
    btnDelete.onclick = () => {
      if (confirm("Excluir este personagem?")) {
        characters = characters.filter(c => c.id !== character.id);
        saveCharacters();
        renderList();
      }
    };

    actions.appendChild(btnView);
    actions.appendChild(btnEdit);
    actions.appendChild(btnDelete);
    card.appendChild(actions);

    container.appendChild(card);
  });
}

// Editor: helpers
function createEmptyCharacter() {
  return {
    id: crypto.randomUUID(),
    name: "",
    description: "",
    primaryCliche: "",
    cliches: [],
    options: {
      hook: false,
      hookText: "",
      tale: "",
      luckyShots: 0
    },
    createdAt: Date.now()
  };
}

function clearEditor() {
  document.getElementById("input-name").value = "";
  document.getElementById("input-description").value = "";
  document.getElementById("input-primary-cliche").innerHTML = "";
  document.getElementById("input-hook").checked = false;
  document.getElementById("input-hook-text").value = "";
  document.getElementById("input-tale").value = "";
  document.getElementById("input-lucky-shots").value = 0;
  document.getElementById("cliche-list").innerHTML = "";
  updateDiceTotal();
}

function addClicheRow(cliche = { name: "", dice: 1 }) {
  const container = document.getElementById("cliche-list");

  const item = document.createElement("div");
  item.className = "cliche-item";

  const row = document.createElement("div");
  row.className = "cliche-row";

  const inputName = document.createElement("input");
  inputName.type = "text";
  inputName.placeholder = "Nome do Cliché (ex: Viking)";
  inputName.value = cliche.name;

  const inputDice = document.createElement("input");
  inputDice.type = "number";
  inputDice.min = "1";
  inputDice.max = "6"; // limite duro, mas vamos validar depois
  inputDice.value = cliche.dice;

  inputDice.addEventListener("change", updateDiceTotal);
  inputName.addEventListener("change", updatePrimaryOptions);

  const btnRemove = document.createElement("button");
  btnRemove.type = "button";
  btnRemove.className = "btn";
  btnRemove.textContent = "Remover";
  btnRemove.onclick = () => {
    item.remove();
    updateDiceTotal();
    updatePrimaryOptions();
  };

  row.appendChild(inputName);
  row.appendChild(inputDice);
  row.appendChild(btnRemove);
  item.appendChild(row);
  container.appendChild(item);

  updateDiceTotal();
  updatePrimaryOptions();
}

function updateDiceTotal() {
  const diceSpan = document.getElementById("dice-total");
  const clicheItems = document.querySelectorAll(".cliche-item input[type='number']");
  let totalDice = 0;
  clicheItems.forEach(input => {
    const val = parseInt(input.value || "0", 10);
    totalDice += isNaN(val) ? 0 : val;
  });

  const hookChecked = document.getElementById("input-hook").checked;
  const taleText = document.getElementById("input-tale").value.trim();
  const luckyShots = parseInt(document.getElementById("input-lucky-shots").value || "0", 10);

  // Dados base: 10
  let availableDice = 10;
  if (hookChecked) availableDice += 1;
  if (taleText.length > 0) availableDice += 1;

  // Lucky Shots: cada dado convertido em 3 Lucky Shots
  // Aqui vamos assumir que luckyShots já é o total de Lucky Shots,
  // então dados convertidos = luckyShots / 3 (arredondando para baixo).
  const diceConverted = Math.floor(luckyShots / 3);
  availableDice -= diceConverted;

  diceSpan.textContent = `${totalDice}/${availableDice}`;
  if (totalDice > availableDice) {
    diceSpan.style.color = "#ff6b6b";
  } else {
    diceSpan.style.color = "#ccc";
  }
}

function updatePrimaryOptions() {
  const select = document.getElementById("input-primary-cliche");
  const prevValue = select.value;
  select.innerHTML = "";

  const clicheItems = document.querySelectorAll(".cliche-item input[type='text']");
  clicheItems.forEach(input => {
    const name = input.value.trim();
    if (!name) return;
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    select.appendChild(opt);
  });

  if (select.options.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "—";
    select.appendChild(opt);
  }

  // tenta manter o valor anterior
  const found = Array.from(select.options).find(o => o.value === prevValue);
  if (found) {
    select.value = prevValue;
  }
}

// Preencher editor a partir do personagem
function fillEditorFromCharacter() {
  clearEditor();
  const c = currentCharacter;

  document.getElementById("input-name").value = c.name || "";
  document.getElementById("input-description").value = c.description || "";
  document.getElementById("input-hook").checked = !!c.options?.hook;
  document.getElementById("input-hook-text").value = c.options?.hookText || "";
  document.getElementById("input-tale").value = c.options?.tale || "";
  document.getElementById("input-lucky-shots").value = c.options?.luckyShots || 0;

  (c.cliches || []).forEach(cl => addClicheRow(cl));

  updatePrimaryOptions();
  const select = document.getElementById("input-primary-cliche");
  if (c.primaryCliche) {
    select.value = c.primaryCliche;
  }
  updateDiceTotal();
}

// Ler dados do editor e montar personagem
function readCharacterFromEditor() {
  const name = document.getElementById("input-name").value.trim();
  const description = document.getElementById("input-description").value.trim();
  const primaryCliche = document.getElementById("input-primary-cliche").value;

  const hookChecked = document.getElementById("input-hook").checked;
  const hookText = document.getElementById("input-hook-text").value.trim();
  const taleText = document.getElementById("input-tale").value.trim();
  const luckyShots = parseInt(document.getElementById("input-lucky-shots").value || "0", 10);

  const clicheItems = document.querySelectorAll(".cliche-item");
  const cliches = [];
  clicheItems.forEach(item => {
    const nameInput = item.querySelector("input[type='text']");
    const diceInput = item.querySelector("input[type='number']");
    const cname = nameInput.value.trim();
    const dice = parseInt(diceInput.value || "0", 10);

    if (!cname) return;
    if (dice <= 0) return;

    // regra básica: iniciante não deve ter mais que 4 dados
    if (dice > 4) {
      alert(`Cliché "${cname}" tem mais de 4 dados. Ajuste para 4 ou menos.`);
    }

    cliches.push({ name: cname, dice });
  });

  if (!currentCharacter) {
    currentCharacter = createEmptyCharacter();
  }

  currentCharacter.name = name;
  currentCharacter.description = description;
  currentCharacter.primaryCliche = primaryCliche;
  currentCharacter.cliches = cliches;
  currentCharacter.options = {
    hook: hookChecked,
    hookText,
    tale: taleText,
    luckyShots: isNaN(luckyShots) ? 0 : luckyShots
  };

  return currentCharacter;
}

// Renderizar ficha
function characterToText(character) {
  const lines = [];
  lines.push(`Nome: ${character.name}`);
  lines.push(`Descrição: ${character.description}`);
  lines.push(`Primary Cliché: ${character.primaryCliche}`);
  lines.push(`Clichés:`);
  character.cliches.forEach(c => {
    lines.push(`- ${c.name} (${c.dice})`);
  });

  if (character.options?.hook) {
    lines.push(`Hook: ${character.options.hookText || "(não descrito)"}`);
  }
  if (character.options?.tale) {
    lines.push(`Tale: ${character.options.tale}`);
  }
  if (character.options?.luckyShots) {
    lines.push(`Lucky Shots: ${character.options.luckyShots}`);
  }

  return lines.join("\n");
}

function renderView() {
  const c = currentCharacter;
  const card = document.getElementById("view-card");
  card.innerHTML = "";

  const h2 = document.createElement("h2");
  h2.textContent = c.name || "(sem nome)";
  card.appendChild(h2);

  const pDesc = document.createElement("p");
  pDesc.textContent = c.description || "Sem descrição.";
  card.appendChild(pDesc);

  const pPrimary = document.createElement("p");
  pPrimary.innerHTML = `<strong>Primary Cliché:</strong> ${c.primaryCliche || "—"}`;
  card.appendChild(pPrimary);

  const h3C = document.createElement("h3");
  h3C.textContent = "Clichés";
  card.appendChild(h3C);

  const ul = document.createElement("ul");
  c.cliches.forEach(cl => {
    const li = document.createElement("li");
    li.textContent = `${cl.name} (${cl.dice})`;
    ul.appendChild(li);
  });
  card.appendChild(ul);

  if (c.options?.hook || c.options?.tale || c.options?.luckyShots) {
    const h3Adv = document.createElement("h3");
    h3Adv.textContent = "Opções avançadas";
    card.appendChild(h3Adv);

    if (c.options?.hook) {
      const pHook = document.createElement("p");
      pHook.innerHTML = `<strong>Hook:</strong> ${c.options.hookText || "(não descrito)"}`;
      card.appendChild(pHook);
    }

    if (c.options?.tale) {
      const pTale = document.createElement("p");
      pTale.innerHTML = `<strong>Tale:</strong> ${c.options.tale}`;
      card.appendChild(pTale);
    }

    if (c.options?.luckyShots) {
      const pLS = document.createElement("p");
      pLS.innerHTML = `<strong>Lucky Shots:</strong> ${c.options.luckyShots}`;
      card.appendChild(pLS);
    }
  }
}

// Compartilhamento (texto + clipboard / Web Share)
async function shareCurrentCharacter() {
  if (!currentCharacter) return;
  const text = characterToText(currentCharacter);

  if (navigator.share) {
    try {
      await navigator.share({
        title: currentCharacter.name || "Personagem Risus",
        text
      });
      return;
    } catch (e) {
      console.error("Erro ao compartilhar:", e);
    }
  }

  // fallback: copiar para clipboard
  try {
    await navigator.clipboard.writeText(text);
    alert("Ficha copiada para a área de transferência!");
  } catch (e) {
    alert("Não foi possível copiar automaticamente. Segue a ficha:\n\n" + text);
  }
}

// Inicialização
function init() {
  loadCharacters();
  renderList();
  showScreen("screen-list");

  document.getElementById("btn-new").onclick = () => {
    currentCharacter = createEmptyCharacter();
    clearEditor();
    showScreen("screen-editor");
  };

  document.getElementById("btn-back-list").onclick = () => {
    showScreen("screen-list");
  };

  document.getElementById("btn-back-list-2").onclick = () => {
    showScreen("screen-list");
  };

  document.getElementById("btn-add-cliche").onclick = () => {
    addClicheRow();
  };

  document.getElementById("input-hook").addEventListener("change", updateDiceTotal);
  document.getElementById("input-tale").addEventListener("input", updateDiceTotal);
  document.getElementById("input-lucky-shots").addEventListener("input", updateDiceTotal);

  document.getElementById("btn-save").onclick = () => {
    const character = readCharacterFromEditor();
    upsertCharacter(character);
    renderList();
    showScreen("screen-list");
  };

  document.getElementById("btn-edit").onclick = () => {
    fillEditorFromCharacter();
    showScreen("screen-editor");
  };

  document.getElementById("btn-share").onclick = () => {
    shareCurrentCharacter();
  };
}

document.addEventListener("DOMContentLoaded", init);
