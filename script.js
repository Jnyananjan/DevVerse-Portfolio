// Load the built list of approved profiles. No framework or API key required.
const rows = document.querySelector("#rows");
const status = document.querySelector("#status");
const count = document.querySelector("#count");
const search = document.querySelector("#search");
const sort = document.querySelector("#sort");
let profiles = [];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function normalized(value) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
}

function publicationTime(profile) {
  // Only trust optional ISO dates emitted by the build, never guess a date.
  return typeof profile.publishedAt === "string" &&
    /^\d{4}-\d{2}-\d{2}T/.test(profile.publishedAt) &&
    Number.isFinite(Date.parse(profile.publishedAt))
    ? Date.parse(profile.publishedAt) : null;
}
const publicationFormat = new Intl.DateTimeFormat("en", {dateStyle: "medium", timeZone: "UTC"});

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
  const terms = normalized(search.value).trim().split(/\s+/).filter(Boolean);
  const matches = profiles.filter(profile => {
    const searchable = normalized([profile.name, "@" + profile.username, profile.role, ...profile.skills].join(" "));
    return terms.every(term => searchable.includes(term));
  });
  matches.sort((a, b) => {
    if (sort.value === "recent") {
      const aTime = publicationTime(a);
      const bTime = publicationTime(b);
      if (aTime !== bTime) {
        if (aTime === null) return 1;
        if (bTime === null) return -1;
        return bTime - aTime;
      }
    }
    return a.name.localeCompare(b.name) || a.username.localeCompare(b.username);
  });
  rows.replaceChildren();
  count.textContent = (terms.length ? matches.length + " of " : "") + profiles.length +
    (profiles.length === 1 ? " portfolio" : " portfolios");
  status.hidden = matches.length > 0;
  status.textContent = matches.length ? "" : (profiles.length ? "No portfolios found. Try another name, skill or username." : "No portfolios published yet.");
  for (const profile of matches) {
    const row = element("article", "", "row");
    const person = element("span", "", "person");
    const name = element("span");
    name.append(element("strong", profile.name), element("small", "@" + profile.username));
    person.append(avatarFor(profile), name);
    const focus = element("div", "", "focus");
    focus.append(element("span", profile.role));
    const skills = element("ul", "", "profile-skills");
    skills.setAttribute("aria-label", "Skills");
    for (const skill of profile.skills) skills.append(element("li", skill));
    if (skills.children.length) focus.append(skills);
    const published = publicationTime(profile);
    if (published !== null) {
      const date = element("time", "Added " + publicationFormat.format(published), "published");
      date.dateTime = profile.publishedAt;
      date.title = "Date first accepted into main";
      focus.append(date);
    }
    const link = element("a", "View ↗", "view");
    link.href = "profiles/" + encodeURIComponent(profile.username) + "/";
    link.setAttribute("aria-label", "View " + profile.name + "'s portfolio");
    row.append(person, focus, link);
    rows.append(row);
  }
}
search.addEventListener("input", renderProfiles);
sort.addEventListener("change", renderProfiles);
fetch("profiles.json")
  .then(response => { if (!response.ok) throw new Error("Directory unavailable"); return response.json(); })
  .then(data => {
    profiles = data;
    search.disabled = false;
    sort.disabled = false;
    const recent = sort.querySelector('option[value="recent"]');
    recent.disabled = !profiles.some(profile => publicationTime(profile) !== null);
    if (recent.disabled) {
      sort.value = "name";
      recent.textContent = "Recently added (dates unavailable)";
    }
    renderProfiles();
  })
  .catch(() => { status.hidden = false; status.textContent = "Directory unavailable. Run the local build first."; count.textContent = ""; });
