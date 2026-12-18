param(
  [int]$Port = 8788,
  [string]$BindHost = "127.0.0.1",
  [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = [System.IO.Path]::GetFullPath((Join-Path $ScriptDir ".."))
$SupportedExts = @(".glb", ".gpb", ".gltf", ".obj", ".stl", ".ply")

$MimeMap = @{
  ".html" = "text/html; charset=utf-8"
  ".htm"  = "text/html; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".mjs"  = "application/javascript; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".glb"  = "model/gltf-binary"
  ".gltf" = "model/gltf+json"
  ".bin"  = "application/octet-stream"
  ".gpb"  = "application/octet-stream"
  ".obj"  = "text/plain; charset=utf-8"
  ".stl"  = "application/octet-stream"
  ".ply"  = "application/octet-stream"
  ".txt"  = "text/plain; charset=utf-8"
  ".md"   = "text/markdown; charset=utf-8"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".svg"  = "image/svg+xml"
}

function Get-ModelsJson {
  $list = New-Object System.Collections.Generic.List[object]
  $files = Get-ChildItem -Path $RootDir -Recurse -File -ErrorAction SilentlyContinue | Where-Object {
    $full = $_.FullName
    (-not $full.StartsWith($ScriptDir + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)) -and
    (-not $_.Name.StartsWith(".")) -and
    ($SupportedExts -contains $_.Extension.ToLowerInvariant())
  } | Sort-Object { $_.FullName.ToLowerInvariant() }

  foreach ($f in $files) {
    $rel = $f.FullName.Substring($RootDir.Length).TrimStart('\', '/').Replace('\', '/')
    $mtime = [int][DateTimeOffset]::new($f.LastWriteTimeUtc).ToUnixTimeSeconds()
    $list.Add(@{
      name    = $f.Name
      relPath = $rel
      ext     = $f.Extension.ToLowerInvariant()
      size    = [int64]$f.Length
      mtime   = $mtime
    })
  }

  $payload = @{
    root   = [System.IO.Path]::GetFileName($RootDir)
    models = $list
  }
  return ($payload | ConvertTo-Json -Depth 4 -Compress)
}

function Open-ViewerApp([string]$Url) {
  $candidates = @(
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "${env:ProgramFiles}\Microsoft\Edge\Application\msedge.exe",
    "${env:ProgramFiles}\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "${env:LocalAppData}\Google\Chrome\Application\chrome.exe"
  )
  foreach ($exe in $candidates) {
    if ($exe -and (Test-Path $exe)) {
      try {
        Start-Process -FilePath $exe -ArgumentList @("--app=$Url", "--window-size=1440,900") | Out-Null
        return
      } catch {}
    }
  }
  Start-Process $Url | Out-Null
}

$listener = $null
$actualPort = $Port
for ($p = $Port; $p -le [Math]::Min($Port + 32, 65534); $p++) {
  $tryListener = New-Object System.Net.HttpListener
  $tryListener.Prefixes.Add("http://${BindHost}:$p/")
  try {
    $tryListener.Start()
    $listener = $tryListener
    $actualPort = $p
    break
  } catch {
    $tryListener.Close()
  }
}

if (-not $listener) {
  Write-Error "Could not bind any port starting at $Port."
  exit 1
}

$viewerUrl = "http://${BindHost}:${actualPort}/viewer.html"
Write-Host "READY $viewerUrl"
Write-Host "Close this window to stop the ASCII Model Preview server."

if (-not $NoBrowser) {
  Open-ViewerApp $viewerUrl
}

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response
    try {
      $res.Headers["Cache-Control"] = "no-store"
      $res.Headers["Access-Control-Allow-Origin"] = "*"

      if ($req.HttpMethod -eq "OPTIONS") {
        $res.StatusCode = 204
        $res.Close()
        continue
      }

      $rawPath = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath)
      if ($rawPath -eq "/api/models") {
        $json = Get-ModelsJson
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
        $res.StatusCode = 200
        $res.ContentType = "application/json; charset=utf-8"
        $res.ContentLength64 = $bytes.Length
        $res.OutputStream.Write($bytes, 0, $bytes.Length)
        $res.Close()
        continue
      }

      if ($rawPath -eq "/" -or [string]::IsNullOrEmpty($rawPath)) { $rawPath = "/viewer.html" }
      $cleanRel = $rawPath.TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar)
      $candidate = [System.IO.Path]::GetFullPath((Join-Path $RootDir $cleanRel))

      if (-not ($candidate -eq $RootDir -or $candidate.StartsWith($RootDir + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase))) {
        $res.StatusCode = 403
        $res.Close()
        continue
      }

      if (Test-Path $candidate -PathType Container) {
        $candidate = Join-Path $candidate "viewer.html"
      }

      if (-not (Test-Path $candidate -PathType Leaf)) {
        $res.StatusCode = 404
        $res.Close()
        continue
      }

      $ext = [System.IO.Path]::GetExtension($candidate).ToLowerInvariant()
      $res.ContentType = if ($MimeMap.ContainsKey($ext)) { $MimeMap[$ext] } else { "application/octet-stream" }
      $bytes = [System.IO.File]::ReadAllBytes($candidate)
      $res.StatusCode = 200
      $res.ContentLength64 = $bytes.Length
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
      $res.Close()
    } catch {
      try { $res.StatusCode = 500; $res.Close() } catch {}
    }
  }
} finally {
  $listener.Stop()
  $listener.Close()
}
