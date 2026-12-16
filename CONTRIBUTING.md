# Přispívání do projektu Pádomat

Děkujeme za zájem o\u00a0vylepšení Pádomatu. Před odesláním pull requestu prosím zkontrolujte následující pravidla.

## Hygiena veřejného repozitáře

- **Žádná reálná jména** ze zákaznických databází ani CRM v\u00a0kódu, testech ani commitech.
- **Žádná data konkurenčních služeb.** Nepřidávejte do slovníku ani testů výstupy z\u00a0jiných skloňovacích služeb.
- **Čisté licence.** Nepoužívejte jazykové modely MorphoDiTa ani MorfFlex (CC BY-NC-SA).
- **Ověřené tvary.** Každý nový záznam ve slovníku (`data/names/*.jsonl`) musí mít ověřené tvary všech 7 pádů rodilým mluvčím.

## Přidání tvarů do seed slovníku

Záznamy v\u00a0`data/names/` jsou ve formátu JSONL (jeden JSON objekt na řádek):

```json
{"tokenNorm":"dvořák","kind":"last","gender":"m","forms":{"1":"Dvořák","2":"Dvořáka","3":"Dvořákovi","4":"Dvořáka","5":"Dvořáku","6":"Dvořákovi","7":"Dvořákem"},"source":"seed","confidence":1,"status":"verified"}
```

Před odesláním PR spusťte validaci:

```bash
npm run data:check
npm test
npm run lint
npm run typecheck
```
