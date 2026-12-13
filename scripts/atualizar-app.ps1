#Requires -RunAsAdministrator
# Atualiza a versão real do Inkbound (D:\Inkbound\App) com a montagem nova e tranca a pasta.
#
# Precisa rodar como administrador (o Windows pede o "Sim"), porque a pasta App fica
# trancada: só os Administradores (com o Sim) e o sistema gravam nela; o usuário de todo
# dia só lê e executa. Assim nenhum programa comum consegue trocar o código do app.
# Os livros (D:\Inkbound\Livros) não são tocados.
#
# Uso, depois de "npm run package" e com o Inkbound fechado:
#   Start-Process powershell -Verb RunAs -Wait -ArgumentList '-NoProfile', '-File',
#     'D:\Projetos\inkbound\scripts\atualizar-app.ps1', '-Anterior', 'App-anterior-<commit>'
#
# -Anterior: o nome que a versão de agora ganha (ela fica guardada ao lado, nada é apagado).
# -Origem:   a montagem nova (padrão: dist\win-unpacked deste projeto).
# -Log:      arquivo onde anotar o que aconteceu (opcional).
param(
  [Parameter(Mandatory = $true)][string]$Anterior,
  [string]$Origem = (Join-Path $PSScriptRoot '..\dist\win-unpacked'),
  [string]$Log
)

$ErrorActionPreference = 'Stop'
if ($Log) { Start-Transcript -Path $Log | Out-Null }
$falhou = $false

try {
  $app = 'D:\Inkbound\App'
  $guardada = Join-Path 'D:\Inkbound' $Anterior

  if (Get-Process Inkbound -ErrorAction SilentlyContinue) {
    throw 'O Inkbound está aberto. Feche o app e rode de novo.'
  }
  if (-not (Test-Path (Join-Path $Origem 'Inkbound.exe'))) {
    throw "Não achei a montagem em $Origem (rode npm run package antes)."
  }
  if (Test-Path $guardada) {
    throw "Já existe $guardada. Escolha outro nome para a versão de agora."
  }
  $Origem = (Resolve-Path $Origem).Path

  # 1. A versão de agora fica guardada ao lado, com outro nome.
  if (Test-Path $app) {
    Rename-Item $app $Anterior
    "Versão de agora guardada em $guardada"
  }

  # 2. A versão nova entra no lugar.
  Copy-Item $Origem $app -Recurse
  "Versão nova copiada para $app"

  # 3. A tranca. Os nomes dos grupos vão pelo código (SID), que é o mesmo em qualquer
  #    idioma do Windows: S-1-5-32-544 = Administradores, S-1-5-18 = Sistema,
  #    S-1-5-32-545 = Usuários.
  #    - o dono da pasta e de tudo dentro passa a ser Administradores (o dono sempre
  #      pode mudar as permissões, então não pode ser o usuário de todo dia);
  #    - a pasta para de herdar as permissões do D: (que deixam todo usuário gravar);
  #    - Administradores e Sistema podem tudo; Usuários só leem e executam.
  icacls $app /setowner '*S-1-5-32-544' /T /C /Q
  if ($LASTEXITCODE -ne 0) { throw 'O icacls não conseguiu trocar o dono.' }
  icacls $app /inheritance:r /grant:r '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-545:(OI)(CI)RX' /Q
  if ($LASTEXITCODE -ne 0) { throw 'O icacls não conseguiu trancar a pasta.' }
  'Pasta trancada.'
} catch {
  "ERRO: $_"
  $falhou = $true
} finally {
  if ($Log) { Stop-Transcript | Out-Null }
}

if ($falhou) { exit 1 }
