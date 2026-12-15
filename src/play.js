// The link contains a snapshot. The game runs inside a separate, opaque origin
// without access to My Games, the editor, or the recipient's local saves.
import { linkedCartText, decodeCart } from './share.js';
import { playerHtml, bundleEngine, fetchEngineSources } from './publish.js';

const main = document.querySelector('main');
async function play() {
  let cart;
  try {
    cart = await decodeCart(linkedCartText());
  } catch {
    main.textContent = 'This game link looks incomplete. Ask for a fresh link or the playable HTML file.';
    return;
  }
  try {
    document.title = cart.name + ' • Retromium';
    const frame = document.createElement('iframe');
    frame.title = cart.name;
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.allow = 'fullscreen; gamepad';
    const engine = bundleEngine(await fetchEngineSources());
    frame.srcdoc = playerHtml(cart, engine, true);
    main.replaceChildren(frame);
    frame.focus();
  } catch {
    main.textContent = 'Could not load the player. Check your connection and choose Restart.';
  }
}
play();
window.addEventListener('hashchange', () => location.reload());
