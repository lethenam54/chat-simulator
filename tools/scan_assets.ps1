# Tự động quét thư mục assets/ và ghi ra js/assets_manifest.js (Chạy offline không lỗi CORS)
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$AssetsRoot  = Join-Path $ProjectRoot "assets"
$OutFile     = Join-Path $ProjectRoot "js\assets_manifest.js"

$ValidExts = @(".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg")

function Encode-WebPath([string]$RelativePath) {
    $parts = $RelativePath -split '[\\/]+'
    $encoded = $parts | ForEach-Object { [System.Uri]::EscapeDataString($_) }
    return ($encoded -join "/")
}

function Get-ImageItems([string]$FolderPath, [string]$RelPrefix) {
    $items = @()
    if (-not (Test-Path $FolderPath)) { return $items }
    $files = Get-ChildItem -Path $FolderPath -File | Sort-Object Name
    foreach ($f in $files) {
        if ($ValidExts -contains $f.Extension.ToLowerInvariant()) {
            $rel = "$RelPrefix/$($f.Name)"
            $items += [ordered]@{
                name = [System.IO.Path]::GetFileNameWithoutExtension($f.Name)
                file = $f.Name
                src  = Encode-WebPath $rel
            }
        }
    }
    return $items
}

# 1. Quet Stickers (ho tro thu muc con theo tung bo)
$StickersRoot = Join-Path $AssetsRoot "stickers"
$StickerPacks = @()
$TotalStickers = 0

if (Test-Path $StickersRoot) {
    # Anh nam ngay ngoai cung assets/stickers/ -> gom vao bo "Chung"
    $rootStickers = @(Get-ImageItems $StickersRoot "assets/stickers")
    if ($rootStickers.Count -gt 0) {
        $StickerPacks += [ordered]@{
            id    = "chung"
            name  = "Chung"
            items = $rootStickers
        }
        $TotalStickers += $rootStickers.Count
    }

    # Cac thu muc con ben trong assets/stickers/
    $subDirs = Get-ChildItem -Path $StickersRoot -Directory | Sort-Object Name
    foreach ($dir in $subDirs) {
        $packItems = @(Get-ImageItems $dir.FullName "assets/stickers/$($dir.Name)")
        if ($packItems.Count -gt 0) {
            $StickerPacks += [ordered]@{
                id    = $dir.Name.ToLowerInvariant()
                name  = $dir.Name
                items = $packItems
            }
            $TotalStickers += $packItems.Count
        }
    }
}

# 2. Quet Anh nen (assets/themes/)
$ThemesRoot = Join-Path $AssetsRoot "themes"
$ThemeItems = @(Get-ImageItems $ThemesRoot "assets/themes")

# 3. Quet Avatar mau (assets/avatars/)
$AvatarsRoot = Join-Path $AssetsRoot "avatars"
$AvatarItems = @(Get-ImageItems $AvatarsRoot "assets/avatars")

$Manifest = [ordered]@{
    updatedAt = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
    stickers  = $StickerPacks
    themes    = $ThemeItems
    avatars   = $AvatarItems
}

$JsonText = $Manifest | ConvertTo-Json -Depth 6
$JsOutput = @"
// FILE TU DONG SINH BOI cap_nhat_kho.bat - KHONG CAN SUA TAY
// Cap nhat lan cuoi: $($Manifest.updatedAt)
window.ASSETS_MANIFEST = $JsonText;
"@

$JsDir = Split-Path -Parent $OutFile
if (-not (Test-Path $JsDir)) { New-Item -ItemType Directory -Path $JsDir | Out-Null }

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($OutFile, $JsOutput, $Utf8NoBom)

Write-Host "DA CAP NHAT THANH CONG!" -ForegroundColor Green
Write-Host (" - Sticker : {0} anh (chia thanh {1} bo)" -f $TotalStickers, $StickerPacks.Count)
Write-Host (" - Anh nen : {0} anh" -f $ThemeItems.Count)
Write-Host (" - Avatar  : {0} anh" -f $AvatarItems.Count)
Write-Host " - Da ghi  : js/assets_manifest.js"
Write-Host ""
Write-Host "Hay tai lai trang web (F5) de thay ngay cac anh moi!" -ForegroundColor Cyan
