# Privater Fork

Privater Fork von [damianeickhoff/HaCasa](https://github.com/damianeickhoff/HaCasa) (MIT-Lizenz, siehe LICENSE) zur Anpassung an die eigene Home-Assistant-Instanz.

- Gespiegelt am 18.11.2026 aus Upstream `main` (3.1.0), plus `dev` und `legacy`.
- Upstream-Remote: `git remote add upstream https://github.com/damianeickhoff/HaCasa.git`
- Updates holen: `git fetch upstream && git merge upstream/main`

## Updates ohne `?v=`

Seit 28.11.2026 prüft das Panel selbst, ob HACS eine neue Version installiert hat (beim Start, beim Zurückkehren in die App und stündlich). Die erste Zeile von `hacasa-nova.js` enthält dafür einen Build-Hash (`build.mjs`, `src/autoupdate.js`). Ist er neu, lädt das Panel die Datei frisch und die Seite einmal neu. `?v=` in der `configuration.yaml` muss danach nicht mehr hochgezählt werden.
