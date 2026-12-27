/* Короткое сообщение внизу экрана, при желании с одной кнопкой. */
import {$} from './state.js';

let timer = 0;
export function say(text, button, action, stay = false) {
  const box = $('say');
  clearTimeout(timer);
  box.textContent = text;
  box.classList.toggle('on', !!text);
  if (button) {
    const b = box.appendChild(document.createElement('button'));
    b.textContent = button;
    b.onclick = () => { say(''); action() };
  }
  if (text && !stay) timer = setTimeout(() => say(''), button ? 12000 : 5000);
}
