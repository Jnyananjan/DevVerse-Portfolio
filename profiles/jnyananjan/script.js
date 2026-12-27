// Change the theme with a single DOM event.
const button = document.querySelector("#theme");
button.addEventListener("click", function () {
  const isLight = document.body.classList.toggle("light");
  button.setAttribute("aria-pressed", String(isLight));
});
