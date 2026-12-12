# Hvad koster et kørekort?

Statisk side, der sammenligner lovpakkepriser (kørekort kategori B) hos danske køreskoler. Filtrér på by, region, maks-pris og kilde, og sortér efter pris, navn eller by.

## Filer
- `index.html`, `style.css`, `app.js`: selve siden (ingen build-step)
- `koreskoler.json`: alle køreskoler og priser

## Opdatér eller tilføj en køreskole
Ret `koreskoler.json` direkte på GitHub. Hver skole ser sådan ud:

```json
{"navn": "Eksempel Køreskole", "by": "Aarhus", "adresse": "Gade 1", "pris": 14995,
 "kilde": "Køreskolens hjemmeside", "kildeUrl": "https://…", "egen": true,
 "region": "Midtjylland", "postnr": "8000-8270", "id": "aarhus-eksempel-koereskole"}
```

Vercel deployer automatisk ved hvert commit til `main`.

## Deploy
Vercel → Add New → Project → importér `koerekort` → Framework Preset: **Other** → Deploy.
