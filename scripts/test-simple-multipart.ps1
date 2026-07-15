Add-Type -AssemblyName System.Net.Http

function Build-SimpleMultipart {
    param(
        [string]$Boundary,
        [hashtable]$Fields
    )
    
    $body = New-Object System.Text.StringBuilder
    
    # Add text fields
    foreach ($key in $Fields.Keys) {
        $body.Append("--$Boundary`r`n") | Out-Null
        $body.Append("Content-Disposition: form-data; name=`"$key`"`r`n") | Out-Null
        $body.Append("`r`n") | Out-Null
        $body.Append("$($Fields[$key])`r`n") | Out-Null
    }
    
    # End boundary
    $body.Append("--$Boundary--`r`n") | Out-Null
    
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

Write-Host "Building simple multipart body..."
$multipart = Build-SimpleMultipart -Boundary $boundary -Fields $fields

$bodyBytes = [System.Text.Encoding]::UTF8.GetBytes($multipart.Body)
$bodyStream = New-Object System.IO.MemoryStream
$bodyStream.Write($bodyBytes, 0, $bodyBytes.Length)
$bodyStream.Seek(0, [System.IO.SeekOrigin]::Begin)

$client = New-Object System.Net.Http.HttpClient
$client.DefaultRequestHeaders.Add("X-Forwarded-For", "198.51.100.99")

$content = New-Object System.Net.Http.StreamContent($bodyStream)
$content.Headers.ContentType = New-Object System.Net.Http.Headers.MediaTypeHeaderValue("multipart/form-data")
$nameValue = New-Object System.Net.Http.Headers.NameValueHeaderValue("boundary", $boundary)
$content.Headers.ContentType.Parameters.Add($nameValue)

Write-Host "Sending simple multipart request..."
Write-Host "Content-Type: $($content.Headers.ContentType)"

$response = $client.PostAsync($uri, $content).Result
$responseBody = $response.Content.ReadAsStringAsync().Result
$client.Dispose()

Write-Host "Status: $($response.StatusCode)"
Write-Host "Response: $responseBody" | ConvertFrom-Json | ConvertTo-Json
