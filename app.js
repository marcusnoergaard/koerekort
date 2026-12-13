(async function () {
  const $ = (id) => document.getElementById(id);
  const kr = (n) => n.toLocaleString("da-DK") + " kr.";
  const norm = (s) => s.toLowerCase().normalize("NFKD");
  const PAGE = 60;

  const res = await fetch("koreskoler.json");
  const data = await res.json();
  const all = data.koreskoler;
  for (const s of all) if (!s.region) s.region = "Ukendt";
  const priced = all.filter((s) => s.pris != null);
  const extra = data.provegebyr + data.forstehjaelp + data.laegeattest;

  const regions = [...new Set(all.map((s) => s.region))].sort((a, b) => a.localeCompare(b, "da"));
  const cities = [...new Set(all.map((s) => s.by))].sort((a, b) => a.localeCompare(b, "da"));
  const byCity = {}, pricedCity = {};
  for (const s of all) (byCity[s.by] ||= []).push(s);
  for (const s of priced) (pricedCity[s.by] ||= []).push(s);
  const cityMin = Object.fromEntries(Object.entries(pricedCity).map(([c, l]) => [c, Math.min(...l.map((s) => s.pris))]));
  const minP = Math.min(...priced.map((s) => s.pris));
  const maxP = Math.max(...priced.map((s) => s.pris));

  // Header
  $("antal").textContent = all.length.toLocaleString("da-DK");
  $("antalPris").textContent = priced.length.toLocaleString("da-DK");
  $("upd").textContent = new Date(data.opdateret).toLocaleDateString("da-DK", { day: "numeric", month: "long", year: "numeric" });
  $("fee1").textContent = kr(data.provegebyr);
  $("fee2").textContent = kr(data.forstehjaelp);
  $("fee3").textContent = kr(data.laegeattest);
  const sorted = priced.map((s) => s.pris).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const avg = Math.round(sorted.reduce((a, b) => a + b, 0) / sorted.length);
  const cheapest = priced.find((s) => s.pris === minP);
  const cityAvgs = Object.entries(pricedCity).filter(([, l]) => l.length >= 3)
    .map(([c, l]) => [c, Math.round(l.reduce((a, s) => a + s.pris, 0) / l.length)]);
  const cheapCity = cityAvgs.slice().sort((a, b) => a[1] - b[1])[0];
  $("stats").innerHTML = [
    ["Billigste lovpakke", kr(minP), cheapest.navn + ", " + cheapest.by],
    ["Gennemsnit", kr(avg), "Median " + kr(median)],
    ["Dyreste lovpakke", kr(maxP), ""],
    ["Billigste by i snit", cheapCity[0], kr(cheapCity[1])],
  ].map(([l, v, s]) => `<div class="stat"><span>${l}</span><b></b><small></small></div>`).join("");
  [...$("stats").children].forEach((el, i) => {
    const v = [[kr(minP), cheapest.navn + ", " + cheapest.by], [kr(avg), "Median " + kr(median)], [kr(maxP), " "], [cheapCity[0], kr(cheapCity[1])]][i];
    el.querySelector("b").textContent = v[0]; el.querySelector("small").textContent = v[1];
  });

  // Selects
  for (const r of regions) $("region").add(new Option(r, r));
  const fillCities = () => {
    const r = $("region").value, cur = $("by").value;
    $("by").length = 1;
    for (const c of cities) if (!r || byCity[c][0].region === r) $("by").add(new Option(`${c} (${byCity[c].length})`, c));
    $("by").value = [...$("by").options].some((o) => o.value === cur) ? cur : "";
  };
  fillCities();
  $("max").min = Math.floor(minP / 100) * 100;
  $("max").max = Math.ceil(maxP / 100) * 100;

  // State <-> URL
  const p = new URLSearchParams(location.search);
  $("q").value = p.get("q") || "";
  $("region").value = p.get("region") || "";
  fillCities();
  $("by").value = p.get("by") || "";
  $("sort").value = p.get("sort") || "pris";
  $("max").value = p.get("max") || $("max").max;
  $("total").checked = p.get("total") === "1";
  $("egen").checked = p.get("egen") === "1";
  $("medpris").checked = p.get("alle") !== "1";

  const tpl = $("tpl").content;
  let shown = PAGE, current = [];

  function card(s, total) {
    const li = tpl.cloneNode(true).firstElementChild;
    const has = s.pris != null;
    const best = has && s.pris === cityMin[s.by] && pricedCity[s.by].length > 1;
    if (best) li.classList.add("best");
    if (!has) li.classList.add("nopris");
    li.querySelector(".c-name").textContent = s.navn;
    li.querySelector(".c-addr").textContent = [s.adresse, [s.postnr && /^\d{4}$/.test(s.postnr) ? s.postnr : "", s.by].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    const meta = li.querySelector(".c-meta");
    const tag = (t, c) => { const e = document.createElement("span"); e.className = "tag " + (c || ""); e.textContent = t; meta.append(e); };
    if (best) tag("Billigst i " + s.by, "cheap");
    tag(s.region);
    if (s.egen) tag("Pris fra egen hjemmeside", "own");
    if (!has && s.tlf) tag("Tlf. " + s.tlf);
    const a = document.createElement("a");
    a.href = s.egen ? s.kildeUrl : "https://www.google.com/search?q=" + encodeURIComponent(s.navn + " " + s.by + " køreskole");
    a.target = "_blank"; a.rel = "noopener";
    a.textContent = s.egen ? "Se prisen hos skolen ↗" : "Find skolens hjemmeside ↗";
    meta.append(a);
    const strong = li.querySelector(".c-price strong");
    if (has) {
      strong.textContent = kr(total ? s.pris + extra : s.pris);
      li.querySelector(".c-sub").textContent = total ? "lovpakke + gebyrer, ca." : "lovpakke";
      const bar = document.createElement("div");
      bar.className = "bar";
      const i = document.createElement("i");
      i.style.width = Math.round(((s.pris - minP) / (maxP - minP)) * 90 + 10) + "%";
      bar.append(i);
      li.querySelector(".c-price").append(bar);
    } else {
      strong.textContent = "Pris ukendt";
      li.querySelector(".c-sub").textContent = "spørg skolen";
    }
    return li;
  }

  function drawList() {
    const ol = $("list");
    ol.replaceChildren();
    if (!current.length) {
      ol.innerHTML = '<li class="empty">Ingen køreskoler matcher dine filtre. Prøv at hæve maks-prisen eller nulstille.</li>';
    }
    const total = $("total").checked;
    for (const s of current.slice(0, shown)) ol.append(card(s, total));
    const more = $("more");
    more.hidden = current.length <= shown;
    more.textContent = `Vis flere (${(current.length - shown).toLocaleString("da-DK")} tilbage)`;
  }

  function render() {
    const q = norm($("q").value.trim());
    const region = $("region").value, by = $("by").value, max = +$("max").value;
    const egen = $("egen").checked, sort = $("sort").value, medpris = $("medpris").checked;
    $("maxOut").textContent = kr(max);

    let list = all.filter((s) =>
      (!region || s.region === region) && (!by || s.by === by) &&
      (s.pris == null ? !medpris && !egen : s.pris <= max) && (!egen || s.egen) &&
      (!q || norm(`${s.navn} ${s.adresse} ${s.by} ${s.postnr}`).includes(q)));
    const dir = sort.startsWith("-") ? -1 : 1, key = sort.replace("-", "");
    const pr = (a, b) => (a.pris == null) - (b.pris == null) || dir * ((a.pris || 0) - (b.pris || 0));
    list.sort((a, b) => key === "pris" ? pr(a, b) || a.navn.localeCompare(b.navn, "da")
      : key === "by" ? a.by.localeCompare(b.by, "da") || pr(a, b)
      : a.navn.localeCompare(b.navn, "da"));

    const nP = list.filter((s) => s.pris != null).length;
    $("count").textContent = (list.length === 1 ? "1 køreskole" : `${list.length.toLocaleString("da-DK")} køreskoler`) +
      (medpris ? "" : ` · ${nP.toLocaleString("da-DK")} med pris`);
    current = list; shown = PAGE; drawList();

    // City sidebar
    const ul = $("cities");
    ul.replaceChildren();
    cityAvgs.slice().sort((a, b) => a[0].localeCompare(b[0], "da"))
      .filter(([c]) => !region || byCity[c][0].region === region)
      .forEach(([c, v]) => {
        const li = document.createElement("li");
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("aria-pressed", by === c);
        const n = pricedCity[c].length;
        b.innerHTML = `<span></span><b></b><small></small>`;
        b.children[0].textContent = c;
        b.children[1].textContent = kr(v);
        b.children[2].textContent = `${n} med pris af ${byCity[c].length} · billigst ${kr(cityMin[c])}`;
        b.onclick = () => { $("by").value = by === c ? "" : c; update(); };
        li.append(b); ul.append(li);
      });

    const np = new URLSearchParams();
    if (q) np.set("q", $("q").value.trim());
    if (region) np.set("region", region);
    if (by) np.set("by", by);
    if (sort !== "pris") np.set("sort", sort);
    if (max < +$("max").max) np.set("max", max);
    if ($("total").checked) np.set("total", 1);
    if (egen) np.set("egen", 1);
    if (!medpris) np.set("alle", 1);
    history.replaceState(null, "", np.toString() ? "?" + np : location.pathname);
  }
  const update = () => render();

  $("more").addEventListener("click", () => { shown += PAGE * 2; drawList(); });
  $("region").addEventListener("change", () => { fillCities(); update(); });
  for (const id of ["q", "max"]) $(id).addEventListener("input", update);
  for (const id of ["by", "sort", "total", "egen", "medpris"]) $(id).addEventListener("change", update);
  $("reset").addEventListener("click", () => {
    $("q").value = ""; $("region").value = ""; fillCities(); $("by").value = "";
    $("sort").value = "pris"; $("max").value = $("max").max; $("total").checked = false; $("egen").checked = false; $("medpris").checked = true;
    update();
  });
  render();
})();
