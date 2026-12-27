// Plain JavaScript: load the generated directory and render text safely.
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
  count.textContent = profiles.length + (profiles.length === 1 ? " portfolio" : " portfolios");
  status.textContent = matches.length ? "" : "No portfolios found.";
  for (const profile of matches) {
    const card = element("article", "", "card");
    const initials = profile.name.split(/\s+/).map(word => word[0]).slice(0, 2).join("").toUpperCase();
    const avatar = element("div", initials, "avatar");
    avatar.setAttribute("aria-hidden", "true");
    card.append(
      avatar,
      element("h3", profile.name),
      element("div", "@" + profile.username, "handle"),
      element("p", profile.role, "role")
    );
    const link = element("a", "View portfolio →");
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
    status.textContent = "Directory unavailable. Run the local build first.";
    count.textContent = "";
  });
