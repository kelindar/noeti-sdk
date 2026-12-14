export const styles = `
.noeti-theme :is(video,audio) { max-width:100%; }
.noeti-theme fieldset { min-width:0; border:0; margin:0; padding:0; }
.noeti-theme li small { display:block; }
.noeti-info, .noeti-link, .noeti-carousel :is(button,a) { overflow-wrap:anywhere; white-space:normal; font-style:normal; }
.noeti-info { max-inline-size:20rem; }
.noeti-info :is(header,a), .noeti-link { display:flex; gap:.6em; align-items:center; min-height:2.5rem; }
.noeti-info small { display:block; color:var(--noeti-muted); }
.noeti-info b { display:grid; place-items:center; border-radius:50%; background:var(--noeti-line); width:2.5rem; height:2.5rem; }
.noeti-link { justify-content:center; border:1px solid var(--noeti-line); border-radius:var(--noeti-round); padding:.5em; }
.noeti-theme .noeti-replies { border:1px solid var(--noeti-line); border-radius:var(--noeti-round); gap:0; max-inline-size:20rem; }
.noeti-replies legend { float:left; padding:1em; }
.noeti-replies .noeti-option { border:0; border-top:1px solid var(--noeti-line); border-radius:0; justify-content:center; min-height:2.5rem; text-align:center; }
.noeti-theme .noeti-link:hover, .noeti-info a:hover, .noeti-replies button:enabled:hover { background:var(--noeti-line); }
.noeti-carousel { display:flex; gap:12px; overflow:auto; scroll-snap-type:x proximity; }
.noeti-carousel article { flex:0 0 min(85%,18rem); scroll-snap-align:start; display:grid; gap:8px; min-width:0; }
.noeti-theme {
  color: var(--noeti-text, CanvasText);
  font: var(--noeti-font, inherit);
  --noeti-gap: var(--noeti-space, .65rem);
  --noeti-line: var(--noeti-border, color-mix(in srgb, currentColor 26%, transparent));
  --noeti-round: var(--noeti-radius, .4rem);
}
.noeti-theme :where(button, textarea, select, input) { font: inherit; color: inherit; }
.noeti-theme :where(button, textarea, select, input:not([type=checkbox])) {
  border: 1px solid var(--noeti-line);
  border-radius: var(--noeti-round);
  background: var(--noeti-control, transparent);
  padding: .45em .65em;
}
.noeti-theme :where(button) { min-block-size: 2rem; cursor: pointer; }
.noeti-theme :where(button:disabled) { cursor: default; opacity: .6; }
.noeti-theme :where(:focus-visible) { outline: 2px solid var(--noeti-focus, Highlight); outline-offset: 2px; }
.noeti-theme [role=alert] { color: var(--noeti-danger, currentColor); }
.noeti-theme :where(p, h1, h2, figure, blockquote) { margin-block: 0 .35em; }
.noeti-theme :where(img) { display: block; max-inline-size: 100%; max-block-size: 22rem; object-fit: contain; }
.noeti-theme [data-size=icon] { display: block; inline-size: 2rem; block-size: 2rem; }
.noeti-image-fallback[data-size=icon] { overflow: hidden; white-space: nowrap; font-size: .7rem; text-overflow: ellipsis; }
.noeti-theme img[data-size=thumbnail] { max-inline-size: 6rem; }
.noeti-theme img[data-fit=cover] { object-fit: cover; }
.noeti-theme img[data-aspect="1:1"] { aspect-ratio: 1; }
.noeti-theme img[data-aspect="4:3"] { aspect-ratio: 4 / 3; }
.noeti-theme img[data-aspect="16:9"] { aspect-ratio: 16 / 9; }
.noeti-chat { block-size: 100%; min-block-size: 0; display: flex; flex-direction: column; background: var(--noeti-surface, transparent); }
.noeti-transcript {
  flex: 1; min-block-size: 0; display: flex; flex-direction: column;
  gap: var(--noeti-gap); overflow: auto; overflow-wrap: anywhere; padding: var(--noeti-gap);
}
.noeti-message { align-self: start; max-inline-size: 100%; }
.noeti-message[data-sender=user] { align-self: end; white-space: pre-wrap; }
.noeti-message-content { padding: .45em .65em; border-radius: var(--noeti-round); background: var(--noeti-message, transparent); }
.noeti-message[data-sender=user] .noeti-message-content { background: var(--noeti-user-message, var(--noeti-message, transparent)); }
.noeti-author { display: block; margin-block-end: .2em; }
.noeti-composer { display: flex; flex-wrap: wrap; gap: var(--noeti-gap); align-items: end; padding: var(--noeti-gap); }
.noeti-composer textarea { flex: 1 1 12rem; inline-size: 100%; box-sizing: border-box; resize: vertical; }
.noeti-composer .noeti-images { flex-basis: 100%; }
.noeti-images { display: flex; gap: var(--noeti-gap); flex-wrap: wrap; }
.noeti-images img { max-block-size: 5rem; }
.noeti-handoff { margin: var(--noeti-gap); padding: var(--noeti-gap); border: 1px solid var(--noeti-line); border-radius: var(--noeti-round); }
.noeti-node { position: relative; min-inline-size: 0; }
.noeti-node[data-selected=true] { outline: 2px solid var(--noeti-focus, Highlight); outline-offset: 2px; }
.noeti-theme .noeti-select { position: absolute; inset: 0; border: 0; min-block-size: 0; background: transparent; }
.noeti-node:has(.noeti-node) > .noeti-select { inset-block-start: auto; }
.noeti-column, .noeti-row { display: flex; gap: var(--noeti-gap); min-inline-size: 0; }
.noeti-column { flex-direction: column; }
.noeti-row[data-wrap=true] { flex-wrap: wrap; }
.noeti-row[data-distribution=equal] > .noeti-node { flex: 1 1 9rem; }
.noeti-theme [data-gap=xs] { gap: calc(var(--noeti-gap) * .4); }
.noeti-theme [data-gap=md] { gap: calc(var(--noeti-gap) * 1.5); }
.noeti-theme [data-gap=lg] { gap: calc(var(--noeti-gap) * 2); }
.noeti-theme [data-align=start] { align-items: start; }
.noeti-theme [data-align=end] { align-items: end; }
.noeti-theme [data-align=center] { align-items: center; }
.noeti-theme [data-justify=between] { justify-content: space-between; }
.noeti-theme [data-justify=center] { justify-content: center; }
.noeti-theme [data-justify=end] { justify-content: end; }
.noeti-field { display: flex; flex-direction: column; gap: .3em; min-inline-size: 0; }
.noeti-check { display: flex; gap: .3em; align-items: center; }
.noeti-card { border: 1px solid var(--noeti-line); padding: var(--noeti-gap); border-radius: var(--noeti-round); box-shadow: var(--noeti-shadow, none); }
.noeti-choices { display: flex; flex-direction: column; gap: calc(var(--noeti-gap) / 2); min-inline-size: 0; border: 0; padding: 0; margin: 0; }
.noeti-choices legend { padding: 0; margin-block-end: .4em; }
.noeti-choices[data-presentation=card], .noeti-choices[data-presentation=chips], .noeti-choices[data-presentation=strip] { flex-direction: row; flex-wrap: wrap; }
.noeti-choices[data-presentation=card] .noeti-option { flex: 1 1 8rem; }
.noeti-option { display: flex; align-items: center; flex-wrap: wrap; gap: .3em .5em; text-align: start; }
.noeti-option small { flex-basis: 100%; }
.noeti-theme [part=tag] { border-radius: var(--noeti-round); border: 1px solid var(--noeti-line); padding-inline: .3em; font-size: .85em; }
.noeti-theme button[aria-pressed=true], .noeti-theme button[data-variant=primary] { border-color: var(--noeti-accent, Highlight); }
.noeti-theme button[data-variant=borderless] { border-color: transparent; }
.noeti-button-row { display: flex; }
.noeti-button-row > button { display: inline-flex; align-items: center; justify-content: center; gap: .45rem; }
.noeti-button-row[data-align=stretch] > * { flex: 1; }
.noeti-button-row[data-align=center] { justify-content: center; }
.noeti-button-row[data-align=end] { justify-content: end; }
.noeti-framechart-row { display: grid; grid-template-columns: minmax(4rem, 1fr) minmax(0, 3fr); align-items: center; gap: .4em; }
.noeti-framechart { margin: 0; }
.noeti-framechart-axis { display: flex; justify-content: space-between; gap: .35em; font-size: .8em; }
.noeti-framechart-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.noeti-framechart-track { position: relative; min-block-size: 1.8em; }
.noeti-framechart-details { border-block-start: 1px solid var(--noeti-line); padding-block-start: .45em; overflow-wrap: anywhere; }
.noeti-framechart-track > button { position: absolute; min-inline-size: .6em; min-block-size: 1.25em; padding: 0; }
.noeti-framechart-track > button[data-tone=done] { background: var(--noeti-success, transparent); }
.noeti-framechart-track > button[data-tone=failed] { background: var(--noeti-danger, transparent); }
.noeti-framechart-track > button[data-tone=waiting] { background: var(--noeti-warning, transparent); }
.noeti-markdown pre { overflow-x: auto; white-space: pre; }
.noeti-markdown code { overflow-wrap: anywhere; }
.noeti-markdown table { display: block; overflow: auto; }
noeti-chat, noeti-surface, noeti-input, noeti-text { display: block; }
`;
