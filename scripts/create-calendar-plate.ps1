param([string]$ProjectRoot = (Split-Path -Parent $PSScriptRoot))

Add-Type -AssemblyName System.Drawing
$sourcePath = Join-Path $ProjectRoot 'images/knust-calendar-photo.png'
$outputPath = Join-Path $ProjectRoot 'images/knust-calendar-plate.png'
$sourceImage = [System.Drawing.Bitmap]::FromFile($sourcePath)
$plate = New-Object System.Drawing.Bitmap $sourceImage
$random = New-Object System.Random 23
try {
    # Replace the printed face with texture sampled from an unprinted part of the photo.
    for ($y = 250; $y -lt 900; $y++) {
        for ($x = 215; $x -lt $sourceImage.Width; $x++) {
            $v = ($y - 424 + 0.18 * ($x - 210)) / 1.0198
            $u = $x - 210 - 0.11 * $v
            if ($u -lt 15 -or $v -lt 37 -or $v -gt 451) { continue }
            $edge = [Math]::Min($u - 15, [Math]::Min($v - 37, 451 - $v))
            $blend = [Math]::Min(1.0, $edge / 4.0)
            $sample = $sourceImage.GetPixel($random.Next(390, 510), $random.Next(750, 780))
            $original = $sourceImage.GetPixel($x, $y)
            $r = [int]($original.R * (1 - $blend) + $sample.R * $blend)
            $g = [int]($original.G * (1 - $blend) + $sample.G * $blend)
            $b = [int]($original.B * (1 - $blend) + $sample.B * $blend)
            $plate.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($r, $g, $b))
        }
    }
    $plate.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
} finally {
    $plate.Dispose()
    $sourceImage.Dispose()
}
