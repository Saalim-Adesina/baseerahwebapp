# Azure App Service + Microsoft Entra ID test authentication

This app is now ready to use Azure App Service authentication with Microsoft Entra ID for a test environment.

## What to configure in Azure

1. Create or select an Azure App Service web app.
2. Open the app in the Azure portal.
3. Go to Authentication.
4. Add an identity provider and choose Microsoft.
5. Select your Microsoft Entra tenant and create or reuse an app registration.
6. Enable restrict access to authenticated users only.
7. Save the configuration and test the sign-in flow.

## App settings to add

Set these settings in the App Service configuration:

- AUTH_REQUIRED=true

## Expected behavior

- When authentication is enabled, unauthenticated users are redirected to the App Service sign-in flow.
- Once signed in, the app receives the Microsoft Entra identity through the App Service authentication headers.
- The app can read the signed-in user from the authenticated request headers.

## Test flow

1. Open the deployed App Service URL.
2. Sign in with a test Microsoft Entra account.
3. Verify the site loads successfully.
4. Call the auth endpoint at `/api/auth/me` to confirm the identity is exposed.
