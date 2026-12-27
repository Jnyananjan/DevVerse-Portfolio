// Plain JavaScript: fetch the generated directory, then render text safely.
const cards = document.querySelector("#cards");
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

function renderProfiles() {
  const query = search.value.trim().toLowerCase();
  const matches = profiles.filter(profile =>
    [profile.name, profile.username, profile.role, ...profile.skills]
      .join(" ").toLowerCase().includes(query)
  );
  cards.replaceChildren();
  count.textContent = profiles.length + (profiles.length === 1 ? " builder" : " builders");
  status.textContent = matches.length ? "" : "No matching portfolios yet.";
  for (const profile of matches) {
    const card = element("article", "", "card");
    const initials = profile.name.split(/\s+/).map(word => word[0]).slice(0, 2).join("").toUpperCase();
    card.append(
      element("div", initials, "avatar"),
      element("h3", profile.name),
      element("div", "@" + profile.username, "handle"),
      element("p", profile.role, "role"),
      element("p", profile.bio)
    );
    const skills = element("ul", "", "skills");
    for (const skill of profile.skills) skills.append(element("li", skill));
    card.append(skills);
    const link = element("a", "View portfolio →");
    // Folder names are validated during the build, not taken from HTML input.
    link.href = "profiles/" + encodeURIComponent(profile.username) + "/";
    card.append(link);
    cards.append(card);
  }
}

search.addEventListener("input", renderProfiles);
fetch("profiles.json")
  .then(response => {
    if (!response.ok) throw new Error("Directory not found");
    return response.json();
  })
  .then(data => {
    profiles = data;
    renderProfiles();
  })
  .catch(() => {
    status.textContent = "Directory unavailable. Run node scripts/build.mjs and serve the dist folder.";
    count.textContent = "Directory unavailable";
  });
