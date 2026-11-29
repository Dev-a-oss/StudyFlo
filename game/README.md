# Games

| Game | Folder | What it is |
|------|--------|------------|
| **STARFALL: Outpost Zero** | `starfall/` | Original 3D sci-fi first-person shooter (three.js r187, bundled in `starfall/vendor/`). Hold an alien-moon relay for 10 waves against three alien types; recharging shields, 3 weapons, grenades, melee, 3 difficulties, endless mode. |
| **Neon Bay** | `index.html` | Original top-down open-world crime sandbox (single file, canvas 2D). |

## Running

Both are static files, so the Firebase hosting already in this repo serves them at `/game/` and `/game/starfall/`.

Locally, STARFALL uses ES modules, so it has to be served over HTTP (opening the file directly won't work):

```sh
cd game && python3 -m http.server 8000
# then open http://localhost:8000/starfall/
```
