# RoFin Private Banking

Frontend banking application built with React and Vite.

## Run

```bash
npm install
npm run dev
```

If Windows PowerShell blocks `npm.ps1`, use:

```powershell
npm.cmd install
npm.cmd run dev
```

## Security architecture note

The frontend includes customer onboarding, multi-factor verification UX, identity-document and camera verification UX, browser password-manager fields, profile persistence, statement PDF generation, and banking workflows. Real email/SMS delivery, KYC/AML checks, biometric/liveness verification, authentication, transaction authorization, and ledger persistence must be connected to a secure backend and approved service providers before production use.
