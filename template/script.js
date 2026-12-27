// Toggle the theme with one DOM event.
const button = document.querySelector("#theme");
button.addEventListener("click", function () {
  const dark = document.body.classList.toggle("dark");
  button.setAttribute("aria-pressed", String(dark));
  button.textContent = dark ? "Light mode" : "Dark mode";
});
