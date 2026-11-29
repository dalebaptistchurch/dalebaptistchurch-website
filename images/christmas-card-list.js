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
  render((await call()).entries);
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

manage.addEventListener("click", () => {
  const identity = window.netlifyIdentity;
  if (!identity) {
    status.textContent = "Sign-in is temporarily unavailable.";
    return;
  }
  if (identity.currentUser()) startEditing();
  else identity.open("login");
});
window.netlifyIdentity?.on("login", () => {
  window.netlifyIdentity.close();
  startEditing();
});
window.netlifyIdentity?.on("logout", () => {
  editing = false;
  form.hidden = true;
  manage.hidden = false;
  list.replaceChildren();
  refresh().catch(error => { status.textContent = error.message; });
});
form.addEventListener("submit", event => {
  event.preventDefault();
  save("POST", Object.fromEntries(new FormData(form)), form.querySelector("button"));
});
document.getElementById("card-print").addEventListener("click", () => window.print());
refresh().catch(error => { status.textContent = error.message; });
