param(
  [string]$BaseUrl = "http://localhost:3000",
  [string]$Email = "admin@example.com",
  [string]$Password = "password123",
  [string]$SubmitIp = "203.0.113.45",
  [string]$FilePath = ""
)

$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Net.Http

function Build-MultipartBody {
  param(
    [string]$Boundary,
    [hashtable]$Fields,
    [string]$FilePath
  )
  
  $body = New-Object System.Text.StringBuilder
  
  # Add text fields
  foreach ($key in $Fields.Keys) {
    $body.Append("--$Boundary`r`n") | Out-Null
    $body.Append("Content-Disposition: form-data; name=`"$key`"`r`n") | Out-Null
    $body.Append("`r`n") | Out-Null
    $body.Append("$($Fields[$key])`r`n") | Out-Null
  }
  
  # Add file if provided
  if ($FilePath -and (Test-Path $FilePath)) {
    $fileName = [System.IO.Path]::GetFileName($FilePath)
    $body.Append("--$Boundary`r`n") | Out-Null
    $body.Append("Content-Disposition: form-data; name=`"pitch_deck`"; filename=`"$fileName`"`r`n") | Out-Null
    $body.Append("Content-Type: application/pdf`r`n") | Out-Null
    $body.Append("`r`n") | Out-Null
    
    $fileBytes = [System.IO.File]::ReadAllBytes($FilePath)
    
    return @{
      TextPart = $body.ToString()
      FileBytes = $fileBytes
      Boundary = $Boundary
    }
  }
  
  # End boundary
  $body.Append("--$Boundary--`r`n") | Out-Null
  
  return @{
    Body = $body.ToString()
    Boundary = $Boundary
  }
}

function Get-SessionCookie {
  param(
    [string]$Url,
    [string]$Email,
    [string]$Password,
    [Microsoft.PowerShell.Commands.WebRequestSession]$Session
  )

  $body = @{ email = $Email; password = $Password } | ConvertTo-Json
  try {
    $response = Invoke-WebRequest -Uri "$Url/api/auth/login" -Method POST -ContentType "application/json" -Body $body -WebSession $Session -UseBasicParsing
    if ($response.StatusCode -ne 200) {
      throw "Login failed ($($response.StatusCode)): $($response.Content)"
    }
    return $Session
  } catch {
    $response = $_.Exception.Response
    if ($response -and $response.GetResponseStream()) {
      $reader = New-Object System.IO.StreamReader($response.GetResponseStream())
      $content = $reader.ReadToEnd()
      throw "Login failed ($($response.StatusCode)): $content"
    }
    throw "Login failed: $($_.Exception.Message)"
  }
}

function Create-Form {
  param(
    [string]$Url,
    [Microsoft.PowerShell.Commands.WebRequestSession]$Session
  )

  $payload = @{
    name = "Deal Intake"
    fields = @(
      @{ label = "Company Name"; type = "text" }
      @{ label = "Founder Email"; type = "email" }
      @{ label = "Pitch Deck"; type = "file" }
    )
  } | ConvertTo-Json -Depth 5

  try {
    $response = Invoke-WebRequest -Uri "$Url/api/forms" -Method POST -ContentType "application/json" -Body $payload -WebSession $Session -UseBasicParsing
    if ($response.StatusCode -ne 201) {
      throw "Form create failed ($($response.StatusCode)): $($response.Content)"
    }
    $json = $response.Content | ConvertFrom-Json
    return $json.form.publicKey
  } catch {
    $response = $_.Exception.Response
    if ($response -and $response.GetResponseStream()) {
      $reader = New-Object System.IO.StreamReader($response.GetResponseStream())
      $content = $reader.ReadToEnd()
      throw "Form create failed ($($response.StatusCode)): $content"
    }
    throw "Form create failed: $($_.Exception.Message)"
  }
}

function Submit-Form {
  param(
    [string]$Url,
    [string]$PublicKey,
    [string]$SubmitIp,
    [string]$FilePath
  )

  $boundary = [System.Guid]::NewGuid().ToString()
  $fields = @{
    company_name = "Baseerah"
    founder_email = "founder@baseerah.com"
  }

  Write-Host "Building multipart body..."
  $multipart = Build-MultipartBody -Boundary $boundary -Fields $fields -FilePath $FilePath

  if ($multipart.FileBytes) {
    # With file - combine text and file bytes
    $textBytes = [System.Text.Encoding]::UTF8.GetBytes($multipart.TextPart)
    $fileBytes = $multipart.FileBytes
    $endBoundaryBytes = [System.Text.Encoding]::UTF8.GetBytes("`r`n--$($multipart.Boundary)--`r`n")
    
    $bodyStream = New-Object System.IO.MemoryStream
    $bodyStream.Write($textBytes, 0, $textBytes.Length)
    $bodyStream.Write($fileBytes, 0, $fileBytes.Length)
    $bodyStream.Write($endBoundaryBytes, 0, $endBoundaryBytes.Length)
    $bodyStream.Seek(0, [System.IO.SeekOrigin]::Begin)
  } else {
    # Without file - just use the body
    $bodyBytes = [System.Text.Encoding]::UTF8.GetBytes($multipart.Body)
    $bodyStream = New-Object System.IO.MemoryStream
    $bodyStream.Write($bodyBytes, 0, $bodyBytes.Length)
    $bodyStream.Seek(0, [System.IO.SeekOrigin]::Begin)
  }

  try {
    $uri = "$Url/api/public/forms/$PublicKey"
    $client = New-Object System.Net.Http.HttpClient
    $client.DefaultRequestHeaders.Add("X-Forwarded-For", $SubmitIp)

    $content = New-Object System.Net.Http.StreamContent($bodyStream)
    $content.Headers.ContentType = New-Object System.Net.Http.Headers.MediaTypeHeaderValue("multipart/form-data")
    $nameValue = New-Object System.Net.Http.Headers.NameValueHeaderValue("boundary", $boundary)
    $content.Headers.ContentType.Parameters.Add($nameValue)

    Write-Host "Sending multipart request..."
    Write-Host "Content-Type: $($content.Headers.ContentType)"
    
    $response = $client.PostAsync($uri, $content).Result
    $responseBody = $response.Content.ReadAsStringAsync().Result
    $bodyStream.Dispose()
    $client.Dispose()

    if (-not $response.IsSuccessStatusCode) {
      throw "Form submit failed ($($response.StatusCode)): $responseBody"
    }
    return
  } catch {
    throw "Form submit failed: $($_.Exception.Message)"
  }
}

$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$session = Get-SessionCookie -Url $BaseUrl -Email $Email -Password $Password -Session $session
Write-Host "Session cookie acquired."

$publicKey = Create-Form -Url $BaseUrl -Session $session
Write-Host "Form created. Public key: $publicKey"

Submit-Form -Url $BaseUrl -PublicKey $publicKey -SubmitIp $SubmitIp -FilePath $FilePath
Write-Host "Form submitted with X-Forwarded-For: $SubmitIp"
