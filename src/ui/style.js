export const CSS_TEXT = `
:host{all:initial}
*{box-sizing:border-box}
.pz{--bg:#fff;--fg:#1d1d1f;--mut:#62626b;--bd:#c9c9d2;--ac:#1a56db;--acfg:#fff;--bad:#b42318;--soft:#f3f4f8;font:14px/1.45 system-ui,-apple-system,sans-serif;color:var(--fg)}
@media(prefers-color-scheme:dark){.pz{--bg:#1e1e22;--fg:#f0f0f3;--mut:#a6a6b0;--bd:#4a4a54;--ac:#7aa7ff;--acfg:#10131a;--bad:#ff9a90;--soft:#2a2a30}}
button,input,textarea{font:inherit;color:inherit}
button{min-height:36px;padding:4px 12px;border:1px solid var(--bd);border-radius:8px;background:var(--bg);cursor:pointer}
button.pri{background:var(--ac);color:var(--acfg);border-color:var(--ac)}
button:disabled{opacity:.6;cursor:default}
button:focus-visible,input:focus-visible,textarea:focus-visible,[tabindex]:focus-visible{outline:3px solid var(--ac);outline-offset:2px}
.launcher{position:fixed;right:16px;bottom:16px;z-index:2147483646;width:48px;height:48px;min-height:0;padding:0;display:flex;align-items:center;justify-content:center;border-radius:50%;background:var(--ac);color:var(--acfg);border-color:var(--ac);box-shadow:0 2px 10px #0004}
.badge{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#d92d20;color:#fff;font-size:11px;font-weight:700;line-height:18px;text-align:center;border:2px solid var(--bg);box-sizing:content-box}
.badge.dot{min-width:0;width:8px;height:8px;padding:0;background:#12805c}
.mode{display:flex;align-items:center;gap:6px;margin:0 8px 0 auto;font-weight:400;font-size:13px}
.mode[hidden]{display:none}
.mk{position:fixed;inset:0;z-index:2147483645;pointer-events:none}
.mk button{position:fixed;pointer-events:auto;width:24px;height:24px;min-height:0;padding:0;display:flex;align-items:center;justify-content:center;border-radius:50%;background:#e8590c;color:#fff;border:2px solid #fff;box-shadow:0 1px 4px #0006}
.panel{position:fixed;right:16px;bottom:72px;z-index:2147483647;width:380px;max-width:calc(100vw - 32px);max-height:min(640px,calc(100vh - 96px));overflow:auto;background:var(--bg);border:1px solid var(--bd);border-radius:12px;box-shadow:0 8px 30px #0005;padding:12px}
.credit{margin:8px 0 0;text-align:right;font-size:11px}.credit a{color:var(--mut)}
.panel[hidden],.launcher[hidden]{display:none}
.head{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.head h2{margin:0;font-size:16px}
.tabs{display:flex;gap:4px;margin-bottom:12px}
.tabs button{flex:1 1 0;min-width:0;padding:4px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tabs button[aria-selected=true]{background:var(--soft);font-weight:600;border-color:var(--ac)}
label{display:block;margin:8px 0 2px;font-weight:600}
textarea,input[type=email]{width:100%;padding:6px 8px;border:1px solid var(--bd);border-radius:6px;background:var(--bg)}
textarea{min-height:90px;resize:vertical}
fieldset{border:0;margin:0;padding:0}
legend{font-weight:600;padding:0}
.radio{display:inline-flex;align-items:center;gap:6px;margin:4px 12px 4px 0;font-weight:400}
.sum{margin:8px 0;padding:8px;background:var(--soft);border-radius:8px}
.sum p{margin:0 0 4px;font-weight:600}
.sum div{display:flex;justify-content:space-between;gap:8px;align-items:flex-start;margin:4px 0;word-break:break-word}
.sum small{display:block;color:var(--mut);font-family:ui-monospace,monospace}
.err{color:var(--bad);margin:8px 0}
.row{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
.mut{color:var(--mut);margin:6px 0}
.notes{list-style:none;margin:0;padding:0}
.note{border:1px solid var(--bd);border-radius:8px;padding:8px;margin:8px 0}
.note.done .txt{text-decoration:line-through;color:var(--mut)}
.txt{white-space:pre-wrap;word-break:break-word;margin:6px 0}
.meta{color:var(--mut);font-size:12px}
.warn{color:var(--bad);font-weight:600}
.acts{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.acts label{display:inline-flex;gap:4px;align-items:center;margin:0;font-weight:400}
.hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.outline{position:fixed;z-index:2147483645;pointer-events:none;border:2px solid var(--ac);background:#1a56db22;outline:2px solid #fff8}
.outline[hidden]{display:none}
.bar{position:fixed;left:16px;right:16px;margin:0 auto;width:max-content;bottom:16px;z-index:2147483647;max-width:calc(100vw - 32px);display:flex;gap:12px;align-items:center;padding:8px 12px;background:var(--bg);border:1px solid var(--bd);border-radius:10px;box-shadow:0 4px 20px #0006}
@media(max-width:480px){.panel{right:8px;left:8px;width:auto;max-width:none;bottom:68px}}
`;
