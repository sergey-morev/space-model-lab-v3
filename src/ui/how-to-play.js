// The short guide under the button in the header. ?how in the address opens it, so that other pages can link to it.
export function initHowToPlay(document, asked) {
  const [button, guide, close] = ["how-button", "how-to-play", "how-close"].map((id) => document.getElementById(id));
  if (typeof guide.showPopover !== "function") {
    guide.hidden = !asked;
    button.addEventListener("click", () => { guide.hidden = !guide.hidden; });
    close.addEventListener("click", () => { guide.hidden = true; });
    return;
  }
  if (asked) guide.showPopover();
}
