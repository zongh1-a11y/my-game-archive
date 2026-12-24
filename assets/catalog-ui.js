(() => {
  "use strict";
  const catalog = Array.isArray(window.GAME_CATALOG) ? window.GAME_CATALOG : [];
  const norm = x => String(x||"").normalize("NFKC").toLowerCase().replace(/[\s:：·™®'’\-]/g,"");
  function officialUrl(raw) {
    try {
      const u = new URL(raw);
      if (u.protocol !== "https:" || u.username || u.password || u.port) return "";
      if (!["www.nintendo.com","nintendo.com","store.steampowered.com"].includes(u.hostname)) return "";
      u.search = ""; u.hash = "";
      return u.href.replace(/\/$/,"");
    } catch { return ""; }
  }
  function lookup(name,url) {
    const link=officialUrl(url);
    if(link) {
      const found=catalog.find(g=>officialUrl(g.url)===link);
      if(found) return found;
      const steam = link.match(/^https:\/\/store\.steampowered\.com\/app\/(\d+)(?:\/|$)/);
      if(steam) return {url:link,provider:"Steam",cover:"https://cdn.akamai.steamstatic.com/steam/apps/"+steam[1]+"/header.jpg",officialTitle:"",checked:"",note:"Steam 官方 CDN 图像；详细资料待刷新"};
      return {url:link,provider:"Nintendo",note:"新链接待后台刷新官方资料"};
    }
    return catalog.find(g=>[g.name,...(g.aliases||[])].some(t=>norm(t)===norm(name)))||null;
  }
  function apply(card, data) {
    const cover=card.querySelector(".queue-cover"), body=card.querySelector(".queue-card-body");
    if(!cover||!body)return;
    cover.querySelector(".official-art")?.remove(); cover.classList.remove("has-official-art");
    body.querySelector(".official-meta")?.remove();
    const meta=lookup(data.name,data.officialUrl);
    if(!meta)return;
    if(meta.cover) {
      const img=document.createElement("img");img.className="official-art";img.alt=data.name+" · 官方宣传图";img.loading="lazy";img.decoding="async";img.referrerPolicy="no-referrer";
      img.addEventListener("load",()=>cover.classList.add("has-official-art"),{once:true});
      img.addEventListener("error",()=>{img.remove();cover.classList.remove("has-official-art")},{once:true});
      img.src=meta.cover;cover.prepend(img);
    }
    const line=document.createElement("div");line.className="official-meta";
    const a=document.createElement("a");a.href=meta.url;a.textContent=meta.provider+" 官方资料 ↗";a.target="_blank";a.rel="noopener noreferrer";line.append(a);
    if(meta.publisher){const v=document.createElement("span");v.textContent=meta.publisher;line.append(v)}
    if(meta.release){const v=document.createElement("span");v.textContent="发行："+meta.release;line.append(v)}
    if(meta.note){const n=document.createElement("small");n.textContent=meta.note;line.append(n)}
    body.append(line);
  }
  function addDetailSource() {
    const slug=location.pathname.split("/").pop().replace(/\.html$/,"");
    const meta=lookup(slug);if(!meta)return;
    const info=document.querySelector(".hero-info");if(!info)return;
    const a=document.createElement("a");a.className="official-detail-link";a.href=meta.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent="查看 "+meta.provider+" 官方资料 ↗";
    info.querySelector(".game-facts")?.insertAdjacentElement("afterend",a);
    if(slug==="splatoon-raiders"&&meta.cover){const img=document.querySelector(".hero-cover img");if(img)img.src=meta.cover}
  }
  function home() {
    const card=document.querySelector('a[href="games/splatoon-raiders.html"] .cover-wrap img');
    const m=lookup("splatoon-raiders");if(card&&m?.cover)card.src=m.cover;
  }
  window.ArchiveCatalog={lookup,officialUrl,apply,catalog};
  const init=()=>{addDetailSource();home()};
  document.readyState==="loading"?document.addEventListener("DOMContentLoaded",init):init();
})();
