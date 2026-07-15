$publicKey = "d9e5722a15904abc88a397cc2f6c5261"
$uri = "http://localhost:3000/api/public/forms/$publicKey"

$form = @{
    company_name = "Test Company"
    founder_email = "test@example.com"
}

$headers = @{
    "X-Forwarded-For" = "198.51.100.99"
}

Write-Host "Testing with Invoke-WebRequest -Form (native PowerShell multipart)..."
$response = Invoke-WebRequest -Uri $uri -Method POST -Form $form -Headers $headers -UseBasicParsing -SkipHttpErrorCheck
Write-Host "Status: $($response.StatusCode)"
Write-Host "Response: $($response.Content)"
