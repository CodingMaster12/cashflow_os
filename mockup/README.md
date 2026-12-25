# Look and feel mockup

A working mockup for approving the visual direction before the real app is built. All numbers are sample data.

Serve this folder with any static server, for example:

    python3 -m http.server 8080 --directory mockup

- `stage.js` draws the water, the halftone dots and the 3D objects (plain WebGL2, no libraries).
- `app.js` runs the page, the draggable forecast and the Tune panel.
- `data.js` holds the sample business. `screens.js` and `sheet.js` draw the App and Style views.
- Add `?full` to the address to stop the automatic quality drop on slow computers.
