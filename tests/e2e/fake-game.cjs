// Cửa sổ đóng vai game: có tiêu đề đúng, và Ctrl + C thì chép text món đồ.
const { app, BrowserWindow, clipboard, ipcMain } = require("electron");
const fs = require("node:fs");
const [, , itemFile] = process.argv.filter((a) => !a.startsWith("--"));
app.setPath("userData", process.env.GAME_HOME);
app.whenReady().then(() => {
  const w = new BrowserWindow({
    width: 1920, height: 1080, x: 0, y: 0, frame: false, title: "Path of Exile 2",
  });
  w.loadURL("data:text/html,<title>Path of Exile 2</title><body style='margin:0;background:radial-gradient(ellipse at 30% 40%,%234a3a2a,%231c1510 60%,%230d0a08)'><p style='position:absolute;right:60px;top:380px;width:520px;height:300px;border:2px solid %236b4f2a'></p>");
  w.webContents.on("before-input-event", (_, i) => {
    fs.appendFileSync(process.env.GAME_LOG, `${i.type} ${i.code} ctrl=${i.control} alt=${i.alt}\n`);
    if (i.type === "keyDown" && i.code === "KeyV") fs.appendFileSync(process.env.GAME_LOG, `paste ${clipboard.readText()}\n`);
    if (i.type === "keyDown" && i.code === "KeyC")
      setTimeout(() => clipboard.writeText(fs.readFileSync(itemFile, "utf8")), 30);
  });
});
