# Anruf-Assistent: Setup-Anleitung

Ziel: Du rufst eine Telefonnummer an, sagst was auf der Website geändert werden
soll (z. B. "ändere den Hero-Text auf der Startseite auf ..."), und die
Änderung wird automatisch committed und über Vercel live geschaltet.

## Wie es funktioniert

```
Du (Anruf) → Vapi (Telefonie + Sprache) → /api/apply-change (dieses Repo, auf Vercel)
    → Claude generiert neuen Dateiinhalt → GitHub Commit auf main → Vercel deployed automatisch
```

Bearbeitbar sind aktuell: `index.html`, `about.html`, `contact.html`,
`quality.html`, `style.css`, `script.js`. Alle anderen Pfade werden von der
Funktion ignoriert (Schutz gegen versehentliches Ändern von z. B. `api/`).

Änderungen gehen **direkt auf `main`** und sind sofort live – ohne
Review-Schritt. Wenn du das später sicherer haben willst (erst Pull Request,
du bestätigst per App/Anruf), sag Bescheid, das bauen wir nachträglich um.

## 1. GitHub Token erstellen

1. GitHub → Settings → Developer settings → Personal access tokens →
   Fine-grained tokens → "Generate new token"
2. Repository access: nur `Mukim88/heisshunger.diplomarbeit`
3. Permissions: **Contents: Read and write**
4. Token kopieren (wird nur einmal angezeigt)

## 2. Anthropic API Key

1. https://console.anthropic.com → API Keys → neuen Key erstellen
2. Kopieren

## 3. Env-Variablen in Vercel setzen

Im Vercel-Projekt → Settings → Environment Variables:

| Name | Wert |
|---|---|
| `ANTHROPIC_API_KEY` | dein Anthropic-Key |
| `GITHUB_TOKEN` | dein GitHub-Token aus Schritt 1 |
| `GITHUB_OWNER` | `Mukim88` |
| `GITHUB_REPO` | `heisshunger.diplomarbeit` |
| `GITHUB_BRANCH` | `main` |
| `VAPI_WEBHOOK_SECRET` | ein selbst ausgedachtes langes Zufalls-Passwort |

Danach neu deployen, damit die Variablen greifen.

## 4. Vapi Account + Assistent einrichten

1. Auf https://vapi.ai registrieren, Telefonnummer im Dashboard mieten
   (Ländervorwahl AT ist meist verfügbar; sonst DE/US als Start nehmen)
2. Neuen Assistant anlegen, als Modell Claude wählen (Anthropic ist bei Vapi
   als LLM-Provider hinterlegbar), Sprache Deutsch
3. System-Prompt etwa: *"Du bist der persönliche Assistent des
   Geschäftsführers von HEISSHUNGER. Wenn er eine Änderung an der Website
   ansagt, rufe das Tool apply_website_change mit der Anweisung im Klartext
   auf und lies ihm danach das Ergebnis vor."*
4. Unter "Tools" ein Custom Tool anlegen:
   - Name: `apply_website_change`
   - Parameter: `instruction` (string, required) – "Was soll auf der Website
     geändert werden, in eigenen Worten"
   - Server URL: `https://<deine-vercel-domain>/api/apply-change`
   - Custom Header: `x-webhook-secret: <dein VAPI_WEBHOOK_SECRET aus Schritt 3>`
5. Assistant der Telefonnummer zuweisen

## 5. Testen ohne Anruf

```bash
curl -X POST https://<deine-vercel-domain>/api/apply-change \
  -H "Content-Type: application/json" \
  -H "x-webhook-secret: <dein VAPI_WEBHOOK_SECRET>" \
  -d '{"instruction": "Ändere den Text im Hero-Bereich der Startseite auf: Frisch. Saftig. Heisshunger."}'
```

Erwartete Antwort: `{"results":[{"toolCallId":"manual-test","result":"..."}]}`
und ein neuer Commit im Repo.

## 6. Dann wirklich anrufen

Vapi-Nummer anrufen, Änderung ansagen, warten bis der Assistent bestätigt.
Vercel deployed automatisch innerhalb von ca. 30–60 Sekunden nach dem Commit.

## Kosten (grobe Richtwerte)

- Vapi: Telefonie + Spracherkennung + Sprachausgabe, ca. 0,10–0,20 €/Minute
- Claude-Aufruf pro Änderung: wenige Cent (abhängig von Seitengröße)
- GitHub/Vercel: bei diesem Umfang im kostenlosen Kontingent

## Bekannte Grenzen (v1, bewusst einfach gehalten)

- Kein Review-Schritt – jede Anweisung geht direkt live
- Nur Text-/Struktur-Änderungen an den 6 gelisteten Dateien, keine neuen
  Bilder oder neuen Seiten
- Ein Anruf kann pro Werkzeugaufruf eine Änderung anstoßen (mehrere
  Anweisungen im selben Gespräch funktionieren, weil der Assistent das Tool
  mehrfach aufrufen kann)
