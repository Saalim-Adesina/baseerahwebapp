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
        $body.AppendLine("--$Boundary") | Out-Null
        $body.AppendLine("Content-Disposition: form-data; name=`"$key`"") | Out-Null
        $body.AppendLine("") | Out-Null
        $body.AppendLine($Fields[$key]) | Out-Null
    }
    
    # Add file if provided
    if ($FilePath -and (Test-Path $FilePath)) {
        $fileName = [System.IO.Path]::GetFileName($FilePath)
        $body.AppendLine("--$Boundary") | Out-Null
        $body.AppendLine("Content-Disposition: form-data; name=`"pitch_deck`"; filename=`"$fileName`"") | Out-Null
        $body.AppendLine("Content-Type: application/pdf") | Out-Null
        $body.AppendLine("") | Out-Null
        
        # Read file as bytes
        $fileBytes = [System.IO.File]::ReadAllBytes($FilePath)
        
        # We'll return the body as string + file bytes separately
        return @{
            TextPart = $body.ToString()
            FileBytes = $fileBytes
            Boundary = $Boundary
            FileName = $fileName
        }
    }
    
    # End boundary
    $body.AppendLine("--$Boundary--") | Out-Null
    
    return @{
        Body = $body.ToString()
        Boundary = $Boundary
    }
}

$publicKey = "d9e5722a15904abc88a397cc2f6c5261"
$uri = "http://localhost:3000/api/public/forms/$publicKey"
$boundary = [System.Guid]::NewGuid().ToString()

$fields = @{
    company_name = "Test Company"
    founder_email = "test@example.com"
}

$filePath = "S:\Saalim\coding\BaseerahQDB\Document\Seed Documents\MTN-Group-Q3-25-trading-update.pdf"

Write-Host "Building multipart body manually..."
$multipart = Build-MultipartBody -Boundary $boundary -Fields $fields -FilePath $filePath

if ($multipart.FileBytes) {
    Write-Host "Building multipart with file..."
    
    # Convert text part to bytes
    $textBytes = [System.Text.Encoding]::UTF8.GetBytes($multipart.TextPart)
    $fileBytes = $multipart.FileBytes
    $endBoundaryBytes = [System.Text.Encoding]::UTF8.GetBytes("`r`n--$($multipart.Boundary)--`r`n")
    
    # Combine all parts
    $bodyStream = New-Object System.IO.MemoryStream
    $bodyStream.Write($textBytes, 0, $textBytes.Length)
    $bodyStream.Write($fileBytes, 0, $fileBytes.Length)
    $bodyStream.Write($endBoundaryBytes, 0, $endBoundaryBytes.Length)
    $bodyStream.Seek(0, [System.IO.SeekOrigin]::Begin)
    
    $client = New-Object System.Net.Http.HttpClient
    $client.DefaultRequestHeaders.Add("X-Forwarded-For", "198.51.100.99")
    
    $content = New-Object System.Net.Http.StreamContent($bodyStream)
    $content.Headers.ContentType = New-Object System.Net.Http.Headers.MediaTypeHeaderValue("multipart/form-data")
    $nameValue = New-Object System.Net.Http.Headers.NameValueHeaderValue("boundary", $boundary)
    $content.Headers.ContentType.Parameters.Add($nameValue)
    
    Write-Host "Sending request..."
    Write-Host "Content-Type: $($content.Headers.ContentType)"
    
    $response = $client.PostAsync($uri, $content).Result
    $responseBody = $response.Content.ReadAsStringAsync().Result
    $client.Dispose()
    
    Write-Host "Status: $($response.StatusCode)"
    Write-Host "Response: $responseBody"
}
