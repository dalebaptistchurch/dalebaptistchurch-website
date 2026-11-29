const endpoint = "/.netlify/functions/christmas-card-list";
const list = document.getElementById("card-names");
const form = document.getElementById("card-editor");
const manage = document.getElementById("card-manage");
const status = document.getElementById("card-status");
let editing = false;

async function call(url = endpoint, options = {}) {
  const response = await fetch(url, { cache: "no-store", ...options });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "The list is temporarily unavailable.");
  return data;
}

function render(entries) {
  list.replaceChildren(...entries.map(entry => {
    const row = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = entry.name;
    row.append(name);
    if (editing) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Remove";
      button.setAttribute("aria-label", "Remove " + entry.name);
      button.addEventListener("click", () => {
        if (window.confirm("Remove " + entry.name + " from the list?")) save("DELETE", { id: entry.id }, button);
      });
      row.append(button);
    }
    return row;
  }));
  status.textContent = entries.length ? "" : "There are no names on the list yet.";
}

async function refresh() {
  const data = form
    ? await call(endpoint + "?admin=1", { headers: await adminHeaders() })
    : await call();
  render(data.entries);
}

async function adminHeaders() {
  const user = window.netlifyIdentity?.currentUser();
  if (!user) throw new Error("Administrator sign-in required.");
  return { Authorization: "Bearer " + await user.jwt(), "Content-Type": "application/json" };
}

async function startEditing() {
  try {
    const headers = await adminHeaders();
    const data = await call(endpoint + "?admin=1", { headers });
    editing = true;
    form.hidden = false;
    manage.hidden = true;
    render(data.entries);
  } catch (error) {
    status.textContent = error.message;
  }
}

async function save(method, body, button) {
  button.disabled = true;
  let saved = false;
  try {
    await call(endpoint, { method, headers: await adminHeaders(), body: JSON.stringify(body) });
    saved = true;
    if (method === "POST") form.reset();
    await refresh();
  } catch (error) {
    status.textContent = saved ? "Change saved. Reload the page to see the updated list." : error.message;
  } finally {
    button.disabled = false;
  }
}

if (form) {
  manage.addEventListener("click", startEditing);
  window.netlifyIdentity?.on("logout", () => {
    editing = false;
    form.hidden = true;
    manage.hidden = false;
    status.textContent = "";
    list.replaceChildren();
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    save("POST", Object.fromEntries(new FormData(form)), form.querySelector("button"));
  });
} else {
  const print = document.getElementById("card-print");
  const sheet = document.createElement("section");
  sheet.id = "card-print-sheet";
  sheet.setAttribute("aria-hidden", "true");
  sheet.innerHTML = '<div id="card-print-content"><h1>Christmas Card List</h1><div class="card-print-columns"><ul></ul><ul></ul></div></div>';
  document.body.append(sheet);
  const content = sheet.firstElementChild;
  const columns = sheet.querySelectorAll("ul");
  function fitPrintPage() {
    // US Letter with 0.55-inch margins. Leave extra room for print rounding.
    const pageHeight = 9.8 * 96;
    const scale = Math.min(1, pageHeight / Math.max(1, content.offsetHeight));
    content.style.transform = "scale(" + scale + ")";
    sheet.style.height = Math.ceil(content.offsetHeight * scale) + "px";
  }
  print.disabled = true;
  print.addEventListener("click", () => {
    fitPrintPage();
    window.print();
  });
  window.addEventListener("beforeprint", fitPrintPage);
  refresh().then(() => {
    const names = [...list.children];
    const midpoint = Math.ceil(names.length / 2);
    columns[0].replaceChildren(...names.slice(0, midpoint).map(row => row.cloneNode(true)));
    columns[1].replaceChildren(...names.slice(midpoint).map(row => row.cloneNode(true)));
    fitPrintPage();
    document.body.classList.add("card-print-ready");
    print.disabled = false;
  })
    .catch(error => { status.textContent = error.message; });
}
