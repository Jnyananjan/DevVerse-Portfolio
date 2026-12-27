// Load the built list of approved profiles. No framework or API key required.
const rows = document.querySelector("#rows");
const status = document.querySelector("#status");
const count = document.querySelector("#count");
const search = document.querySelector("#search");
let profiles = [];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function avatarFor(profile) {
  const initials = profile.name.trim().split(/\s+/).map(word => Array.from(word)[0]).slice(0, 2).join("").toUpperCase();
  const avatar = element("span", initials, "avatar moss");
  avatar.setAttribute("aria-hidden", "true");
  const image = document.createElement("img");
  image.alt = "";
  image.hidden = true;
  image.referrerPolicy = "no-referrer";
  image.addEventListener("load", () => { image.hidden = false; });
  image.addEventListener("error", () => { image.hidden = true; });
  image.src = "https://github.com/" + encodeURIComponent(profile.username) + ".png?size=96";
  avatar.append(image);
  return avatar;
}

function renderProfiles() {
  const query = search.value.trim().toLowerCase();
  const matches = profiles.filter(profile =>
    [profile.name, profile.username, profile.role, ...profile.skills].join(" ").toLowerCase().includes(query)
  );
  rows.replaceChildren();
  count.textContent = profiles.length + (profiles.length === 1 ? " portfolio" : " portfolios");
  status.hidden = matches.length > 0;
  status.textContent = matches.length ? "" : "No portfolios found.";
  for (const profile of matches) {
    const row = element("article", "", "row");
    const person = element("span", "", "person");
    const name = element("span");
    name.append(element("strong", profile.name), element("small", "@" + profile.username));
    person.append(avatarFor(profile), name);
    const link = element("a", "View ↗", "view");
    link.href = "profiles/" + encodeURIComponent(profile.username) + "/";
    link.setAttribute("aria-label", "View " + profile.name + "'s portfolio");
    row.append(person, element("span", profile.role, "focus"), link);
    rows.append(row);
  }
}
search.addEventListener("input", renderProfiles);
fetch("profiles.json")
  .then(response => { if (!response.ok) throw new Error("Directory unavailable"); return response.json(); })
  .then(data => { profiles = data; renderProfiles(); })
  .catch(() => { status.hidden = false; status.textContent = "Directory unavailable. Run the local build first."; count.textContent = ""; });
