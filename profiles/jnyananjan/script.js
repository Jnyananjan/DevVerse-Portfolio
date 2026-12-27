// The folder name is the student's GitHub username, assigned by GitSensei.
// Automatically display its public GitHub avatar; initials remain if offline.
const avatar = document.querySelector("#avatar");
const name = document.querySelector("h1").innerText.trim();
avatar.querySelector("span").textContent = name.split(/\s+/).map(word => Array.from(word)[0]).slice(0, 2).join("").toUpperCase();
const match = location.pathname.match(/\/profiles\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/(?:index\.html)?)?$/);
if (match && match[1].length <= 39) {
  const handle = match[1];
  document.querySelector("#handle").textContent = "@" + handle;
  document.querySelector("#github-link").href = "https://github.com/" + handle;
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
