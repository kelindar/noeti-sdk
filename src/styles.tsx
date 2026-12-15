import { createContext, useContext, type ParentProps } from "solid-js";

const Styled = createContext(false);
export function Theme(props: ParentProps) {
  if (useContext(Styled)) return props.children;
  return <Styled.Provider value={true}><style>{styles}</style>{props.children}</Styled.Provider>;
}
const styles = `
.noeti-theme :is(video,audio) { max-width:100%; }
.noeti-theme fieldset { min-width:0; border:0; margin:0; padding:0; }
.noeti-theme li small { display:block; }
.noeti-info, .noeti-link, .noeti-carousel :is(button,a) { overflow-wrap:anywhere; white-space:normal; font-style:normal; }
.noeti-info { max-inline-size:20rem; }
.noeti-info :is(header,a), .noeti-link { display:flex; gap:.6em; align-items:center; min-height:2.5rem; }
.noeti-info small { display:block; color:var(--noeti-quiet); }
.noeti-info b { display:grid; place-items:center; border-radius:50%; background:var(--noeti-line); width:2.5rem; height:2.5rem; }
.noeti-link { justify-content:center; border:1px solid var(--noeti-line); border-radius:var(--noeti-round); padding:.5em; }
.noeti-theme .noeti-replies { border:1px solid var(--noeti-line); border-radius:var(--noeti-round); gap:0; max-inline-size:20rem; }
.noeti-replies legend { float:left; padding:1em; }
.noeti-replies .noeti-option { border:0; border-top:1px solid var(--noeti-line); border-radius:0; justify-content:center; min-height:2.5rem; text-align:center; }
.noeti-theme .noeti-link:hover, .noeti-info a:hover, .noeti-replies button:enabled:hover { background:var(--noeti-line); }
.noeti-carousel { display:flex; gap:12px; overflow:auto; scroll-snap-type:x proximity; }
.noeti-carousel article { flex:0 0 min(85%,18rem); scroll-snap-align:start; display:grid; gap:var(--noeti-gap); min-width:0; }
.noeti-theme {
  color: var(--noeti-text, CanvasText);
  font: var(--noeti-font, 1rem/1.625 "DM Sans", system-ui, sans-serif);
  --noeti-gap: var(--noeti-space, 1rem);
  --noeti-ink: var(--noeti-accent, light-dark(#101010,#fafafa));
  --noeti-paper: var(--noeti-surface, Canvas);
  --noeti-quiet: var(--noeti-muted, light-dark(#636363,#aaa));
  --noeti-line: var(--noeti-border, light-dark(#ddd,#414141));
  --noeti-round: var(--noeti-radius, .5rem);
}
.noeti-theme, .noeti-theme :where(*) { box-sizing: border-box; }
.noeti-theme :where(button, textarea, select, input:not([type=checkbox])) {
  font: inherit; color: inherit; min-width: 0; max-width: 100%; min-height: 2.5rem;
  border: 1px solid var(--noeti-line); border-radius: var(--noeti-round);
  background: var(--noeti-control, var(--noeti-paper)); padding: .45em .75em;
}
.noeti-theme :where(button) { font-size: .875rem; font-weight: 500; cursor: pointer; }
.noeti-theme :where(button:disabled) { cursor: default; opacity: .5; }
.noeti-theme :where(button:enabled:hover) { border-color: var(--noeti-quiet); background: color-mix(in srgb,var(--noeti-ink) 6%,var(--noeti-paper)); }
.noeti-theme :where(button:enabled:active) { filter: brightness(.92); }
.noeti-theme :where(:focus-visible) { outline: 2px solid var(--noeti-focus, var(--noeti-ink)); outline-offset: 2px; }
.noeti-theme [role=alert] { color: var(--noeti-danger, light-dark(#ae2424,#ff9595)); }
.noeti-theme :where(p, h1, h2, figure, blockquote) { margin-block: 0 .35em; }
.noeti-theme :where(img) { display: block; max-inline-size: 100%; max-block-size: 22rem; object-fit: contain; }
.noeti-theme [data-size=icon] { display: block; inline-size: 2rem; block-size: 2rem; }
.noeti-image-fallback[data-size=icon] { overflow: hidden; white-space: nowrap; font-size: .7rem; text-overflow: ellipsis; }
.noeti-theme img[data-size=thumbnail] { max-inline-size: 6rem; }
.noeti-theme img[data-fit=cover] { object-fit: cover; }
.noeti-theme img[data-aspect="1:1"] { aspect-ratio: 1; }
.noeti-theme img[data-aspect="4:3"] { aspect-ratio: 4 / 3; }
.noeti-theme img[data-aspect="16:9"] { aspect-ratio: 16 / 9; }
.noeti-chat { block-size: 100%; min-block-size: 0; display: flex; flex-direction: column; padding: var(--noeti-gap);
  background: radial-gradient(circle at 1px 1px, color-mix(in srgb,currentColor 5%,transparent) 1px,transparent 1.35px) 0 0/22px 22px var(--noeti-surface,light-dark(#fafafa,#161616)); }
.noeti-transcript, .noeti-composer { width: min(100%,50rem); margin-inline: auto; display: flex; }
.noeti-transcript { flex: 1; min-height: 0; flex-direction: column; gap: var(--noeti-gap); overflow: auto; overflow-wrap: anywhere; padding: .5rem .3rem 1.5rem; }
.noeti-message { align-self: start; max-width: 100%; background: var(--noeti-message, transparent); }
.noeti-message + .noeti-message:not(:has(.noeti-surface)), .noeti-message[data-sender=user] + .noeti-message { margin-block-start: 1rem; }
.noeti-markdown { max-inline-size: 44rem; }
.noeti-message[data-sender=user] { font-size: .9375rem; line-height: 1.5rem; align-self: end; max-width: min(38rem,80%); white-space: pre-wrap; padding: .65rem .85rem;
  border-radius: var(--noeti-radius,.875rem); background: var(--noeti-user-message,var(--noeti-ink)); color: var(--noeti-user-text,var(--noeti-on-accent,Canvas)); }
.noeti-message p:last-child { margin: 0; }
.noeti-author, .noeti-surface :is(small,label,legend,[data-variant=label],[data-variant=caption]) { color: var(--noeti-quiet); font-size: .8125rem; font-weight: 400; line-height: 1.25rem; font-variant-numeric: tabular-nums; }
.noeti-author:not([hidden]) { display: block; margin-block-end: .25rem; }
.noeti-composer { flex-wrap: wrap; gap: .5rem; padding: .5rem; border: 1px solid var(--noeti-line); border-radius: 1.25rem;
  background: var(--noeti-paper); box-shadow: var(--noeti-shadow,0 2px 8px #0001); align-items: center; }
.noeti-composer:focus-within { border-color: var(--noeti-focus,var(--noeti-quiet)); }
.noeti-composer textarea { flex: 1 0 100%; resize: none; field-sizing: content; max-height: 10rem; border: 0; background: transparent; outline: none; padding: .5rem .75rem; }
.noeti-composer > button[aria-label] { display: grid; place-items: center; width: 2.5rem; border: 0; border-radius: 50%; padding: 0; }
.noeti-composer > button[data-variant] { margin-inline-start: auto; }
.noeti-composer > button[data-variant]:disabled { opacity: .72; background: var(--noeti-line); color: var(--noeti-quiet); }
.noeti-composer :is(.noeti-images,label) { flex-basis: 100%; min-width: 0; }
.noeti-images { display: flex; gap: var(--noeti-gap); flex-wrap: wrap; }
.noeti-images img { max-block-size: 5rem; border-radius: var(--noeti-round); }
.noeti-composer .noeti-images span { min-width: 0; overflow-wrap: anywhere; }
.noeti-composer > button svg { width: 1.2rem; height: 1.2rem; }
.noeti-composer button:focus-visible { outline-offset: 1px; }
.noeti-message[data-sender=user] .noeti-author { color: inherit; }
.noeti-handoff { margin: var(--noeti-gap); padding: var(--noeti-gap); border: 1px solid var(--noeti-line); border-radius: var(--noeti-round); }
.noeti-node { position: relative; min-inline-size: 0; }
.noeti-node[data-selected=true] { outline: 2px solid var(--noeti-focus, Highlight); outline-offset: 2px; }
.noeti-theme .noeti-select { position: absolute; inset: 0; border: 0; min-block-size: 0; background: transparent; }
.noeti-node:has(.noeti-node) > .noeti-select { inset-block-start: auto; }
.noeti-column, .noeti-row { display: flex; gap: var(--noeti-gap); min-inline-size: 0; }
.noeti-column { flex-direction: column; }
.noeti-row[data-wrap=true] { flex-wrap: wrap; }
.noeti-row[data-distribution=equal] > .noeti-node { flex: 1 1 9rem; }
.noeti-theme [data-gap=xs] { gap: .25rem; }
.noeti-theme [data-gap=sm] { gap: .5rem; }
.noeti-theme [data-gap=md] { gap: calc(var(--noeti-gap) * 1.5); }
.noeti-theme [data-gap=lg] { gap: calc(var(--noeti-gap) * 2); }
.noeti-theme [data-align=start] { align-items: start; }
.noeti-theme [data-align=end] { align-items: end; }
.noeti-theme [data-align=center] { align-items: center; }
.noeti-theme [data-justify=between] { justify-content: space-between; }
.noeti-theme [data-justify=center] { justify-content: center; }
.noeti-theme [data-justify=end] { justify-content: end; }
.noeti-surface { font-size: .875rem; line-height: 1.25rem; font-variant-numeric: tabular-nums; }
.noeti-surface :is(h1,h2,[data-variant=title]) { font-family: inherit; font-size: 1.125rem; line-height: 1.5rem; font-weight: 600; margin: 0; }
.noeti-surface p { margin: 0; }
.noeti-surface [data-variant=description] { color: var(--noeti-quiet); }
.noeti-surface :is(input,select,[data-variant=value]) { font-size: .875rem; font-weight: 500; }
.noeti-column:not([data-gap],.noeti-info) { gap: 0; }
.noeti-column:not([data-gap]) > .noeti-node + .noeti-node { margin-block-start: var(--noeti-gap); }
.noeti-column:not([data-gap]) > [data-noeti-component=Text]:has([data-variant=label]) + [data-noeti-component=Text]:has([data-variant=value]) { margin-block-start: .25rem; }
.noeti-card .noeti-card { border: 0; padding: 0; box-shadow: none; }
.noeti-field { display: flex; flex-direction: column; gap: .25rem; min-inline-size: 0; }
.noeti-check { display: flex; gap: .3em; align-items: center; }
.noeti-card, .noeti-message .noeti-surface > .noeti-node > :is(.noeti-choices:not(.noeti-replies),.noeti-column:has(.noeti-choices):not(:has(.noeti-card))) { background: var(--noeti-paper); border: 1px solid var(--noeti-line); padding: 1.25rem; border-radius: var(--noeti-round); box-shadow: var(--noeti-shadow, none); }
.noeti-choices { display: flex; flex-direction: column; gap: calc(var(--noeti-gap) / 2); min-inline-size: 0; border: 0; padding: 0; margin: 0; }
.noeti-choices:not(.noeti-replies) legend { float: left; width: 100%; padding: 0; }
.noeti-choices[data-presentation=card], .noeti-choices[data-presentation=chips], .noeti-choices[data-presentation=strip] { flex-direction: row; flex-wrap: wrap; }
.noeti-choices[data-presentation=card] .noeti-option { flex: 1 1 8rem; }
.noeti-message:has(.noeti-choices[data-presentation=list]) { width: min(100%,20rem); }
.noeti-option { display: flex; align-items: center; flex-wrap: wrap; gap: .3em .5em; text-align: start; font-variant-numeric: tabular-nums; }
.noeti-choices small { width: 100%; }
.noeti-option[data-unavailable=true] { text-decoration: line-through; }
.noeti-theme [part=tag] { border-radius: var(--noeti-round); border: 1px solid var(--noeti-line); padding-inline: .3em; font-size: .85em; }
.noeti-theme button:is([data-variant=primary],[data-variant=solid]) { background: var(--noeti-ink); color: var(--noeti-on-accent,Canvas); border-color: transparent; }
.noeti-theme .noeti-option[aria-pressed=true] { border-color: var(--noeti-ink); background: color-mix(in srgb,var(--noeti-ink) 9%,var(--noeti-paper)); box-shadow: inset 0 0 0 1px var(--noeti-ink); }
.noeti-option[aria-pressed]:where(:not(:has(time)))::before { content: ""; width: .4em; height: .75em; border: solid transparent; border-width: 0 2px 2px 0; transform: rotate(45deg); }
.noeti-option[aria-pressed=true]::before { border-color: var(--noeti-ink); }
.noeti-theme [part=tag][data-tone=success] { color: var(--noeti-success, light-dark(#187248,#8cdcae)); background: light-dark(#ecf8f0,#143a25); border-color: transparent; margin-inline-start: auto; }
.noeti-theme button:is([data-variant=primary],[data-variant=solid]):enabled:hover { opacity: .85; }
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
.noeti-framechart-track > button[data-tone=done] { background: var(--noeti-success, #237449); }
.noeti-framechart-track > button[data-tone=failed] { background: var(--noeti-danger, #ae2424); }
.noeti-framechart-track > button[data-tone=waiting] { background: var(--noeti-warning, #bf7411); }
.noeti-markdown pre { overflow-x: auto; white-space: pre; }
.noeti-markdown code { overflow-wrap: anywhere; }
.noeti-markdown table { display: block; overflow: auto; }
.noeti-upload { position:relative; display:flex; flex-wrap:wrap; gap:.5rem; }
.noeti-upload input { position:absolute; left:50%; bottom:0; width:1px; height:1px; opacity:0; pointer-events:none; }
.noeti-upload button { flex:1; }
.noeti-upload small { width:100%; overflow-wrap:anywhere; }
.noeti-upload legend { padding:0; margin-bottom:.5rem; }
.noeti-stepper, .noeti-sheet header, .noeti-trigger, .noeti-button-row button[data-variant=row] {
  display:flex; align-items:center; gap:.65rem; justify-content:space-between; width:100%;
}
.noeti-stepper { border:1px solid var(--noeti-line); border-radius:var(--noeti-round); padding:.5rem .75rem; }
.noeti-stepper span { flex:1; }
.noeti-stepper small { display:block; color:var(--noeti-quiet); }
.noeti-stepper output { font-variant-numeric:tabular-nums; font-weight:600; }
.noeti-stepper button, .noeti-sheet header button { padding:0; width:2.5rem; height:2.5rem; font-size:1.2rem; }
.noeti-sheet { position:fixed; margin:auto auto 0; width:min(100%,32rem); max-width:100%; max-height:90dvh; padding:1.25rem 1.25rem max(1.25rem,env(safe-area-inset-bottom)); border:0; border-radius:1.25rem 1.25rem 0 0; color:inherit; background:var(--noeti-paper); overscroll-behavior:contain; }
.noeti-sheet::backdrop { background:#10172266; }
.noeti-sheet header { font-size:1.125rem; margin-bottom:1rem; }
.noeti-sheet header button { display:grid; place-items:center; border:0; background:transparent; }
.noeti-trigger, .noeti-button-row button[data-variant=row] { padding:.75rem; text-align:start; background:transparent; }
.noeti-trigger::after, .noeti-button-row button[data-variant=row]::after { content:""; width:.45rem; height:.45rem; border:solid currentColor; border-width:1.5px 1.5px 0 0; transform:rotate(45deg); margin-inline-start:auto; }
.noeti-choices:is([data-presentation=stars],[data-presentation=segmented]) { flex-flow:row wrap; gap:.25rem; }
.noeti-choices:is([data-presentation=stars],[data-presentation=segmented]) button { flex:1; justify-content:center; padding:.5rem .25rem; }
.noeti-choices:is([data-presentation=stars],[data-presentation=segmented]) button::before { display:none; }
.noeti-theme .noeti-choices[data-presentation=stars] button { background:none; border:0; box-shadow:none; font-size:1.7rem; color:var(--noeti-quiet); }
.noeti-theme .noeti-choices[data-presentation=stars] button[data-filled=true] { color:var(--noeti-warning,#b67113); }
.noeti-card[data-tone=warning] { --tint:var(--noeti-warning,#e89a23); }
.noeti-card[data-tone=success] { --tint:var(--noeti-success,#15865c); }
.noeti-card[data-tone=highlight] { --tint:var(--noeti-ink); }
.noeti-card[data-tone]:not([data-tone=neutral]) { background:color-mix(in srgb,var(--tint) 10%,var(--noeti-paper)); border-color:color-mix(in srgb,var(--tint) 30%,var(--noeti-line)); }
.noeti-card.noeti-cover { isolation:isolate; position:relative; overflow:hidden; display:grid; align-items:end; min-height:9rem; background:#273340; color:white; --noeti-quiet:#eee; }
.noeti-cover > img[part=cover], .noeti-cover::before { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; max-height:none; z-index:-2; }
.noeti-cover::before { content:""; background:linear-gradient(transparent,#000b); z-index:-1; }
noeti-chat, noeti-surface, noeti-input, noeti-text { display: block; }
`;
