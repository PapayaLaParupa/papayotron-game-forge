# Instalador do gem-x.cpp (mocap por video) para Windows.
# Uso (PowerShell, usuario normal):
#   powershell -ExecutionPolicy Bypass -File .\install.ps1
#   powershell -ExecutionPolicy Bypass -File .\install.ps1 -Backend CPU
# Opcoes: -InstallDir <pasta>  -Backend Vulkan|CPU  -Threads 6  -Jobs 4  -Msys2 <pasta>  -SkipModels  -NoPath
# Versao do Papayotron: usa um MSYS2 PROPRIO dentro da pasta de instalacao (nao mexe no C:\msys64,
# que outros projetos usam) e compila com poucos nucleos para o PC continuar usavel.
param(
    [string]$InstallDir = "$env:USERPROFILE\ferramentas\gem-x",
    [ValidateSet('Vulkan', 'CPU')][string]$Backend = 'Vulkan',
    [ValidateRange(1, 8)][int]$Threads = 6,
    [ValidateRange(1, 16)][int]$Jobs = 4,
    [string]$Msys2 = '',
    [switch]$SkipModels,
    [switch]$NoPath
)
$ErrorActionPreference = 'Stop'
$PkgDir = Split-Path -Parent $MyInvocation.MyCommand.Path
function Step($m) { Write-Host "`n==> $m" -ForegroundColor Cyan }
function Fail($m) { Write-Host "ERRO: $m" -ForegroundColor Red; exit 1 }
if (-not $Msys2) { $Msys2 = Join-Path $InstallDir 'msys64' }
$env:GEMX_JOBS = "$Jobs"

Write-Host "gem-x.cpp - instalador" -ForegroundColor Green
Write-Host "Pasta: $InstallDir   Backend: $Backend   Threads: $Threads   Nucleos na compilacao: $Jobs"
Write-Host "Espaco necessario: ~15 GB (modelos ~8,7 GB + compilacao). Tempo: 30-90 min."

# 1. MSYS2 proprio (compilador GCC, CMake, Vulkan SDK, Go, ffmpeg, Python)
$bash = Join-Path $Msys2 'usr\bin\bash.exe'
if (-not (Test-Path $bash)) {
    Step "Baixando um MSYS2 so para o gem-x em $Msys2"
    $parent = Split-Path -Parent $Msys2
    New-Item -ItemType Directory -Force -Path $parent | Out-Null
    $sfx = Join-Path $parent 'msys2-base.sfx.exe'
    $ProgressPreference = 'SilentlyContinue'
    Invoke-WebRequest 'https://github.com/msys2/msys2-installer/releases/download/nightly-x86_64/msys2-base-x86_64-latest.sfx.exe' -OutFile $sfx -UseBasicParsing
    & $sfx -y "-o$parent" | Out-Null
    Remove-Item $sfx -Force -ErrorAction SilentlyContinue
    if ((Split-Path -Leaf $Msys2) -ne 'msys64' -and (Test-Path (Join-Path $parent 'msys64'))) { Rename-Item (Join-Path $parent 'msys64') (Split-Path -Leaf $Msys2) }
    if (-not (Test-Path $bash)) { Fail "MSYS2 nao apareceu em $Msys2." }
}

function Invoke-Msys([string]$cmd, [switch]$AllowFail) {
    $env:MSYSTEM = 'UCRT64'; $env:CHERE_INVOKING = '1'; $env:MSYS2_PATH_TYPE = 'minimal'
    # O comando vai por variavel de ambiente: o PowerShell 5.1 remove aspas internas de argumentos nativos.
    $env:GEMX_CMD = $cmd
    & $bash -lc 'eval $GEMX_CMD'
    if ($LASTEXITCODE -ne 0 -and -not $AllowFail) { Fail "comando falhou (codigo $LASTEXITCODE): $cmd" }
}

Step 'Atualizando o MSYS2 (pode pedir para rodar de novo se atualizar o nucleo)'
Invoke-Msys 'pacman -Syuu --noconfirm' -AllowFail
Invoke-Msys 'pacman -Syuu --noconfirm' -AllowFail

Step 'Instalando pacotes'
$pkgs = 'git patch mingw-w64-ucrt-x86_64-gcc mingw-w64-ucrt-x86_64-cmake mingw-w64-ucrt-x86_64-ninja ' +
        'mingw-w64-ucrt-x86_64-vulkan-headers mingw-w64-ucrt-x86_64-vulkan-loader mingw-w64-ucrt-x86_64-shaderc ' +
        'mingw-w64-ucrt-x86_64-spirv-headers mingw-w64-ucrt-x86_64-go mingw-w64-ucrt-x86_64-ffmpeg mingw-w64-ucrt-x86_64-python'
Invoke-Msys "pacman -S --needed --noconfirm $pkgs"

# 2. Compilar e baixar modelos (build.sh roda dentro do MSYS2)
Step 'Compilando e baixando modelos'
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
$skip = ''
if ($SkipModels) { $skip = '--skip-models' }
$pkgU = $PkgDir -replace '\\', '/'
$dstU = $InstallDir -replace '\\', '/'
Invoke-Msys "bash `"`$(cygpath -u '$pkgU')/build.sh`" `"`$(cygpath -u '$dstU')`" $Backend $Threads $skip"

# 3. Atalhos de linha de comando
Step 'Criando comandos gemx-*'
$py = Join-Path $Msys2 'ucrt64\bin\python.exe'
$cmds = @{
    'gemx-mocap.cmd'     = "@echo off`r`n`"$py`" `"%~dp0gemx_mocap.py`" %*`r`n"
    'gemx-server.cmd'    = "@echo off`r`n`"$py`" `"%~dp0gemx_mocap.py`" --server-only %*`r`n"
    'gemx-stop.cmd'      = "@echo off`r`ntaskkill /IM gemx-demo.exe /F`r`ntaskkill /IM gemx-pipeline.exe /F 2>nul`r`ntaskkill /IM sam3d-body-infer.exe /F 2>nul`r`n"
    'gemx-benchmark.cmd' = "@echo off`r`n`"$py`" `"%~dp0gemx_mocap.py`" --benchmark %*`r`n"
}
foreach ($name in $cmds.Keys) {
    [System.IO.File]::WriteAllText((Join-Path $InstallDir $name), $cmds[$name], [System.Text.Encoding]::ASCII)
}
Copy-Item (Join-Path $PkgDir 'README.md') $InstallDir -Force -ErrorAction SilentlyContinue

if (-not $NoPath) {
    $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
    if (-not ($userPath -split ';' | Where-Object { $_ -eq $InstallDir })) {
        [Environment]::SetEnvironmentVariable('Path', ($userPath.TrimEnd(';') + ";$InstallDir"), 'User')
        Write-Host "Adicionado ao PATH do usuario: $InstallDir (abra um terminal novo)"
    }
}

# 4. Teste rapido: ViTPose na GPU (ou CPU)
if (-not $SkipModels) {
    Step "Teste rapido do backend $Backend (ViTPose, 3 rodadas)"
    & $py (Join-Path $InstallDir 'gemx_mocap.py') --benchmark
    if ($LASTEXITCODE -ne 0) {
        Write-Host 'O teste falhou. Se for Vulkan, atualize o driver NVIDIA ou reinstale com -Backend CPU.' -ForegroundColor Yellow
        exit 1
    }
}

Write-Host "`nPronto. Teste com um video:" -ForegroundColor Green
Write-Host "  gemx-mocap C:\caminho\video.mp4 -o C:\caminho\animacao.glb"
