# Create root directory
New-Item -ItemType Directory -Path "C:\TAFE" -Force | Out-Null

# Create backend structure
@(
    "C:\TAFE\backend\src\config",
    "C:\TAFE\backend\src\services",
    "C:\TAFE\backend\src\routes",
    "C:\TAFE\backend\src\models",
    "C:\TAFE\backend\src\middleware",
    "C:\TAFE\backend\src\utils",
    "C:\TAFE\backend\migrations",
    "C:\TAFE\frontend\src\components",
    "C:\TAFE\frontend\src\pages",
    "C:\TAFE\frontend\src\services",
    "C:\TAFE\frontend\src\store",
    "C:\TAFE\frontend\src\utils",
    "C:\TAFE\mobile",
    "C:\TAFE\docs"
) | ForEach-Object {
    New-Item -ItemType Directory -Path $_ -Force | Out-Null
    Write-Host "Created: $_"
}

Write-Host "`n✓ All directories created successfully at C:\TAFE"
Write-Host "`nDirectory structure:`n"

Get-ChildItem -Path "C:\TAFE" -Recurse -Directory | Select-Object -ExpandProperty FullName | ForEach-Object {
    $depth = ($_ -split '\\').Count - (('C:\TAFE' -split '\\').Count - 1)
    $indent = "  " * ($depth - 1)
    $name = Split-Path -Leaf $_
    Write-Host "${indent}├── $name"
}

Write-Host "`n✓ Structure verified!"
