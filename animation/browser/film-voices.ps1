param([Parameter(Mandatory=$true)][string]$Requests)
$ErrorActionPreference = 'Stop'

$speakers = @{}
foreach ($item in (Get-Content -LiteralPath $Requests -Raw -Encoding UTF8 | ConvertFrom-Json)) {
    if (Test-Path -LiteralPath $item.path) {
        continue
    }
    if (!$speakers.ContainsKey($item.voice)) {
        $speaker = New-Object -ComObject SAPI.SpVoice
        $token = New-Object -ComObject SAPI.SpObjectToken
        $token.SetId("HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech_OneCore\Voices\Tokens\MSTTS_V110_jaJP_$($item.voice)M")
        try {
            $speaker.Voice = $token
        } catch {
            if ($item.voice -ne 'Haruka') {
                throw
            }
            $speaker.Voice = $speaker.GetVoices('Language=411').Item(0)
        }
        $speakers[$item.voice] = $speaker
    }
    $speaker = $speakers[$item.voice]
    $speaker.Rate = $item.rate
    $pending = $item.path + '.partial.wav'
    $stream = New-Object -ComObject SAPI.SpFileStream
    $stream.Open($pending, 3, $false)
    try {
        $speaker.AudioOutputStream = $stream
        $body = [System.Security.SecurityElement]::Escape($item.reading)
        $markup = '<pitch middle="{0}">{1}</pitch>' -f $item.pitch, $body
        $null = $speaker.Speak($markup, 8)
    } finally {
        $stream.Close()
    }
    if ((Get-Item -LiteralPath $pending).Length -le 100) {
        throw "Empty audio for $($item.id)"
    }
    Move-Item -LiteralPath $pending -Destination $item.path
}
