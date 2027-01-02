[CmdletBinding()]
param(
    [switch]$ConcluirBootstrap,
    [switch]$SemBootstrap,
    [ValidateRange(1024,65535)][int]$Porta=4200
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$path = Join-Path $root '.env'
$utf8 = [System.Text.UTF8Encoding]::new($false)

function New-Secret([int]$Length, [switch]$Base64) {
    $bytes = New-Object byte[] $Length
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    if ($Base64) { return [Convert]::ToBase64String($bytes) }
    return ([BitConverter]::ToString($bytes)).Replace('-','').ToLowerInvariant()
}

if ($ConcluirBootstrap) {
    if ($SemBootstrap) { throw 'Escolha apenas um modo.' }
    if (!(Test-Path -LiteralPath $path)) { throw '.env inexistente.' }
    $lines = [System.IO.File]::ReadAllLines($path)
    $lines = @($lines | ForEach-Object {
        if ($_ -match '^APP_ADMIN_BOOTSTRAP=') { 'APP_ADMIN_BOOTSTRAP=false' }
        elseif ($_ -match '^APP_ADMIN_PASSWORD=') { 'APP_ADMIN_PASSWORD=' }
        else { $_ }
    })
    [System.IO.File]::WriteAllLines($path, [string[]]$lines, $utf8)
    Write-Host 'Bootstrap desativado. Execute docker compose up -d backend frontend para aplicar.'
    return
}
if (Test-Path -LiteralPath $path) {
    Write-Host '.env ja existe; nenhuma chave nem senha foi sobrescrita.'
    return
}
$bootstrap = if ($SemBootstrap) {'false'} else {'true'}
$admin = if ($SemBootstrap) {''} else {New-Secret 16}
$lines = @(
    "POSTGRES_PASSWORD=$(New-Secret 32)"
    "DB_PASSWORD=$(New-Secret 32)"
    "APP_JWT_SECRET=$(New-Secret 32 -Base64)"
    "APP_HTTP_PORT=$Porta"
    "APP_ADMIN_BOOTSTRAP=$bootstrap"
    'APP_ADMIN_USERNAME=admin'
    'APP_ADMIN_NAME=Administrador'
    "APP_ADMIN_PASSWORD=$admin"
)
# CreateNew fails atomically if another process created .env in the meantime.
$stream = [System.IO.File]::Open($path, [System.IO.FileMode]::CreateNew)
try {
    $writer = [System.IO.StreamWriter]::new($stream, $utf8)
    try { foreach ($line in $lines) { $writer.WriteLine($line) } } finally { $writer.Dispose() }
} finally { $stream.Dispose() }
Write-Host '.env criado localmente. Nao envie esse arquivo ao GitHub.'
if (!$SemBootstrap) {
    Write-Host 'Usuario inicial: admin'
    Write-Host "Senha inicial (guarde em local seguro): $admin"
    Write-Host 'Apos entrar, altere a senha em Usuarios e execute -ConcluirBootstrap.'
}
