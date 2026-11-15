Add-Type -AssemblyName System.Drawing

$assetDirectory = Join-Path $PSScriptRoot '..\assets'
$sourcePath = Join-Path $assetDirectory 'icon-source.png'
$pngPath = Join-Path $assetDirectory 'icon.png'
$icoPath = Join-Path $assetDirectory 'icon.ico'

$source = [System.Drawing.Image]::FromFile($sourcePath)
try {
  $master = [System.Drawing.Bitmap]::new(512, 512, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($master)
  try {
    $graphics.Clear([System.Drawing.Color]::Transparent)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $clip = [System.Drawing.Drawing2D.GraphicsPath]::new()
    try {
      $radius = 100
      $diameter = $radius * 2
      $clip.AddArc(0, 0, $diameter, $diameter, 180, 90)
      $clip.AddArc(512 - $diameter, 0, $diameter, $diameter, 270, 90)
      $clip.AddArc(512 - $diameter, 512 - $diameter, $diameter, $diameter, 0, 90)
      $clip.AddArc(0, 512 - $diameter, $diameter, $diameter, 90, 90)
      $clip.CloseFigure()
      $graphics.SetClip($clip)
      $graphics.DrawImage($source, 0, 0, 512, 512)
    } finally { $clip.Dispose() }
  } finally { $graphics.Dispose() }
  try {
    $master.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $sizes = @(16, 32, 48, 64, 128, 256)
    $images = @()
    foreach ($size in $sizes) {
      $bitmap = [System.Drawing.Bitmap]::new($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $g = [System.Drawing.Graphics]::FromImage($bitmap)
      try {
        $g.Clear([System.Drawing.Color]::Transparent)
        $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.DrawImage($master, 0, 0, $size, $size)
      } finally { $g.Dispose() }
      $stream = [System.IO.MemoryStream]::new()
      try { $bitmap.Save($stream, [System.Drawing.Imaging.ImageFormat]::Png); $images += ,$stream.ToArray() }
      finally { $stream.Dispose(); $bitmap.Dispose() }
    }
    $file = [System.IO.File]::Create($icoPath)
    $writer = [System.IO.BinaryWriter]::new($file)
    try {
      $writer.Write([uint16]0)
      $writer.Write([uint16]1)
      $writer.Write([uint16]$sizes.Count)
      $offset = 6 + 16 * $sizes.Count
      for ($i = 0; $i -lt $sizes.Count; $i++) {
        $writer.Write([byte]($sizes[$i] % 256))
        $writer.Write([byte]($sizes[$i] % 256))
        $writer.Write([byte]0)
        $writer.Write([byte]0)
        $writer.Write([uint16]1)
        $writer.Write([uint16]32)
        $writer.Write([uint32]$images[$i].Length)
        $writer.Write([uint32]$offset)
        $offset += $images[$i].Length
      }
      foreach ($bytes in $images) { $writer.Write([byte[]]$bytes) }
    } finally { $writer.Dispose() }
  } finally { $master.Dispose() }
} finally { $source.Dispose() }
