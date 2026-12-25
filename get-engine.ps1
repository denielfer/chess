# Puts Stockfish 19 at engine\stockfish.exe. Both the download and the program are
# checked against known SHA-256 hashes before anything is used.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue' # the progress bar makes downloads very slow

$url = 'https://github.com/official-stockfish/Stockfish/releases/download/sf_19/stockfish-windows-x86-64-universal.zip'
$zipHash = '3c8bf1f9ea66a09350a40df4f632288285ac206d99f33ab5842c408fc30b48a7'
$exeHash = '45bc8e4969147db9c2eb533810637994619bff0eacc81ccfd9854394901bcbd0'

$engineDir = Join-Path $PSScriptRoot 'engine'
$target = Join-Path $engineDir 'stockfish.exe'

function Assert-Hash([string]$Path, [string]$Expected, [string]$What) {
    $actual = (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash
    if ($actual -ne $Expected) {
        throw "$What has an unexpected SHA-256: $actual (expected $Expected). Nothing was installed."
    }
}

if (Test-Path -LiteralPath $target) {
    if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -eq $exeHash) {
        Write-Output 'Stockfish 19 is already in place and its checksum is right. Nothing to download.'
        return
    }
    throw "engine\stockfish.exe exists but is not the expected Stockfish 19. Remove it and run this script again, or set CHESS_ENGINE to use another engine."
}

$temp = Join-Path ([IO.Path]::GetTempPath()) ('chess-engine-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $temp | Out-Null
try {
    $zip = Join-Path $temp 'stockfish.zip'
    Write-Output "Downloading $url"
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
    Assert-Hash $zip $zipHash 'The downloaded file'

    $out = Join-Path $temp 'out'
    Expand-Archive -LiteralPath $zip -DestinationPath $out
    $exe = Join-Path $out 'stockfish\stockfish-windows-x86-64-universal.exe'
    Assert-Hash $exe $exeHash 'The extracted program'

    New-Item -ItemType Directory -Force -Path $engineDir | Out-Null
    $licence = Join-Path $out 'stockfish\Copying.txt'
    if (Test-Path -LiteralPath $licence) {
        Copy-Item -LiteralPath $licence -Destination $engineDir -Force
    }
    # Copy under another name first, so that an interrupted copy is never taken for the engine.
    $partial = "$target.partial"
    Copy-Item -LiteralPath $exe -Destination $partial -Force
    Move-Item -LiteralPath $partial -Destination $target
    Write-Output 'Stockfish 19 is ready at engine\stockfish.exe.'
}
finally {
    Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue
}
