# PosterHouse

App web estática para buscar películas en TMDb, ver sus posters y descargarlos.

## Qué necesitás

- Una API key v3 de TMDb
- Un servidor web local simple

## Cómo usarla

1. Abrí [index.html](/c:/Users/pc/.openclaw/workspace/movie-poster-browser/index.html) con un servidor local.
2. Pegá tu API key de TMDb.
3. Buscá una película o cambiá a modo colección.
4. Hacé click en una película para ver posters.
5. Hacé click en un poster para ampliarlo o en `Descargar` para bajarlo.

## Servirla localmente

Con Node:

```powershell
cd C:\Users\pc\.openclaw\workspace\movie-poster-browser
node --run serve
```

Si ese comando no está disponible en tu entorno, también podés usar:

```powershell
cd C:\Users\pc\.openclaw\workspace\movie-poster-browser
python -m http.server 8000
```

Luego abrí `http://localhost:8000`.

## Notas

- La API key se guarda solo en `localStorage` del navegador.
- La descarga usa la imagen `original` de TMDb.
- El endpoint de colecciones solo sirve si ya conocés el `collection_id`.
