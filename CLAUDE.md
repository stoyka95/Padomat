@AGENTS.md

## Claude Code

- Před větší změnou pipeline nebo rozhraní použij plan mode a navrhni plán, teprve pak implementuj.
- Nová funkce úložiště: nejdřív rozhraní `NameStore` a kontraktní test, potom implementace (paměť, SQLite, Postgres).
- Evaluační smyčka (jen pokud je k dispozici soukromá sada): spusť `npm run eval:tuning`, projdi selhání, oprav obecným pravidlem, spusť znovu. Zastav, když se přesnost přestane zlepšovat, a shrň zbylé případy.
- Nikdy nečti obsah `holdout`. Smíš jen spustit `npm run eval:holdout` a uvést souhrnná čísla.
- Migrace pro Postgres/Supabase vytvářej jako soubory. Neaplikuj je na produkční projekt bez potvrzení.
- Před commitem zkontroluj diff na reálná jména, tajemství a interní názvy (repozitář je veřejný).
- Kontext drž malý: nečti celé velké soubory a slovníky, hledej přes grep.
