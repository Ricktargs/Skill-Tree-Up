# =========================================================
# CHAVE NOVA DO APP ANDROID (rodar uma vez só, no seu PC)
# A chave antiga está pública no GitHub. Este script cria uma nova FORA do
# projeto, com senha sorteada, e deixa prontos os textos que você cola nos
# segredos do GitHub. Nada é enviado: tudo fica na pasta mostrada no fim.
#   powershell -ExecutionPolicy Bypass -File scripts\nova-chave-android.ps1
# =========================================================
param([string]$Pasta = (Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'ORBE-G Chave Android'))
$ErrorActionPreference = 'Stop'
$chave = Join-Path $Pasta 'orbe-g-nova.p12'
if (Test-Path $chave) { Write-Host "A chave nova já existe em: $Pasta"; Write-Host 'Nada foi mudado.'; exit 1 }

$keytool = (Get-Command keytool -ErrorAction SilentlyContinue).Source
if (-not $keytool) {
  $keytool = Get-ChildItem "$env:ProgramFiles\Java", "$env:ProgramFiles\Eclipse Adoptium", "$env:ProgramFiles\Android\Android Studio\jbr" -Recurse -Filter keytool.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $keytool) { Write-Host 'Não achei o keytool. Instale o Java e rode de novo.'; exit 1 }

New-Item -ItemType Directory -Force $Pasta | Out-Null
$bytes = New-Object byte[] 24
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$senha = [Convert]::ToBase64String($bytes) -replace '[^A-Za-z0-9]', 'x'

# a senha vai por variável de ambiente: não aparece na linha de comando
$env:ORBE_CHAVE = $senha
$ErrorActionPreference = 'Continue'
& $keytool -genkeypair -keystore $chave -storetype PKCS12 -alias orbe-g-nova -keyalg RSA -keysize 4096 -validity 36500 -dname 'CN=ORBE-G' -storepass:env ORBE_CHAVE -keypass:env ORBE_CHAVE 2>$null
$criou = $LASTEXITCODE -eq 0 -and (Test-Path $chave)
$sha1 = if ($criou) { (& $keytool -list -v -keystore $chave -storepass:env ORBE_CHAVE 2>$null | Select-String 'SHA1:\s*([0-9A-F:]+)').Matches.Groups[1].Value }
Remove-Item Env:\ORBE_CHAVE
if (-not $criou) { Write-Host 'O keytool não conseguiu criar a chave.'; exit 1 }

$base64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($chave))
[IO.File]::WriteAllText((Join-Path $Pasta 'ANDROID_KEY_BASE64.txt'), $base64)
[IO.File]::WriteAllText((Join-Path $Pasta 'ANDROID_KEY_PASSWORD.txt'), $senha)
Write-Host ''
Write-Host "Chave criada em: $Pasta"
Write-Host ''
Write-Host '1. No GitHub, abra o projeto > Settings > Secrets and variables > Actions > New repository secret.'
Write-Host '   Crie dois segredos com o NOME de cada arquivo e o CONTEÚDO dele:'
Write-Host '     ANDROID_KEY_BASE64      (arquivo ANDROID_KEY_BASE64.txt)'
Write-Host '     ANDROID_KEY_PASSWORD    (arquivo ANDROID_KEY_PASSWORD.txt)'
Write-Host "2. Guarde uma cópia da pasta num pendrive. Se ela se perder, o app não atualiza mais."
Write-Host '3. Nunca mande essa pasta para ninguém nem coloque dentro do projeto.'
Write-Host '4. ANTES de lançar: no Google Cloud > Credenciais, crie outro ID do cliente OAuth do tipo Android'
Write-Host '   (pacote com.orbeg.app) com a impressão digital abaixo. Não apague o antigo. Sem isso, a nuvem para no celular.'
Write-Host ''
Write-Host "Impressão digital da chave nova (SHA-1): $sha1"
