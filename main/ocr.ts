// Đọc chữ trên màn hình bằng bộ OCR có sẵn của Windows, qua một tiến trình
// PowerShell chạy nền nên không cần thêm thư viện và không làm khựng overlay.
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface } from "node:readline";
import type { Rectangle } from "electron";
import type { ScreenWord } from "../shared/bridge";

/** Mỗi dòng vào là "x y w h", trả về mỗi dòng chữ một hàng rồi chốt bằng dấu chấm. */
const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -Namespace Loupe -Name Dpi -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);'
$aware = $false
try { $aware = [Loupe.Dpi]::SetProcessDpiAwarenessContext([IntPtr]-4) } catch {}
if (!$aware) { [void][Loupe.Dpi]::SetProcessDPIAware() }
Add-Type -AssemblyName System.Drawing, System.Runtime.WindowsRuntime
[void][Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
[void][Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics, ContentType = WindowsRuntime]
[void][Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new('en-US'))
if (!$engine) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
if (!$engine) { exit 3 }
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation${"`"}1'
})[0].MakeGenericMethod([Windows.Media.Ocr.OcrResult])
$tab = [string][char]9
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $x, $y, $w, $h = [int[]]$line.Split(' ')
  $bmp = $null; $soft = $null
  try {
    $bmp = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format32bppRgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.CopyFromScreen($x, $y, 0, 0, $bmp.Size)
    $g.Dispose()
    $data = $bmp.LockBits((New-Object System.Drawing.Rectangle 0, 0, $w, $h), 'ReadOnly', $bmp.PixelFormat)
    $bytes = New-Object byte[] ($data.Stride * $h)
    [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)
    $bmp.UnlockBits($data)
    $buffer = [System.Runtime.InteropServices.WindowsRuntime.WindowsRuntimeBufferExtensions]::AsBuffer($bytes)
    $soft = [Windows.Graphics.Imaging.SoftwareBitmap]::CreateCopyFromBuffer($buffer, 'Bgra8', $w, $h, 'Ignore')
    $task = $asTask.Invoke($null, @($engine.RecognizeAsync($soft)))
    $task.Wait()
    foreach ($l in $task.Result.Lines) {
      $out = foreach ($word in $l.Words) {
        $r = $word.BoundingRect
        $word.Text; [int]($r.X + $x); [int]($r.Y + $y); [int]$r.Width; [int]$r.Height
      }
      [Console]::Out.WriteLine($out -join $tab)
    }
  } catch {
  } finally {
    if ($soft) { $soft.Dispose() }
    if ($bmp) { $bmp.Dispose() }
  }
  [Console]::Out.WriteLine('.')
}
`;

/** Lần đầu mất khoảng 2 giây để khởi động, lâu hơn hẳn thế này là đã treo. */
const STUCK = 15_000;

export class ScreenReader {
  private proc?: ChildProcessWithoutNullStreams;
  private lines: ScreenWord[][] = [];
  private done?: (lines: ScreenWord[][]) => void;
  private starts = 0;
  private timer?: ReturnType<typeof setTimeout>;

  /** Tọa độ vào và ra đều là pixel thật của màn hình. Mỗi lúc chỉ đọc một vùng. */
  read(area: Rectangle): Promise<ScreenWord[][]> {
    const proc = (this.proc ??= this.start());
    if (!proc || this.done) return Promise.resolve([]);
    return new Promise((resolve) => {
      this.done = resolve;
      this.timer = setTimeout(() => {
        proc.kill();
        this.gone(proc);
      }, STUCK);
      proc.stdin.write(`${area.x} ${area.y} ${area.width} ${area.height}\n`);
    });
  }

  stop() {
    this.proc?.kill();
    this.gone(this.proc);
    this.starts = 0;
  }

  private start() {
    if (process.platform !== "win32" || this.starts >= 3) return;
    this.starts++;
    const proc = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", SCRIPT], { windowsHide: true });
    createInterface({ input: proc.stdout }).on("line", (line) => {
      if (proc !== this.proc) return;
      if (line !== ".") return void this.lines.push(parseWords(line));
      this.starts = 0;
      this.finish(this.lines);
    });
    proc.stderr.resume();
    proc.stdin.on("error", () => {});
    proc.on("error", () => this.gone(proc));
    proc.on("exit", () => this.gone(proc));
    return proc;
  }

  private gone(proc?: ChildProcessWithoutNullStreams) {
    if (proc !== this.proc) return;
    this.proc = undefined;
    this.finish([]);
  }

  private finish(lines: ScreenWord[][]) {
    clearTimeout(this.timer);
    const done = this.done;
    this.done = undefined;
    this.lines = [];
    done?.(lines);
  }
}

export function parseWords(line: string): ScreenWord[] {
  const cells = line.split("\t");
  const words: ScreenWord[] = [];
  for (let i = 0; i + 4 < cells.length; i += 5) {
    const [x, y, w, h] = cells.slice(i + 1, i + 5).map(Number);
    words.push({ text: cells[i], x, y, w, h });
  }
  return words;
}
