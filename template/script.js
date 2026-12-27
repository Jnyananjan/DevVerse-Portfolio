// The folder name is the student's GitHub username, assigned by Checker Buddy.
// Automatically display its public GitHub avatar; initials remain if offline.
const avatar = document.querySelector("#avatar");
const name = document.querySelector("h1").innerText.trim();
avatar.querySelector("span").textContent = name.split(/\s+/).map(word => Array.from(word)[0]).slice(0, 2).join("").toUpperCase();
const match = location.pathname.match(/\/profiles\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/(?:index\.html)?)?$/);
if (match && match[1].length <= 39) {
  const handle = match[1];
  document.querySelector("#handle").textContent = "@" + handle;
  document.querySelector("#github-link").href = "https://github.com/" + handle;
  // Link to this student's actual workshop PR history, not a fabricated count.
  const links = document.querySelector(".links");
  if (links) {
    const contributions = document.createElement("a");
    contributions.className = "contribution-link";
    contributions.href = "https://github.com/Jnyananjan/DevVerse-Portfolio/pulls?q=" +
      encodeURIComponent("is:pr author:" + handle);
    contributions.textContent = "Workshop contributions";
    contributions.title = "View this student's DevVerse pull requests on GitHub";
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗";
    contributions.append(arrow);
    links.append(contributions);
  }
  const image = document.createElement("img");
  image.alt = "";
  image.hidden = true;
  image.referrerPolicy = "no-referrer";
  image.addEventListener("load", () => { image.hidden = false; });
  image.addEventListener("error", () => { image.hidden = true; });
  image.src = "https://github.com/" + handle + ".png?size=192";
  avatar.append(image);
}

// Toggle the theme with one DOM event.
const button = document.querySelector("#theme");
button.addEventListener("click", function () {
  const dark = document.body.classList.toggle("dark");
  button.setAttribute("aria-pressed", String(dark));
  button.textContent = dark ? "Light mode" : "Dark mode";
});

// Prebuilt project icons. Students only edit project text and links.
// Optional data-icon values: code, hardware, web, app, design.
const projectIcons = Object.freeze({
  code: "M9 8 4 12l5 4m6-8 5 4-5 4m-2-9-2 10",
  hardware: "M7 7h10v10H7zM9 4v3m6-3v3M9 17v3m6-3v3M4 9h3m-3 6h3m10-6h3m-3 6h3M10 10h4v4h-4z",
  web: "M4 5h16v14H4zM4 9h16m-11 4-2 2 2 2m6-4 2 2-2 2",
  app: "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm4 15h2",
  design: "M4 19 5 14 16 3l5 5L10 19l-6 1zm10-14 5 5M5 14l5 5"
});
for (const project of document.querySelectorAll(".project")) {
  // Preserve any custom icon already supplied by the author.
  if (project.querySelector(".project-icon")) {
    project.classList.add("icon-ready");
    continue;
  }
  const icon = document.createElement("span");
  icon.className = "project-icon second";
  icon.setAttribute("aria-hidden","true");
  const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","0 0 24 24");
  svg.setAttribute("fill","none");
  svg.setAttribute("stroke","currentColor");
  svg.setAttribute("stroke-width","1.6");
  svg.setAttribute("stroke-linecap","round");
  svg.setAttribute("stroke-linejoin","round");
  const path = document.createElementNS("http://www.w3.org/2000/svg","path");
  const selected = project.dataset.icon;
  path.setAttribute("d",Object.hasOwn(projectIcons,selected)?projectIcons[selected]:projectIcons.code);
  svg.append(path);
  icon.append(svg);
  project.prepend(icon);
  project.classList.add("icon-ready");
}
