(async function () {
  const $ = (id) => document.getElementById(id);
  const kr = (n) => n.toLocaleString("da-DK") + " kr.";
  const norm = (s) => s.toLowerCase().normalize("NFKD");

  const res = await fetch("koreskoler.json");
  const data = await res.json();
  const all = data.koreskoler;
  const extra = data.provegebyr + data.forstehjaelp + data.laegeattest;

  const regions = [...new Set(all.map((s) => s.region))].sort((a, b) => a.localeCompare(b, "da"));
  const cities = [...new Set(all.map((s) => s.by))].sort((a, b) => a.localeCompare(b, "da"));
  const byCity = {};
  for (const s of all) (byCity[s.by] ||= []).push(s);
  const cityMin = Object.fromEntries(Object.entries(byCity).map(([c, l]) => [c, Math.min(...l.map((s) => s.pris))]));
  const minP = Math.min(...all.map((s) => s.pris));
  const maxP = Math.max(...all.map((s) => s.pris));

  // Header
  $("antal").textContent = all.length;
  $("antalByer").textContent = cities.length;
  $("upd").textContent = new Date(data.opdateret).toLocaleDateString("da-DK", { day: "numeric", month: "long", year: "numeric" });
  $("fee1").textContent = kr(data.provegebyr);
  $("fee2").textContent = kr(data.forstehjaelp);
  $("fee3").textContent = kr(data.laegeattest);
  const sorted = all.map((s) => s.pris).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const avg = Math.round(sorted.reduce((a, b) => a + b, 0) / sorted.length);
  const cheapest = all.find((s) => s.pris === minP);
  const cityAvgs = Object.entries(byCity).map(([c, l]) => [c, Math.round(l.reduce((a, s) => a + s.pris, 0) / l.length)]);
  const cheapCity = cityAvgs.sort((a, b) => a[1] - b[1])[0];
  $("stats").innerHTML = [
    ["Billigste lovpakke", kr(minP), cheapest.navn + ", " + cheapest.by],
    ["Gennemsnit", kr(avg), "Median " + kr(median)],
    ["Dyreste lovpakke", kr(maxP), ""],
    ["Billigste by i snit", cheapCity[0], kr(cheapCity[1])],
  ].map(([l, v, s]) => `<div class="stat"><span>${l}</span><b>${v}</b><small>${s || "&nbsp;"}</small></div>`).join("");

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

  const tpl = $("tpl").content;

  function render() {
    const q = norm($("q").value.trim());
    const region = $("region").value, by = $("by").value, max = +$("max").value;
    const total = $("total").checked, egen = $("egen").checked, sort = $("sort").value;
    $("maxOut").textContent = kr(max);

    let list = all.filter((s) =>
      (!region || s.region === region) && (!by || s.by === by) && s.pris <= max && (!egen || s.egen) &&
      (!q || norm(`${s.navn} ${s.adresse} ${s.by}`).includes(q)));
    const dir = sort.startsWith("-") ? -1 : 1, key = sort.replace("-", "");
    list.sort((a, b) => key === "pris" ? dir * (a.pris - b.pris) || a.navn.localeCompare(b.navn, "da")
      : key === "by" ? a.by.localeCompare(b.by, "da") || a.pris - b.pris
      : a.navn.localeCompare(b.navn, "da"));

    $("count").textContent = list.length === 1 ? "1 køreskole" : `${list.length} køreskoler`;
    const ol = $("list");
    ol.replaceChildren();
    if (!list.length) {
      ol.innerHTML = '<li class="empty">Ingen køreskoler matcher dine filtre. Prøv at hæve maks-prisen eller nulstille.</li>';
    }
    for (const s of list) {
      const li = tpl.cloneNode(true).firstElementChild;
      const best = s.pris === cityMin[s.by] && byCity[s.by].length > 1;
      if (best) li.classList.add("best");
      li.querySelector(".c-name").textContent = s.navn;
      li.querySelector(".c-addr").textContent = [s.adresse, s.by].filter(Boolean).join(", ");
      const meta = li.querySelector(".c-meta");
      const tag = (t, c) => { const e = document.createElement("span"); e.className = "tag " + (c || ""); e.textContent = t; meta.append(e); };
      if (best) tag("Billigst i " + s.by, "cheap");
      tag(s.region);
      if (s.egen) tag("Pris fra egen hjemmeside", "own");
      const a = document.createElement("a");
      a.href = s.egen ? s.kildeUrl : "https://www.google.com/search?q=" + encodeURIComponent(s.navn + " " + s.by + " køreskole");
      a.target = "_blank"; a.rel = "noopener";
      a.textContent = s.egen ? "Se prisen hos skolen ↗" : "Find skolens hjemmeside ↗";
      meta.append(a);
      const price = total ? s.pris + extra : s.pris;
      li.querySelector(".c-price strong").textContent = kr(price);
      li.querySelector(".c-sub").textContent = total ? "lovpakke + gebyrer, ca." : "lovpakke";
      const bar = document.createElement("div");
      bar.className = "bar";
      bar.innerHTML = `<i style="width:${Math.round(((s.pris - minP) / (maxP - minP)) * 90 + 10)}%"></i>`;
      li.querySelector(".c-price").append(bar);
      ol.append(li);
    }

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
        b.innerHTML = `<span>${c}</span><b>${kr(v)}</b><small>${byCity[c].length} ${byCity[c].length === 1 ? "skole" : "skoler"} · billigst ${kr(cityMin[c])}</small>`;
        b.onclick = () => { $("by").value = by === c ? "" : c; update(); };
        li.append(b); ul.append(li);
      });

    const np = new URLSearchParams();
    if (q) np.set("q", $("q").value.trim());
    if (region) np.set("region", region);
    if (by) np.set("by", by);
    if (sort !== "pris") np.set("sort", sort);
    if (max < +$("max").max) np.set("max", max);
    if (total) np.set("total", 1);
    if (egen) np.set("egen", 1);
    history.replaceState(null, "", np.toString() ? "?" + np : location.pathname);
  }
  const update = () => render();

  $("region").addEventListener("change", () => { fillCities(); update(); });
  for (const id of ["q", "max"]) $(id).addEventListener("input", update);
  for (const id of ["by", "sort", "total", "egen"]) $(id).addEventListener("change", update);
  $("reset").addEventListener("click", () => {
    $("q").value = ""; $("region").value = ""; fillCities(); $("by").value = "";
    $("sort").value = "pris"; $("max").value = $("max").max; $("total").checked = false; $("egen").checked = false;
    update();
  });
  render();
})();
