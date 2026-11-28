const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

export function configurePage(origin, config) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Reviews &amp; Comments for Stremio</title>
<style>
:root{--bg:#fff;--fg:#1a1a1a;--mut:#666;--line:#ddd;--acc:#5b3fd1;--in:#f6f6f8}
@media (prefers-color-scheme:dark){:root{--bg:#141418;--fg:#eee;--mut:#9a9aa5;--line:#2c2c34;--acc:#9d86ff;--in:#1d1d24}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif}
main{max-width:560px;margin:0 auto;padding:32px 16px}h1{font-size:1.4rem;margin:0 0 4px}p{color:var(--mut);margin:.3rem 0 1rem}
label{display:block;font-weight:600;margin:18px 0 4px}small{display:block;color:var(--mut);font-weight:400}
input[type=text],input[type=number]{width:100%;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--in);color:var(--fg);font:inherit}
.row{display:flex;gap:8px;align-items:center}.row input[type=checkbox]{width:18px;height:18px}
a{color:var(--acc)}.btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:22px}
.btn{padding:10px 16px;border-radius:8px;border:1px solid var(--acc);background:var(--acc);color:#fff;text-decoration:none;font:inherit;cursor:pointer}
.btn.alt{background:none;color:var(--acc)}code{display:block;word-break:break-all;background:var(--in);padding:10px;border-radius:8px;margin-top:14px;font-size:.85rem}
</style></head><body><main>
<h1>Reviews &amp; Comments</h1>
<p>Letterboxd reviews on movies, Trakt comments on series, shown in Stremio's stream list. Everything below is optional.</p>
<label for="trakt">Your Trakt client ID <small>Leave empty to use this server's. Get your own free at <a href="https://trakt.tv/oauth/applications" target="_blank" rel="noopener">trakt.tv/oauth/applications</a> (redirect URI <b>urn:ietf:wg:oauth:2.0:oob</b>). It's an app ID, not a password, but it will be visible in your addon URL.</small></label>
<input id="trakt" type="text" autocomplete="off" spellcheck="false" value="${esc(config.trakt || '')}">
<label for="max">Rows per title <small>1 to 15 (Letterboxd offers about 12)</small></label>
<input id="max" type="number" min="1" max="15" value="${config.max}">
<label class="row"><input id="spoilers" type="checkbox" ${config.spoilers === 'hide' ? 'checked' : ''}> Hide spoiler-flagged reviews</label>
<div class="btns"><a id="install" class="btn" href="#">Install in Stremio</a><button id="copy" class="btn alt" type="button">Copy URL</button><a id="web" class="btn alt" href="#" target="_blank" rel="noopener">Install in Stremio Web</a></div>
<code id="url"></code>
<script>
const origin=${JSON.stringify(origin)};
const $=i=>document.getElementById(i);
function build(){
  const cfg={};
  const t=$('trakt').value.trim(); if(t)cfg.trakt=t;
  const m=parseInt($('max').value,10); if(m&&m!==12)cfg.max=Math.min(15,Math.max(1,m));
  if(!$('spoilers').checked)cfg.spoilers='show';
  const b64=btoa(unescape(encodeURIComponent(JSON.stringify(cfg)))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');
  const url=Object.keys(cfg).length?origin+'/'+b64+'/manifest.json':origin+'/manifest.json';
  $('url').textContent=url;
  $('install').href=url.replace(/^https?:/,'stremio:');
  $('web').href='https://web.stremio.com/#/addons?addon='+encodeURIComponent(url);
  return url;
}
['trakt','max','spoilers'].forEach(i=>$(i).addEventListener('input',build));
$('copy').addEventListener('click',()=>{navigator.clipboard.writeText(build());$('copy').textContent='Copied'});
build();
</script></main></body></html>`
}
